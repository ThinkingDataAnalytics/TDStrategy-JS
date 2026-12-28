import { Config } from './Config.js';
import TaskFlowManager from './core/TaskFlowManager.js';
import PlatformAPI from './PlatformAPI.js';
import AnalyticUtil from './task/AnalyticUtil.js';
import StrategyTaskQueue from './task/StrategyTaskQueue.js';
import SystemConfig from './task/SystemConfig.js';
import {
    _,
    logger
} from './utils';

const pendingInits = new Map();

class TDStrategy {
    static async init(config) {
        config = _.checkSettings(config);
        if (!config) return;
        if (!TDStrategy.initAppIds) {
            TDStrategy.initAppIds = [];
        }
        if (TDStrategy.initAppIds.includes(config.appId)) return;
        if (!PlatformAPI.getInAppMessagePresenter()) return TDStrategy._init(config);
        const { appId, popupStrategy } = config;
        // 同页多个入口可能在第一次异步初始化完成前再次调用 init。
        if (pendingInits.has(appId)) return pendingInits.get(appId);
        if (popupStrategy !== undefined && !['single', 'queue', 'stack'].includes(popupStrategy)) {
            throw new TypeError('Invalid popupStrategy');
        }
        const init = TDStrategy._init(config, popupStrategy);
        pendingInits.set(appId, init);
        try {
            await init;
        } finally {
            pendingInits.delete(appId);
        }
    }

    static async _init(config, popupStrategy) {
        const TDAnalytics = PlatformAPI.getAnalyticGlobalData();
        TDAnalytics.registerAnalyticsObserver(function (type, obj) {
            if (type === 'onDataEnqueue') {
                StrategyTaskQueue.getInstance().addTask(async function () {
                    await TaskFlowManager.getInstance(obj.appId).triggerEvent(obj.event, 0);
                });
            }
        }, config.appId);
        config.remoteconfigObserver = function (type, obj) {
            if (type === 'onConfigApplySuccess') {
                StrategyTaskQueue.getInstance().addTask(async function () {
                    await TaskFlowManager.getInstance(obj.appId).applyNewConfig(obj.templateCode, obj.clientUserId);
                });
            } else if (type === 'onConfigChanged') {
                StrategyTaskQueue.getInstance().addTask(async function () {
                    await TaskFlowManager.getInstance(obj.appId).stopTasks(obj.templateCode, obj.clientUserId);
                });
            }
        };
        await SystemConfig.getInstance().loadLocalConfig();
        if (await SystemConfig.getInstance().isStratetyStop(config.appId)) return;
        if (popupStrategy !== undefined) {
            TaskFlowManager.getInstance(config.appId).popupStrategy = popupStrategy;
        }
        PlatformAPI.initRemoteConfig(config);
        StrategyTaskQueue.getInstance().addTask(async function () {
            await TaskFlowManager.getInstance(config.appId).loadLocalTask(config.triggerListener);
            logger.info('TDStrategy SDK init success with appId = ' + config.appId + ' and version = ' + Config.LIB_VERSION);
        });
        TDStrategy.initAppIds.push(config.appId);
    }

    static setLogPrintListener(listener) {
        logger.listener = listener;
    }

    static addClientParams(params) {
        AnalyticUtil.addClientParams(params);
    }

    static removeClientParam(key) {
        AnalyticUtil.removeClientParam(key);
    }

    static fetch() {
        AnalyticUtil.fetch();
    }

    static getSDKVersion(){
        return Config.LIB_VERSION;
    }

    static setCustomFetchParams(fetchParams, appId){
        AnalyticUtil.setCustomFetchParams(fetchParams,appId);
    }

    static removeCustomFetchParam(key, appId){
        AnalyticUtil.removeCustomFetchParam(key,appId);
    }

}
export default PlatformAPI.setGlobalData(TDStrategy);
