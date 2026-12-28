import {
    _
} from '../utils';
import { Config } from '../Config';
import PlatformAPI from '../PlatformAPI';
const TD_SYSTEM_CONFIG = 'td_system_config';
const STRATEGY_CLIENT = 'strategy_client';
export default class SystemConfig {

    constructor() {
        this.systemConfigs = [];
    }

    static getInstance() {
        if (!SystemConfig.instance) {
            SystemConfig.instance = new SystemConfig();
        }
        return SystemConfig.instance;
    }

    async loadLocalConfig() {
        var configList = await PlatformAPI.getStorage(TD_SYSTEM_CONFIG);
        if (_.isArray(configList)) {
            for (let i = 0; i < configList.length; i++) {
                var conf = configList[i];
                if (conf.plat === STRATEGY_CLIENT) {
                    this.systemConfigs.push(conf);
                }
            }
        }
    }

    async isStratetyStop(appId) {
        if (!this.systemConfigs || this.systemConfigs.length === 0) {
            await this.loadLocalConfig();
        }
        for (let i = 0; i < this.systemConfigs.length; i++) {
            var conf = this.systemConfigs[i];
            if (conf.appId === appId) {
                if (conf.disabled) return true;
                if (!_.isArray(conf.disabledVersionList)) return false;
                return conf.disabledVersionList.includes(Config.LIB_VERSION);
            }
        }
        return false;
    }
}
