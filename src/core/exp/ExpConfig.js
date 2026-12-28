import AnalyticUtil, { RACE_SKIP_PUSH, WITHOUT_SPLIT_FLOW_ID } from '../../task/AnalyticUtil';
import { _, logger } from '../../utils';
export default class ExpConfig {

    constructor(taskJson, zoneOffset) {
        let expConfigJson = taskJson.expConfig;
        if (!expConfigJson) return;
        this.enableExp = expConfigJson.enableExp;
        if (!this.enableExp) return;
        this.expSampleOut = expConfigJson.expSampleOut;
        this.expEntityIdExist = expConfigJson.expEntityIdExist;
        this.expType = expConfigJson.expType;
        this.expReleasePushStarted = expConfigJson.expReleasePushStarted;
        this.expStartTimeStamp = _.convertToTimestamp1(expConfigJson.expStartDate, zoneOffset);
        this.expEndTimeStamp = _.convertToTimestamp1(expConfigJson.expEndDate, zoneOffset);
        if (isNaN(this.expStartTimeStamp) || isNaN(this.expEndTimeStamp)) {
            this.enableExp = false;
            return;
        }
        let groupContentList = taskJson.groupContentList;
        if (_.isArray(groupContentList) && groupContentList.length > 0) {
            let groupContent = groupContentList[0];
            if (groupContent) {
                this.expGroupId = groupContent.expGroupId;
                this.isPush = groupContent.isPush;
            }
        }
    }

    isGapExp() {
        return !this.enableExp || this.expReleasePushStarted;
    }

    isExpGroupIdExist(record) {
        let isNotExits = !this.expGroupId && !this.expEntityIdExist;
        if (isNotExits) {
            //分流主体不存在时丢弃用户
            record.status = WITHOUT_SPLIT_FLOW_ID;
            AnalyticUtil.trackTriggerEvent(record);
        }
        return isNotExits;
    }

    isExpSampleOut() {
        if (this.isGapExp()) return false;
        return this.expSampleOut;
    }

    isSkipPush() {
        if (this.isGapExp()) return false;
        return !this.isPush;
    }

    isExpRelease(record) {
        record.expGroupId = this.expGroupId;
        if (this.isGapExp()) return true;
        if (this.isExpGroupIdExist(record)) return false;
        let currentTimeStamp = AnalyticUtil.getCurrentTimeStamp();
        if (this.expType === 1) {
            return currentTimeStamp >= this.expStartTimeStamp && currentTimeStamp <= this.expEndTimeStamp;
        } else if (this.expType === 2) {
            if (currentTimeStamp < this.expStartTimeStamp) {
                logger.info('Exp type: ' + this.expType + ' is less than start time');
                return false;
            }
            if (currentTimeStamp > this.expEndTimeStamp) {
                record.status = RACE_SKIP_PUSH;
                AnalyticUtil.trackTriggerEvent(record);
                return false;
            }
            return true;
        }
        return false;
    }

}
