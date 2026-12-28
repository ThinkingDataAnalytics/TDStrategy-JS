import AnalyticUtil, {
    EXP_SKIP_PUSH,
    FAIL,
    FATIGUE_CONTROL,
    FREQUENCY_CONTROL,
    IN_APP_MESSAGE_BUTTON_1_CLICKED,
    IN_APP_MESSAGE_BUTTON_2_CLICKED,
    IN_APP_MESSAGE_SHOWN,
    SAMPLE,
    SUCCESS
} from '../task/AnalyticUtil';
import { _, logger } from '../utils';
import TargetAudience from './audience/TargetAudience';
import ExpConfig from './exp/ExpConfig';
import { FrequencyLimit, UserFatigueControl } from './limit/ITaskLimit';
import { StartEndLimit } from './period/ITimeCycle';
import PushResult from './result/PushResult';
import { CompleteA, CompleteAInCompleteB } from './trigger/TriggerTask';
export default class TaskFlow {
    constructor(appId, clientUserId, taskJson) {
        this.appId = appId;
        this.clientUserId = clientUserId;
        this.taskJson = taskJson;
        this.parseTaskInfo();
        this.parseTriggerRule();
        this.parseExpConfig();
        this.parseTargetAudience();
        this.parseTaskLimit();
        this.parseContentList();
    }

    parseTaskInfo() {
        this.taskId = this.taskJson.taskId;
        this.projectId = this.taskJson.projectId;
        this.zoneOffset = this.taskJson.tzOffset;
        this.taskVersion = this.taskJson.currentVersion;
        this.channelId = this.taskJson.channelId;
        this.channelMsgType = this.taskJson.channelMsgType;
        this.taskMode = this.taskJson.pushMode;
        this.eventTimeout = this.taskJson.eventTimeout ? this.taskJson.eventTimeout : 5000;
        this.taskTimeCycle = new StartEndLimit({
            periodStart: this.taskJson.startDate,
            periodEnd: this.taskJson.endDate,
            zoneOffset: this.zoneOffset
        });
    }

    parseTriggerRule() {
        if (!this.taskJson.triggerRule) return;
        var ruleArray = JSON.parse(this.taskJson.triggerRule);
        if (!_.isArray(ruleArray)) return;
        let triggerType = this.taskJson.triggerType;
        if (triggerType === 3) {
            //完成A
            this.completeTask = new CompleteA(this, ruleArray);
        } else if (triggerType === 5) {
            //完成A未完成B
            this.completeTask = new CompleteAInCompleteB(this, ruleArray, this.taskJson.pushType, this.taskJson.endDate);
        }
    }

    parseExpConfig() {
        this.mExpConfig = new ExpConfig(this.taskJson, this.zoneOffset);
    }

    parseTargetAudience() {
        let clientQpStr = this.taskJson.clientQp;
        let clientQpJson;
        if (clientQpStr) {
            clientQpJson = JSON.parse(clientQpStr);
        }
        if (!_.isObject(clientQpJson)) {
            clientQpJson = {};
        }
        this.mTargetAudience = new TargetAudience(this, this.taskJson.isTargetUser, clientQpJson, this.taskJson.pushId);
    }

    parseTaskLimit() {
        this.mTaskFrequencyLimit = new FrequencyLimit(this);
        this.mTaskTouchLimit = new UserFatigueControl(this);
    }

    parseContentList() {
        this.mPushResult = new PushResult(this);
    }

    startClientRecord(identity) {
        this.triggerRecord = {
            appId: this.appId,
            clientUserId: this.clientUserId,
            taskId: this.taskId,
            isTestTask: this.isTestTask(),
            identity
        };
    }

    isTargetEvent(eventName) {
        if (AnalyticUtil.isWhiteEvent(eventName)) return true;
        let isTargetEvent = this.completeTask  && this.completeTask.isTargetEvent(eventName);
        if (isTargetEvent) {
            logger.info('Task (' + this.taskId + ') contains target event');
        }
        return isTargetEvent;
    }

    isEventTimeout(enqueueTime) {
        if (enqueueTime === 0) return false;
        return AnalyticUtil.getCurrentTimeStamp() - enqueueTime > this.eventTimeout;
    }

    isValidityPeriod() {
        if (this.isChannelTestTask()) return true;
        const isInPeriod = this.taskTimeCycle.isWithInPeriod();
        if (!isInPeriod) {
            logger.info('Task (' + this.taskId + ') is not in the validity period');
        }
        return isInPeriod;
    }

    async triggerEvent(facts) {
        let isTrigger = false;
        if (this.isChannelTestTask()) {
            isTrigger = true;
        } else {
            isTrigger = this.completeTask && await this.completeTask.isComplete(facts);
        }
        if (isTrigger) {
            this.triggerRecord.triggerTime = AnalyticUtil.getCurrentDate();
        }
        return isTrigger;
    }

    async isTargetAudience(facts) {
        let isTarget = await this.mTargetAudience.isTargetAudience(facts);
        return isTarget;
    }

    async isTaskLimit() {
        if (await this.mTaskFrequencyLimit.isLimit()) {
            this.triggerRecord.status = FREQUENCY_CONTROL;
            AnalyticUtil.trackTriggerEvent(this.triggerRecord);
            return true;
        }
        if (this.mExpConfig.isExpSampleOut()) {
            this.triggerRecord.status = SAMPLE;
            AnalyticUtil.trackTriggerEvent(this.triggerRecord);
            logger.info('Task (' + this.taskId + ') is sampling and elimination');
            return true;
        }
        if (await this.mTaskTouchLimit.isLimit()) {
            this.triggerRecord.status = FATIGUE_CONTROL;
            AnalyticUtil.trackTriggerEvent(this.triggerRecord);
            return true;
        }
        if (this.mExpConfig.isSkipPush()) {
            this.triggerRecord.status = EXP_SKIP_PUSH;
            AnalyticUtil.trackTriggerEvent(this.triggerRecord);
            logger.info('Task (' + this.taskId + ') is skip push');
            return true;
        }
        return false;
    }

    async finishClientRecord(isPushSuccess) {
        this.triggerRecord.actualPushTime = AnalyticUtil.getCurrentDate();
        await this.mTaskFrequencyLimit.addLimitCount();
        await this.mTaskTouchLimit.addLimitCount();
        if (isPushSuccess) {
            this.triggerRecord.status = SUCCESS;
        } else {
            this.triggerRecord.status = FAIL;
        }
        const record = Object.assign({}, this.triggerRecord);
        AnalyticUtil.trackTriggerEvent(record);
        return record;
    }

    trackInAppMessageShown(record) {
        const shownRecord = Object.assign({}, record, { status: IN_APP_MESSAGE_SHOWN });
        AnalyticUtil.trackTriggerEvent(shownRecord);
    }

    trackInAppMessageButtonClick(record, event) {
        const { source, buttonSlot } = event;
        if (source !== 'button' || (buttonSlot !== 1 && buttonSlot !== 2)) return;
        const status = buttonSlot === 1 ? IN_APP_MESSAGE_BUTTON_1_CLICKED : IN_APP_MESSAGE_BUTTON_2_CLICKED;
        AnalyticUtil.trackTriggerEvent(Object.assign({}, record, { status }));
    }

    isExpRelease() {
        return this.mExpConfig.isExpRelease(this.triggerRecord);
    }

    calculate(facts) {
        return this.mPushResult.calculate(facts);
    }

    isInAppMessageTask() {
        return this.taskJson.channelType === 3 && this.channelMsgType === 'in_app' &&
            this.mPushResult.hasInAppMessage();
    }

    calculateInAppMessage(facts) {
        return this.mPushResult.calculate(facts, true);
    }

    isChannelTestTask() {
        return this.taskMode === 3;
    }

    isTestTask() {
        return this.taskMode === 2 || this.taskMode === 3;
    }

}
