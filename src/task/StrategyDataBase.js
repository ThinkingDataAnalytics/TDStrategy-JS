import PlatformAPI from '../PlatformAPI';
import { _ } from '../utils';
import AnalyticUtil from './AnalyticUtil';
const TABLE_NAME_TASK = 't_task_';
const TABLE_NAME_EVENT = 't_event';
const TABLE_NAME_LIMIT = 't_task_trigger';
const TABLE_NAME_TOUCH_LIMIT = 't_channel_trigger';
const TABLE_NAME_STATUS = 't_task_status';
const TABLE_NAME_COMPLETE_EVENT = 't_complete_event';
export var getTasks = async function (appId, clientUserId, useStoredOrder) {
    let tasks = await PlatformAPI.getStorage(TABLE_NAME_TASK + appId);
    if (!tasks) {
        tasks = [];
    }
    const orderedTasks = useStoredOrder ? new Map() : null;
    const indexedTasks = Object.create(null);
    for (let i = 0; i < tasks.length; i++) {
        let t = tasks[i];
        if (t.clientUserId === clientUserId && t.task) {
            if (orderedTasks) orderedTasks.set(t.taskId, t);
            else indexedTasks[t.taskId] = t;
        }
    }
    // Keep the original object key order on platforms without Web popups.
    return orderedTasks || new Map(Object.keys(indexedTasks).map((key) => {
        const task = indexedTasks[key];
        return [task.taskId, task];
    }));
};

export var updateTask = async function (appId, clientUserId, taskList) {
    let tasks = await PlatformAPI.getStorage(TABLE_NAME_TASK + appId);
    if (!tasks) {
        tasks = [];
    }
    tasks = tasks.filter(item => {
        return item.clientUserId !== clientUserId;
    });
    await PlatformAPI.setStorage(TABLE_NAME_TASK + appId, tasks.concat(taskList));
};

export var deleteTaskByLimit = async function (appId, limit) {
    let tasks = await PlatformAPI.getStorage(TABLE_NAME_TASK + appId);
    if (_.isArray(tasks) && tasks.length > limit) {
        let count = tasks.length - limit;
        tasks.splice(0, count);
        await PlatformAPI.setStorage(TABLE_NAME_TASK + appId, tasks);
    }
};

export var queryTriggerResult = async function () {
    let events = await PlatformAPI.getStorage(TABLE_NAME_EVENT);
    if (_.isArray(events)) {
        return events;
    }
    return [];
};

export var insertTriggerResult = async function (lists) {
    await PlatformAPI.setStorage(TABLE_NAME_EVENT, lists);
};

export var addTriggerResult = async function (info) {
    let events = await PlatformAPI.getStorage(TABLE_NAME_EVENT);
    if (!events) {
        events = [];
    }
    events.push(info);
    await PlatformAPI.setStorage(TABLE_NAME_EVENT, events);
};

export var deleteTriggerResult = async function (info) {
    let events = await PlatformAPI.getStorage(TABLE_NAME_EVENT);
    if (_.isArray(events)) {
        events = events.filter(item => {
            return !(info.appId === item.appId && info.clientUserId === item.clientUserId && info.taskId === item.taskId);
        });
    }
    await PlatformAPI.setStorage(TABLE_NAME_EVENT, events);
};

export var deleteTriggerResultLimit = async function (limit) {
    let events = await PlatformAPI.getStorage(TABLE_NAME_EVENT);
    if (_.isArray(events) && events.length > limit) {
        let count = events.length - limit;
        events.splice(0, count);
        await PlatformAPI.setStorage(TABLE_NAME_EVENT, events);
    }
};

export var insertCompleteEvent = async function (events) {
    await PlatformAPI.setStorage(TABLE_NAME_COMPLETE_EVENT, events);
};

export var addCompleteEvent = async function (info) {
    let completeEvents = await PlatformAPI.getStorage(TABLE_NAME_COMPLETE_EVENT);
    if (!_.isArray(completeEvents)) {
        completeEvents = [];
    }
    completeEvents.push(info);
    await PlatformAPI.setStorage(TABLE_NAME_COMPLETE_EVENT, completeEvents);
};

export var getAllCompleteEvent = async function () {
    let completeEvents = await PlatformAPI.getStorage(TABLE_NAME_COMPLETE_EVENT);
    if (!_.isArray(completeEvents)) {
        return [];
    }
    return completeEvents;
};

export var getFrequencyLimitCount = async function (info) {
    let triggers = await PlatformAPI.getStorage(TABLE_NAME_LIMIT);
    if (!_.isArray(triggers)) return 0;
    triggers = triggers.filter(item => {
        return info.appId === item.appId && info.clientUserId === item.clientUserId && info.taskId === item.taskId && item.triggerTime >= info.start && item.triggerTime <= info.end;
    });
    return triggers.length;
};

export var addFrequencyLimit = async function (info) {
    let triggers = await PlatformAPI.getStorage(TABLE_NAME_LIMIT);
    if (!_.isArray(triggers)) {
        triggers = [];
    }
    triggers.push(info);
    await PlatformAPI.setStorage(TABLE_NAME_LIMIT, triggers);
};

export var deleteFrequencyLimit = async function (info) {
    let triggers = await PlatformAPI.getStorage(TABLE_NAME_LIMIT);
    if (!_.isArray(triggers)) {
        return;
    }
    triggers = triggers.filter(item => {
        return !(info.appId === item.appId && info.clientUserId === item.clientUserId && info.taskId === item.taskId);
    });
    await PlatformAPI.setStorage(TABLE_NAME_LIMIT, triggers);
};

export var deleteFrequencyByLimit = async function (limit) {
    let triggers = await PlatformAPI.getStorage(TABLE_NAME_LIMIT);
    if (_.isArray(triggers) && triggers.length > limit) {
        let count = triggers.length - limit;
        triggers.splice(0, count);
        await PlatformAPI.setStorage(TABLE_NAME_LIMIT, triggers);
    }
};

export var getTouchLimitCount = async function (info) {
    let touchs = await PlatformAPI.getStorage(TABLE_NAME_TOUCH_LIMIT);
    if (!_.isArray(touchs)) return 0;
    touchs = touchs.filter(item => {
        return info.appId === item.appId && info.pushId === item.pushId && info.channelId === item.channelId && item.triggerTime >= info.start && item.triggerTime <= info.end;
    });
    return touchs.length;
};

export var addTouchLimit = async function (info) {
    let touchs = await PlatformAPI.getStorage(TABLE_NAME_TOUCH_LIMIT);
    if (!_.isArray(touchs)) {
        touchs = [];
    }
    touchs.push(info);
    await PlatformAPI.setStorage(TABLE_NAME_TOUCH_LIMIT, touchs);
};

export var deleteTouchLimit = async function (info) {
    let touchs = await PlatformAPI.getStorage(TABLE_NAME_TOUCH_LIMIT);
    if (_.isArray(touchs)) {
        touchs = touchs.filter(item => {
            return !(info.appId === item.appId && info.pushId === item.pushId);
        });
        await PlatformAPI.setStorage(TABLE_NAME_TOUCH_LIMIT, touchs);
    }
};

export var deleteTouchLimitByTime = async function (day) {
    let touchs = await PlatformAPI.getStorage(TABLE_NAME_TOUCH_LIMIT);
    if (_.isArray(touchs)) {
        let invalidTime = AnalyticUtil.getCurrentTimeStamp() - day * 24 * 60 * 60 * 1000;
        touchs = touchs.filter(item => {
            return item.triggerTime > invalidTime;
        });
        await PlatformAPI.setStorage(TABLE_NAME_TOUCH_LIMIT, touchs);
    }
};

export var updateTaskStatus = async function (info) {
    let status = await PlatformAPI.getStorage(TABLE_NAME_STATUS);
    if (!_.isArray(status)) {
        status = [];
    }
    let isFind = false;
    for (let i = 0; i < status.length; i++) {
        let s = status[i];
        if (s.appId === info.appId && s.clientUserId === info.clientUserId) {
            s.status = info.status;
            isFind = true;
            break;
        }
    }
    if (!isFind) {
        status.push(info);
    }
    await PlatformAPI.setStorage(TABLE_NAME_STATUS, status);
};

export var getTaskStatus = async function (info) {
    let status = await PlatformAPI.getStorage(TABLE_NAME_STATUS);
    if (!_.isArray(status)) {
        return false;
    }
    for (let i = 0; i < status.length; i++) {
        let s = status[i];
        if (s.appId === info.appId && s.clientUserId === info.clientUserId) {
            return s.status;
        }
    }
    return false;
};
