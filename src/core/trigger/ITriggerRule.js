import { Config, TimeCycleUnit } from '../../Config';
import { createAnalyticsRule } from '../../rules/filters/analytic/AnalyticRule';
import { EQRule, parseCompound } from '../../rules/filters/condition/ConditionRule';
import { ActivationRuleGroup, UnitRuleGroup } from '../../rules/filters/support/CompositeRule';
import AnalyticUtil from '../../task/AnalyticUtil';
import { addTriggerResult, insertTriggerResult, queryTriggerResult } from '../../task/StrategyDataBase';
import { _, logger } from '../../utils';
import { DailyScrollTimeCycle, MonthScrollTimeCycle, SlideTimeCycle, StartEndLimit, WeekScrollTimeCycle } from '../period/ITimeCycle';
class EveryTriggerRule {

    constructor(taskFlow, ruleJson, triggerId) {
        this.targetEventList = [];
        this.targetEventKeyList = [];
        this.taskFlow = taskFlow;
        this.clientUserId = this.taskFlow.clientUserId;
        this.triggerId = triggerId;
        this.mEventFilters = new ActivationRuleGroup();
        this.mTriggerTimeCycle = this.createTriggerTimeCycle(ruleJson);
        this.relationProperties = [];
        this.disableEventList = [];
        this.mEventTriggerCaliberType = ruleJson.eventTriggerCaliberType;
        this.parseFilters(ruleJson);
    }

    isWithInPeriod() {
        if (this.mTriggerTimeCycle) {
            return this.mTriggerTimeCycle.isWithInPeriod();
        }
        return false;
    }

    parseFilters(ruleJson) {
        this.parseEventFilters(ruleJson);
    }

    parseEventFilters(json) {
        let events = json.events;
        if (!_.isArray(events)) return;
        for (let i = 0; i < events.length; i++) {
            let eventItem = events[i];
            if (!eventItem) continue;
            this.targetEventList.push(eventItem.eventName);
            this.targetEventKeyList.push(eventItem.key);
            let eventObj = createAnalyticsRule(eventItem, this);
            if (!eventObj) continue;
            let unitRuleGroup = new UnitRuleGroup();
            unitRuleGroup.addRule(new EQRule(_.buildEventNameRule(eventItem.eventName)));
            unitRuleGroup.addRule(parseCompound(eventItem.relation, eventItem.filts, this.taskFlow.zoneOffset));
            unitRuleGroup.addRule(eventObj);
            this.mEventFilters.addRule(unitRuleGroup);
        }
    }

    isTargetEvent(event) {
        return this.targetEventList.includes(event);
    }

    async triggerEventRules(facts) {
        if (!facts) return false;
        logger.info('TriggerID: ' + this.triggerId + '------start trigger rules------');
        let isTrigger = await this.mEventFilters.evaluate(facts);
        logger.info('TriggerID ' + this.triggerId + '------end trigger rules------result is ' + isTrigger);
        return isTrigger;
    }

    getTimeCycle() {
        return this.mTriggerTimeCycle;
    }

    createTriggerTimeCycle(ruleJson) {
        let timeCycle;
        const periodInfo = {
            periodStart: ruleJson.periodStart,
            periodEnd: ruleJson.periodEnd,
            zoneOffset: this.taskFlow.zoneOffset
        };
        let scrollInfo = {
            timeCycleNumber: 1
        };
        switch (ruleJson.periodTimeSymbol) {
            case 'TS01': {
                scrollInfo.timeCycleUnit = TimeCycleUnit.DAY;
                let dayStartTime = _.parseStartTime(ruleJson.dayStartTime);
                scrollInfo.startHour = dayStartTime.hour;
                scrollInfo.startMinute = dayStartTime.minute;
                return new DailyScrollTimeCycle(periodInfo, scrollInfo);
            }
            case 'TS02':
                timeCycle = new StartEndLimit(periodInfo);
                break;
            case 'TS03': {
                scrollInfo.timeCycleUnit = TimeCycleUnit.WEEK;
                scrollInfo.startNumber = ruleJson.startDay;
                let dayStartTime1 = _.parseStartTime(ruleJson.dayStartTime);
                scrollInfo.startHour = dayStartTime1.hour;
                scrollInfo.startMinute = dayStartTime1.minute;
                return new WeekScrollTimeCycle(periodInfo, scrollInfo);
            }
            case 'TS04':
                scrollInfo.timeCycleUnit = TimeCycleUnit.MONTH;
                scrollInfo.startNumber = ruleJson.startDay;
                return new MonthScrollTimeCycle(periodInfo, scrollInfo);
            default:
                break;
        }
        return timeCycle;
    }

}

class ContinueTriggerRule extends EveryTriggerRule {
    constructor(taskFlow, ruleJson, triggerId) {
        super(taskFlow, ruleJson, triggerId);
    }

    parseFilters(ruleJson) {
        super.parseFilters(ruleJson);
        this.parseTimeCycleHour(ruleJson);
        this.parseRelationProperties(ruleJson);
        this.parseDisableEvent(ruleJson);
    }

    parseTimeCycleHour(rule) {
        let windowGap = rule.windowGap;
        let timeUnit = _.getTimeCycleUnit(rule.windowGapTimeUnit);
        if (windowGap > 0 && timeUnit) {
            this.periodScrollInfo = {
                timeCycleNumber: windowGap,
                timeCycleUnit: timeUnit
            };
        }
    }

    parseRelationProperties(rule) {
        this.relationProperties = rule.relationProps;
        if (!_.isArray(this.relationProperties)) {
            this.relationProperties = [];
        }
    }

    parseDisableEvent(rule) {
        this.blackListGroup = new ActivationRuleGroup();
        let blackList = rule.blackList;
        if (!_.isArray(blackList)) return;
        for (let i = 0; i < blackList.length; i++) {
            let item = blackList[i];
            if (!item) continue;
            let eventName = item.eventName;
            this.disableEventList.push(eventName);
            let unitRuleGroup = new UnitRuleGroup();
            unitRuleGroup.addRule(new EQRule(_.buildEventNameRule(eventName)));
            unitRuleGroup.addRule(parseCompound(item.relation, item.filts, this.taskFlow.zoneOffset));
            this.blackListGroup.addRule(unitRuleGroup);
        }
    }

    isTargetEvent(event) {
        return super.isTargetEvent(event) || this.disableEventList.includes(event);
    }

    async triggerEventRules(facts) {
        let eventName = facts[Config.EVENT_NAME_KEY];
        if (this.disableEventList.includes(eventName)) {
            logger.info('BlackList Event:' + eventName + '------start trigger rules------');
            let isBlackTrigger = await this.blackListGroup.evaluate(facts);
            logger.info('BlackList Event:' + eventName + '------end trigger rules------result is ' + isBlackTrigger);
            if (isBlackTrigger) {
                await addTriggerResult({
                    appId: this.taskFlow.appId,
                    clientUserId: this.clientUserId,
                    taskId: this.taskFlow.taskId,
                    triggerId: this.triggerId,
                    id: _.generateUniqueId(),
                    key: eventName,
                    num: 1,
                    event: {},
                    eventTime: AnalyticUtil.getCurrentTimeStamp()
                });
            }
            return false;
        }
        return await super.triggerEventRules(facts);
    }

    getTimeCycle() {
        if (!this.periodScrollInfo) return this.mTriggerTimeCycle;
        let pair = this.mTriggerTimeCycle.getCurrentTimeCycle();
        let tInfo = {
            periodStartStamp: pair.start,
            periodEndStamp: pair.end
        };
        return new SlideTimeCycle(tInfo, this.periodScrollInfo);
    }

}

class EverySequenceTriggerRule extends EveryTriggerRule {

    constructor(taskFlow, ruleJson, triggerId) {
        super(taskFlow, ruleJson, triggerId);
    }

    parseFilters(ruleJson) {
        this.mEventRuleMaps = {};
        let events = ruleJson.events;
        if (!_.isArray(events)) return;
        for (let i = 0; i < events.length; i++) {
            let eventItem = events[i];
            if (!eventItem) continue;
            this.targetEventList.push(eventItem.eventName);
            this.parseSequenceFilters(eventItem);
            let unitRuleGroup = new UnitRuleGroup();
            unitRuleGroup.addRule(new EQRule(_.buildEventNameRule(eventItem.eventName)));
            unitRuleGroup.addRule(parseCompound(eventItem.relation, eventItem.filts, this.taskFlow.zoneOffset));
            this.mEventRuleMaps[eventItem.key] = unitRuleGroup;
        }
        this.parseTimeCycleHour(ruleJson);
        this.parseRelationProperties(ruleJson);
    }

    parseSequenceFilters(json) {
        let eventKey = json.key;
        if (!this.mSequenceEventInfoList) {
            this.mSequenceEventInfoList = [];
        }
        if (json.hasDone) {
            let sInfo = {};
            sInfo.eventName = json.eventName;
            sInfo.eventKey = eventKey;
            this.disableEventList = [];
            sInfo.disableEventList = this.disableEventList;
            let windowGap = json.windowGap;
            let timeUnit = _.getTimeCycleUnit(json.windowGapTimeUnit);
            sInfo.timeStampCycle = _.getTimeStampMillis(windowGap, timeUnit);
            this.mSequenceEventInfoList.push(sInfo);
        } else {
            if (this.disableEventList) {
                this.disableEventList.push(eventKey);
            }
        }
    }

    async triggerEventRules(facts) {
        if (!facts || !this.mEventRuleMaps || !this.mSequenceEventInfoList || this.mSequenceEventInfoList.length <= 0) return false;
        let eventKeyList = [];
        for (const key of Object.keys(this.mEventRuleMaps)) {
            let group = this.mEventRuleMaps[key];
            if (await group.evaluate(facts)) {
                eventKeyList.push(key);
            }
        }
        logger.info('Meet the conditions eventKey : ' + eventKeyList);
        if (eventKeyList.length <= 0) return false;
        let timePair = this.getTimeCycle().getCurrentTimeCycle();
        logger.info(' Start : ' + _.getFormatDataByLog(timePair.start) + ' End : ' + _.getFormatDataByLog(timePair.end));
        let events = await queryTriggerResult();
        let triggerList = events.filter(item => {
            return item.appId === this.taskFlow.appId && item.clientUserId === this.clientUserId && item.taskId === this.taskFlow.taskId && item.eventTime >= timePair.start && item.eventTime <= timePair.end;
        });
        let relationJson = this.getRelationJson(facts);
        let triggerSequenceMap = {};
        for (const event of triggerList) {
            if (await this.isRelationEq(relationJson, event.event)) {
                if (!triggerSequenceMap[event.triggerId]) {
                    triggerSequenceMap[event.triggerId] = [];
                }
                triggerSequenceMap[event.triggerId].push(event);
            }
        }
        let isTrigger = false;
        let maxTriggerId = -1;
        if (Object.keys(triggerSequenceMap).length > 0) {
            // 遍历triggerSequenceMap，寻找满足完整行为序列的触发记录
            for (const tId of Object.keys(triggerSequenceMap)) {
                maxTriggerId = Math.max(maxTriggerId, Number(tId));
                let eventList = triggerSequenceMap[tId];
                let currentSequenceEventInfo;
                if (this.mSequenceEventInfoList.length > eventList.length) {
                    currentSequenceEventInfo = this.mSequenceEventInfoList[eventList.length - 1];
                }
                if (!currentSequenceEventInfo) continue;
                if (_.findTargetList(currentSequenceEventInfo.disableEventList, eventKeyList)) {
                    //判断是否黑名单事件
                    logger.info('The event is in the blacklist, and the trigger is not allowed to be triggered');
                    events = events.filter(item => {
                        for (let i = 0; i < eventList.length; i++) {
                            if (eventList[i].id === item.id) {
                                return false;
                            }
                        }
                        return true;
                    });
                    // await insertTriggerResult(events);
                    continue;
                }
                if (eventKeyList.includes(currentSequenceEventInfo.eventKey)) {
                    let needNext = false;
                    let next = eventList.length;
                    if (next < this.mSequenceEventInfoList.length) {
                        let nextEventKey = this.mSequenceEventInfoList[next].eventKey;
                        needNext = eventKeyList.includes(nextEventKey);
                    }
                    logger.info('Whether the current behavior sequence requires stepping : ' + !needNext);
                    if (!needNext) {
                        let preTriggerTimestamp = 0;
                        if (eventList.length >= 2) {
                            preTriggerTimestamp = eventList[eventList.length - 2].eventTime;
                        }
                        if (preTriggerTimestamp !== 0 && currentSequenceEventInfo.timeStampCycle !== 0) {
                            if (AnalyticUtil.getCurrentTimeStamp() - preTriggerTimestamp > currentSequenceEventInfo.timeStampCycle) {
                                continue;
                            }
                        }
                        let stepTriggerResultInfo = eventList[eventList.length - 1];
                        events = events.filter(item => {
                            return stepTriggerResultInfo.id !== item.id;
                        });
                        stepTriggerResultInfo.eventTime = AnalyticUtil.getCurrentTimeStamp();
                        events.push(stepTriggerResultInfo);
                        continue;
                    }
                }
                if (this.mSequenceEventInfoList.length >= eventList.length + 1) {
                    //前进到下一步
                    currentSequenceEventInfo = this.mSequenceEventInfoList[eventList.length];
                    logger.info('Next behavior sequence step : ' + currentSequenceEventInfo.eventKey + '-' + currentSequenceEventInfo.eventName);
                    if (eventKeyList.includes(currentSequenceEventInfo.eventKey)) {
                        //包含目标事件
                        let preTriggerTimestamp = eventList[eventList.length - 1].eventTime;
                        if (preTriggerTimestamp !== 0 && currentSequenceEventInfo.timeStampCycle !== 0) {
                            if (AnalyticUtil.getCurrentTimeStamp() - preTriggerTimestamp > currentSequenceEventInfo.timeStampCycle) {
                                events = events.filter(item => {
                                    for (let i = 0; i < eventList.length; i++) {
                                        if (eventList[i].id === item.id) {
                                            return false;
                                        }
                                    }
                                    return true;
                                });
                                logger.info('Time window exceeded , delete..');
                                continue;
                            }
                        }
                        if (this.mSequenceEventInfoList.length - 1 === eventList.length) {
                            isTrigger = true;
                            logger.info('Complete the action sequence and close all windows');
                            break;
                        } else {
                            events.push({
                                appId: this.taskFlow.appId,
                                clientUserId: this.clientUserId,
                                taskId: this.taskFlow.taskId,
                                triggerId: Number(tId),
                                id: _.generateUniqueId(),
                                key: currentSequenceEventInfo.eventKey,
                                num: 1,
                                event: relationJson,
                                eventTime: AnalyticUtil.getCurrentTimeStamp()
                            });
                            logger.info('Save the current behavior sequence :' + currentSequenceEventInfo.eventKey + '-' + currentSequenceEventInfo.eventName + '-' + tId);
                        }
                    } else {
                        let isFindSequenceEvent = false;
                        this.mSequenceEventInfoList.forEach(item => {
                            if (eventKeyList.includes(item.eventKey)) {
                                isFindSequenceEvent = true;
                                return;
                            }
                        });
                        if (isFindSequenceEvent) {
                            //非严格行为序列
                            events = events.filter(item => {
                                for (let i = 0; i < eventList.length; i++) {
                                    if (eventList[i].id === item.id) {
                                        return false;
                                    }
                                }
                                return true;
                            });
                        }
                    }
                }
            }
        }
        if (isTrigger) {
            //触发 关闭所有窗口
            let deleteIds = [];
            for (const tId of Object.keys(triggerSequenceMap)) {
                let eList = triggerSequenceMap[tId];
                eList.forEach(item => {
                    deleteIds.push(item.id);
                });
            }
            events = events.filter(item => {
                return !deleteIds.includes(item.id);
            });
            await insertTriggerResult(events);
            return true;
        } else {
            let firstSequence = this.mSequenceEventInfoList[0];
            if (eventKeyList.includes(firstSequence.eventKey)) {
                //行为序列第一个 开窗
                events.push({
                    appId: this.taskFlow.appId,
                    clientUserId: this.clientUserId,
                    taskId: this.taskFlow.taskId,
                    triggerId: maxTriggerId + 1,
                    id: _.generateUniqueId(),
                    key: firstSequence.eventKey,
                    num: 1,
                    event: relationJson,
                    eventTime: AnalyticUtil.getCurrentTimeStamp()
                });
            }
        }
        await insertTriggerResult(events);
        return false;
    }

    parseTimeCycleHour(rule) {
        const { windowGap, windowGapTimeUnit } = rule;
        if (!windowGap || windowGap <= 0) return;
        const timeUnit = _.getTimeCycleUnit(windowGapTimeUnit);
        if (!timeUnit) return;
        this.periodScrollInfo = {
            timeCycleNumber: windowGap,
            timeCycleUnit: timeUnit
        };
    }

    parseRelationProperties(rule) {
        this.relationProperties = rule.relationProps;
        if (!_.isArray(this.relationProperties)) {
            this.relationProperties = [];
        }
    }

    getTimeCycle() {
        if (!this.periodScrollInfo) return this.mTriggerTimeCycle;
        let pair = this.mTriggerTimeCycle.getCurrentTimeCycle();
        let tInfo = {
            periodStartStamp: pair.start,
            periodEndStamp: pair.end
        };
        return new SlideTimeCycle(tInfo, this.periodScrollInfo);
    }

    getRelationJson(facts) {
        const json = {};
        for (const relationProperty of this.relationProperties) {
            if (!relationProperty || !relationProperty.columnName) continue;
            const { columnName } = relationProperty;
            const value = facts[columnName];
            if (value !== undefined && value !== null) {
                json[columnName] = value;
            }
        }
        return json;
    }

    async isRelationEq(relationJson, eventProperties) {
        if (this.relationProperties.length === 0) return true;
        if (this.relationProperties.length !== Object.keys(eventProperties).length) return false;
        let unitRuleGroup = new UnitRuleGroup();
        for (let i = 0; i < this.relationProperties.length; i++) {
            let relationProperty = this.relationProperties[i];
            if (!relationProperty) continue;
            let columnName = relationProperty.columnName;
            if (!columnName) continue;
            unitRuleGroup.addRule(new EQRule({
                calcuSymbol: 'C00',
                columnName: columnName,
                columnType: relationProperty.columnType,
                ftv: [
                    eventProperties[columnName]
                ]
            }));
        }
        return await unitRuleGroup.evaluate(relationJson);
    }
}

export {
    EveryTriggerRule,
    ContinueTriggerRule,
    EverySequenceTriggerRule
};
