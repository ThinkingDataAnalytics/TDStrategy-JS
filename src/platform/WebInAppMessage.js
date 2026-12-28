import { logger } from '../utils';

const DAY_MS = 24 * 60 * 60 * 1000;

function invalidConfig(path, message) {
    return Object.assign(new Error(path + ': ' + message), { code: 'INVALID_CONFIG', path });
}

function toContentUIConfig(payload) {
    let message = payload;
    if (typeof payload === 'string') {
        try {
            message = JSON.parse(payload);
        } catch (_error) {
            throw Object.assign(new Error('inAppMessage is not valid JSON'), { code: 'INVALID_JSON' });
        }
    }
    if (!message || typeof message !== 'object' || Array.isArray(message)) {
        throw invalidConfig('message', 'Expected an object');
    }
    const { template, layout, data, styles, behavior } = message;
    if (!template || typeof template !== 'object' || Array.isArray(template)) {
        throw invalidConfig('template', 'Expected an object');
    }
    const { id, version } = template;
    if (!['image', 'image_text', 'html'].includes(id)) {
        throw invalidConfig('template.id', 'Unsupported value');
    }
    if (layout !== 'modal' && layout !== 'bottom_sheet') {
        throw invalidConfig('layout', 'Unsupported value');
    }
    if (id === 'html' && layout !== 'modal') {
        throw invalidConfig('layout', 'HTML requires modal layout');
    }
    return { template: { id: id === 'html' ? id : layout + '_' + id, version }, data, styles, behavior };
}

function nextMidnight(zoneOffset) {
    const now = Date.now();
    if (!Number.isFinite(zoneOffset)) {
        return new Date(now).setHours(24, 0, 0, 0);
    }
    const offsetMs = zoneOffset * 60 * 60 * 1000;
    return (Math.floor((now + offsetMs) / DAY_MS) + 1) * DAY_MS - offsetMs;
}

export default class WebInAppMessage {
    constructor(api) {
        this.api = api;
        this.displays = new Map();
    }

    show(result, flow, { onShown, onAction }, strategy) {
        let reported = false;
        const reportError = (error, handle) => {
            reported = true;
            if (handle && handle.state === 'failed') this.displays.delete(handle);
            const code = error && error.code ? ' [' + error.code + ']' : '';
            const reason = error && error.message ? error.message : String(error);
            logger.warn('In-app message failed for task ' + result.taskId + code + ': ' + reason, error);
        };
        try {
            const isTest = flow.isTestTask();
            const scope = isTest ? undefined : this.suppressionScope(flow);
            if (!isTest && this.isSuppressed(scope)) return;

            const sdk = this.api.TDContentUI;
            if (!sdk) throw new Error('Load TDContentUI before displaying in-app messages');
            const config = toContentUIConfig(result.content.inAppMessage);
            const handle = sdk.contentUI.show(config, {
                actionHandlers: {
                    suppressToday: (handle) => this.suppressToday(scope, flow.zoneOffset, isTest, handle)
                },
                onShown,
                onAction,
                onClose: (_event, handle) => { this.displays.delete(handle); },
                onError: reportError
            }, { strategy });
            if (handle.state !== 'closed' && handle.state !== 'failed') {
                this.displays.set(handle, { appId: flow.appId, clientUserId: flow.clientUserId, scope });
            }
        } catch (error) {
            if (!reported) reportError(error);
        }
    }

    close(appId) {
        for (const [handle, display] of this.displays) {
            if (display.appId === appId) handle.close();
        }
    }

    closeForDifferentUser(appId, clientUserId) {
        for (const [handle, display] of this.displays) {
            if (display.appId === appId && display.clientUserId !== clientUserId) handle.close();
        }
    }

    suppressionScope(flow) {
        const user = flow.clientUserId;
        if (!user) return undefined;
        return 'td_strategy_in_app_suppressed:' + JSON.stringify([flow.appId, flow.projectId, user, flow.taskId]);
    }

    isSuppressed(scope) {
        if (!scope) return false;
        try {
            return Number(this.api.localStorage.getItem(scope)) > Date.now();
        } catch (error) {
            logger.warn('Could not read in-app message suppression', error);
            return false;
        }
    }

    suppressToday(scope, zoneOffset, isTest, handle) {
        if (isTest) return;
        if (!scope) throw new Error('A user ID is required to suppress an in-app message');
        this.api.localStorage.setItem(scope, String(nextMidnight(zoneOffset)));
        for (const [other, display] of this.displays) {
            if (other !== handle && display.scope === scope) other.close();
        }
    }
}
