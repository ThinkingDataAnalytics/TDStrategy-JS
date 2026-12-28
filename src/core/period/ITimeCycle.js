import { TimeCycleUnit } from '../../Config';
import AnalyticUtil from '../../task/AnalyticUtil';
import { _ } from '../../utils';
class AbstractTimeCycle {

    constructor(periodInfo, scrollInfo) {
        if (periodInfo) {
            if (periodInfo.periodStartStamp !== undefined && periodInfo.periodEndStamp !== undefined) {
                this.startTime = periodInfo.periodStartStamp;
                this.endTime = periodInfo.periodEndStamp;
            } else {
                this.startTime = _.convertToTimestamp(periodInfo.periodStart, periodInfo.zoneOffset);
                this.endTime = _.convertToTimestamp(periodInfo.periodEnd, periodInfo.zoneOffset);
            }
        }
        if (isNaN(this.startTime) || isNaN(this.endTime)) {
            this.startTime = AnalyticUtil.getCurrentTimeStamp();
            this.endTime = AnalyticUtil.getCurrentTimeStamp();
        }
        this.scrollInfo = scrollInfo;

        this.checkScrollInfo();
    }

    checkScrollInfo() {

    }

    isWithInPeriod() {
        const currentTime = AnalyticUtil.getCurrentTimeStamp();
        return currentTime >= this.startTime && currentTime <= this.endTime;
    }

}

class StartEndLimit extends AbstractTimeCycle {

    constructor(periodInfo) {
        super(periodInfo, undefined);
    }

    getCurrentTimeCycle() {
        return {
            start: this.startTime,
            end: this.endTime
        };

    }

}

class DailyScrollTimeCycle extends AbstractTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    checkScrollInfo() {
        if (this.scrollInfo) {
            if (this.scrollInfo.timeCycleNumber === undefined || this.scrollInfo.timeCycleNumber < 1) {
                this.scrollInfo.timeCycleNumber = 1;
            }
            if (this.scrollInfo.startHour === undefined || this.scrollInfo.startHour < 0 || this.scrollInfo.startHour > 24) {
                this.scrollInfo.startHour = 0;
            }
            if (this.scrollInfo.startMinute === undefined || this.scrollInfo.startMinute < 0 || this.scrollInfo.startMinute > 60) {
                this.scrollInfo.startMinute = 0;
            }
        } else {
            this.scrollInfo = {
                timeCycleNumber: 1,
                timeCycleUnit: TimeCycleUnit.DAY,
                startHour: 0,
                startMinute: 0
            };
        }
    }

    getCurrentTimeCycle() {
        let startTimeStamp = this.getStartOfTimestamp() + this.getStartDay() * 24 * 3600 * 1000 + this.scrollInfo.startHour * 3600 * 1000 + this.scrollInfo.startMinute * 60 * 1000;
        let endTimeStamp = this.getNextCycleTimeStamp(startTimeStamp);
        let currentTimeStamp = AnalyticUtil.getCurrentTimeStamp();
        if (currentTimeStamp < startTimeStamp) {
            if (this.startTime <= startTimeStamp) {
                return {
                    start: this.startTime,
                    end: startTimeStamp
                };
            } else {
                //还未到任务开始时间
                return {
                    start: 0,
                    end: 0
                };
            }
        }
        let isInCycle = currentTimeStamp <= endTimeStamp;
        while (!isInCycle) {
            startTimeStamp = endTimeStamp;
            endTimeStamp = this.getNextCycleTimeStamp(startTimeStamp);
            isInCycle = currentTimeStamp <= endTimeStamp;
        }
        if (startTimeStamp < this.startTime) {
            startTimeStamp = this.startTime;
        }
        if (endTimeStamp > this.endTime) {
            endTimeStamp = this.endTime;
        }
        return {
            start: startTimeStamp,
            end: endTimeStamp
        };
    }

    getStartOfTimestamp() {
        const now = new Date(this.startTime);
        now.setHours(0, 0, 0, 0);
        return now.getTime();
    }

    getStartDay() {
        return 0;
    }

    getNextCycleTimeStamp(start) {
        return start + this.scrollInfo.timeCycleNumber * 24 * 3600 * 1000;
    }

}

class WeekScrollTimeCycle extends DailyScrollTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    checkScrollInfo() {
        if (this.scrollInfo) {
            if (this.scrollInfo.timeCycleNumber === undefined || this.scrollInfo.timeCycleNumber < 1) {
                this.scrollInfo.timeCycleNumber = 1;
            }
            if (this.scrollInfo.startHour === undefined || this.scrollInfo.startHour < 0 || this.scrollInfo.startHour > 24) {
                this.scrollInfo.startHour = 0;
            }
            if (this.scrollInfo.startMinute === undefined || this.scrollInfo.startMinute < 0 || this.scrollInfo.startMinute > 60) {
                this.scrollInfo.startMinute = 0;
            }
            if (this.scrollInfo.startNumber === undefined || this.scrollInfo.startNumber < 1 || this.scrollInfo.startNumber > 7) {
                this.scrollInfo.startNumber = 0;
            }
        } else {
            this.scrollInfo = {
                timeCycleNumber: 1,
                timeCycleUnit: TimeCycleUnit.WEEK,
                startHour: 0,
                startMinute: 0,
                startNumber: 0
            };
        }
    }

    getStartOfTimestamp() {
        const now = new Date(this.startTime);
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        return startOfWeek.getTime();
    }

    getStartDay() {
        return this.scrollInfo.startNumber;
    }

    getNextCycleTimeStamp(start) {
        return start + this.scrollInfo.timeCycleNumber * 7 * 24 * 3600 * 1000;
    }
}

class MonthScrollTimeCycle extends DailyScrollTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    checkScrollInfo() {
        if (this.scrollInfo) {
            if (this.scrollInfo.timeCycleNumber === undefined || this.scrollInfo.timeCycleNumber < 1) {
                this.scrollInfo.timeCycleNumber = 1;
            }
            if (this.scrollInfo.startHour === undefined || this.scrollInfo.startHour < 0 || this.scrollInfo.startHour > 24) {
                this.scrollInfo.startHour = 0;
            }
            if (this.scrollInfo.startMinute === undefined || this.scrollInfo.startMinute < 0 || this.scrollInfo.startMinute > 60) {
                this.scrollInfo.startMinute = 0;
            }
            if (this.scrollInfo.startNumber === undefined || this.scrollInfo.startNumber < 1 || this.scrollInfo.startNumber > 28) {
                this.scrollInfo.startNumber = 1;
            }
        } else {
            this.scrollInfo = {
                timeCycleNumber: 1,
                timeCycleUnit: TimeCycleUnit.MONTH,
                startHour: 0,
                startMinute: 0,
                startNumber: 1
            };
        }
    }

    getStartOfTimestamp() {
        const now = new Date(this.startTime);
        const year = now.getFullYear();
        const month = now.getMonth();
        const startOfMonth = new Date(year, month, 1);
        startOfMonth.setHours(0, 0, 0, 0);
        return startOfMonth.getTime();
    }

    getStartDay() {
        return this.scrollInfo.startNumber - 1;
    }

    getNextCycleTimeStamp(start) {
        let startDate = new Date(start);
        startDate.setMonth(startDate.getMonth() + this.scrollInfo.timeCycleNumber);
        return startDate.getTime();
    }

}

class HourScrollTimeCycle extends AbstractTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    checkScrollInfo() {
        if (this.scrollInfo) {
            if (this.scrollInfo.timeCycleNumber === undefined || this.scrollInfo.timeCycleNumber < 1) {
                this.scrollInfo.timeCycleNumber = 1;
            }
        } else {
            this.scrollInfo = {
                timeCycleNumber: 1,
                timeCycleUnit: TimeCycleUnit.HOUR
            };
        }
    }

    getCurrentTimeCycle() {
        let startTimeStamp = this.getStartOfTimestamp();
        let endTimeStamp = startTimeStamp + this.getCycleTimeStamp();
        let currentTimeStamp = AnalyticUtil.getCurrentTimeStamp();
        if (currentTimeStamp < startTimeStamp) {
            if (this.startTime <= startTimeStamp) {
                return {
                    start: this.startTime,
                    end: startTimeStamp
                };
            }
            return {
                start: 0,
                end: 0
            };
        }
        let isInCycle = currentTimeStamp <= endTimeStamp;
        while (!isInCycle) {
            startTimeStamp = endTimeStamp;
            endTimeStamp = startTimeStamp + this.getCycleTimeStamp();
            isInCycle = currentTimeStamp <= endTimeStamp;
        }
        if (startTimeStamp < this.startTime) {
            startTimeStamp = this.startTime;
        }
        if (endTimeStamp > this.endTime) {
            endTimeStamp = this.endTime;
        }
        return {
            start: startTimeStamp,
            end: endTimeStamp
        };
    }

    getStartOfTimestamp() {
        const now = new Date(this.startTime);
        now.setMinutes(0, 0, 0);
        return now.getTime();
    }

    getCycleTimeStamp() {
        if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.HOUR) {
            return this.scrollInfo.timeCycleNumber * 60 * 60 * 1000;
        }
        return 0;
    }

}

class MinuteScrollTimeCycle extends AbstractTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    checkScrollInfo() {
        if (this.scrollInfo) {
            if (this.scrollInfo.timeCycleNumber === undefined || this.scrollInfo.timeCycleNumber < 1) {
                this.scrollInfo.timeCycleNumber = 1;
            }
        } else {
            this.scrollInfo = {
                timeCycleNumber: 1,
                timeCycleUnit: TimeCycleUnit.MINUTE
            };
        }
    }

    getCurrentTimeCycle() {
        let startTimeStamp = this.getStartOfTimestamp();
        let endTimeStamp = startTimeStamp + this.getCycleTimeStamp();
        let currentTimeStamp = AnalyticUtil.getCurrentTimeStamp();
        if (currentTimeStamp < startTimeStamp) {
            if (this.startTime <= startTimeStamp) {
                return {
                    start: this.startTime,
                    end: startTimeStamp
                };
            }
            return {
                start: 0,
                end: 0
            };
        }
        let isInCycle = currentTimeStamp <= endTimeStamp;
        while (!isInCycle) {
            startTimeStamp = endTimeStamp;
            endTimeStamp = startTimeStamp + this.getCycleTimeStamp();
            isInCycle = currentTimeStamp <= endTimeStamp;
        }
        if (startTimeStamp < this.startTime) {
            startTimeStamp = this.startTime;
        }
        if (endTimeStamp > this.endTime) {
            endTimeStamp = this.endTime;
        }
        return {
            start: startTimeStamp,
            end: endTimeStamp
        };
    }

    getStartOfTimestamp() {
        const now = new Date(this.startTime);
        now.setSeconds(0, 0);
        return now.getTime();
    }

    getCycleTimeStamp() {
        if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.MINUTE) {
            return this.scrollInfo.timeCycleNumber * 60 * 1000;
        }
        return 0;
    }

}

class AbstractFatigueTimeCycle extends AbstractTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    isWithInPeriod() {
        return true;
    }

    getCurrentTimeCycle() {
        let end = this.getStartOfTimestamp() + this.getOffsetTimeStamp();
        let start = end - this.getCycleTimeStamp();
        return {
            start: start,
            end: end
        };
    }

}

class FatigueHourTimeCycle extends AbstractFatigueTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    getStartOfTimestamp() {
        const now = new Date(AnalyticUtil.getCurrentTimeStamp());
        now.setMinutes(0, 0, 0);
        return now.getTime();
    }

    getOffsetTimeStamp() {
        return 60 * 60 * 1000;
    }

    getCycleTimeStamp() {
        if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.HOUR) {
            return this.scrollInfo.timeCycleNumber * 60 * 60 * 1000;
        }
        return 0;
    }

}

class FatigueMinuteTimeCycle extends AbstractFatigueTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    getStartOfTimestamp() {
        const now = new Date(AnalyticUtil.getCurrentTimeStamp());
        now.setSeconds(0, 0);
        return now.getTime();
    }

    getOffsetTimeStamp() {
        return 60 * 1000;
    }

    getCycleTimeStamp() {
        if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.MINUTE) {
            return this.scrollInfo.timeCycleNumber * 60 * 1000;
        }
        return 0;
    }

}

class SlideTimeCycle extends AbstractTimeCycle {

    constructor(periodInfo, sInfo) {
        super(periodInfo, sInfo);
    }

    getCurrentTimeCycle() {
        let currentTimeStamp = AnalyticUtil.getCurrentTimeStamp();
        let minutes = this.getMinutes();
        if (!minutes) {
            return {
                start: this.startTime,
                end: this.endTime
            };
        }
        let beforeTimestamp = currentTimeStamp - minutes * 60 * 1000;
        if (beforeTimestamp < this.startTime) {
            beforeTimestamp = this.startTime;
        }
        if (currentTimeStamp > this.endTime) {
            currentTimeStamp = this.endTime;
        }
        return {
            start: beforeTimestamp,
            end: currentTimeStamp
        };

    }

    getMinutes() {
        if (!this.scrollInfo) return 0;
        if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.WEEK) {
            return this.scrollInfo.timeCycleNumber * 7 * 24 * 60;
        } else if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.DAY) {
            return this.scrollInfo.timeCycleNumber * 24 * 60;
        } else if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.HOUR) {
            return this.scrollInfo.timeCycleNumber * 60;
        } else if (this.scrollInfo.timeCycleUnit === TimeCycleUnit.MINUTE) {
            return this.scrollInfo.timeCycleNumber;
        }
        return 0;
    }

}

class ClientStartTimeCycle extends AbstractTimeCycle {

    constructor(periodInfo) {
        super(periodInfo, undefined);
    }

    getCurrentTimeCycle() {
        return {
            start: ClientStartTimeCycle.clientStartTime,
            end: this.endTime
        };
    }
}

export {
    StartEndLimit,
    DailyScrollTimeCycle,
    WeekScrollTimeCycle,
    MonthScrollTimeCycle,
    HourScrollTimeCycle,
    MinuteScrollTimeCycle,
    FatigueHourTimeCycle,
    FatigueMinuteTimeCycle,
    SlideTimeCycle,
    ClientStartTimeCycle
};
