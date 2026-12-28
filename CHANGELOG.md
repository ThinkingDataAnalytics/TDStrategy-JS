# Strategy SDK 更新日志

v1.5.0 和 v1.5.1 采用实际发布日期。更早版本采用 Git 标签对应提交的北京时间日期。

## v1.5.3 (2026-12-28)

**依赖** `TDRemoteConfig 1.3.5`、`TDAnalytics 2.7.3`、`TDContentUI 1.0.2`

- 修复通过 jsDelivr 或 UNPKG 的包名地址加载 Web SDK 时报 `require is not defined`、无法使用 `window.TDStrategy` 的问题。两个 CDN 默认加载 `web/index.umd.js`，`main` 继续指向 `web/index.cjs.js`。
- Web npm 包的依赖升级至 `thinkingdata-browser@2.7.3`、`thinkingdata-rcc@1.3.5` 和 `thinkingdata-content-ui@1.0.2`。

## v1.5.2 (2026-12-25)

**依赖** `TDRemoteConfig 1.3.4`、`TDAnalytics 2.7.2`、`TDContentUI 1.0.1`

- Web 端新增 npm 包 `thinkingdata-strategy`，提供 ESM、CommonJS、UMD、AMD 入口和 TypeScript 类型声明。
- ESM 和 CommonJS 入口自动加载采集 SDK、RCC 和 Content UI。业务初始化采集 SDK 后可直接初始化 Strategy，展示应用内消息无需额外加载脚本。
- Web 同一页面加载同版本的多个入口时共享策略实例，避免并发初始化同一应用时重复注册观察器和拉取策略配置。

## v1.5.1 (2026-12-17)

**依赖** `TDRemoteConfig 1.3.3`、`TDAnalytics 2.7.1`、`TDContentUI 1.0.0`

- 即时触发的 Web 图文弹窗标题和正文支持触发事件属性及默认值。
- 修复账号 ID 缺失时可能错误命中账号等值条件的问题。

## v1.5.0 (2026-12-16)

**依赖** `TDRemoteConfig 1.3.3`、`TDAnalytics 2.7.1`、`TDContentUI 1.0.0`

- Web 策略 SDK 接入 Content UI，用于展示命中的应用内消息。
- Web 新增 `popupStrategy`，支持 `single`（默认）、`queue` 和 `stack`。
- Web 应用内消息先记录触发成功回执（`6`）和频控，再处理弹窗。展示后上报 `14`，点击业务按钮 1 或 2 分别上报 `15` 或 `16`。
- Web 支持「今日不再显示」，按任务时区在次日零点解除抑制，未配置任务时区时使用浏览器时区。
- 修复配置刷新期间的用户归属问题。已经开始遍历任务的事件继续使用原用户的任务表。

## v1.4.0 (2026-09-01)

**依赖** `TDRemoteConfig >= 1.3.1`、`TDAnalytics >= 3.8.0`（Cocos Creator）

- 用户疲劳和任务频控支持按小时或分钟计数。
- 新增 Cocos Creator 鸿蒙平台适配。
- Cocos Creator 补齐 `getSDKVersion()` 和自定义拉取参数接口。
- 修复 `removeCustomFetchParam()` 错误地删除客户端参数的问题。
- 优化「依次完成」触发条件的计算。

## v1.3.0 (2026-01-06)

**依赖** `TDRemoteConfig`、`TDAnalytics`

- 新增「每依次完成」和「完成 A 未完成 B」触发方式。
- 修复策略全局开关判断和数组包含、不包含条件的匹配逻辑。

## v1.2.1 (2025-08-07)

**依赖** `TDRemoteConfig`、`TDAnalytics`

- 支持自定义策略配置拉取参数，新增 `getSDKVersion()` 接口。
- 修复部分测试任务不触发的问题。

## v1.2.0 (2025-06-16)

**依赖** `TDRemoteConfig`、`TDAnalytics`

- 支持多时间窗口和按事件属性累计触发任务。
- 新增 Cocos Creator Android 和 iOS 原生策略 SDK 桥接。
- 修复客户端参数、任务时间和空值判断问题。

## v1.1.1 (2025-05-09)

**依赖** `TDRemoteConfig`、`TDAnalytics`

- 新增支付宝小程序、抖音小程序和小游戏、快手小程序和小游戏适配，并更新微信小程序适配。
- 修复部分测试任务不触发的问题。

## v1.1.0 (2025-02-08)

**依赖** `TDRemoteConfig`、`TDAnalytics`

- 新增 Web 平台适配和客户端参数支持。
- 完善支付宝小游戏策略适配。

## v1.0.0 (2024-10-23)

**依赖** `TDRemoteConfig`、`TDAnalytics`

- 首个带版本标签的 Strategy SDK，支持微信小程序、微信小游戏和支付宝小游戏。
- 提供事件触发、受众筛选、疲劳与频控和触发回执。
