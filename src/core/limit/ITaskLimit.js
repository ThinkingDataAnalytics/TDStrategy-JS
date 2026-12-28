import { TimeCycleUnit } from '../../Config';
import AnalyticUtil from '../../task/AnalyticUtil';
import { addFrequencyLimit, addTouchLimit, getFrequencyLimitCount, getTouchLimitCount } from '../../task/StrategyDataBase';
import { _, logger } from '../../utils';
import { ClientStartTimeCycle, DailyScrollTimeCycle, FatigueHourTimeCycle, FatigueMinuteTimeCycle, HourScrollTimeCycle, MinuteScrollTimeCycle, MonthScrollTimeCycle, SlideTimeCycle, StartEndLimit, WeekScrollTimeCycle } from '../period/ITimeCycle';


class AbstractTaskLimit {

    constructor(taskFlow) {
        this.taskFlow = taskFlow;
        this.mLimits = [];
        this.mClientUserId = taskFlow.clientUserId;
        this.enableLimit = false;
        this.parseLimitInfo(taskFlow.taskJson);
    }

    parseLimitInfo(_json) {

    }

    async isLimit() {
        if (!this.enableLimit) return false;
        let limit = false;
        for (let i = 0; i < this.mLimits.length; i++) {
            let item = this.mLimits[i];
            let timeCycle = item.first;
            if (!timeCycle.isWithInPeriod()) continue;
            let pair = timeCycle.getCurrentTimeCycle();
            let count = await this.getLimitCount(pair.start, pair.end);
            count = count + 1;
            logger.info('Current Count: ' + count + ' Target Count: ' + item.second);
            limit = count > item.second;
            if (limit) break;
        }
        return limit;
    }

    async getLimitCount(_start, _end) {
        return 0;
    }



}
class FrequencyLimit extends AbstractTaskLimit {
    constructor(taskFlow) {
        super(taskFlow);
    }

    parseLimitInfo(json) {
        let frequencyLimitStr = json.frequencyLimits;
        if (!frequencyLimitStr) return;
        let frequencyLimitJson = JSON.parse(frequencyLimitStr);
        if (!_.isObject(frequencyLimitJson)) return;
        this.enableLimit = frequencyLimitJson.enableFrequencyLimits;
        if (!this.enableLimit) return;
        let ruleList = frequencyLimitJson.ruleList;
        if (_.isArray(ruleList) && ruleList.length > 0) {
            let limitRule = ruleList[0];
            if (!limitRule) return;
            let maxTimes = limitRule.maxTimes ? limitRule.maxTimes : 0;
            let timeCycle = this.createFrequencyLimitCycle(limitRule);
            if (!timeCycle || maxTimes <= 0) return;
            this.mLimits.push({
                first: timeCycle,
                second: maxTimes
            });
        }
    }

    async getLimitCount(start, end) {
        logger.info('Frequency Limit UserID: ' + this.mClientUserId + ' Start : ' + _.getFormatDataByLog(start) + ' End : ' + _.getFormatDataByLog(end));
        return await getFrequencyLimitCount({
            appId: this.taskFlow.appId,
            clientUserId: this.mClientUserId,
            taskId: this.taskFlow.taskId,
            start: start,
            end: end
        });
    }

    async addLimitCount() {
        if (this.enableLimit && this.mLimits.length > 0) {
            await addFrequencyLimit({
                appId: this.taskFlow.appId,
                clientUserId: this.mClientUserId,
                taskId: this.taskFlow.taskId,
                triggerTime: AnalyticUtil.getCurrentTimeStamp()
            });
        }
    }

    createFrequencyLimitCycle(limitRule) {
        let timeCycle;
        let ruleType = limitRule.ruleType;
        let pair = this.taskFlow.taskTimeCycle.getCurrentTimeCycle();
        let tInfo = {
            periodStartStamp: pair.start,
            periodEndStamp: pair.end
        };
        switch (ruleType) {
            case 'TASK':
                timeCycle = new StartEndLimit(tInfo);
                break;
            case 'TIME_CYCLE':
                timeCycle = new SlideTimeCycle(tInfo, {
                    timeCycleNumber: limitRule.timeCycleNumber,
                    timeCycleUnit: _.getTimeCycleUnit(limitRule.timeCycleUnit)
                });
                break;
            case 'CLIENT_START':
                timeCycle = new ClientStartTimeCycle(tInfo);
                break;
            case 'TIME_CYCLE_ROLL': {
                let scrollInfo = {
                    timeCycleNumber: limitRule.timeCycleNumber,
                    timeCycleUnit: _.getTimeCycleUnit(limitRule.timeCycleUnit)
                };
                let timeCycleDef = limitRule.timeCycleDef;
                if (timeCycleDef) {
                    scrollInfo.startNumber = timeCycleDef.startDay;
                    let dayStartTime = _.parseStartTime(timeCycleDef.startTime);
                    scrollInfo.startHour = dayStartTime.hour;
                    scrollInfo.startMinute = dayStartTime.minute;
                }
                if (scrollInfo.timeCycleUnit === TimeCycleUnit.DAY) {
                    timeCycle = new DailyScrollTimeCycle(tInfo, scrollInfo);
                } else if (scrollInfo.timeCycleUnit === TimeCycleUnit.WEEK) {
                    timeCycle = new WeekScrollTimeCycle(tInfo, scrollInfo);
                } else if (scrollInfo.timeCycleUnit === TimeCycleUnit.MONTH) {
                    timeCycle = new MonthScrollTimeCycle(tInfo, scrollInfo);
                } else if (scrollInfo.timeCycleUnit === TimeCycleUnit.HOUR) {
                    timeCycle = new HourScrollTimeCycle(tInfo, scrollInfo);
                } else if (scrollInfo.timeCycleUnit === TimeCycleUnit.MINUTE) {
                    timeCycle = new MinuteScrollTimeCycle(tInfo, scrollInfo);
                }
                break;
            }
        }
        return timeCycle;
    }

}

class UserFatigueControl extends AbstractTaskLimit {

    constructor(taskFlow) {
        super(taskFlow);
    }

    parseLimitInfo(json) {
        this.enableLimit = json.enableChannelTouchLimits;
        if (!this.enableLimit) return;
        let ruleDefStr = json.channelTouchLimitsRuleDef;
        if (!ruleDefStr) return;
        let touchLists = JSON.parse(ruleDefStr);
        if (!_.isArray(touchLists)) return;
        let pair = this.taskFlow.taskTimeCycle.getCurrentTimeCycle();
        let tInfo = {
            periodStartStamp: pair.start,
            periodEndStamp: pair.end
        };
        for (let i = 0; i < touchLists.length; i++) {
            let item = touchLists[i];
            if (!item) continue;
            let maxTimes = item.maxTimes ? item.maxTimes : 0;
            if (maxTimes <= 0) continue;
            let timeCycleUnit = _.getTimeCycleUnit(item.timeCycleUnit);
            let timeCycle;
            let scrollInfo = {
                timeCycleNumber: item.timeCycleNumber,
                timeCycleUnit: timeCycleUnit
            };
            if (timeCycleUnit === TimeCycleUnit.HOUR) {
                timeCycle = new FatigueHourTimeCycle(tInfo, scrollInfo);
            } else if (timeCycleUnit === TimeCycleUnit.MINUTE) {
                timeCycle = new FatigueMinuteTimeCycle(tInfo, scrollInfo);
            } else {
                timeCycle = new SlideTimeCycle(tInfo, scrollInfo);
            }
            this.mLimits.push({
                first: timeCycle,
                second: maxTimes
            });
        }
    }

    async getLimitCount(start, end) {
        logger.info('Touch Limit PushID: : ' + this.taskFlow.triggerRecord.pushId + ' Start : ' + _.getFormatDataByLog(start) + ' End : ' + _.getFormatDataByLog(end));
        return await getTouchLimitCount({
            appId: this.taskFlow.appId,
            pushId: this.taskFlow.triggerRecord.pushId,
            channelId: this.taskFlow.channelId,
            start: start,
            end: end
        });
    }

    async addLimitCount() {
        await addTouchLimit({
            appId: this.taskFlow.appId,
            pushId: this.taskFlow.triggerRecord.pushId,
            channelId: this.taskFlow.channelId,
            triggerTime: AnalyticUtil.getCurrentTimeStamp()
        });
    }

}

export {
    FrequencyLimit,
    UserFatigueControl
};
