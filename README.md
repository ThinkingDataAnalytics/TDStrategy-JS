# ThinkingData Strategy

Strategy 管理策略配置、事件触发、任务执行、频控和回执。Web 端可通过 npm 接入。小程序、小游戏和 Cocos Creator 继续使用各自的下载包。

## Web npm 接入

```sh
npm install thinkingdata-strategy@1.5.3 thinkingdata-browser@2.7.3
```

`thinkingdata-strategy` 精确依赖 `thinkingdata-browser@2.7.3`、`thinkingdata-rcc@1.3.5` 和 `thinkingdata-content-ui@1.0.2`。示例将业务代码直接导入的采集 SDK 也列为应用依赖。使用服务端渲染时，请在浏览器端加载这些模块。

```js
import TDAnalytics from 'thinkingdata-browser';
import TDStrategy from 'thinkingdata-strategy';

const appId = 'YOUR_APP_ID';
const serverUrl = 'https://example.com';

TDAnalytics.init({ appId, serverUrl });
TDStrategy.init({
    appId,
    serverUrl,
    popupStrategy: 'single',
    triggerListener(result) {
        console.log(result.taskId, result.content);
    }
});
```

将 `appId` 和 `serverUrl` 替换为实际项目配置。ESM 和 CommonJS 入口自动加载采集 SDK、RCC 和 Content UI。应用先初始化采集 SDK，再调用 `TDStrategy.init`。Strategy 会初始化 RCC 的 `td_strategy` 模板，业务无需为策略单独导入或初始化 RCC。

`TDStrategy.init` 返回 Promise，初始化完成时远程策略可能仍在拉取。需要监听拉取结果时可传入 `onFetchSuccess` 和 `onFetchFailure`。`TDStrategy.getSDKVersion()` 可在初始化前同步读取版本。

### Web 应用内消息

使用 ESM 或 CommonJS 时，无需额外导入 Content UI。若页面已加载 `window.TDContentUI`，Strategy 会复用该实例。迁移到 npm 时，建议移除旧版 Content UI 脚本，以使用随依赖安装的 1.0.2。

Content UI 负责展示弹窗，其他渠道的触发结果通过 `triggerListener` 返回。`popupStrategy` 可选 `single`（默认）、`queue` 和 `stack`。

### 入口和类型

包名和 `thinkingdata-strategy/web` 指向同一个 Web SDK。同一页面混用同版本的多个入口时，共享初始化状态。Strategy 首次初始化 RCC 后，配置读取、参数设置和拉取都沿用该 RCC 实例。包内包含 TypeScript 声明。

| 格式 | 包内文件 | 使用方式 |
| --- | --- | --- |
| ESM | `web/index.esm.mjs` | `import TDStrategy from 'thinkingdata-strategy'` |
| CommonJS | `web/index.cjs.js` | `const TDStrategy = require('thinkingdata-strategy')` |
| UMD | `web/index.umd.js` | 脚本加载后使用 `window.TDStrategy` |
| AMD | `web/index.amd.js` | 通过 RequireJS 加载并使用工厂返回的对象 |

从 v1.5.3 起，通过 jsDelivr 或 UNPKG 加载 `thinkingdata-strategy` 时，省略文件路径会默认加载 `web/index.umd.js`。

直接使用 UMD 或 AMD 文件时，先加载采集 SDK 和 RCC。如需展示应用内消息，再加载 Content UI 1.0.2 的 `td-content-ui.umd.min.js`，确保页面上有 `window.TDContentUI.contentUI.show`。最后加载 Strategy，初始化顺序与 npm 示例一致。

## 构建和验证

在仓库根目录执行 `npm install` 安装开发依赖。根工程为私有构建项目，Web npm 包和下载版统一使用根目录 `package.json` 的版本号。

| 命令 | 用途 |
| --- | --- |
| `npm run lint` | 检查源码 |
| `npm test` | 验证应用内消息、离线安装、模块入口和类型声明 |
| `npm run build:npm -- web` | 构建 Web npm 包至 `dist/npm/web/` |
| `npm run pack:npm -- web` | 重新构建并在仓库根目录生成 `thinkingdata-strategy-1.5.3.tgz` |
| `npm run build` | 交互式选择下载版构建目标 |
| `npm run release` | 整理本地下载版产物 |

npm 构建命令省略目标时默认选择 Web。以上命令均不会上传。联调时可将安装包复制到业务项目，执行 `npm install ./thinkingdata-strategy-1.5.3.tgz`。如果依赖版本在使用的 npm 仓库中尚不可用，请在同一条安装命令中提供匹配版本的采集、RCC 和 Content UI 本地 tgz。
