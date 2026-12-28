import '../regenerator-runtime/runtime';
export default class PlatformProxy {

    constructor(api, mp) {
        this.api = api;
        this.mp = mp;
    }

    static createInstance() {
        return this._createInstance('R_CURRENT_PLATFORM');
    }

    /* eslint-disable */
    static _createInstance(option) {
        switch (option) {
            case 'ali_mp':
                return new PlatformProxy(my, true);
            case 'ali_mg':
                return new PlatformProxy(my, false);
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
            return this.api.getStorageSync({
                key: name
            });
        } catch (e) {
            return undefined;
        }
    }

    /* eslint-disable */
    getAnalyticGlobalData() {
        if (this.mp) {
            return global.tdanalytics2024;
        } else {
            return globalThis.tdanalytics2024;
        }
    }

    getConfigGlobalData() {
        if (this.mp) {
            return global.tdremoteconfig2024;
        } else {
            return globalThis.tdremoteconfig2024;
        }
    }

    setGlobalData(data) {
        if (this.mp) {
            global.tdstrategy2024 = data;
        } else {
            globalThis.tdstrategy2024 = data;
        }
    }
    /* eslint-enable */

}
