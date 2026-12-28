/* eslint-disable no-undef */
import replace from 'rollup-plugin-replace';
import babel from 'rollup-plugin-babel';
import { terser } from 'rollup-plugin-terser';

const sdkVersion = require('./package.json').version;

const BUILD_CONFIG = {};
if (process.env.BUILD) {
  BUILD_CONFIG[process.env.BUILD] = true;
} else {
  BUILD_CONFIG.ALL = true;
}

const platforms = [];
var addConfig = function (input,output, proxy, currentPlatform) {
  platforms.push({
    input: input,
    output: {
      file: output,
      name: 'strategy',
      format: 'cjs'
    },
    plugins: [
      replace({
        include: ['src/Config.js', 'src/PlatformAPI.js', 'src/platform/' + proxy],
        R_VERSION: sdkVersion,
        R_PLATFORM_PROXY: './platform/' + proxy,
        R_CURRENT_PLATFORM: currentPlatform
      }),
      babel({
        exclude: 'node_modules/**'
      })
    ]
  });
};
//微信小程序
if (BUILD_CONFIG.WECHAT_MP || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.wx.js', 'PlatformProxy.js', 'wechat_mp');
}
//微信小游戏
if (BUILD_CONFIG.WECHAT_MG || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.mg.wx.js', 'PlatformProxy.js', 'wechat_mg');
}
//支付宝小程序
if (BUILD_CONFIG.ALIPAY_MP || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.my.js', 'PlatformProxy.my.js', 'ali_mp');
}
//支付宝小游戏
if (BUILD_CONFIG.ALIPAY_MG || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.mg.my.js', 'PlatformProxy.my.js', 'ali_mg');
}
//抖音小游戏
if (BUILD_CONFIG.DY_MG || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.mg.tt.js', 'PlatformProxy.js', 'tt_mg');
}
//抖音小程序
if (BUILD_CONFIG.DY_MP || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.tt.js', 'PlatformProxy.js', 'tt_mp');
}
//快手小游戏
if (BUILD_CONFIG.KS_MG || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.mg.ks.js', 'PlatformProxy.js', 'ks_mg');
}
//快手小程序
if (BUILD_CONFIG.KS_MP || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.js','build/tdstrategy.ks.js', 'PlatformProxy.js', 'ks_mp');
}

var addWebConfig = function (format, npmFile) {
  const loadDependencies = npmFile && (format === 'esm' || format === 'cjs');
  platforms.push({
    input: loadDependencies ? 'src/TDStrategy.npm.js' : 'src/TDStrategy.js',
    external: loadDependencies ? Object.keys(require('./npm/web.json').dependencies) : [],
    output: {
      file: npmFile ? 'dist/npm/web/web/' + npmFile : 'build/tdstrategy.' + format + '.js',
      name: 'TDStrategy',
      format: format
    },
    plugins: [
      replace({
        include: ['src/Config.js', 'src/PlatformAPI.js'],
        R_VERSION: sdkVersion,
        R_PLATFORM_PROXY: './platform/PlatformProxy.web.js',
      }),
      babel({
        exclude: 'node_modules/**'
      }),
      npmFile && terser({ numWorkers: 1, sourcemap: false })
    ]
  });
}

if (BUILD_CONFIG.NPM) {
  addWebConfig('esm', 'index.esm.mjs');
  addWebConfig('cjs', 'index.cjs.js');
  addWebConfig('umd', 'index.umd.js');
  addWebConfig('amd', 'index.amd.js');
}

if (BUILD_CONFIG.WEB || BUILD_CONFIG.ALL) {
  addWebConfig('umd');
  addWebConfig('cjs');
  addWebConfig('amd');
  addWebConfig('esm');
}

if (BUILD_CONFIG.COCOSCREATOR_MG || BUILD_CONFIG.ALL) {
  addConfig('src/TDStrategy.cc.js', 'build/tdstrategy.mg.cc.js', 'PlatformProxy.cc.js');
}

export default platforms;
