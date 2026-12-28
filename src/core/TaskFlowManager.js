import { Config } from '../Config';
import PlatformAPI from '../PlatformAPI.js';
import {
    deleteFrequencyByLimit,
    deleteFrequencyLimit,
    deleteTaskByLimit,
    deleteTouchLimitByTime,
    deleteTriggerResult,
    deleteTriggerResultLimit,
    getTasks,
    getTaskStatus,
    updateTask,
    updateTaskStatus
} from '../task/StrategyDataBase';
import TaskFlow from './TaskFlow.js';
import { _, logger } from '../utils.js';
import { ClientStartTimeCycle } from '../core/period/ITimeCycle.js';
import AnalyticUtil, { CHANNEL_TEST_EVENT } from '../task/AnalyticUtil.js';
import SystemConfig from '../task/SystemConfig.js';
import { getAllCompleteEvent, insertCompleteEvent } from '../task/StrategyDataBase';
import { COMPLETE_EVENT_NAME } from '../task/AnalyticUtil.js';
export default class TaskFlowManager {

    constructor(appId) {
        this.appId = appId;
        this.taskFlows = new Map();
        this.mDebugTriggerList = [];
        this.preEventCaches = [];
    }

    static getInstance(appId) {
        if (!TaskFlowManager.instances) {
            TaskFlowManager.instances = {};
        }
        var instance = TaskFlowManager.instances[appId];
        if (!instance) {
            instance = new TaskFlowManager(appId);
            TaskFlowManager.instances[appId] = instance;
        }
        return instance;
    }

    async loadLocalTask(callback) {
        //如果加载过 就不重复加载
        if (this.taskFlows.size > 0) return;
        if (_.isFunction(callback)) {
            this.triggerListener = callback;
        }
        ClientStartTimeCycle.clientStartTime = AnalyticUtil.getCurrentTimeStamp();
        await deleteTaskByLimit(this.appId, Config.DATA_BASE_LIMIT);
        await deleteTriggerResultLimit(Config.DATA_BASE_LIMIT);
        await deleteFrequencyByLimit(Config.DATA_BASE_LIMIT);
        await deleteTouchLimitByTime(Config.DATA_TIME_LIMIT);
        let clientUserId = await AnalyticUtil.getClientUserId(this.appId);
        const presenter = PlatformAPI.getInAppMessagePresenter();
        const taskMap = await getTasks(this.appId, clientUserId, Boolean(presenter));
        for (const value of taskMap.values()) {
            this.taskFlows.set(value.taskId, new TaskFlow(this.appId, clientUserId, value.task));
        }
        this.mTaskStop = await getTaskStatus({
            appId: this.appId,
            clientUserId: clientUserId
        });
        await this.clearPreEvent();
        delayTaskTimer.initTask(this.appId, clientUserId);
        delayTaskTimer.start();
    }

    async stopTasks(templateCode, userId) {
        if (this.mTaskStop) return;
        if (await SystemConfig.getInstance().isStratetyStop(this.appId)) return;
        if (templateCode !== Config.STRATEGY_TEMPLATE_CODE) return;
        this.taskFlows.clear();
        this.mTaskStop = true;
        const presenter = PlatformAPI.getInAppMessagePresenter();
        if (presenter) presenter.close(this.appId);
        await updateTaskStatus({
            appId: this.appId,
            clientUserId: userId,
            status: true
        });
    }

    async applyNewConfig(templateCode, userId) {
        if (await SystemConfig.getInstance().isStratetyStop(this.appId)) return;
        if (templateCode !== Config.STRATEGY_TEMPLATE_CODE) return;
        const presenter = PlatformAPI.getInAppMessagePresenter();
        if (presenter) presenter.closeForDifferentUser(this.appId, userId);
        delayTaskTimer.initTask(this.appId, userId);
        this.mTaskStop = false;
        await updateTaskStatus({
            appId: this.appId,
            clientUserId: userId,
            status: false
        });
        let taskJson = AnalyticUtil.getStrategyInfo(this.appId);
        if (!taskJson) {
            taskJson = [];
        }
        const taskMap = await getTasks(this.appId, userId, Boolean(presenter));
        let taskList = [];
        const nextTaskFlows = new Map();
        let taskIds = [];
        let pauseTaskIds = [];
        let channelTestIds = [];
        for (let i = 0; i < taskJson.length; i++) {
            let tJson = taskJson[i];
            if (!tJson) continue;
            let taskId = tJson.taskId;
            let version = tJson.currentVersion;
            if (tJson.status !== 1) {
                pauseTaskIds.push(taskId);
                taskList.push({
                    taskId: taskId,
                    taskVersion: version,
                    clientUserId: userId,
                    task: ''
                });
                continue;
            }
            let taskItem = taskMap.get(taskId);
            if (taskItem && version > taskItem.taskVersion) {
                //任务升级 需要删除任务计算结果
                await deleteTriggerResult({
                    appId: this.appId,
                    clientUserId: userId,
                    taskId: taskId
                });
            }
            taskIds.push(taskId);
            taskList.push({
                taskId: taskId,
                taskVersion: version,
                clientUserId: userId,
                task: tJson
            });
            const flow = new TaskFlow(this.appId, userId, tJson);
            nextTaskFlows.set(taskId, flow);
            if (flow.isTestTask()) {
                channelTestIds.push(taskId);
            }
        }
        await updateTask(this.appId, userId, taskList);
        //删除本地多余任务
        taskMap.forEach(async (_value, key) => {
            if (!taskIds.includes(key) && !pauseTaskIds.includes(key)) {
                //删除任务计算结果
                await deleteTriggerResult({
                    appId: this.appId,
                    clientUserId: userId,
                    taskId: key
                });
                //删除任务频控
                await deleteFrequencyLimit({
                    appId: this.appId,
                    clientUserId: userId,
                    taskId: key
                });
            }
        });
        if (presenter) {
            this.taskFlows = nextTaskFlows;
        } else {
            // Preserve existing order without changing the map used by an in-flight event.
            const orderedTaskFlows = new Map();
            for (const taskId of this.taskFlows.keys()) {
                const flow = nextTaskFlows.get(taskId);
                if (flow) orderedTaskFlows.set(taskId, flow);
            }
            for (const [taskId, flow] of nextTaskFlows) {
                orderedTaskFlows.set(taskId, flow);
            }
            this.taskFlows = orderedTaskFlows;
        }
        await this.clearPreEvent();
        AnalyticUtil.trackClientDebugEvent(this.appId, channelTestIds);
        for (let j = 0; j < channelTestIds.length; j++) {
            let t = this.taskFlows.get(channelTestIds[j]);
            if (!t) continue;
            if (!t.isChannelTestTask()) continue;
            await this.taskTriggerFlow(t, CHANNEL_TEST_EVENT, AnalyticUtil.buildAnalyticPresetFacts(this.appId));
        }
    }

    async clearPreEvent() {
        if (this.taskFlows.size <= 0) return;
        this.loadTaskSuccess = true;
        for (let i = 0; i < this.preEventCaches.length; i++) {
            await this.triggerEvent(this.preEventCaches[i].event, this.preEventCaches[i].time);
        }
        this.preEventCaches = [];
    }

    async triggerEvent(eventJson, eventEnqueueTime) {
        if (await SystemConfig.getInstance().isStratetyStop(this.appId)) return;
        if (!eventJson) return;
        if (this.mTaskStop) return;
        if (!(eventJson[Config.EVENT_TYPE_KEY] === 'track' && !eventJson[Config.FIRST_CHECK_ID_KEY])) return;
        let eventName = eventJson[Config.EVENT_NAME_KEY];
        if (!eventName) return;
        if (!this.loadTaskSuccess) {
            if (this.preEventCaches.length < 20) {
                this.preEventCaches.push({
                    time: AnalyticUtil.getCurrentTimeStamp(),
                    event: eventJson
                });
            }
            return;
        }
        if (AnalyticUtil.isBlackEvent(eventName)) return;
        const identity = {
            accountId: eventJson['#account_id'],
            distinctId: eventJson['#distinct_id']
        };
        let facts = _.jsonToFacts(eventJson);
        logger.info('Event received:' + eventName);
        for (const flow of this.taskFlows.values()) {
            await this.taskTriggerFlow(flow, eventName, facts, eventEnqueueTime, identity);
        }
    }

    async taskTriggerFlow(flow, eventName, facts, eventEnqueueTime, identity) {
        if (this.mDebugTriggerList.includes(flow.taskId)) return;
        flow.startClientRecord(identity);
        if (!flow.isTargetEvent(eventName)) return;
        if (flow.isEventTimeout(eventEnqueueTime)) return;
        if (!flow.isValidityPeriod()) return;
        if (!(await flow.triggerEvent(facts))) return;
        if (!(await flow.isTargetAudience(facts))) return;
        if (!flow.isExpRelease()) return;
        if (await flow.isTaskLimit()) return;
        const presenter = flow.isInAppMessageTask() ? PlatformAPI.getInAppMessagePresenter() : undefined;
        let result = presenter ? flow.calculateInAppMessage(facts) : flow.calculate(facts);
        logger.info('Task (' + flow.taskId + ') will be pushed soon');
        let isPushSuccess = Boolean(presenter);
        if (!presenter && this.triggerListener) {
            this.triggerListener(result);
            isPushSuccess = true;
        }
        if (flow.isChannelTestTask()) {
            this.mDebugTriggerList.push(flow.taskId);
        }
        const record = await flow.finishClientRecord(isPushSuccess);
        if (presenter && !this.mTaskStop && this.taskFlows.get(flow.taskId) === flow) {
            presenter.show(result, flow, {
                onShown: () => flow.trackInAppMessageShown(record),
                onAction: (event) => flow.trackInAppMessageButtonClick(record, event)
            }, this.popupStrategy);
        }
    }

    async triggerCompleteEvent(event) {
        const taskFlow = this.taskFlows.get(event.taskId);
        if (!taskFlow || taskFlow.clientUserId !== event.clientUserId) return;
        let facts = AnalyticUtil.buildAnalyticPresetFacts(this.appId);
        facts[Config.EVENT_NAME_KEY] = COMPLETE_EVENT_NAME;
        await this.taskTriggerFlow(taskFlow, COMPLETE_EVENT_NAME, facts, 0);
    }

    async triggerCompleteEvents(events) {
        const taskIds = PlatformAPI.getInAppMessagePresenter()
            ? Array.from(this.taskFlows.keys()).filter((id) => events.has(id))
            : events.keys();
        for (const taskId of taskIds) {
            await this.triggerCompleteEvent(events.get(taskId));
        }
    }
}

class CompleteDelayTaskTimer {
    constructor() {
        this.timerId = null;
        this.isRunning = false;
        this.interval = 1000;
        this.isClientStart = true;
    }

    initTask(appId, clientUserId) {
        this.appId = appId;
        this.clientUserId = clientUserId;
    }

    start() {
        if (this.isRunning) {
            return;
        }
        this.isRunning = true;
        this.timerId = setInterval(async () => {
            try {
                await this.handleTaskBCompletion();
            } catch (_error) {
                logger.error('CompleteDelayTaskTimer error', _error);
            }
        }, this.interval);
    }

    stop() {
        if (this.timerId) {
            clearInterval(this.timerId);
            this.timerId = null;
            this.isRunning = false;
        }
    }

    async handleTaskBCompletion() {
        this.stop();
        try {
            const allCompleteEvents = await getAllCompleteEvent();
            const { appId, clientUserId } = this;
            const userCompleteEvents = allCompleteEvents.filter(item => item.appId === appId && item.clientUserId === clientUserId);
            if (userCompleteEvents.length > 0) {
                const { validEvents, deleteIds } = this.processCompleteEvents(userCompleteEvents);
                if (deleteIds.size > 0) {
                    await this.cleanupCompletedEvents(allCompleteEvents, deleteIds, appId, clientUserId);
                }
                await TaskFlowManager.getInstance(appId).triggerCompleteEvents(validEvents);
            }
            this.isClientStart = false;
        } finally {
            this.interval = 10000;
            this.start();
        }
    }

    processCompleteEvents(events) {
        const currentTime = AnalyticUtil.getCurrentTimeStamp();
        const validEvents = new Map();
        const deleteIds = new Set();

        for (const event of events) {
            if (!this.isEventInValidTimeWindow(event, currentTime)) continue;
            deleteIds.add(this.getEventKey(event.taskId, event.eventProperties));
            if ((!this.isClientStart || event.pushType === 2) && !validEvents.has(event.taskId)) {
                validEvents.set(event.taskId, event);
            }
        }

        return {
            validEvents,
            deleteIds
        };
    }

    getEventKey(taskId, eventProperties) {
        // 使用 JSON.stringify 序列化对象，确保对象内容相同能正确比较
        // 对对象键进行排序，确保属性顺序不影响比较结果
        const sortedProperties = this.sortObjectKeys(eventProperties);
        return `${taskId}_${JSON.stringify(sortedProperties)}`;
    }

    sortObjectKeys(obj) {
        if (!obj || typeof obj !== 'object') return obj;
        const sorted = {};
        Object.keys(obj).sort().forEach(key => {
            sorted[key] = obj[key];
        });
        return sorted;
    }

    isEventInValidTimeWindow(event, currentTime) {
        const delayEndTime = event.triggerTimeStamp + event.delayTimeStamp;
        return delayEndTime < currentTime && currentTime < event.endTimeStamp;
    }

    async cleanupCompletedEvents(allEvents, deleteIds, appId, clientUserId) {
        const updatedEvents = allEvents.filter(item =>
            item.appId !== appId || item.clientUserId !== clientUserId ||
            !deleteIds.has(this.getEventKey(item.taskId, item.eventProperties))
        );
        await insertCompleteEvent(updatedEvents);
    }
}
const delayTaskTimer = new CompleteDelayTaskTimer();
