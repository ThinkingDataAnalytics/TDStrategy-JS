import { ContinueTriggerRule, EveryTriggerRule, EverySequenceTriggerRule } from './ITriggerRule';
import { _ } from '../../utils';
import AnalyticUtil from '../../task/AnalyticUtil';
import { Config } from '../../Config';
import { addCompleteEvent, getAllCompleteEvent, insertCompleteEvent } from '../../task/StrategyDataBase';
function createTriggerRule(taskFlow, taskJson, triggerId) {
    const { eventTriggerType } = taskJson;
    switch (eventTriggerType) {
        case 1:
            return new ContinueTriggerRule(taskFlow, taskJson, triggerId);
        case 2:
            return new EverySequenceTriggerRule(taskFlow, taskJson, triggerId);
        case 3:
            return new EveryTriggerRule(taskFlow, taskJson, triggerId);
        default:
            return undefined;
    }
}

class CompleteA {

    constructor(taskFlow, ruleJson) {
        if (!ruleJson || ruleJson.length !== 1) return;
        const triggerJson = ruleJson[0];
        if (!triggerJson) return;
        this.taskA = createTriggerRule(taskFlow, triggerJson, 0);
    }

    async isComplete(facts) {
        return this.taskA && await this.taskA.triggerEventRules(facts);
    }

    isTargetEvent(eventName) {
        return this.taskA && this.taskA.isTargetEvent(eventName);
    }

}

class CompleteAInCompleteB {
    constructor(taskFlow, ruleJson, pushType, endDate) {
        this.taskFlow = taskFlow;
        this.pushType = pushType;

        if (!ruleJson || ruleJson.length !== 2) return;

        const [taskJsonA, taskJsonB] = ruleJson;

        if (!taskJsonA) return;

        // 初始化任务 A
        this.taskA = createTriggerRule(taskFlow, taskJsonA, 0);

        // 初始化任务 B
        if (this.taskA && taskJsonB) {
            this.initializeTaskB(taskFlow, taskJsonA, taskJsonB, endDate);
        }
    }

    initializeTaskB(taskFlow, taskJsonA, taskJsonB, endDate) {
        // 配置 taskJsonB
        Object.assign(taskJsonB, {
            eventTriggerType: 3,
            periodStart: taskJsonA.periodStart,
            periodEnd: endDate,
            periodTimeSymbol: 'TS02',
            eventTriggerCaliberType: 0
        });
        const delayTimeSymbol = _.getTimeCycleUnit(taskJsonB.delayTimeSymbol);
        this.taskDelayTime = _.getTimeStampMillis(taskJsonB.delayTime, delayTimeSymbol);
        this.endTimeStamp = taskFlow.taskTimeCycle ? taskFlow.taskTimeCycle.getCurrentTimeCycle().end : 0;
        this.taskB = new EveryTriggerRule(taskFlow, taskJsonB, 1);
    }

    async handleTaskBCompletion(facts) {
        const allCompleteEvents = await getAllCompleteEvent();
        const completeEvents = this.filterCurrentTaskEvents(allCompleteEvents);

        if (completeEvents.length === 0) return;

        const isBComplete = await this.taskB.triggerEventRules(facts);
        if (!isBComplete) return;

        // 完成B任务，删除延迟时间内的A任务
        const currentTime = AnalyticUtil.getCurrentTimeStamp();
        const deleteIds = completeEvents
            .filter(event => currentTime - event.triggerTimeStamp < event.delayTimeStamp)
            .map(event => event.id);

        if (deleteIds.length > 0) {
            const updatedEvents = allCompleteEvents.filter(item => !deleteIds.includes(item.id));
            await insertCompleteEvent(updatedEvents);
        }
    }

    filterCurrentTaskEvents(events) {
        const { appId, clientUserId, taskId } = this.taskFlow;
        return events.filter(item =>
            item.appId === appId &&
            item.clientUserId === clientUserId &&
            item.taskId === taskId
        );
    }

    async isComplete(facts) {
        if (AnalyticUtil.isCompleteEvent(facts[Config.EVENT_NAME_KEY])) {
            return true;
        }
        let isAComplete = false;
        if (this.taskA) {
            isAComplete = await this.taskA.triggerEventRules(facts);
        }
        if (this.taskB) {
            await this.handleTaskBCompletion(facts);
        }
        if (isAComplete) {
            await addCompleteEvent({
                appId: this.taskFlow.appId,
                clientUserId: this.taskFlow.clientUserId,
                taskId: this.taskFlow.taskId,
                pushType: this.pushType,
                id: _.generateUniqueId(),
                eventProperties: _.getRelationJson(facts, this.taskA.relationProperties),
                delayTimeStamp: this.taskDelayTime,
                endTimeStamp: this.endTimeStamp,
                triggerTimeStamp: AnalyticUtil.getCurrentTimeStamp()
            });
        }
        return false;
    }
    isTargetEvent(eventName) {
        if (AnalyticUtil.isCompleteEvent(eventName)) {
            return true;
        }
        if (!this.taskA || !this.taskB) {
            return false;
        }
        if (this.taskA.isTargetEvent(eventName) || this.taskB.isTargetEvent(eventName)) {
            return true;
        }
        return false;
    }
}

export {
    CompleteA,
    CompleteAInCompleteB
};
