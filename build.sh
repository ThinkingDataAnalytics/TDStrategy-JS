#!/bin/bash

# 打印提示信息。
# 例: PRINT "程序运行报错！" ERROR
PRINT(){
  RED='\033[1;31m'
  GREEN='\033[1;32m'
  YELLOW='\033[1;33m'
  BLUE='\033[1;34m'
  PINK='\033[1;35m'
  NC='\033[0m'

  case "$2" in
    error|ERROR|red|RED)
      echo -e "${RED}$1${NC}" ;;
    warn|WARN|yellow|YELLOW)
      echo -e "${YELLOW}$1${NC}" ;;
    info|INFO|green|GREEN)
      echo -e "${GREEN}$1${NC}" ;;
    blue|BLUE)
      echo -e "${BLUE}$1${NC}" ;;
    pink|PINK)
      echo -e "${PINK}$1${NC}" ;;
    *)
      echo "$1"
  esac
}

PRINT_USAGE() {
  PRINT "Usage: ./build.sh [arguments] " WARN
  PRINT "  build: build TA mini program SDK"
  PRINT "  release: prepare release version of TA mini program SDK"
}

releaseMPMG()
{
  # 小程序 SDK 包名
  PACKAGE_MP="ta_mp_sdk"

  # 小游戏 SDK 包名
  PACKAGE_MG="ta_mg_sdk"

  if [ ! -d release/$PACKAGE_MP ]; then
    mkdir -p release/$PACKAGE_MP
    echo created folder release/$PACKAGE_MP
  fi

  ################################
  PRINT "开始发布小程序 SDK" INFO
  ################################
  if [ ! -f build/tdstrategy.wx.js ]; then
    PRINT "警告: build/tdstrategy.wx.js 不存在, 跳过微信小程序..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.wx.js -c -m -o release/$PACKAGE_MP/tdstrategy.wx.min.js
    echo created release/$PACKAGE_MP/tdstrategy.wx.min.js
  fi

  if [ ! -f build/tdstrategy.my.js ]; then
    PRINT "警告: build/tdstrategy.my.js 不存在, 跳过支付宝小程序..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.my.js -c -m -o release/$PACKAGE_MP/tdstrategy.my.min.js
    echo created release/$PACKAGE_MP/tdstrategy.my.min.js
  fi

  if [ ! -f build/tdstrategy.tt.js ]; then
    PRINT "警告: build/tdstrategy.tt.js 不存在, 跳过抖音小程序..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.tt.js -c -m -o release/$PACKAGE_MP/tdstrategy.tt.min.js
    echo created release/$PACKAGE_MP/tdstrategy.tt.min.js
  fi

  if [ ! -f build/tdstrategy.ks.js ]; then
    PRINT "警告: build/tdstrategy.ks.js 不存在, 跳过快手小程序..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.ks.js -c -m -o release/$PACKAGE_MP/tdstrategy.ks.min.js
    echo created release/$PACKAGE_MP/tdstrategy.ks.min.js
  fi

  if [ ! -d release/$PACKAGE_MG ]; then
    mkdir -p release/$PACKAGE_MG
    echo created folder release/$PACKAGE_MG
  fi

  ################################
  PRINT "开始发布小游戏 SDK" INFO
  ################################
  if [ ! -f build/tdstrategy.mg.wx.js ]; then
    PRINT "警告: build/tdstrategy.mg.wx.js 不存在, 跳过微信小游戏..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.mg.wx.js -c -m -o release/$PACKAGE_MG/tdstrategy.mg.wx.min.js
    echo created release/$PACKAGE_MP/tdstrategy.mg.wx.min.js
  fi

  if [ ! -f build/tdstrategy.mg.my.js ]; then
    PRINT "警告: build/tdstrategy.mg.my.js 不存在, 跳过支付宝小游戏..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.mg.my.js -c -m -o release/$PACKAGE_MG/tdstrategy.mg.my.min.js
    echo created release/$PACKAGE_MG/tdstrategy.mg.my.min.js
  fi

  if [ ! -f build/tdstrategy.mg.tt.js ]; then
    PRINT "警告: build/tdstrategy.mg.tt.js 不存在, 跳过抖音小游戏..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.mg.tt.js -c -m -o release/$PACKAGE_MG/tdstrategy.mg.tt.min.js
    echo created release/$PACKAGE_MG/tdstrategy.mg.tt.min.js
  fi

  if [ ! -f build/tdstrategy.mg.ks.js ]; then
    PRINT "警告: build/tdstrategy.mg.ks.js 不存在, 跳过快手小游戏..." WARN
  else
    ./node_modules/.bin/uglifyjs build/tdstrategy.mg.ks.js -c -m -o release/$PACKAGE_MG/tdstrategy.mg.ks.min.js
    echo created release/$PACKAGE_MG/tdstrategy.mg.ks.min.js
  fi

}

releaseWEB(){

  PACKAGE_WEB="ta_web_sdk"

  if [ ! -d release/$PACKAGE_WEB ]; then
    mkdir -p release/$PACKAGE_WEB
    echo created folder release/$PACKAGE_WEB
  fi

  if [ -f build/tdstrategy.umd.js ]; then
    ./node_modules/.bin/uglifyjs build/tdstrategy.umd.js -c -m -o release/$PACKAGE_WEB/tdstrategy.umd.min.js
    echo created release/$PACKAGE_WEB/tdstrategy.umd.min.js
  fi

  if [ -f build/tdstrategy.cjs.js ]; then
    ./node_modules/.bin/uglifyjs build/tdstrategy.cjs.js -c -m -o release/$PACKAGE_WEB/tdstrategy.cjs.min.js
    echo created release/$PACKAGE_WEB/tdstrategy.cjs.min.js
  fi

  if [ -f build/tdstrategy.esm.js ]; then
    ./node_modules/.bin/terser build/tdstrategy.esm.js --output release/$PACKAGE_WEB/tdstrategy.esm.min.js --module
    echo created release/$PACKAGE_WEB/tdstrategy.esm.min.js
  fi

  if [ -f build/tdstrategy.amd.js ]; then
    ./node_modules/.bin/uglifyjs build/tdstrategy.amd.js -c -m -o release/$PACKAGE_WEB/tdstrategy.amd.min.js
    echo created release/$PACKAGE_WEB/tdstrategy.amd.min.js
  fi

}

releaseLayaSDK()
{
  PACKAGE_LAYA="ta_laya_sdk"
  if [ ! -d release/$PACKAGE_LAYA ]; then
    mkdir -p release/$PACKAGE_LAYA
    echo created folder release/$PACKAGE_LAYA
  fi
  ./node_modules/.bin/rollup -c --environment BUILD:COMPRESS,SRC:build/tdanalytics.mg.laya.js,DST:release/$PACKAGE_LAYA/tdanalytics.mg.laya.min.js
  ./node_modules/.bin/rollup -c --environment BUILD:COMPRESS,SRC:build/tdanalytics.mg.layats.js,DST:release/$PACKAGE_LAYA/tdanalytics.mg.layats.min.js
  cp assets/tdanalytics.laya.d.ts release/$PACKAGE_LAYA/ 
  cp assets/README.LAYA.md release/$PACKAGE_LAYA/README.md
  cp -rf src/native/laya/ios release/$PACKAGE_LAYA/
  cp -rf src/native/laya/android release/$PACKAGE_LAYA/
  cd release
  pkgName="${PACKAGE_LAYA}_${npm_package_version}.zip"
  zip -q -r $PACKAGE_LAYA $PACKAGE_LAYA
  zip -q -r $pkgName $PACKAGE_LAYA
  echo created release/$pkgName
  cd ..
}

releaseEgretSDK()
{
  PACKAGE_EGRET="ta_egret_sdk"
  if [ ! -d release/$PACKAGE_EGRET ]; then
    mkdir -p release/$PACKAGE_EGRET
    echo created folder release/$PACKAGE_EGRET
  fi
  ./node_modules/.bin/uglifyjs build/tdanalytics.mg.egret.js -c -m -o release/$PACKAGE_EGRET/tdanalytics.mg.egret.min.js
  cp assets/tdanalytics.egret.d.ts release/$PACKAGE_EGRET/ 
  cp assets/README.EGRET.md release/$PACKAGE_EGRET/README.md
  cp -rf src/native/egret/ios release/$PACKAGE_EGRET/
  cp -rf src/native/egret/android release/$PACKAGE_EGRET/
  cd release
  pkgName="${PACKAGE_EGRET}_${npm_package_version}.zip"
  zip -q -r $PACKAGE_EGRET $PACKAGE_EGRET
  zip -q -r $pkgName $PACKAGE_EGRET
  echo created release/$pkgName
  cd ..
}

releaseCocosCreatorSDK()
{
  PACKAGE_COCOS="ta_cocoscreator_sdk"
  if [ ! -d release/$PACKAGE_COCOS ]; then
    mkdir -p release/$PACKAGE_COCOS
    echo created folder release/$PACKAGE_COCOS
  fi
  ./node_modules/.bin/uglifyjs build/tdstrategy.mg.cc.js -c -m -o release/$PACKAGE_COCOS/tdstrategy.mg.cc.min.js
  cp assets/tdstrategy.cc.d.ts release/$PACKAGE_COCOS/
  cp -rf src/native/cc/ios release/$PACKAGE_COCOS/
  cp -rf src/native/cc/android release/$PACKAGE_COCOS/
  cp -rf src/native/cc/openharmony release/$PACKAGE_COCOS/
  cd release
  pkgName="${PACKAGE_COCOS}_${npm_package_version}.zip"
  zip -q -r $PACKAGE_COCOS $PACKAGE_COCOS
  zip -q -r $pkgName $PACKAGE_COCOS
  echo created release/$pkgName
  cd ..
}

releaseUniAppSDK(){
  PACKAGE_UNIAPP="ta_uniapp_sdk"
  if [ ! -d release/$PACKAGE_UNIAPP ]; then
    mkdir -p release/$PACKAGE_UNIAPP
    echo created folder release/$PACKAGE_UNIAPP
  fi
  # ./node_modules/.bin/uglifyjs build/tdanalytics.uniapp.js -c -m -o --comments - "all" release/$PACKAGE_UNIAPP/tdanalytics.uniapp.min.js
  cp build/tdanalytics.uniapp.js release/$PACKAGE_UNIAPP/tdanalytics.uniapp.js
  cp assets/tdanalytics.uniapp.d.ts release/$PACKAGE_UNIAPP/
  cp assets/README.UNI.md release/$PACKAGE_UNIAPP/README.md
  cd release
  pkgName="${PACKAGE_UNIAPP}_${npm_package_version}.zip"
  zip -q -r $pkgName $PACKAGE_UNIAPP
  zip -q -r $PACKAGE_UNIAPP $PACKAGE_UNIAPP
  echo created release/$pkgName
  cd ..
}

runLint() {
  PRINT "开始检查源代码" INFO
  npm run lint;
  PRINT "源代码检查完毕" INFO
  echo
}

release() {

  PRINT "开始发布小程序、小游戏 SDK" INFO
  releaseMPMG
  PRINT "小程序、小游戏 SDK 发布完成" INFO
  echo

  PRINT "开始发布WEB SDK" INFO
  releaseWEB
  PRINT "WEB SDK 发布完成" INFO
  echo

  # PRINT "开始发布 LAYA SDK" INFO
  # releaseLayaSDK
  # PRINT "LAYA SDK 发布完成" INFO
  # echo

  # PRINT "开始发布 EGRET SDK" INFO
  # releaseEgretSDK
  # PRINT "EGRET SDK 发布完成" INFO
  # echo

  PRINT "开始发布 COCOS CREATOR SDK" INFO
  releaseCocosCreatorSDK
  PRINT "COCOS CREATOR SDK 发布完成" INFO
  echo

  # PRINT "开始发布 UNIAPP SDK" INFO
  # releaseUniAppSDK
  # PRINT "UNIAPP SDK 发布完成" INFO
  # echo

  PRINT "发布完毕" INFO
  echo
}

if [ ! -d build ]; then
  mkdir build
fi

if [ -z "$1" ]; then
  runLint
  PRINT "开始打包全部平台" INFO
  ./node_modules/.bin/rollup -c

  release
elif [ "$1" == "build" ]; then
  runLint
  PRINT "TA SDK 目前支持以下目标平台选项:"
  echo

  PRINT "小程序" PINK
  echo "[P1] 微信小程序"
  echo "[P2] 百度小程序"
  echo "[P3] 支付宝小程序"
  echo "[P4] 钉钉小程序"
  echo "[P5] 抖音小程序"
  echo "[P6] 快手小程序"
  echo "[P9] 快应用"
  echo "[P10] QQ小程序"
  echo "[P11] 京东小程序"
  echo "[P12] 360小程序"
  echo

  PRINT "三方框架" PINK
  echo "[U1] uni-app"
  echo

  PRINT "小游戏" PINK
  echo "[G1] 微信小游戏"
  echo "[G2] QQ 小游戏"
  echo "[G3] 抖音小游戏"
  echo "[G4] 百度小游戏"
  echo "[G5] 哔哩哔哩小游戏"
  echo "[G6] 支付宝小游戏"
  echo "[G7] 快手小游戏"
  echo

  PRINT "快游戏" PINK
  echo "[Q1] OPPO 快游戏"
  echo "[Q2] VIVO 快游戏"
  echo "[Q3] 华为快游戏"
  echo "[Q4] 小米快游戏"
  echo "[Q5] 魅族快游戏"
  echo

  PRINT "游戏引擎" PINK
  echo "[E1] Laya"
  echo "[E2] Egret"
  echo "[E3] CocosCreator"
  echo

  PRINT "WEB" PINK
  echo "[W] WEB"
  echo

  PRINT "输入您需要打包的平台编号(全部打包请按回车键):" 

  read option

  echo
  case "$option" in 
    P1)
      PRINT "开始打包微信小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:WECHAT_MP
      ;;
    P2)
      PRINT "开始打包百度小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:BAIDU_MP
      ;;
    P3)
      PRINT "开始打包支付宝小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:ALIPAY_MP
      ;;
    P4)
      PRINT "开始打包钉钉小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:DINGDING_MP
      ;;
    P5)
      PRINT "开始打包抖音小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:DY_MP
      ;;
    P6)
      PRINT "开始打包快手小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:KS_MP
      ;;
    P9)
      PRINT "开始打包快应用 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:QUICK_APP
      ;;
    P10)
      PRINT "开始打包QQ小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:QQ_MP
      ;;
    P11)
      PRINT "开始打包京东小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:JD_MP
      ;;
    P12)
      PRINT "开始打包360小程序 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:QH_MP
      ;;
    U1)
      PRINT "开始打包uni_app SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:UNI_APP
      ;;  
    G1)
      PRINT "开始打包微信小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:WECHAT_MG
      ;;
    G2)
      PRINT "开始打包 QQ 小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:QQ_MG
      ;;
    G3)
      PRINT "开始打包抖音小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:DY_MG
      ;;
    G4)
      PRINT "开始打包百度小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:BAIDU_MG
      ;;
    G5)
      PRINT "开始打包哔哩哔哩小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:BILIBILI_MG
      ;;
    G6)
      PRINT "开始打包支付宝小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:ALIPAY_MG
      ;;
    G7)
      PRINT "开始打包快手小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:KS_MG
      ;;
    Q1)
      PRINT "开始打包 OPPO 小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:OPPO_MG
      ;;
    Q2)
      PRINT "开始打包 VIVO 小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:VIVO_MG
      ;;
    Q3)
      PRINT "开始华为快游戏SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:HUAWEI_MG
      ;;
    Q4)
      PRINT "开始打包小米快游戏SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:XIAOMI_MG
      ;;
    Q5)
      PRINT "开始打包魅族快游戏SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:MZ_MG
      ;;
    E1)
      PRINT "开始打包 LAYA 小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:LAYA_MG
      ;;
    E2)
      PRINT "开始打包 EGRET 小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:EGRET_MG
      releaseEgretSDK
      ;;
    E3)
      PRINT "开始打包 Cocos Creator 小游戏 SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:COCOSCREATOR_MG
      ;;
    W)
      PRINT "开始打包 WEB SDK" INFO
      ./node_modules/.bin/rollup -c --environment BUILD:WEB
      ;;
    *)
      if [ -z "$option" ]; then
        PRINT "开始打包全部平台" INFO
        ./node_modules/.bin/rollup -c 
        echo
        PRINT "打包任务完成! 如需发布最终版本可执行 npm run release" INFO
        echo
      else
        PRINT "错误: 未知平台选项: [$option] !!!" ERROR
      fi
      ;;
  esac
elif [ "$1" == "release" ]; then
  release
elif [ "$1" == "release-uniapp" ]; then
  ./node_modules/.bin/rollup -c --environment BUILD:UNI_APP
  releaseUniAppSDK
else
  PRINT_USAGE
fi

