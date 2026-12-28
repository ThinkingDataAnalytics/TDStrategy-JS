const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { version } = require('../package.json');

const root = resolve(__dirname, '..');
const dir = realpathSync(mkdtempSync(join(tmpdir(), 'strategy-npm-')));
const name = 'thinkingdata-strategy';
const expectedDependencies = {
    'thinkingdata-browser': '2.7.3',
    'thinkingdata-rcc': '1.3.5',
    'thinkingdata-content-ui': '1.0.2'
};
const load = createRequire(join(dir, 'consumer.cjs'));
const npm = (args, cwd = dir) => execFileSync('npm', ['--offline', '--cache', join(dir, 'cache'), ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']
});
const write = (file, content) => writeFileSync(join(dir, file), content);

function dependency(pkg, code) {
    const version = expectedDependencies[pkg];
    mkdirSync(join(dir, pkg));
    write(pkg + '/package.json', JSON.stringify({ name: pkg, version, main: 'index.js' }));
    write(pkg + '/index.js', code);
}

function installPackages() {
    npm(['run', 'build:npm', '--', 'web'], root);
    const [pack] = JSON.parse(npm(['pack', './dist/npm/web', '--pack-destination', dir, '--json'], root));
    assert.equal(pack.name, name);
    assert.equal(pack.version, version);
    assert.deepEqual(pack.files.map(f => f.path).sort(), [
        'LICENSE', 'README.md', 'THIRD_PARTY_NOTICES.txt', 'package.json', 'assets/tdstrategy.d.ts',
        'web/package.json', 'web/index.amd.js', 'web/index.umd.js', 'web/index.cjs.js',
        'web/index.esm.mjs', 'web/index.d.ts', 'web/index.d.mts'
    ].sort());
    write('package.json', '{"private":true}');
    dependency('thinkingdata-browser', `
        window.tdanalytics2024 = { observers: [], registerAnalyticsObserver(fn, appId) {
            this.observers.push(appId);
        }};
    `);
    dependency('thinkingdata-rcc', `
        if (!window.tdanalytics2024) throw Error('Analytics must load before RCC');
        window.tdremoteconfig2024 = { calls: [], init(config) {
            this.calls.push([config.appId, config.templateCode]);
        }, fetch(appId, template) { this.fetched = template; }};
    `);
    dependency('thinkingdata-content-ui', `
        exports.contentUI = { show() {} };
        exports.getSDKVersion = () => require('./package.json').version;
    `);
    npm(['install', './thinkingdata-browser', './thinkingdata-rcc', './thinkingdata-content-ui', './' + pack.filename,
        '--ignore-scripts', '--no-audit', '--no-fund']);
}

// Node 19.8.1 不执行文件顶层的 before/after，先注册清理，再同步安装测试包。
process.once('exit', () => rmSync(dir, { recursive: true, force: true }));
installPackages();

test('only the Web package is public and has exact runtime dependencies', () => {
    assert.equal(require('../package.json').name, name);
    assert.equal(require('../package.json').private, true);
    assert.equal(require('../npm/web.json').version, undefined);
    assert.deepEqual(load(name + '/package.json').dependencies, expectedDependencies);
    assert.throws(() => load(name + '/mp/wechat'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
    const run = require('node:child_process').spawnSync(process.execPath, ['scripts/prepare-npm.cjs', 'mp-mg'], { cwd: root });
    assert.equal(run.status, 1);
    assert.match(run.stderr.toString(), /仅支持 web/);
});

function emptyIndexedDB() {
    function success(result) {
        const request = {};
        queueMicrotask(() => request.onsuccess({ target: { result } }));
        return request;
    }
    const store = { index: () => ({ get: () => success(undefined) }), add: () => success(1) };
    return { open: () => success({ transaction: () => ({ objectStore: () => store }) }) };
}

for (const first of ['esm', 'cjs']) {
    test('mixed npm entries share observers and template initialization, first ' + first, () => {
        // Use a fresh module cache for each import order, with empty browser storage.
        write('host.cjs', `
            global.window = {};
            global.setInterval = () => 1;
            global.indexedDB = (${emptyIndexedDB})();
        `);
        const imports = first === 'esm'
            ? "import sdk from 'thinkingdata-strategy';"
            : "const sdk = require('thinkingdata-strategy/web');";
        write('consumer.mjs', `
            import assert from 'node:assert/strict';
            import { createRequire } from 'node:module';
            const require = createRequire(import.meta.url);
            ${imports}
            assert.equal(sdk, window.tdstrategy2024);
            assert.equal(sdk.getSDKVersion(), '${version}');
            const ui = window.TDContentUI;
            assert.equal(ui.getSDKVersion(), '${expectedDependencies['thinkingdata-content-ui']}');
            assert.equal(ui.contentUI, require('thinkingdata-content-ui').contentUI);
            const config = { appId: 'a', serverUrl: 'https://sdk.test' };
            await assert.rejects(sdk.init({ ...config, popupStrategy: 'bad' }), /Invalid popupStrategy/);
            const other = (await import('thinkingdata-strategy/web')).default;
            assert.equal(other, sdk);
            await Promise.all([sdk.init({ ...config }), other.init({ ...config })]);
            for (const pkg of ['thinkingdata-strategy', 'thinkingdata-strategy/web']) {
                assert.equal(require(pkg), sdk);
                assert.equal((await import(pkg)).default, sdk);
                await require(pkg).init({ ...config });
            }
            await sdk.init({ ...config, appId: 'b' });
            assert.equal(window.TDContentUI, ui);
            assert.deepEqual(window.tdanalytics2024.observers, ['a', 'b']);
            assert.deepEqual(window.tdremoteconfig2024.calls, [['a','td_strategy'], ['b','td_strategy']]);
            sdk.fetch();
            assert.equal(window.tdremoteconfig2024.fetched, 'td_strategy');
        `);
        execFileSync(process.execPath, ['--require', './host.cjs', 'consumer.mjs'], {
            cwd: dir, timeout: 10000, stdio: 'inherit'
        });
    });
}

test('npm entries preserve Content UI loaded by a script', () => {
    write('preloaded.mjs', `
        import assert from 'node:assert/strict';
        import { createRequire } from 'node:module';
        const ui = { contentUI: { show() {} } };
        global.window = { TDContentUI: ui };
        await import('thinkingdata-strategy');
        createRequire(import.meta.url)('thinkingdata-strategy');
        assert.equal(window.TDContentUI, ui);
    `);
    execFileSync(process.execPath, ['preloaded.mjs'], { cwd: dir, timeout: 10000, stdio: 'inherit' });
});

const code = format => readFileSync(load.resolve(name + '/web/index.' + format + '.js'), 'utf8');

test('jsDelivr and UNPKG default to the UMD entry and expose TDStrategy', () => {
    const { main, jsdelivr, unpkg } = load(name + '/package.json');
    assert.equal(main, './web/index.cjs.js');
    assert.equal(jsdelivr, './web/index.umd.js');
    assert.equal(unpkg, jsdelivr);
    const path = resolve(dir, 'node_modules', name, jsdelivr);
    assert.equal(path, load.resolve(name + '/web/index.umd.js'));
    const host = {};
    host.window = host;
    runInNewContext(readFileSync(path, 'utf8'), host);
    assert.equal(host.TDStrategy.getSDKVersion(), version);
    assert.equal(host.TDStrategy, host.tdstrategy2024);
});

function loadAmd(host) {
    let amd;
    host.define = factory => { amd = factory(); };
    host.define.amd = {};
    runInNewContext(code('amd'), host);
    return amd;
}

test('UMD and AMD share one same-version SDK and replace a different version', () => {
    const host = { tdstrategy2024: { init() {}, getSDKVersion: () => '0.0.0' } };
    host.window = host;
    runInNewContext(code('umd'), host);
    const sdk = host.TDStrategy;
    assert.equal(sdk.getSDKVersion(), version);
    assert.equal(host.tdstrategy2024, sdk);
    assert.equal(loadAmd(host), sdk);
    assert.equal(host.tdstrategy2024, sdk);
});

test('mixed Web entries use the RCC initialized for Strategy even if the global changes', async () => {
    const calls = [];
    function rcc(id) {
        const record = method => () => calls.push([id, method]);
        return {
            init: record('init'), fetch: record('fetch'),
            getData() {
                calls.push([id, 'getData']);
                return { get: () => ({ arrayValue: () => [] }) };
            },
            addClientParams: record('add'), removeClientParam: record('remove'),
            setCustomFetchParams: record('setCustom'), removeCustomFetchParam: record('removeCustom')
        };
    }
    const host = {
        indexedDB: emptyIndexedDB(),
        setInterval: () => 1,
        tdanalytics2024: { registerAnalyticsObserver() {} },
        tdremoteconfig2024: rcc('old')
    };
    host.window = host;
    runInNewContext(code('umd'), host);
    const sdk = host.TDStrategy;
    host.tdremoteconfig2024 = rcc('current');
    const amd = loadAmd(host);
    assert.equal(amd, sdk);
    const config = { appId: 'a', serverUrl: 'https://sdk.test' };
    await amd.init(config);
    sdk.setCustomFetchParams({ key: 1 }, 'a');
    amd.addClientParams({ key: 1 });
    sdk.fetch();
    host.tdremoteconfig2024 = rcc('late');
    await sdk.init({ ...config });
    amd.removeClientParam('key');
    sdk.removeCustomFetchParam('key', 'a');
    amd.fetch();
    config.remoteconfigObserver('onConfigApplySuccess', { appId: 'a', templateCode: 'td_strategy', clientUserId: 'u' });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, ['init', 'setCustom', 'add', 'fetch', 'remove', 'removeCustom', 'fetch', 'getData']
        .map(method => ['current', method]));
});

test('TypeScript supports default import and require from root and /web', () => {
    for (const ext of ['mts', 'cts']) {
        const get = pkg => ext === 'mts' ? "from '" + pkg + "'" : "= require('" + pkg + "')";
        write('types.' + ext, `
            import SDK ${get(name)};
            import Web ${get(name + '/web')};
            const options: SDK.InitOptions = {
                appId: 'test', serverUrl: 'https://sdk.test', popupStrategy: 'stack',
                triggerListener: result => console.log(result.content)
            };
            const init: Promise<void> = Web.init(options);
            const version: string = SDK.getSDKVersion();
            // @ts-expect-error unknown popup mode
            SDK.init({ ...options, popupStrategy: 'bad' });
        `);
    }
    execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--noEmit', '--strict',
        '--module', 'node16', 'types.mts', 'types.cts'], { cwd: dir, stdio: 'inherit' });
});
