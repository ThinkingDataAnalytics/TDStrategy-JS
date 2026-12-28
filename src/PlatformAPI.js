import PlatformProxy from 'R_PLATFORM_PROXY';

export default class PlatformAPI {

    static _getCurrentPlatform() {
        return this.currentPlatform || (this.currentPlatform = PlatformProxy.createInstance());
    }

    static setStorage(name, value) {
        return this._getCurrentPlatform().setStorage(name, value);
    }

    static getStorage(name) {
        return this._getCurrentPlatform().getStorage(name);
    }

    static getStorageSync(name) {
        return this._getCurrentPlatform().getStorageSync(name);
    }

    static getAnalyticGlobalData() {
        return this._getCurrentPlatform().getAnalyticGlobalData();
    }

    static getAnalyticsDebugOnlyMode() {
        return this._getCurrentPlatform().analyticsDebugOnlyMode || 'debugOnly';
    }

    static getConfigGlobalData() {
        return this.initializedRemoteConfig || this._getCurrentPlatform().getConfigGlobalData();
    }

    static initRemoteConfig(config) {
        const remoteConfig = this.getConfigGlobalData();
        remoteConfig.init(config);
        // 宿主重复加载 RCC 后，策略读写仍需使用注册了策略观察器的实例。
        this.initializedRemoteConfig = remoteConfig;
    }

    static setGlobalData(data) {
        if (PlatformProxy.getRegisteredSDK) {
            const registered = PlatformProxy.getRegisteredSDK(data.getSDKVersion());
            if (registered) return registered;
        }
        this._getCurrentPlatform().setGlobalData(data);
        return data;
    }

    static getInAppMessagePresenter() {
        const platform = this._getCurrentPlatform();
        if (platform.getInAppMessagePresenter) {
            return platform.getInAppMessagePresenter();
        }
    }

}
