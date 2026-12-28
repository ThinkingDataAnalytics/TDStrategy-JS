import AnalyticUtil from '../../../task/AnalyticUtil';
import { insertTriggerResult, queryTriggerResult } from '../../../task/StrategyDataBase';
import { _, logger } from '../../../utils';
import { EQRule } from '../condition/ConditionRule';
import { UnitRuleGroup } from '../support/CompositeRule';

class EventCountRule {

    constructor(ruleJson, triggerRule) {
        this.key = ruleJson.key;
        this.num = ruleJson.num;
        this.eventName = ruleJson.eventName;
        this.triggerRule = triggerRule;
    }

    async evaluate(facts) {
        let timeCycle = this.triggerRule.getTimeCycle();
        if (!timeCycle) return false;
        let pair = timeCycle.getCurrentTimeCycle();
        logger.info('EventName: ' + this.eventName + ' Start : ' + _.getFormatDataByLog(pair.start) + ' End : ' + _.getFormatDataByLog(pair.end));
        const { appId, taskId } = this.triggerRule.taskFlow;
        const { clientUserId, triggerId } = this.triggerRule;
        const isCurrentRule = item => item.appId === appId && item.clientUserId === clientUserId
            && item.taskId === taskId && item.triggerId === triggerId;
        let events = await queryTriggerResult();
        let lists = events.filter(item => isCurrentRule(item)
            && item.eventTime >= pair.start && item.eventTime <= pair.end);
        let relationProperties = this.getRelationProperties(facts);
        let countPairs = await this.getEventCount(lists, relationProperties);
        let result = this.getPropertyCount(facts);
        if (Number.isNaN(result)) return false;
        let count = countPairs.count;
        if (this.triggerRule.isWithInPeriod()) {
            count = count + result;
        }
        logger.info('EventName: ' + this.eventName + this.getQuota() + ' Trigger Count: ' + count + ' Target Count: ' + this.num);
        let isTrigger = false;
        if (this.isMeetCondition(count, this.num)) {
            isTrigger = true;
            const resetEventKeys = this.triggerRule.mEventTriggerCaliberType === 0;
            events = events.filter(item => {
                if (!isCurrentRule(item)) return true;
                return !countPairs.ids.includes(item.id)
                    && (!resetEventKeys || !this.triggerRule.targetEventKeyList.includes(item.key));
            });
        } else {
            events.push({
                appId,
                clientUserId,
                taskId,
                triggerId,
                id: _.generateUniqueId(),
                key: this.key,
                num: result,
                event: relationProperties,
                eventTime: AnalyticUtil.getCurrentTimeStamp()
            });
        }
        await insertTriggerResult(events);
        return isTrigger;
    }

    getQuota() {
        return '';
    }


    getPropertyCount(_facts) {
        return 1;
    }

    isMeetCondition(count, num) {
        return count >= num;
    }

    async getEventCount(lists, relationJson) {
        let ids = [];
        let count = 0;
        for (let i = lists.length - 1; i >= 0; i--) {
            let info = lists[i];
            if (info.key === this.key && await this.isRelationEq(relationJson, info.event)) {
                count = count + info.num;
                ids.push(info.id);
            } else {
                if (this.triggerRule.disableEventList.includes(info.key)) {
                    break;
                }
            }
        }
        return {
            count: count,
            ids: ids
        };
    }

    async isRelationEq(relationJson, relationProperties) {
        if (this.triggerRule.relationProperties.length === 0) return true;
        if (this.triggerRule.relationProperties.length !== Object.keys(relationProperties).length) {
            logger.info('TriggerID: ' + this.triggerRule.triggerId + 'relation properties length is not equal');
            return false;
        }
        let unitRuleGroup = new UnitRuleGroup();
        for (let i = 0; i < this.triggerRule.relationProperties.length; i++) {
            let relationProperty = this.triggerRule.relationProperties[i];
            if (!relationProperty) continue;
            let columnName = relationProperty.columnName;
            if (!columnName) continue;
            unitRuleGroup.addRule(new EQRule({
                calcuSymbol: 'C00',
                columnName: columnName,
                columnType: relationProperty.columnType,
                ftv: [
                    relationProperties[columnName]
                ]
            }));
        }
        logger.info('TriggerID: ' + this.triggerRule.triggerId + '------start relation properties------');
        let isRelation = await unitRuleGroup.evaluate(relationJson);
        logger.info('TriggerID: ' + this.triggerRule.triggerId + '------end relation properties------result is ' + isRelation);
        return isRelation;
    }


    getRelationProperties(facts) {
        let json = {};
        for (let i = 0; i < this.triggerRule.relationProperties.length; i++) {
            let relationProperty = this.triggerRule.relationProperties[i];
            if (!relationProperty) continue;
            let obj = facts[relationProperty.columnName];
            if (!obj) continue;
            json[relationProperty.columnName] = obj;
        }
        return json;
    }

}

class PropertySumCountRule extends EventCountRule {

    constructor(ruleJson, triggerRule, quota, uceCalSymbol) {
        super(ruleJson, triggerRule);
        this.mQuota = quota;
        this.mUceCalSymbol = uceCalSymbol;
    }

    getQuota() {
        return ' ' + this.mQuota + '-' + this.mUceCalSymbol;
    }

    getPropertyCount(facts) {
        if (!this.mQuota) return Number.NaN;
        let quota = '';
        if (this.mQuota.includes('.')) {
            let splits = this.mQuota.split('.');
            if (splits.length === 2) {
                let obj = facts[splits[0]];
                quota = splits[1];
                if (_.isObject(obj)) {
                    let v1 = obj[quota];
                    if (_.isNumber(v1)) {
                        return v1;
                    } else if (_.isString(v1)) {
                        return Number(v1);
                    }
                } else if (_.isArray(obj)) {
                    let sum = 0;
                    for (let i = 0; i < obj.length; i++) {
                        let objItem = obj[i];
                        if (_.isObject(objItem)) {
                            let v2 = objItem[quota];
                            if (_.isNumber(v2)) {
                                sum = sum + v2;
                            } else if (_.isString(v2)) {
                                sum = sum + Number(v2);
                            }
                        }
                    }
                    return sum;
                }
            }
        } else {
            quota = this.mQuota;
            let quotaObj = facts[quota];
            if (_.isNumber(quotaObj)) {
                return quotaObj;
            } else if (_.isString(quotaObj)) {
                return Number(quotaObj);
            }
        }
        return Number.NaN;
    }

    isMeetCondition(count, num) {
        switch (this.mUceCalSymbol) {
            case 'C03':
                return count > num;
            case 'C030':
                return count >= num;
            case 'C02':
                return count < num;
            case 'C020':
                return count <= num;
        }
    }

}

export var createAnalyticsRule = function (analyticItem, triggerRule) {
    let taPropQuota = analyticItem.taPropQuota;
    if (!taPropQuota) return undefined;
    switch (taPropQuota.analysis) {
        case 'A200':
            return new EventCountRule(analyticItem, triggerRule);
        case 'A103':
            return new PropertySumCountRule(analyticItem, triggerRule, taPropQuota.quota, analyticItem.uceCalcuSymbol);
        default:
            return undefined;
    }
};
