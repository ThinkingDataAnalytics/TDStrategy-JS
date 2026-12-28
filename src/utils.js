/* global cc, jsb */
import { Config } from './Config';
var _ = {};

var ArrayProto = Array.prototype,
    ObjProto = Object.prototype,
    slice = ArrayProto.slice,
    nativeToString = ObjProto.toString,
    nativeHasOwnProperty = Object.prototype.hasOwnProperty,
    nativeForEach = ArrayProto.forEach,
    nativeIsArray = Array.isArray,
    breaker = {};

_.checkSettings = function (config) {
    if (!config) return undefined;
    if (_.isStrEmpty(config.appId) || _.isStrEmpty(config.serverUrl)) return undefined;
    config.appId = _.checkAppId(config.appId);
    config.templateCode = Config.STRATEGY_TEMPLATE_CODE;
    logger.enabled = config.enableLog;
    return config;
};

_.checkAppId = function (appId) {
    appId = appId.replace(/\s*/g, '');
    return appId;
};

_.isStrEmpty = function (str) {
    return !str || str.length === 0;
};

_.isDate = function (obj) {
    return nativeToString.call(obj) === '[object Date]';
};

_.isString = function (obj) {
    return nativeToString.call(obj) === '[object String]';
};

_.isBoolean = function (obj) {
    return nativeToString.call(obj) === '[object Boolean]';
};

_.isNumber = function (obj) {
    // eslint-disable-next-line no-useless-escape
    return (nativeToString.call(obj) === '[object Number]' && /[\d\.]+/.test(String(obj)));
};

_.isObject = function (obj) {
    return (nativeToString.call(obj) === '[object Object]') && (obj !== null && obj !== undefined);
};

_.isArray = nativeIsArray || function (obj) {
    return nativeToString.call(obj) === '[object Array]';
};

_.stringToBoolean = function (str) {
    switch (str.toLowerCase().trim()) {
        case 'true':
            return true;
        case 'false':
            return false;
        default:
            return undefined;
    }
};

_.toBoolean = function (value) {
    if (_.isBoolean(value)) {
        return value;
    } else if (_.isString(value)) {
        return _.stringToBoolean(value);
    }
    return undefined;
};

_.each = function (obj, iterator, context) {
    // eslint-disable-next-line
    if (obj === null || obj === undefined) {
        return false;
    }
    if (nativeForEach && obj.forEach === nativeForEach) {
        obj.forEach(iterator, context);
    } else if (obj.length === +obj.length) {
        for (var i = 0, l = obj.length; i < l; i++) {
            if (i in obj && iterator.call(context, obj[i], i, obj) === breaker) {
                return false;
            }
        }
    } else {
        for (var key in obj) {
            if (nativeHasOwnProperty.call(obj, key)) {
                if (iterator.call(context, obj[key], key, obj) === breaker) {
                    return false;
                }
            }
        }
    }
};

_.extend = function (obj) {
    _.each(slice.call(arguments, 1), function (source) {
        for (var prop in source) {
            if (source[prop] !==
                void 0) {
                obj[prop] = source[prop];
            }
        }
    });
    return obj;
};

_.convertToTimestamp = function (dateTimeStr, zoneOffset) {
    if (!dateTimeStr) return Number.NaN;
    const [date, timeWithMilliseconds] = dateTimeStr.split(' ');
    if (!date || !timeWithMilliseconds) return Number.NaN;
    const [year, month, day] = date.split('-').map(Number);
    const [time, milliseconds] = timeWithMilliseconds.split('.');
    const [hour, minute, second] = time.split(':').map(Number);
    const ms = milliseconds ? Number(milliseconds) : 0;
    if (isNaN(year) || isNaN(month) || isNaN(day) || isNaN(hour) || isNaN(minute) || isNaN(second) || isNaN(ms)) {
        return Number.NaN;
    }
    const dateUTC = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
    const localTime = new Date(dateUTC.getTime() - (zoneOffset * 60 * 60000));
    return localTime.getTime();
};

_.convertToTimestamp1 = function (dateTimeStr, zoneOffset) {
    if (!dateTimeStr) return Number.NaN;
    const [date, time] = dateTimeStr.split(' ');
    if (!date || !time) return Number.NaN;
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute, second] = time.split(':').map(Number);
    if (isNaN(year) || isNaN(month) || isNaN(day) || isNaN(hour) || isNaN(minute) || isNaN(second)) {
        return Number.NaN;
    }
    const dateUTC = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    const localTime = new Date(dateUTC.getTime() - (zoneOffset * 60 * 60000));
    return localTime.getTime();
};

_.generateUniqueId = function () {
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

_.findTargetList = function(targetList, sourceList) {
    // 判读两个列表是否有交集
    if (!_.isArray(targetList) || !_.isArray(sourceList)) {
        return false;
    }
    for (var i = 0; i < targetList.length; i++) {
        if (sourceList.indexOf(targetList[i]) !== -1) {
            return true;
        }
    }
    return false;
};

_.buildEventNameRule = function (eventName) {
    return {
        calcuSymbol: 'C00',
        columnName: Config.EVENT_NAME_KEY,
        columnType: Config.STR_TYPE,
        ftv: [eventName]
    };
};

_.buildArrayPositionRule = function (symbol, columnName, ftv) {
    return {
        calcuSymbol: symbol,
        columnName: columnName,
        columnType: Config.STR_TYPE,
        ftv: ftv
    };
};

_.buildC24Rule = function (columnName, fit) {
    let splits = columnName.split('.');
    if (splits.length === 2) {
        return {
            'calcuSymbol': 'C24',
            'columnName': splits[0],
            'columnType': Config.ARRAY_ROW_TYPE,
            'ftv': [],
            'relation': 1,
            'filts': [
                {
                    'filterType': 'COMPOUND',
                    'relation': 1,
                    'filts': [
                        fit
                    ]
                }
            ]
        };
    }
};

_.jsonToFacts = function (eventJson) {
    var facts = {};
    _.each(eventJson, (value, key) => {
        if (key === 'properties') {
            _.each(value, (value, key) => {
                facts[key.toLowerCase()] = value;
            });
        } else {
            facts[key] = value;
        }
    });
    return facts;
};

_.getTimeCycleUnit = function (unit) {
    if (!unit) return undefined;
    return unit.toLowerCase();
};

_.getTimeStampMillis = function (gap, unit) {
    if (unit === 'week') {
        return gap * 7 * 24 * 60 * 60 * 1000;
    } else if (unit === 'day') {
        return gap * 24 * 60 * 60 * 1000;
    } else if (unit === 'hour') {
        return gap * 60 * 60 * 1000;
    } else if (unit === 'minute') {
        return gap * 60 * 1000;
    }
    return 0;
};

_.formatDate = function (d) {
    function pad(n) {
        return n < 10 ? '0' + n : n;
    }

    function secondPad(n) {
        if (n < 100 && n > 9)
            return '0' + n;
        else if (n < 10)
            return '00' + n;
        else
            return n;
    }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
        pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '.' + secondPad(d.getMilliseconds());
};

_.getFormatDataByLog = function (timeStamp) {
    if (logger.enabled) {
        return _.formatDate(new Date(timeStamp));
    } else {
        return timeStamp;
    }
};

_.parseStartTime = function (startTime) {
    if (!startTime) {
        return {
            hour: 0,
            minute: 0
        };
    }
    const [hour, minute] = startTime.split(':').map(Number);
    if (isNaN(hour) || isNaN(minute)) {
        return {
            hour: 0,
            minute: 0
        };
    }
    return {
        hour: hour,
        minute: minute
    };
};

_.UUID = function () {
    var visitTime = Date.now();
    var uuid = '' + String(Math.random())
        .replace('.', '')
        .slice(1, 11) + '-' + visitTime;
    return uuid;
};

_.isFunction = function (f) {
    try {
        return typeof f === 'function';
    } catch (x) {
        return false;
    }
};

_.isCCAndroid = function () {
    if (cc.sys.isNative && cc.sys.os === 'Android') {
        return true;
    } else {
        return false;
    }
};

_.isCCIOS = function () {
    if (cc.sys.isNative && cc.sys.os === 'iOS') {
        return true;
    } else {
        return false;
    }
};

_.isCCOpenHarmony = function () {
    if (cc.sys.isNative && cc.sys.os === 'OpenHarmony') {
        return true;
    } else {
        return false;
    }
};

_.callCCOpenHarmonyMethod = function (method, param) {
    var classPath = 'entry/src/main/ets/TDStrategyProxyApi';
    var majorVersion = 0;
    var engineVersion = cc.ENGINE_VERSION;
    if (engineVersion) {
        var match = engineVersion.match(/^(\d+)/);
        if (match && match[1]) {
            majorVersion = parseInt(match[1], 10);
        }
    }
    if (majorVersion === 2) {
        return jsb.reflection.callStaticMethod(true, classPath, method, param);
    }
    return jsb.reflection.callStaticMethod(classPath, method, param, true);
};

_.getRelationJson = function (facts, relationProperties) {
    const json = {};
    for (const relationProperty of relationProperties) {
        if (!relationProperty || !relationProperty.columnName) continue;
        const { columnName } = relationProperty;
        const value = facts[columnName];
        if (value !== undefined && value !== null) {
            json[columnName] = value;
        }
    }
    return json;
};

var logger = typeof logger === 'object' ? logger : {};
logger.info = function () {
    if (typeof console === 'object' && console.log && logger.enabled) {
        try {
            arguments[0] = '[ThinkingData] Info: ' + arguments[0];
            if (logger.listener) {
                logger.listener(arguments[0]);
            }
            return console.log.apply(console, arguments);
        } catch (e) {
            if (logger.listener) {
                logger.listener(arguments[0]);
            }
            console.log('[ThinkingData] Info: ' + arguments[0]);
        }
    }
};
logger.info1 = function (prefix, obj) {
    if (logger.enabled) {
        if (logger.listener) {
            logger.listener(prefix + JSON.stringify(obj));
        }
        logger.info(prefix + JSON.stringify(obj, null, 4));
    }
};
logger.warn = function () {
    if (typeof console === 'object' && console.log && logger.enabled) {
        try {
            arguments[0] = '[ThinkingData] Warning: ' + arguments[0];
            if (_.isFunction(logger.listener)) {
                try {
                    logger.listener(arguments[0]);
                } catch (e) {
                    // Logging must not interrupt task delivery.
                }
            }
            return console.warn.apply(console, arguments);
        } catch (e) {
            console.warn('[ThinkingData] Warning: ' + arguments[0]);
        }
    }

};

export {
    _,
    logger
};
