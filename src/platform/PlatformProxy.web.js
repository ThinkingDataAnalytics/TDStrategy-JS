import '../regenerator-runtime/runtime';
import WebInAppMessage from './WebInAppMessage';
const DB_NAME = 'thinkingdata';
const TABLE_NAME = 'data';
export default class PlatformProxy {

    constructor(api) {
        this.api = api;
    }

    static createInstance() {
        return new PlatformProxy(window);
    }

    static getRegisteredSDK(version) {
        const sdk = window.tdstrategy2024;
        if (sdk && typeof sdk.init === 'function' && typeof sdk.getSDKVersion === 'function' &&
            sdk.getSDKVersion() === version) {
            return sdk;
        }
    }

    getInAppMessagePresenter() {
        if (!this.inAppMessagePresenter) {
            this.inAppMessagePresenter = new WebInAppMessage(this.api);
        }
        return this.inAppMessagePresenter;
    }

    openDb() {
        return new Promise((resolve, _reject) => {
            const request = indexedDB.open(DB_NAME, 1);
            request.onerror = function (_event) {
                resolve(undefined);
            };
            request.onsuccess = function (event) {
                resolve(event.target.result);
            };
            request.onupgradeneeded = function (event) {
                const db = event.target.result;
                const objectStore = db.createObjectStore(TABLE_NAME, { keyPath: 'id', autoIncrement: true });
                objectStore.createIndex('key', 'key', { unique: true });
            };
        });
    }

    async setStorage(name, value) {
        if (!this.db) {
            this.db = await this.openDb();
        }
        return new Promise((resolve, _reject) => {
            const transaction = this.db.transaction(TABLE_NAME, 'readwrite');
            const store = transaction.objectStore(TABLE_NAME);
            const index = store.index('key');
            const request = index.get(name);
            request.onsuccess = function (event) {
                const result = event.target.result;
                if (result) {
                    result.value = value;
                    const updateRequest = store.put(result);
                    updateRequest.onsuccess = function () {
                        resolve(true);
                    };
                    updateRequest.onerror = function (_event) {
                        resolve(false);
                    };
                } else {
                    const addRequest = store.add({
                        key: name,
                        value: value
                    });
                    addRequest.onsuccess = function () {
                        resolve(true);
                    };
                    addRequest.onerror = function (_event) {
                        resolve(false);
                    };
                }
            };
            request.onerror = function (_event) {
                resolve(false);
            };
        });
    }

    async getStorage(name) {
        if (!this.db) {
            this.db = await this.openDb();
        }
        return new Promise((resolve, _reject) => {
            const transaction = this.db.transaction(TABLE_NAME, 'readonly');
            const store = transaction.objectStore(TABLE_NAME);
            const index = store.index('key');
            const request = index.get(name);
            request.onsuccess = function (event) {
                const result = event.target.result;
                if (result) {
                    resolve(result.value);
                } else {
                    resolve(undefined);
                }
            };
            request.onerror = function (_event) {
                resolve(undefined);
            };
        });
    }

    getStorageSync(_name) {
        return {};
    }

    getAnalyticGlobalData() {
        return this.api.tdanalytics2024;
    }

    get analyticsDebugOnlyMode() {
        return 'debug_only';
    }

    getConfigGlobalData() {
        return this.api.tdremoteconfig2024;
    }

    setGlobalData(data) {
        this.api.tdstrategy2024 = data;
    }

}
