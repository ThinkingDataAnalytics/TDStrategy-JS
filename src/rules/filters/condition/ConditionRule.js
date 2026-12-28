import { Config, TimeCycleUnit } from '../../../Config';
import AnalyticUtil from '../../../task/AnalyticUtil';
import {
    _, logger
} from '../../../utils';
import { ActivationRuleGroup, UnitRuleGroup } from '../support/CompositeRule';

class PropertiesRule {
    constructor(ruleJson) {
        this.ruleJson = ruleJson;
        this.columnName = ruleJson.columnName;
        this.columnType = ruleJson.columnType;
        this.symbol = ruleJson.calcuSymbol;
        this.ftv = ruleJson.ftv ? ruleJson.ftv : [];
    }

    async evaluate(facts) {
        return await this.isCondition(facts);
    }

    async isCondition(facts) {
        if (!this.columnName || !this.columnType || !this.symbol || !this.ftv) return false;
        let value = facts[this.columnName];
        if (value === undefined) {
            let isPreset = this.isPresetProperties();
            logger.info('CalcuSymbol: ' + this.symbol + ' Value is null and ColumnName: ' + this.columnName + ' is Preset: ' + isPreset);
            return isPreset;
        }
        let isWhen = await this.executeWhen(value, facts);
        logger.info('CalcuSymbol: ' + this.symbol + ' ColumnName: ' + this.columnName + ' Value: ' + value + ' Ftv:' + this.ftv + ' Result: ' + isWhen);
        return isWhen;
    }

    async executeWhen(_value, _facts) {
        return false;
    }

    isPresetProperties() {
        return this.columnName.includes('#');
    }

}

/**
 * C00 等于
 */
class EQRule extends PropertiesRule {

    async isCondition(facts) {
        if (this.columnName === '#account_id') {
            const accountId = facts[this.columnName];
            if (accountId === undefined || accountId === null || accountId === '') return false;
        }
        return super.isCondition(facts);
    }

    executeWhen(value, _facts) {
        if (this.columnType === Config.STR_TYPE || this.columnType === Config.DATE_TYPE) {
            let v = value.toString();
            for (let i = 0; i < this.ftv.length; i++) {
                let t = String(this.ftv[i]);
                if (v === t) {
                    return true;
                }
            }
        } else if (this.columnType === Config.INTEGER_TYPE || this.columnType === Config.BIGINT_TYPE
            || this.columnType === Config.DOUBLE_TYPE || this.columnType === Config.DECIMAL_TYPE
        ) {
            let v = Number(value);
            for (let i = 0; i < this.ftv.length; i++) {
                let t = Number(this.ftv[i]);
                if (v === t) {
                    return true;
                }
            }
        } else if (this.columnType === Config.BOOLEAN_TYPE) {
            let v = _.toBoolean(value);
            for (let i = 0; i < this.ftv.length; i++) {
                let t = _.toBoolean(this.ftv[i]);
                if (v === t) {
                    return true;
                }
            }
        } else if (this.columnType === Config.ARRAY_VARCHAR_TYPE) {
            let v = value.toString();
            for (let i = 0; i < this.ftv.length; i++) {
                let t = this.ftv[i].toString();
                if (v === t) {
                    return true;
                }
            }
        }
        return false;
    }

}

/**
 * C01 不等于
 */
class UN_EQRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.columnType === Config.STR_TYPE || this.columnType === Config.DATE_TYPE) {
            let v = value.toString();
            let isFind = false;
            for (let i = 0; i < this.ftv.length; i++) {
                let t = String(this.ftv[i]);
                if (v === t) {
                    isFind = true;
                    break;
                }
            }
            return !isFind;
        } else if (this.columnType === Config.INTEGER_TYPE || this.columnType === Config.BIGINT_TYPE
            || this.columnType === Config.DOUBLE_TYPE || this.columnType === Config.DECIMAL_TYPE
        ) {
            let v = Number(value);
            let isFind = false;
            for (let i = 0; i < this.ftv.length; i++) {
                let t = Number(this.ftv[i]);
                if (v === t) {
                    isFind = true;
                    break;
                }
            }
            return !isFind;
        } else if (this.columnType === Config.BOOLEAN_TYPE) {
            let v = _.toBoolean(value);
            let isFind = false;
            for (let i = 0; i < this.ftv.length; i++) {
                let t = _.toBoolean(this.ftv[i]);
                if (v === t) {
                    isFind = true;
                    break;
                }
            }
            return !isFind;
        }
        return false;
    }
}

/**
 * C02 小于
 */
class LTRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.ftv.length > 0) {
            if (this.columnType === Config.INTEGER_TYPE || this.columnType === Config.BIGINT_TYPE
                || this.columnType === Config.DOUBLE_TYPE || this.columnType === Config.DECIMAL_TYPE
            ) {
                let v = Number(value);
                let tValue = Number(this.ftv[0]);
                return v < tValue;
            }
        }
        return false;
    }
}

/**
 * C020 小于等于
 */
class LTERule extends PropertiesRule {

    constructor(ruleJson, zoneOffset) {
        super(ruleJson);
        this.zoneOffset = zoneOffset;
    }

    executeWhen(value, facts) {
        if (this.ftv.length > 0) {
            if (this.columnType === Config.INTEGER_TYPE || this.columnType === Config.BIGINT_TYPE
                || this.columnType === Config.DOUBLE_TYPE || this.columnType === Config.DECIMAL_TYPE
            ) {
                let v = Number(value);
                let tValue = Number(this.ftv[0]);
                return v <= tValue;
            } else if (this.columnType === Config.DATE_TYPE) {
                let v = value.toString();
                let eventTimeZoneOffset = facts[Config.EVENT_ZONE_OFFSET];
                let timeStamp = _.convertToTimestamp(v, eventTimeZoneOffset);
                let tValue = _.convertToTimestamp(this.ftv[0], this.zoneOffset);
                if (isNaN(timeStamp) || isNaN(tValue)) return false;
                return timeStamp <= tValue;
            }
        }
        return false;
    }

}

/**
 * C03 大于
 */
class GTRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.ftv.length > 0) {
            if (this.columnType === Config.INTEGER_TYPE || this.columnType === Config.BIGINT_TYPE
                || this.columnType === Config.DOUBLE_TYPE || this.columnType === Config.DECIMAL_TYPE
            ) {
                let v = Number(value);
                let tValue = Number(this.ftv[0]);
                return v > tValue;
            }
        }
        return false;
    }

}

/**
 * C030 大于等于
 */
class GTERule extends PropertiesRule {

    constructor(ruleJson, zoneOffset) {
        super(ruleJson);
        this.zoneOffset = zoneOffset;
    }

    executeWhen(value, facts) {
        if (this.ftv.length > 0) {
            if (this.columnType === Config.INTEGER_TYPE || this.columnType === Config.BIGINT_TYPE
                || this.columnType === Config.DOUBLE_TYPE || this.columnType === Config.DECIMAL_TYPE
            ) {
                let v = Number(value);
                let tValue = Number(this.ftv[0]);
                return v >= tValue;
            } else if (this.columnType === Config.DATE_TYPE) {
                let v = value.toString();
                let eventTimeZoneOffset = facts[Config.EVENT_ZONE_OFFSET];
                let timeStamp = _.convertToTimestamp(v, eventTimeZoneOffset);
                let tValue = _.convertToTimestamp(this.ftv[0], this.zoneOffset);
                if (isNaN(timeStamp) || isNaN(tValue)) return false;
                return timeStamp >= tValue;
            }
        }
        return false;
    }
}

/**
 * C04 有值
 */
class NOT_NULLRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(_value, _facts) {
        return true;
    }

}

/**
 * C05 无值
 */
class NULLRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    evaluate(facts) {
        if (!this.columnName || !this.columnType || !this.symbol || !this.ftv) return false;
        let value = facts[this.columnName];
        let isWhen = (value === undefined || value === null);
        logger.info('CalcuSymbol: ' + this.symbol + ' ColumnName: ' + this.columnName + ' Value: ' + value + ' Ftv:' + this.ftv + ' Result: ' + isWhen);
        return isWhen;
    }

}

/**
 * C06 区间
 */
class RANGERule extends PropertiesRule {

    constructor(ruleJson, zoneOffset) {
        super(ruleJson);
        this.zoneOffset = zoneOffset;
    }

    executeWhen(value, facts) {
        if (this.ftv.length >= 2) {
            if (this.columnType === Config.INTEGER_TYPE || this.columnType === Config.BIGINT_TYPE
                || this.columnType === Config.DOUBLE_TYPE || this.columnType === Config.DECIMAL_TYPE
            ) {
                let v = Number(value);
                let tValue1 = Number(this.ftv[0]);
                let tValue2 = Number(this.ftv[1]);
                return v >= tValue1 && v <= tValue2;
            } else if (this.columnType === Config.DATE_TYPE) {
                let v = value.toString();
                let eventTimeZoneOffset = facts[Config.EVENT_ZONE_OFFSET];
                let timeStamp = _.convertToTimestamp(v, eventTimeZoneOffset);
                let tValue1 = _.convertToTimestamp(this.ftv[0], this.zoneOffset);
                let tValue2 = _.convertToTimestamp(this.ftv[1], this.zoneOffset);
                if (isNaN(timeStamp) || isNaN(tValue1) || isNaN(tValue2)) return false;
                return timeStamp >= tValue1 && timeStamp <= tValue2;
            }
        }
        return false;
    }
}

/**
 * C07 包括
 */
class INCLUDERule extends PropertiesRule {
    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.columnType === Config.STR_TYPE) {
            let v = value.toString();
            for (let i = 0; i < this.ftv.length; i++) {
                let t = String(this.ftv[i]);
                if (v.includes(t)) {
                    return true;
                }
            }
        }
        return false;
    }
}

/**
 * C08 不包括
 */
class UN_INCLUDERule extends PropertiesRule {
    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.columnType === Config.STR_TYPE) {
            let v = value.toString();
            let isFind = false;
            for (let i = 0; i < this.ftv.length; i++) {
                let t = String(this.ftv[i]);
                if (v.includes(t)) {
                    isFind = true;
                    break;
                }
            }
            return !isFind;
        }
        return false;
    }
}

/**
 * C09 为真
 */
class BOOLEAN_TRUERule extends PropertiesRule {
    constructor(ruleJson) {
        super(ruleJson);
    }
    executeWhen(value, _facts) {
        if (this.columnType === Config.BOOLEAN_TYPE) {
            let v = _.toBoolean(value);
            return v === true;
        }
        return false;
    }
}

/**
 * C10 为假
 */
class BOOLEAN_FALSERule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.columnType === Config.BOOLEAN_TYPE) {
            let v = _.toBoolean(value);
            return v === false;
        }
        return false;
    }

}

/**
 * C11 正则匹配
 */
class REGULAR_MATCHRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.ftv.length <= 0) return false;
        if (this.columnType === Config.STR_TYPE) {
            let v = value.toString();
            let tValue = String(this.ftv[0]);
            let pattern = new RegExp(tValue, 'i');
            return pattern.test(v);
        }
        return false;
    }

}

/**
 * C12 正则不匹配
 */
class UN_REGULAR_MATCHRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.ftv.length <= 0) return false;
        if (this.columnType === Config.STR_TYPE) {
            let v = value.toString();
            let tValue = String(this.ftv[0]);
            let pattern = new RegExp(tValue, 'i');
            return !pattern.test(v);
        }
        return false;
    }

}

/**
 * C13 相对当前时间
 */
class RELATIVE_CURRENT_TIMERule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, facts) {
        if (this.columnType === Config.DATE_TYPE) {
            let v = value.toString();
            let eventTimeZoneOffset = facts[Config.EVENT_ZONE_OFFSET];
            let timeStamp = _.convertToTimestamp(v, eventTimeZoneOffset);
            if (isNaN(timeStamp)) return false;
            let targetTimeStamp = this.getTargetTimeStamp();
            if (this.ftv.length === 1) {
                let dayBefore = Number(this.ftv[0]);
                if (dayBefore !== Number.NaN) {
                    let beforeTimeStamp = targetTimeStamp - dayBefore * 24 * 60 * 60 * 1000;
                    return timeStamp <= beforeTimeStamp;
                }
            } else if (this.ftv.length === 2) {
                let dayBefore = Number(this.ftv[0]);
                let dayAfter = Number(this.ftv[1]);
                if (dayBefore !== Number.NaN && dayAfter !== Number.NaN) {
                    let start = targetTimeStamp + dayBefore * 24 * 60 * 60 * 1000;
                    let end = targetTimeStamp + (dayAfter + 1) * 24 * 60 * 60 * 1000;
                    return timeStamp >= start && timeStamp < end;
                }
            }
        }
        return false;
    }

    getTargetTimeStamp() {
        const now = AnalyticUtil.getCurrentDate();
        now.setHours(0, 0, 0, 0);
        return now.getTime();
    }
}

/**
 * C14 相对事件时间
 */
class RELATIVE_EVENT_TIMERule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, facts) {
        if (this.columnType === Config.DATE_TYPE) {
            let v = value.toString();
            let eventTimeZoneOffset = facts[Config.EVENT_ZONE_OFFSET];
            let timeStamp = _.convertToTimestamp(v, eventTimeZoneOffset);
            if (isNaN(timeStamp)) return false;
            let timeRelative = this.ruleJson.timeRelative;
            if (timeRelative === 'range') {
                if (this.ftv.length === 2) {
                    let targetTimeStamp = this.getTargetTimeStamp(facts);
                    let before = Number(this.ftv[0]);
                    let after = Number(this.ftv[1]);
                    if (before !== Number.NaN && after !== Number.NaN) {
                        let millis = this.getMillis();
                        let start = targetTimeStamp + before * millis;
                        let end = targetTimeStamp + after * millis;
                        return timeStamp >= start && timeStamp <= end;
                    }
                }
            } else {
                var pair = {};
                if (timeRelative === 'that_day') {
                    pair = this.getDayTimeStamp(facts);
                } else if (timeRelative === 'that_week') {
                    pair = this.getWeekTimeStamp(facts);
                } else if (timeRelative === 'that_month') {
                    pair = this.getMonthTimeStamp(facts);
                }
                if (pair.first !== undefined) {
                    return timeStamp >= pair.first && timeStamp < pair.second;
                }
            }
        }
        return false;
    }

    getTargetTimeStamp(facts) {
        return _.convertToTimestamp(facts[Config.EVENT_TIME_KEY], facts[Config.EVENT_ZONE_OFFSET]);
    }

    getMillis() {
        let timeUnit = _.getTimeCycleUnit(this.ruleJson.timeUnit);
        if (timeUnit === undefined) return 0;
        if (timeUnit === TimeCycleUnit.DAY) {
            return 24 * 60 * 60 * 1000;
        } else if (timeUnit === TimeCycleUnit.HOUR) {
            return 60 * 60 * 1000;
        } else if (timeUnit === TimeCycleUnit.MINUTE) {
            return 60 * 1000;
        }
        return 0;
    }

    getDayTimeStamp(facts) {
        const now = new Date(this.getTargetTimeStamp(facts));
        now.setHours(0, 0, 0, 0);
        return {
            first: now.getTime(),
            second: now.getTime() + 24 * 60 * 60 * 1000
        };
    }

    getWeekTimeStamp(facts) {
        const now = new Date(this.getTargetTimeStamp(facts));
        const dayOfWeek = now.getDay();
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
        startOfWeek.setHours(0, 0, 0, 0);
        return {
            first: startOfWeek.getTime(),
            second: startOfWeek.getTime() + 7 * 24 * 60 * 60 * 1000
        };
    }

    getMonthTimeStamp(facts) {
        const now = new Date(this.getTargetTimeStamp(facts));
        const year = now.getFullYear();
        const month = now.getMonth();
        const startOfMonth = new Date(year, month, 1);
        startOfMonth.setHours(0, 0, 0, 0);
        const endOfMonth = new Date(year, month + 1, 1);
        endOfMonth.setHours(0, 0, 0, 0);
        return {
            first: startOfMonth.getTime(),
            second: endOfMonth.getTime()
        };
    }


}

/**
 * C15 存在元素
 */
class ARRAY_INCLUDE_ITEMRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.columnType !== Config.ARRAY_VARCHAR_TYPE || !_.isArray(value) || this.ftv.length === 0) {
            return false;
        }
        const valueStrings = value.map(item => String(item));
        for (let i = 0; i < this.ftv.length; i++) {
            const targetStr = String(this.ftv[i]);
            if (valueStrings.includes(targetStr)) {
                return true;
            }
        }
        return false;
    }

}

/**
 * C16 不存在元素
 */
class ARRAY_UN_INCLUDE_ITEMRule extends PropertiesRule {

    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(value, _facts) {
        if (this.columnType !== Config.ARRAY_VARCHAR_TYPE || !_.isArray(value) || this.ftv.length === 0) {
            return false;
        }
        const valueStrings = value.map(item => String(item));
        for (let i = 0; i < this.ftv.length; i++) {
            const targetStr = String(this.ftv[i]);
            if (valueStrings.includes(targetStr)) {
                return false;
            }
        }
        return true;
    }

}

/**
 * C17 元素位置
 */
class ARRAY_ITEM_POSRule extends PropertiesRule {

    constructor(ruleJson, zoneOffset) {
        super(ruleJson);
        this.zoneOffset = zoneOffset;
    }

    async executeWhen(value, _facts) {
        if (this.columnType === Config.ARRAY_VARCHAR_TYPE) {
            if (this.ftv.length === 3) {
                let pos = Number(this.ftv[0]);
                if (Number.isNaN(pos) || pos === 0) return false;
                console.log(value);
                if (_.isArray(value)) {
                    if (value.length < Math.abs(pos)) return false;
                    let valueStr;
                    if (pos >= 1) {
                        valueStr = value[pos - 1];
                    } else {
                        valueStr = value[value.length + pos];
                    }
                    let newFacts = {
                        'array_column_name': valueStr
                    };
                    let symbol = this.ftv[1];
                    let newFtv = JSON.parse(this.ftv[2]);
                    if (!newFtv) return false;
                    let arrayRuleJson = _.buildArrayPositionRule(symbol, 'array_column_name', newFtv);
                    let ruleObj = createFilterRule(arrayRuleJson, this.zoneOffset);
                    let unitRuleGroup = new UnitRuleGroup();
                    unitRuleGroup.addRule(ruleObj);
                    return await unitRuleGroup.evaluate(newFacts);
                }
            }
        }
        return false;
    }

}

/**
 * C18 无值
 */
class ARRAY_NULLRule extends PropertiesRule {
    constructor(ruleJson) {
        super(ruleJson);
    }

    async evaluate(facts) {
        let value = facts[this.columnName];
        let isWhen = value === undefined;
        logger.info('CalcuSymbol: ' + this.symbol + ' ColumnName: ' + this.columnName + ' Value: ' + value + ' Ftv:' + this.ftv + ' Result: ' + isWhen);
        return isWhen;
    }

}

/**
 * C19 有值
 */
class ARRAY_NON_NULLRule extends PropertiesRule {
    constructor(ruleJson) {
        super(ruleJson);
    }

    executeWhen(_value, _facts) {
        return true;
    }
}

/**
 * C22 存在对象满足
 */
class ARRAY_ROW_EXIST_INCLUDERule extends PropertiesRule {

    constructor(ruleJson, zoneOffset) {
        super(ruleJson);
        this.zoneOffset = zoneOffset;
    }

    async executeWhen(value, _facts) {
        if (this.columnType === Config.ARRAY_ROW_TYPE) {
            if (_.isArray(value)) {
                let fits = this.ruleJson['filts'];
                if (fits && fits.length > 0) {
                    for (let i = 0; i < fits.length; i++) {
                        let item = fits[i];
                        if (item && item['filts']) {
                            let aFits = item['filts'];
                            for (let j = 0; j < aFits.length; j++) {
                                let item1 = aFits[j];
                                if (item1 && item1['columnName']) {
                                    let columnName = item1['columnName'];
                                    if (columnName.includes('.')) {
                                        let splits = columnName.split('.');
                                        if (splits.length === 2) {
                                            item1['columnName'] = splits[1];
                                        }
                                    }
                                }
                            }
                        }
                    }
                    let relation = this.ruleJson['relation'];
                    let compositeRule = parseCompound(relation, fits, this.zoneOffset);
                    return await this.isRowTypeCondition(compositeRule, value,_facts[Config.EVENT_ZONE_OFFSET]);
                }
            }
        }
        return false;
    }

    async isRowTypeCondition(compositeRule, factList,zoneOffset) {
        if (!compositeRule) return false;
        for (let i = 0; i < factList.length; i++) {
            let fact = factList[i];
            fact[Config.EVENT_ZONE_OFFSET] = zoneOffset;
            if (await compositeRule.evaluate(fact)) return true;
        }
        return false;
    }

}
/**
 * C23 没有对象满足
 */
class ARRAY_ROW_NONE_EXISTRule extends ARRAY_ROW_EXIST_INCLUDERule {
    constructor(ruleJson, zoneOffset) {
        super(ruleJson);
        this.zoneOffset = zoneOffset;
    }
    async isRowTypeCondition(compositeRule, factList,zoneOffset) {
        if (!compositeRule) return false;
        for (let i = 0; i < factList.length; i++) {
            let fact = factList[i];
            fact[Config.EVENT_ZONE_OFFSET] = zoneOffset;
            if (await compositeRule.evaluate(fact)) return false;
        }
        return true;
    }
}

/**
 * C24 全部对象满足
 */
class ARRAY_ROW_ALL_INCLUDERule extends ARRAY_ROW_EXIST_INCLUDERule {
    constructor(ruleJson, zoneOffset) {
        super(ruleJson);
        this.zoneOffset = zoneOffset;
    }
    async isRowTypeCondition(compositeRule, factList,zoneOffset) {
        if (!compositeRule) return false;
        for (let i = 0; i < factList.length; i++) {
            let fact = factList[i];
            fact[Config.EVENT_ZONE_OFFSET] = zoneOffset;
            if (!(await compositeRule.evaluate(fact))) return false;
        }
        return true;
    }
}



export var parseCompound = function (relation, filters, zoneOffset, columns) {
    if (!filters || filters.length === 0) return undefined;
    var compositeRule;
    if (relation === 1 || relation === '1') {
        compositeRule = new UnitRuleGroup();
    } else {
        compositeRule = new ActivationRuleGroup();
    }
    if (compositeRule) {
        for (let i = 0; i < filters.length; i++) {
            let fit = filters[i];
            if (!fit) continue;
            if (fit.filterType) {
                compositeRule.addRule(parseCompound(fit.relation, fit.filts, zoneOffset));
            } else {
                let columnName = fit.columnName;
                if (!columnName) continue;
                if (columnName.includes('.')) {
                    let newFit = _.buildC24Rule(columnName, fit);
                    let r1 = createFilterRule(newFit, zoneOffset);
                    if (r1) {
                        compositeRule.addRule(r1);
                    }
                    continue;
                }
                if (columns) {
                    columns.push(columnName);
                }
                let r2 = createFilterRule(fit, zoneOffset);
                if (r2) {
                    compositeRule.addRule(r2);
                }
            }
        }
    }
    return compositeRule;
};

var createFilterRule = function (fitItem, zoneOffset) {
    if (!fitItem) return undefined;
    switch (fitItem.calcuSymbol) {
        case 'C00':
            return new EQRule(fitItem);
        case 'C01':
            return new UN_EQRule(fitItem);
        case 'C02':
            return new LTRule(fitItem);
        case 'C020':
            return new LTERule(fitItem, zoneOffset);
        case 'C03':
            return new GTRule(fitItem);
        case 'C030':
            return new GTERule(fitItem, zoneOffset);
        case 'C04':
            return new NOT_NULLRule(fitItem);
        case 'C05':
            return new NULLRule(fitItem);
        case 'C06':
            return new RANGERule(fitItem, zoneOffset);
        case 'C07':
            return new INCLUDERule(fitItem);
        case 'C08':
            return new UN_INCLUDERule(fitItem);
        case 'C09':
            return new BOOLEAN_TRUERule(fitItem);
        case 'C10':
            return new BOOLEAN_FALSERule(fitItem);
        case 'C11':
            return new REGULAR_MATCHRule(fitItem);
        case 'C12':
            return new UN_REGULAR_MATCHRule(fitItem);
        case 'C13':
            return new RELATIVE_CURRENT_TIMERule(fitItem);
        case 'C14':
            return new RELATIVE_EVENT_TIMERule(fitItem);
        case 'C15':
            return new ARRAY_INCLUDE_ITEMRule(fitItem);
        case 'C16':
            return new ARRAY_UN_INCLUDE_ITEMRule(fitItem);
        case 'C17':
            return new ARRAY_ITEM_POSRule(fitItem, zoneOffset);
        case 'C18':
            return new ARRAY_NULLRule(fitItem);
        case 'C19':
            return new ARRAY_NON_NULLRule(fitItem);
        case 'C22':
            return new ARRAY_ROW_EXIST_INCLUDERule(fitItem, zoneOffset);
        case 'C23':
            return new ARRAY_ROW_NONE_EXISTRule(fitItem, zoneOffset);
        case 'C24':
            return new ARRAY_ROW_ALL_INCLUDERule(fitItem, zoneOffset);
        default:
            return undefined;
    }
};
export {
    EQRule
};
