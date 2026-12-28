const assert = require('node:assert/strict');
const { dirname, join, normalize } = require('node:path');
const { test } = require('node:test');
const { transformFileSync } = require('@babel/core');

const compiled = new Map();
function loadSource(path, imports, timers = { setInterval, clearInterval }, exports = {}) {
    if (!compiled.has(path)) {
        const { code } = transformFileSync(join(__dirname, '../src', path), {
            babelrc: false,
            configFile: false,
            presets: [[require.resolve('@babel/preset-env'), {
                targets: { node: 'current' },
                modules: 'commonjs'
            }]]
        });
        compiled.set(path, new Function('require', 'exports', 'setInterval', 'clearInterval', code));
    }
    compiled.get(path)((id) => {
        if (typeof imports === 'function') return imports(id);
        assert.ok(Object.hasOwn(imports, id), 'Unexpected dependency: ' + id);
        return imports[id];
    }, exports, timers.setInterval, timers.clearInterval);
    return exports;
}

function loadStrategySources(platform, timers) {
    const modules = new Map();
    function load(path) {
        if (!path.endsWith('.js')) path += '.js';
        if (path === 'PlatformAPI.js') return platform;
        if (path === 'task/SystemConfig.js') return { getInstance: () => ({ async isStratetyStop() { return false; } }) };
        if (!modules.has(path)) {
            const exports = {};
            modules.set(path, exports);
            loadSource(path, (id) => load(normalize(join(dirname(path), id))), timers, exports);
        }
        return modules.get(path);
    }
    return load;
}

test('Account equality only matches a present account in the configured list', async () => {
    const { EQRule } = loadSource('rules/filters/condition/ConditionRule.js', {
        '../../../Config': { Config: { STR_TYPE: 'varchar' } },
        '../../../task/AnalyticUtil': {},
        '../../../utils': { logger: { info() {} } },
        '../support/CompositeRule': {}
    });
    const condition = { calcuSymbol: 'C00', columnType: 'varchar', ftv: ['A', 'B'] };
    const account = new EQRule({ ...condition, columnName: '#account_id' });

    for (const [facts, expected] of [
        [{}, false],
        [{ '#account_id': null }, false],
        [{ '#account_id': '' }, false],
        [{ '#account_id': 'A' }, true],
        [{ '#account_id': 'B' }, true],
        [{ '#account_id': 'C' }, false]
    ]) {
        assert.equal(await account.evaluate(facts), expected);
    }
    const otherPreset = new EQRule({ ...condition, columnName: '#device_id' });
    assert.equal(await otherPreset.evaluate({}), true);
});

function harness() {
    const warnings = [];
    const { default: Presenter } = loadSource('platform/WebInAppMessage.js', {
        '../utils': { logger: { warn: (...args) => warnings.push(args) } }
    });
    const storage = new Map();
    const shown = [];
    const handle = { state: 'preparing' };
    const api = {
        localStorage: { getItem: (key) => storage.get(key) },
        TDContentUI: {
            contentUI: {
                show(config, callbacks, options) {
                    shown.push({ config, callbacks, options });
                    return handle;
                }
            }
        }
    };
    const flow = {
        appId: 'test-app',
        projectId: 'test-project',
        clientUserId: 'test-user',
        taskId: 'test-task',
        isTestTask: () => false
    };
    return { presenter: new Presenter(api), flow, storage, shown, warnings, handle };
}

const legacyFields = [
    {},
    { display: {} },
    { display: { platforms: ['web'] } },
    { display: { platforms: ['ios'] } },
    { display: { platforms: ['android', 1, ''] } },
    { display: { platforms: [] } },
    { display: { platforms: 'android' } },
    { display: { platforms: null } },
    { display: null }
];

test('Strategy maps object and JSON messages to UIConfig without carrying task fields', () => {
    for (const [layout, kind, id] of [
        ['modal', 'image', 'modal_image'],
        ['modal', 'image_text', 'modal_image_text'],
        ['bottom_sheet', 'image', 'bottom_sheet_image'],
        ['bottom_sheet', 'image_text', 'bottom_sheet_image_text'],
        ['modal', 'html', 'html']
    ]) {
        const data = kind === 'html'
            ? { html: '<article>\n你好 "朋友"</article>' }
            : { image: { url: 'https://example.test/banner.png' }, title: '你好 "朋友"\n欢迎回来' };
        const styles = { container: { cornerRadius: 8 } };
        const behavior = { autoCloseSeconds: 5 };
        const expected = { template: { id, version: 1 }, data, styles, behavior };
        for (const fields of legacyFields) {
            const { presenter, flow, shown, warnings } = harness();
            const message = {
                template: { id: kind, version: 1 },
                layout,
                data,
                styles,
                behavior,
                taskId: flow.taskId,
                ...fields
            };
            const before = JSON.stringify(message);
            for (const payload of [message, before]) {
                presenter.show({ taskId: flow.taskId, content: { inAppMessage: payload } }, flow, {}, 'queue');
            }
            assert.deepEqual(shown.map(({ config }) => config), [expected, expected], before);
            assert.deepEqual(shown.map(({ options }) => options.strategy), ['queue', 'queue']);
            assert.equal(warnings.length, 0);
            assert.equal(JSON.stringify(message), before);
        }
    }
});

test('Web popup titles and bodies use trigger values without replacing other fields', () => {
    const config = loadSource('Config.js', {});
    const utils = loadSource('utils.js', { './Config': config });
    const { default: PushResult } = loadSource('core/result/PushResult.js', {
        '../../Config': config, '../../utils': utils,
        '../../task/AnalyticUtil': { isCompleteEvent: (event) => event === 'ta_complete_event' }
    });
    const text = '$[occasion:beginner_guide:level:1]';
    const message = {
        template: { id: 'image_text', version: 1 }, layout: 'modal',
        data: {
            title: '等级 ' + text,
            body: '$[occasion:beginner_guide:item.name] | $[occasion:beginner_guide:paid:true] | ' +
                '$[occasion:beginner_guide:missing:默认值] | $[occasion:other:level]$[literal:keep]',
            image: { url: 'https://example.test/' + text },
            buttons: [{ id: 'primary', text, action: { type: 'DISMISS' } }]
        }
    };
    const facts = { '#event_name': 'beginner_guide', level: 0, item: { name: '带 "引号"\n的商品' }, paid: false };
    const { presenter, flow, shown } = harness();
    for (const payload of [message, JSON.stringify(message)]) {
        flow.triggerRecord = {};
        flow.taskJson = { groupContentList: [{ content: { inAppMessage: payload, name: '等级 ' + text } }] };
        const result = new PushResult(flow).calculate(facts, true);
        presenter.show(result, flow, {}, 'single');
        assert.equal(result.content.name, '等级 1');
        assert.deepEqual(shown.at(-1).config.data, {
            ...message.data,
            title: '等级 0',
            body: '带 "引号"\n的商品 | false | 默认值 | $[literal:keep]'
        });
    }
    assert.equal(message.data.title, '等级 ' + text);

    for (const payload of ['{', { template: { id: 'html' }, data: { html: '<script>' + text + '</script>' } }]) {
        flow.taskJson = { groupContentList: [{ content: { inAppMessage: payload } }] };
        assert.equal(new PushResult(flow).calculate(facts, true).content.inAppMessage, payload);
    }
});

test('callback inAppMessage remains valid JSON when trigger values contain quotes', () => {
    const config = loadSource('Config.js', {});
    const utils = loadSource('utils.js', { './Config': config });
    const { default: PushResult } = loadSource('core/result/PushResult.js', {
        '../../Config': config, '../../utils': utils, '../../task/AnalyticUtil': {}
    });
    const productName = '27" 모니터 거치대';
    const detail = '型号\\A\n第二行';
    const title = '$[occasion:login:product_name]';
    const message = {
        template: { id: 'image_text', version: 1 }, layout: 'modal',
        data: {
            title,
            body: '账号 $(client:#account_id)，详情 $[occasion:login:detail]',
            buttons: [{ id: 'primary', text: title, action: { type: 'DISMISS' } }],
            alt: '  '
        },
        behavior: { showCloseButton: true, autoCloseSeconds: 0 }
    };
    const flow = { triggerRecord: {}, taskJson: { groupContentList: [{
        content: { inAppMessage: JSON.stringify(message), name: title }
    }] } };
    const facts = { '#event_name': 'login', '#account_id': 'A"1', product_name: productName, detail };
    const { content } = new PushResult(flow).calculate(facts);
    assert.deepEqual(JSON.parse(content.inAppMessage), {
        ...message,
        data: {
            ...message.data,
            title: productName,
            body: '账号 A"1，详情 ' + detail,
            buttons: [{ ...message.data.buttons[0], text: productName }]
        }
    });
    assert.equal(content.name, productName);

    const malformed = '{"data":{"title":"' + title;
    flow.taskJson.groupContentList[0].content.inAppMessage = malformed;
    assert.equal(new PushResult(flow).calculate(facts).content.inAppMessage, malformed);
});

test('delayed Web popups preserve template text after reload and keep other users pending', async () => {
    const appId = 'test-app';
    const clientUserId = 'client-user';
    const taskId = 'cart';
    let now = Date.UTC(2026, 11, 16, 12);
    const storage = new Map();
    const start = '2026-12-16 10:00:00';
    const end = '2026-12-16 18:00:00';
    const eventRule = (eventName) => ({
        eventName, key: eventName, num: '1', taPropQuota: { analysis: 'A200' }, uceCalcuSymbol: 'C00'
    });
    const templateData = {
        title: '商品 $[occasion:cart_add:item.name]',
        body: '数量 $[occasion:cart_add:quantity:1]，优惠 $[occasion:ta_complete_event:discount:无]'
    };
    const task = {
        taskId, projectId: 1, channelType: 3, channelMsgType: 'in_app', pushMode: 1, pushType: 1,
        status: 1, isTargetUser: true, pushId: 'test-account', tzOffset: 0, startDate: start, endDate: end,
        triggerType: 5,
        triggerRule: JSON.stringify([
            { eventTriggerType: 3, eventTriggerCaliberType: 0, periodTimeSymbol: 'TS02', periodStart: start,
                periodEnd: end, events: [eventRule('cart_add')] },
            { delayTime: 1, delayTimeSymbol: 'minute', events: [eventRule('order_complete')] }
        ]),
        groupContentList: [{ content: { inAppMessage: JSON.stringify({
            template: { id: 'image_text', version: 1 }, layout: 'modal', data: templateData
        }) } }]
    };

    async function startClient(web) {
        const shown = [];
        let tick;
        const timers = {
            setInterval(callback) { tick = callback; return 1; },
            clearInterval() { tick = undefined; }
        };
        const platform = {
            async getStorage(key) { return structuredClone(storage.get(key)); },
            async setStorage(key, value) { storage.set(key, structuredClone(value)); },
            getAnalyticGlobalData: () => ({
                getAccountId: () => 'test-account', getDistinctId: () => 'test-visitor',
                getPresetProperties: () => ({ toEventPresetProperties: () => ({ quantity: 99 }) }),
                trackInternal() {}, flush() {}
            }),
            getConfigGlobalData: () => ({ getData: () => ({ get: () => ({ arrayValue: () => [task] }) }) }),
            getInAppMessagePresenter: () => web ? {
                closeForDifferentUser() {}, show(result) { shown.push(JSON.parse(result.content.inAppMessage).data); }
            } : undefined
        };
        const load = loadStrategySources(platform, timers);
        storage.set(appId + '_users', [{ accountId: 'test-account', clientUserId }]);
        load('task/AnalyticUtil.js').default.getCurrentTimeStamp = () => now;
        const manager = load('core/TaskFlowManager.js').default.getInstance(appId);
        await manager.loadLocalTask();
        await manager.applyNewConfig('td_strategy', clientUserId);
        await tick();
        return {
            shown, poll: () => tick(),
            track: (name, properties) => manager.triggerEvent({ '#type': 'track', '#event_name': name, properties }, 0)
        };
    }

    let client = await startClient(true);
    await client.track('cart_add', { item: { name: '原商品', privateValue: 'unused' }, quantity: 0, ignored: 'unused' });
    now += 10000;
    await client.track('cart_add', { item: { name: '后加入' }, quantity: 5, discount: '九折' });
    assert.deepEqual(client.shown, []);
    const pending = storage.get('t_complete_event');
    assert.equal(pending.length, 2);
    assert.ok(pending.every(event => !Object.hasOwn(event, 'inAppOccasion')));
    // A record saved by the previous implementation may already contain a snapshot.
    const legacy = { ...pending[0], inAppOccasion: { eventName: 'cart_add', values: { 'item.name': '旧版快照', quantity: '7' } } };
    const otherUser = { ...pending[0], clientUserId: 'other-user', id: 'other-event' };
    storage.set('t_complete_event', [legacy, pending[1], otherUser]);

    client = await startClient(true);
    now += 61000;
    await client.poll();
    assert.deepEqual(client.shown, [templateData]);
    assert.deepEqual(storage.get('t_complete_event'), [otherUser]);

    await client.track('cart_add', { item: { name: '已下单' } });
    await client.track('order_complete', { item: { name: '下单商品' }, quantity: 7 });
    now += 61000;
    await client.poll();
    assert.equal(client.shown.length, 1);

    await client.track('cart_add', { item: { name: '新记录' } });
    now += 61000;
    await client.poll();
    assert.deepEqual(client.shown, [templateData, templateData]);

    const miniProgram = await startClient(false);
    await miniProgram.track('cart_add', { item: { name: '小程序商品' } });
    assert.equal(storage.get('t_complete_event')[1].inAppOccasion, undefined);
});

test('tasks 1497 and 1498 keep independent counts with the same empty event key', async () => {
    const appId = 'test-app';
    const clientUserId = 'test-user';
    const eventName = 'kr_product_detail_view';
    const now = Date.UTC(2026, 11, 18, 12);
    const product = { product_id: 'same-product' };
    const record = {
        appId, clientUserId, taskId: '1497', triggerId: 0, id: 'existing-record',
        key: '', num: 1, event: product, eventTime: now
    };
    const otherScopes = [
        { ...record, appId: 'other-app' },
        { ...record, clientUserId: 'other-user' },
        { ...record, triggerId: 1 }
    ];
    const storage = new Map([['t_event', [record, ...otherScopes]]]);
    const load = loadStrategySources({
        async getStorage(key) { return structuredClone(storage.get(key)); },
        async setStorage(key, value) { storage.set(key, structuredClone(value)); },
        getAnalyticGlobalData() {}, getConfigGlobalData() {}
    });
    load('task/AnalyticUtil.js').default.getCurrentTimeStamp = () => now;
    const { CompleteA } = load('core/trigger/TriggerTask.js');
    const makeRule = (taskId, eventTriggerType, num, relationProps = []) => new CompleteA({
        appId, clientUserId, taskId, zoneOffset: 0
    }, [{
        eventTriggerType, eventTriggerCaliberType: 0, relationProps,
        periodTimeSymbol: 'TS02', periodStart: '2026-12-18 10:00:00', periodEnd: '2026-12-18 18:00:00',
        events: [{ eventName, key: '', num, taPropQuota: { analysis: 'A200' }, uceCalcuSymbol: 'C00' }]
    }]);
    const every = makeRule('1497', 3, '1');
    const consecutive = makeRule('1498', 1, '3', [{ columnName: 'product_id', columnType: 'varchar' }]);
    const facts = { '#event_name': eventName, ...product };
    const triggered = [];
    for (let i = 0; i < 3; i++) {
        assert.equal(await every.isComplete(facts), true);
        triggered.push(await consecutive.isComplete(facts));
    }
    assert.deepEqual(triggered, [false, false, true]);
    assert.deepEqual(storage.get('t_event'), otherScopes);
});

test('daily suppression still blocks normal messages and test tasks can preview', () => {
    const { presenter, flow, storage, shown, warnings } = harness();
    const result = { taskId: flow.taskId, content: {
        inAppMessage: { template: { id: 'image_text', version: 1 }, layout: 'modal', data: { title: 'Message' } }
    } };
    storage.set(presenter.suppressionScope(flow), String(Date.now() + 60000));
    presenter.show(result, flow, {}, 'queue');
    assert.equal(shown.length, 0);
    flow.isTestTask = () => true;
    presenter.show(result, flow, {}, 'queue');
    assert.equal(shown.length, 1);
    assert.equal(warnings.length, 0);
});

test('shown and action callbacks are forwarded and closed displays are released', () => {
    const { presenter, flow, shown, handle } = harness();
    const events = [];
    const callbacks = {
        onShown: (handle) => events.push(handle),
        onAction: (event) => events.push(event)
    };
    presenter.show({ taskId: flow.taskId, content: {
        inAppMessage: { template: { id: 'image_text', version: 1 }, layout: 'modal', data: { title: 'Message' } }
    } }, flow, callbacks, 'stack');
    assert.equal(presenter.displays.size, 1);
    assert.equal(shown[0].callbacks.onShown, callbacks.onShown);
    assert.equal(shown[0].callbacks.onAction, callbacks.onAction);
    const event = { buttonSlot: 1 };
    shown[0].callbacks.onShown(handle);
    shown[0].callbacks.onAction(event, handle);
    assert.deepEqual(events, [handle, event]);
    shown[0].callbacks.onClose({ reason: 'close_button' }, handle);
    assert.equal(presenter.displays.size, 0);
});

test('Strategy rejects malformed messages before calling Content UI', () => {
    for (const [payload, code, path] of [
        ['{invalid', 'INVALID_JSON', undefined],
        ['"{}"', 'INVALID_CONFIG', 'message'],
        [{}, 'INVALID_CONFIG', 'template'],
        [{ template: { id: 'unknown' }, layout: 'modal' }, 'INVALID_CONFIG', 'template.id'],
        [{ template: { id: 'html' }, layout: 'bottom_sheet' }, 'INVALID_CONFIG', 'layout']
    ]) {
        const { presenter, flow, shown, warnings } = harness();
        presenter.show({ taskId: flow.taskId, content: { inAppMessage: payload } }, flow, {}, 'queue');
        assert.equal(shown.length, 0);
        assert.equal(warnings.length, 1);
        assert.equal(warnings[0][1].code, code);
        assert.equal(warnings[0][1].path, path);
    }
});

test('only platforms with Web popups validate and apply popupStrategy', async () => {
    for (const web of [false, true]) {
        const manager = {};
        let initCalls = 0;
        const { default: Strategy } = loadSource('TDStrategy.js', {
            './Config.js': { Config: {} },
            './core/TaskFlowManager.js': { getInstance: () => manager },
            './PlatformAPI.js': {
                getAnalyticGlobalData: () => ({ registerAnalyticsObserver() {} }),
                initRemoteConfig() { initCalls++; },
                getInAppMessagePresenter: () => web ? {} : undefined,
                setGlobalData(data) { return data; }
            },
            './task/AnalyticUtil.js': {},
            './task/StrategyTaskQueue.js': { getInstance: () => ({ addTask() {} }) },
            './task/SystemConfig.js': {
                getInstance: () => ({ async loadLocalConfig() {}, async isStratetyStop() { return false; } })
            },
            './utils': { _: { checkSettings: (config) => config } }
        });
        const config = { appId: 'test-app', popupStrategy: 'invalid' };
        if (web) {
            await assert.rejects(Strategy.init(config), { message: 'Invalid popupStrategy' });
            assert.equal(initCalls, 0);
            await Strategy.init({ ...config, popupStrategy: 'queue' });
        } else {
            await Strategy.init(config);
        }
        assert.equal(initCalls, 1);
        assert.equal(manager.popupStrategy, web ? 'queue' : undefined);
    }
});

test('cached events expire after the task timeout and live events bypass it', () => {
    const now = 10000;
    const { default: TaskFlow } = loadSource('core/TaskFlow.js', {
        '../task/AnalyticUtil': { getCurrentTimeStamp: () => now },
        '../utils': {},
        './audience/TargetAudience': {},
        './exp/ExpConfig': {},
        './limit/ITaskLimit': {},
        './period/ITimeCycle': { StartEndLimit: class {} },
        './result/PushResult': {},
        './trigger/TriggerTask': {}
    });
    const flow = Object.create(TaskFlow.prototype);
    flow.taskJson = {};
    flow.parseTaskInfo();

    assert.equal(flow.isEventTimeout(now - 5001), true);
    assert.equal(flow.isEventTimeout(now - 5000), false);
    assert.equal(flow.isEventTimeout(now - 1000), false);
    assert.equal(flow.isEventTimeout(0), false);

    flow.taskJson.eventTimeout = 1000;
    flow.parseTaskInfo();
    assert.equal(flow.isEventTimeout(now - 1001), true);
});

test('trigger, shown and button receipts use the identity from the same task record', async () => {
    const reported = [];
    const analytics = loadSource('task/AnalyticUtil.js', {
        '../Config.js': { Config: {} },
        '../PlatformAPI.js': {
            getAnalyticGlobalData: () => ({
                trackInternal: (event, appId) => reported.push({ event, appId }),
                flush() {}
            }),
            getConfigGlobalData: () => undefined
        },
        '../utils.js': {}
    });
    const { default: TaskFlow } = loadSource('core/TaskFlow.js', {
        '../task/AnalyticUtil': analytics,
        '../utils': {},
        './audience/TargetAudience': {},
        './exp/ExpConfig': {},
        './limit/ITaskLimit': {},
        './period/ITimeCycle': {},
        './result/PushResult': {},
        './trigger/TriggerTask': {}
    });

    for (const accountId of ['account-a', undefined]) {
        reported.length = 0;
        const identity = { accountId, distinctId: 'source-visitor' };
        const pushId = accountId || identity.distinctId;
        const flow = Object.assign(Object.create(TaskFlow.prototype), {
            appId: 'test-app', clientUserId: 'source-uid', taskId: 'test-task',
            mTaskFrequencyLimit: { async addLimitCount() {} },
            mTaskTouchLimit: { async addLimitCount() {} }
        });
        flow.startClientRecord(identity);
        flow.triggerRecord.pushId = pushId;
        const record = await flow.finishClientRecord(true);
        flow.startClientRecord({ accountId: 'account-b', distinctId: 'visitor-b' });
        flow.trackInAppMessageShown(record);
        flow.trackInAppMessageButtonClick(record, { source: 'button', buttonSlot: 1 });

        assert.deepEqual(reported.map(({ event }) => event.properties['#ops_push_status']), [6, 14, 15]);
        for (const { event, appId } of reported) {
            assert.equal(appId, 'test-app');
            assert.equal(event.eventName, 'te_ops_client_trigger_record');
            assert.deepEqual(event.identity, identity);
            assert.equal(event.properties['#client_user_id'], 'source-uid');
            assert.equal(event.properties['#ops_push_id'], pushId);
        }
    }
});

test('mini programs and games keep the initialized RCC when the host loads another copy', () => {
    const calls = [];
    function rcc(id) {
        return {
            init: config => calls.push([id, 'init', config.appId]),
            fetch: (appId, template) => calls.push([id, 'fetch', template]),
            addClientParams: params => calls.push([id, 'add', params.key]),
            getClientParamValueForKey: () => id
        };
    }
    let current = { init() { throw new Error('RCC init failed'); } };
    const { default: platform } = loadSource('PlatformAPI.js', {
        R_PLATFORM_PROXY: {
            createInstance: () => ({ getConfigGlobalData: () => current, getAnalyticGlobalData() {} })
        }
    });
    const analytic = loadStrategySources(platform)('task/AnalyticUtil.js').default;
    assert.throws(() => platform.initRemoteConfig({ appId: 'a' }), /RCC init failed/);
    current = rcc('initialized');
    platform.initRemoteConfig({ appId: 'a' });
    current = rcc('late');
    analytic.addClientParams({ key: 1 });
    analytic.fetch();
    platform.initRemoteConfig({ appId: 'b' });
    assert.equal(analytic.getConfigValue('key'), 'initialized');
    assert.deepEqual(calls, [
        ['initialized', 'init', 'a'], ['initialized', 'add', 1],
        ['initialized', 'fetch', 'td_strategy'], ['initialized', 'init', 'b']
    ]);
});

test('Strategy debug events use the receiving Analytics SDK mode on each platform', () => {
    const { default: WebProxy } = loadSource('platform/PlatformProxy.web.js', {
        '../regenerator-runtime/runtime': {},
        './WebInAppMessage': {}
    });
    const { default: MiniProgramProxy } = loadSource('platform/PlatformProxy.js', {
        '../regenerator-runtime/runtime': {}
    });
    for (const [createProxy, debugOnly] of [
        [api => new WebProxy(api), 'debug_only'],
        [api => new MiniProgramProxy(api, 'tt_mp'), 'debugOnly']
    ]) {
        const events = [];
        const proxy = createProxy({
            tdanalytics2024: {
                trackInternal: event => events.push([event.eventName, event.debugMode]),
                flush() {}
            }
        });
        const { default: PlatformAPI } = loadSource('PlatformAPI.js', {
            R_PLATFORM_PROXY: { createInstance: () => proxy }
        });
        const { default: analytic, SUCCESS } = loadSource('task/AnalyticUtil.js', {
            '../Config.js': { Config: {} },
            '../PlatformAPI.js': PlatformAPI,
            '../utils.js': { _: { isArray: Array.isArray } }
        });
        const task = { appId: 'test-app', taskId: 'test-task', status: SUCCESS };
        analytic.trackTriggerEvent(task);
        analytic.trackTriggerEvent({ ...task, isTestTask: true });
        analytic.trackClientDebugEvent(task.appId, [task.taskId]);

        assert.deepEqual(events, [
            ['te_ops_client_trigger_record', 'none'],
            ['te_ops_client_trigger_record', debugOnly],
            ['te_ops_client_debug_test', debugOnly]
        ]);
    }
});

test('refresh preserves in-flight event identity and applies the platform task order', async () => {
    for (const web of [false, true]) {
        const appId = 'test-app';
        const clientUserId = 'test-user';
        const taskJson = ['10', '2'].map((taskId) => ({ taskId, currentVersion: 1, status: 1 }));
        const storage = new Map([['t_task_' + appId, taskJson.map((task) => ({
            taskId: task.taskId, clientUserId, taskVersion: task.currentVersion, task
        }))]]);
        const platform = {
            async getStorage(key) { return storage.get(key); },
            async setStorage(key, value) { storage.set(key, value); },
            getInAppMessagePresenter: () => web ? { closeForDifferentUser() {} } : undefined
        };
        const database = loadSource('task/StrategyDataBase.js', {
            '../PlatformAPI': platform, '../utils': { _: { isArray: Array.isArray } }, './AnalyticUtil': {}
        });
        const flows = await database.getTasks(appId, clientUserId, web);
        assert.deepEqual([...flows.keys()], web ? ['10', '2'] : ['2', '10']);
        const { default: Manager } = loadSource('core/TaskFlowManager.js', {
            '../Config': { Config: {
                STRATEGY_TEMPLATE_CODE: 'strategy', EVENT_TYPE_KEY: 'type', EVENT_NAME_KEY: 'name'
            } },
            '../PlatformAPI.js': platform,
            '../task/StrategyDataBase': database,
            './TaskFlow.js': class {
                constructor(_appId, clientUserId, { taskId }) {
                    this.taskId = taskId;
                    this.clientUserId = clientUserId;
                }
                isTestTask() { return false; }
            },
            '../utils.js': { _: { jsonToFacts: (event) => ({ ...event, ...event.properties }) }, logger: { info() {} } },
            '../core/period/ITimeCycle.js': {},
            '../task/AnalyticUtil.js': {
                getStrategyInfo: () => taskJson,
                isBlackEvent: () => false,
                trackClientDebugEvent() {}
            },
            '../task/SystemConfig.js': { getInstance: () => ({ async isStratetyStop() { return false; } }) }
        });
        const manager = new Manager(appId);
        const previousUser = 'previous-user';
        manager.taskFlows = new Map(['2', '10'].map((taskId) => [taskId, { taskId, clientUserId: previousUser }]));
        manager.loadTaskSuccess = true;
        const handled = [];
        let firstTaskStarted, resumeFirstTask;
        const started = new Promise((resolve) => { firstTaskStarted = resolve; });
        const paused = new Promise((resolve) => { resumeFirstTask = resolve; });
        manager.taskTriggerFlow = async (flow, _eventName, facts, _eventEnqueueTime, identity) => {
            handled.push([flow.taskId, flow.clientUserId, facts.user, identity]);
            if (flow.taskId === '2') {
                firstTaskStarted();
                await paused;
            }
        };
        const identity = { accountId: 'source-account', distinctId: 'source-visitor' };
        const pending = manager.triggerEvent({
            type: 'track', name: 'login', user: previousUser,
            '#account_id': identity.accountId, '#distinct_id': identity.distinctId,
            properties: { '#account_id': 'property-account', '#distinct_id': 'property-visitor' }
        }, 0);
        await started;
        try {
            await manager.applyNewConfig('strategy', clientUserId);
        } finally {
            resumeFirstTask();
        }
        await pending;
        assert.deepEqual(handled, [['2', previousUser, previousUser, identity], ['10', previousUser, previousUser, identity]]);
        assert.deepEqual([...manager.taskFlows.keys()], web ? ['10', '2'] : ['2', '10']);
        assert.deepEqual(Array.from(manager.taskFlows.values(), (flow) => flow.clientUserId), [clientUserId, clientUserId]);
        const order = [];
        manager.triggerCompleteEvent = async ({ taskId }) => order.push(taskId);
        const readyIds = web ? ['2', '10'] : ['10', '2'];
        await manager.triggerCompleteEvents(new Map(readyIds.map(taskId => [taskId, { taskId, clientUserId }])));
        assert.deepEqual(order, web ? ['10', '2'] : readyIds);
    }
});
