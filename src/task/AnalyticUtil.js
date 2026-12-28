import { Config } from '../Config.js';
import PlatformAPI from '../PlatformAPI.js';
import { _ } from '../utils.js';
var TDAnalytics = PlatformAPI.getAnalyticGlobalData();
var AnalyticUtil = {};
export const FAIL = 5;
export const SUCCESS = 6;
export const IN_APP_MESSAGE_SHOWN = 14;
export const IN_APP_MESSAGE_BUTTON_1_CLICKED = 15;
export const IN_APP_MESSAGE_BUTTON_2_CLICKED = 16;
export const FREQUENCY_CONTROL = 2;
export const FATIGUE_CONTROL = 3;
export const PUSH_ID_IS_NULL = 13;
export const WITHOUT_SPLIT_FLOW_ID = 12;
export const RACE_SKIP_PUSH = 10;
export const SAMPLE = 8;
export const EXP_SKIP_PUSH = 9;

export const TARGET_USER_IS_FALSE = 101;
export const CLIENT_QP_IS_FALSE = 102;

const TRIGGER_EVENT_NAME = 'te_ops_client_trigger_record';
const CLIENT_DEBUG_EVENT = 'te_ops_client_debug_test';
const RISK_RECORD_EVENT = 'te_ops_client_risk_record';
export const CHANNEL_TEST_EVENT = 'ta_channel_test_event';
export const COMPLETE_EVENT_NAME = 'ta_complete_event';

const eventBlackList = [TRIGGER_EVENT_NAME, CLIENT_DEBUG_EVENT, RISK_RECORD_EVENT];
const eventWhiteList = [CHANNEL_TEST_EVENT];
const completeEventList = [COMPLETE_EVENT_NAME];

AnalyticUtil.getCurrentTimeStamp = function () {
    return Date.now();
};

AnalyticUtil.getCurrentDate = function () {
    return new Date(Date.now());
};

AnalyticUtil.getAccountId = function (appId) {
    if (!TDAnalytics) return '';
    return TDAnalytics.getAccountId(appId);
};

AnalyticUtil.getDistinctId = function (appId) {
    if (!TDAnalytics) return '';
    return TDAnalytics.getDistinctId(appId);
};

AnalyticUtil.getClientUserId = async function (appId) {
    let userList = await PlatformAPI.getStorage(appId + '_users');
    if (_.isArray(userList)) {
        let aid = this.getAccountId(appId);
        let did = this.getDistinctId(appId);
        for (let i = 0; i < userList.length; i++) {
            if (aid) {
                if (aid === userList[i].accountId) {
                    return userList[i].clientUserId;
                }
            } else {
                if (did === userList[i].distinctId) {
                    return userList[i].clientUserId;
                }
            }
        }
    }
    return '';
};

AnalyticUtil.trackTriggerEvent = function (triggerRecord) {
    if (!TDAnalytics) return;
    if (!triggerRecord.isTestTask && (triggerRecord.status === TARGET_USER_IS_FALSE || triggerRecord.status === CLIENT_QP_IS_FALSE)) return;
    TDAnalytics.trackInternal({
        eventName: TRIGGER_EVENT_NAME,
        identity: triggerRecord.identity,
        properties: {
            '#client_user_id': triggerRecord.clientUserId,
            '#ops_task_id': triggerRecord.taskId,
            '#ops_push_id': triggerRecord.pushId,
            '#ops_exp_group_id': triggerRecord.expGroupId,
            '#ops_trigger_time': triggerRecord.triggerTime,
            '#ops_actual_push_time': triggerRecord.actualPushTime,
            '#ops_push_status': triggerRecord.status
        },
        debugMode: triggerRecord.isTestTask ? PlatformAPI.getAnalyticsDebugOnlyMode() : 'none'
    }, triggerRecord.appId);
    TDAnalytics.flush();
};

AnalyticUtil.isBlackEvent = function (eventName) {
    return eventBlackList.includes(eventName);
};

AnalyticUtil.isWhiteEvent = function (eventName) {
    return eventWhiteList.includes(eventName);
};

AnalyticUtil.trackClientDebugEvent = function (appId, taskIdList) {
    if (!TDAnalytics) return;
    if (!_.isArray(AnalyticUtil.hasTrackTestTaskIds)) {
        AnalyticUtil.hasTrackTestTaskIds = [];
    }
    let list = [];
    for (let i = 0; i < taskIdList.length; i++) {
        if (!AnalyticUtil.hasTrackTestTaskIds.includes(taskIdList[i])) {
            AnalyticUtil.hasTrackTestTaskIds.push(taskIdList[i]);
            list.push(taskIdList[i]);
        }
    }
    if (list.length <= 0) return;
    TDAnalytics.trackInternal({
        eventName: CLIENT_DEBUG_EVENT,
        properties: {
            '#rcc_pull_result': {
                'business_type': 1,
                'is_pull_success': true,
                'ops_task_id_list': list
            }
        },
        debugMode: PlatformAPI.getAnalyticsDebugOnlyMode()
    }, appId);
};

AnalyticUtil.buildAnalyticPresetFacts = function (appId) {
    if (!TDAnalytics) return {};
    let presetProperties = TDAnalytics.getPresetProperties(appId).toEventPresetProperties();
    presetProperties['#account_id'] = this.getAccountId(appId);
    presetProperties['#distinct_id'] = this.getDistinctId(appId);
    return presetProperties;
};

AnalyticUtil.getStrategyInfo = function (appId) {
    const TDRemoteConfig = PlatformAPI.getConfigGlobalData();
    if (!TDRemoteConfig) return [];
    return TDRemoteConfig.getData(appId, Config.STRATEGY_TEMPLATE_CODE).get('td_strategy_info').arrayValue();
};

AnalyticUtil.getConfigValue = function (key) {
    const TDRemoteConfig = PlatformAPI.getConfigGlobalData();
    if (!TDRemoteConfig) return;
    return TDRemoteConfig.getClientParamValueForKey(key);
};

AnalyticUtil.addClientParams = function (params) {
    const TDRemoteConfig = PlatformAPI.getConfigGlobalData();
    if (!TDRemoteConfig) return;
    TDRemoteConfig.addClientParams(params);
};

AnalyticUtil.removeClientParam = function (key) {
    const TDRemoteConfig = PlatformAPI.getConfigGlobalData();
    if (!TDRemoteConfig) return;
    TDRemoteConfig.removeClientParam(key);
};

AnalyticUtil.fetch = function () {
    const TDRemoteConfig = PlatformAPI.getConfigGlobalData();
    if (!TDRemoteConfig) return;
    TDRemoteConfig.fetch('', Config.STRATEGY_TEMPLATE_CODE);
};

AnalyticUtil.setCustomFetchParams = function(fetchParams, appId){
    const TDRemoteConfig = PlatformAPI.getConfigGlobalData();
    if (!TDRemoteConfig) return;
    TDRemoteConfig.setCustomFetchParams(fetchParams, appId,Config.STRATEGY_TEMPLATE_CODE);
};

AnalyticUtil.removeCustomFetchParam = function(key, appId){
    const TDRemoteConfig = PlatformAPI.getConfigGlobalData();
    if (!TDRemoteConfig) return;
    TDRemoteConfig.removeCustomFetchParam(key, appId,Config.STRATEGY_TEMPLATE_CODE);
};

AnalyticUtil.isCompleteEvent = function (eventName) {
    return completeEventList.includes(eventName);
};

export default AnalyticUtil;
