/* global jsb */
import TDStrategyJS from './TDStrategy';
import PlatformAPI from './PlatformAPI';
import { _ } from './utils';
class TDStrategy {

    static async init(config) {
        if (!config) return;
        if (!config.appId || !config.serverUrl) return;
        let mode = config.debugMode === 'debug' ? 1 : 0;
        let hasListener = config.triggerListener ? true : false;
        let enableLog = config.enableLog ? config.enableLog : false;
        if (_.isCCAndroid()) {
            if (hasListener) {
                window._strategyTriggerListener = function (triggerResult) {
                    config.triggerListener(JSON.parse(triggerResult));
                };
            }
            jsb.reflection.callStaticMethod('com/cocos/game/TDStrategyProxyApi', 'init', '(Ljava/lang/String;Ljava/lang/String;IZZ)V', config.appId, config.serverUrl, mode, enableLog, hasListener);
        } else if (_.isCCIOS()) {
            if (hasListener) {
                window._strategyTriggerListener = function (triggerResult) {
                    config.triggerListener(JSON.parse(triggerResult));
                };
            }
            jsb.reflection.callStaticMethod('TDStrategyProxyApi', 'initWithAppId:serverUrl:mode:enableLog:hasTriggerListener:', config.appId, config.serverUrl, mode, enableLog, hasListener);
        } else if (_.isCCOpenHarmony()) {
            if (hasListener) {
                window._strategyTriggerListener = function (triggerResult) {
                    config.triggerListener(typeof triggerResult === 'string' ? JSON.parse(triggerResult) : triggerResult);
                };
            }
            _.callCCOpenHarmonyMethod('init', JSON.stringify({
                appId: config.appId,
                serverUrl: config.serverUrl,
                mode: mode,
                enableLog: enableLog,
                hasListener: hasListener
            }));
        } else {
            TDStrategyJS.init(config);
        }
    }

    static setLogPrintListener(listener) {
        if (_.isCCAndroid()) {
            //to-do
        } else if (_.isCCIOS()) {
            //to-do
        } else if (_.isCCOpenHarmony()) {
            //to-do
        } else {
            TDStrategyJS.setLogPrintListener(listener);
        }
    }

    static addClientParams(params) {
        if (_.isCCAndroid()) {
            let valueStr = _.isObject(params) ? JSON.stringify(params) : '{}';
            jsb.reflection.callStaticMethod('com/cocos/game/TDStrategyProxyApi', 'addClientParams', '(Ljava/lang/String;)V', valueStr);
        } else if (_.isCCIOS()) {
            let valueStr = _.isObject(params) ? JSON.stringify(params) : '{}';
            jsb.reflection.callStaticMethod('TDStrategyProxyApi', 'addClientParams:', valueStr);
        } else if (_.isCCOpenHarmony()) {
            _.callCCOpenHarmonyMethod('addClientParams', JSON.stringify({
                params: _.isObject(params) ? params : {}
            }));
        } else {
            TDStrategyJS.addClientParams(params);
        }
    }

    static removeClientParam(key) {
        if (_.isCCAndroid()) {
            jsb.reflection.callStaticMethod('com/cocos/game/TDStrategyProxyApi', 'removeClientParam', '(Ljava/lang/String;)V', key);
        } else if (_.isCCIOS()) {
            jsb.reflection.callStaticMethod('TDStrategyProxyApi', 'removeClientParam:', key);
        } else if (_.isCCOpenHarmony()) {
            _.callCCOpenHarmonyMethod('removeClientParam', key || '');
        } else {
            TDStrategyJS.removeClientParam(key);
        }
    }

    static fetch() {
        if (_.isCCAndroid()) {
            jsb.reflection.callStaticMethod('com/cocos/game/TDStrategyProxyApi', 'fetch', '()V');
        } else if (_.isCCIOS()) {
            jsb.reflection.callStaticMethod('TDStrategyProxyApi', 'fetch');
        } else if (_.isCCOpenHarmony()) {
            _.callCCOpenHarmonyMethod('fetch', '');
        } else {
            TDStrategyJS.fetch();
        }
    }

    static getSDKVersion() {
        return TDStrategyJS.getSDKVersion();
    }

    static setCustomFetchParams(fetchParams, appId) {
        TDStrategyJS.setCustomFetchParams(fetchParams, appId);
    }

    static removeCustomFetchParam(key, appId) {
        TDStrategyJS.removeCustomFetchParam(key, appId);
    }

}
PlatformAPI.setGlobalData(TDStrategy);
export default TDStrategy;
window['TDStrategy'] = TDStrategy;
