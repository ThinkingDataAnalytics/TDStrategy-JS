import '../regenerator-runtime/runtime';
export default class PlatformProxy {

    constructor(api, p) {
        this.api = api;
        this.platform = p;
    }

    static createInstance() {
        return this._createInstance('R_CURRENT_PLATFORM');
    }

    /* eslint-disable */
    static _createInstance(option) {
        switch (option) {
            case 'wechat_mp':
                return new PlatformProxy(wx, 'wechat_mp');
            case 'wechat_mg':
                return new PlatformProxy(wx, 'wechat_mg');
            case 'tt_mg':
                return new PlatformProxy(tt, 'tt_mg');
            case 'tt_mp':
                return new PlatformProxy(tt, 'tt_mp');
            case 'ks_mg':
                return new PlatformProxy(ks, 'ks_mg');
            case 'ks_mp':
                return new PlatformProxy(ks, 'ks_mp');
        }
    }
    /* eslint-enable */

    setStorage(name, value) {
        return new Promise((resolve, _reject) => {
            try {
                this.api.setStorage({
                    key: name,
                    data: value,
                    // encrypt:true,
                    success() {
                        resolve(true);
                    },
                    fail() {
                        resolve(false);
                    }
                });
            } catch (e) {
                resolve(false);
            }
        });
    }

    getStorage(name) {
        return new Promise((resolve, _reject) => {
            try {
                this.api.getStorage({
                    key: name,
                    // encrypt:true,
                    success(res) {
                        resolve(res.data);
                    },
                    fail() {
                        resolve(undefined);
                    }
                });
            } catch (e) {
                resolve(undefined);
            }
        });
    }

    getStorageSync(name) {
        try {
            return this.api.getStorageSync(name);
        } catch (e) {
            return undefined;
        }
    }

    /* eslint-disable */
    getAnalyticGlobalData() {
        if (this.platform === 'wechat_mg') {
            if (GameGlobal) {
                return GameGlobal.tdanalytics2024;
            }
        } else if (this.platform === 'ali_mp') {
            return global.tdanalytics2024;
        } else if (this.platform === 'tt_mp' || this.platform === 'ks_mp') {
            return this.api.tdanalytics2024;
        } else {
            return globalThis.tdanalytics2024;
        }
    }

    getConfigGlobalData() {
        if (this.platform === 'wechat_mg') {
            if (GameGlobal) {
                return GameGlobal.tdremoteconfig2024;
            }
        } else if (this.platform === 'ali_mp') {
            return global.tdremoteconfig2024;
        } else if (this.platform === 'tt_mp' || this.platform === 'ks_mp') {
            return this.api.tdremoteconfig2024
        } else {
            return globalThis.tdremoteconfig2024;
        }
    }

    setGlobalData(data) {
        if (this.platform === 'wechat_mg') {
            if (GameGlobal) {
                GameGlobal.tdstrategy2024 = data;
            }
        } else if (this.platform === 'ali_mp') {
            global.tdstrategy2024 = data;
        } else if (this.platform === 'tt_mp' || this.platform === 'ks_mp') {
            this.api.tdstrategy2024 = data;
        } else {
            globalThis.tdstrategy2024 = data;
        }
    }
    /* eslint-enable */

}
