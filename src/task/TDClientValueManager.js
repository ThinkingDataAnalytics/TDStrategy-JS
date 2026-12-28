import PlatformAPI from '../PlatformAPI';
import { _ } from '../utils.js';
const TABLE_NAME_STRATEGY_INFO = 't_strategy_info';
const KEY_CLIENT_VALUE = 'client_value';
const TDClientValueManager = {

    addClientParams: async function (params) {
        if (!params) return;
        await this.loadLocalClientParams();
        _.extend(this.mClientValueParams, params);
        await PlatformAPI.setStorage(TABLE_NAME_STRATEGY_INFO, {
            [KEY_CLIENT_VALUE]: this.mClientValueParams
        });
    },

    removeClientParam: async function (key) {
        if (key === undefined) return;
        await this.loadLocalClientParams();
        delete this.mClientValueParams[key];
        await PlatformAPI.setStorage(TABLE_NAME_STRATEGY_INFO, {
            [KEY_CLIENT_VALUE]: this.mClientValueParams
        });
    },

    get: function (key) {
        if (key === undefined) return undefined;
        if (!this.mClientValueParams) {
            let strategyInfo = PlatformAPI.getStorageSync(TABLE_NAME_STRATEGY_INFO);
            if (strategyInfo) {
                this.mClientValueParams = strategyInfo[KEY_CLIENT_VALUE];
            }
        }
        if (!this.mClientValueParams) {
            this.mClientValueParams = {};
        }
        return this.mClientValueParams[key];
    },

    loadLocalClientParams: async function () {
        if (!this.mClientValueParams) {
            let strategyInfo = await PlatformAPI.getStorage(TABLE_NAME_STRATEGY_INFO);
            if (strategyInfo) {
                this.mClientValueParams = strategyInfo[KEY_CLIENT_VALUE];
            }
        }
        if (!this.mClientValueParams) {
            this.mClientValueParams = {};
        }
    }


};
export default TDClientValueManager;
