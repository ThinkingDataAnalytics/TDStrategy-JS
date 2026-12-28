/* global cc */
import PlatformProxy from './PlatformProxy';
import PlatformProxyWeb from './PlatformProxy.web';
export default class PlatformProxyCC {
    static createInstance() {
        var CCPlatform = Object.freeze({
            'WECHAT_GAME': 104,
            'BYTEDANCE_GAME': 117,
            'ALI_GAME': 113,

            'WECHAT_MINI_GAME': 'WECHAT_GAME',
            'BYTEDANCE_MINI_GAME': 'BYTEDANCE_MINI_GAME',
            'ALIPAY_MINI_GAME': 'ALIPAY_MINI_GAME'
        });
        if (cc.sys.platform === CCPlatform.WECHAT_GAME || cc.sys.platform === CCPlatform.WECHAT_MINI_GAME) {
            return PlatformProxy._createInstance('wechat_mg');
        } else if (cc.sys.platform === CCPlatform.BYTEDANCE_GAME || cc.sys.platform === CCPlatform.BYTEDANCE_MINI_GAME) {
            return PlatformProxy._createInstance('tt_mg');
        } else if (cc.sys.platform === CCPlatform.ALI_GAME || cc.sys.platform === CCPlatform.ALIPAY_MINI_GAME) {
            return PlatformProxy.createInstance('ali_mg');
        } else {
            return PlatformProxyWeb.createInstance();
        }
    }
}
