// AnalyticUtil 在模块求值时读取全局实例，必须先注册采集和 RCC。
import 'thinkingdata-browser';
import 'thinkingdata-rcc';
import * as TDContentUI from 'thinkingdata-content-ui';

// Content UI 的模块入口不注册全局对象，混用脚本和 npm 时沿用页面已有的实例。
if (!window.TDContentUI) {
    window.TDContentUI = TDContentUI;
}

export { default } from './TDStrategy';
