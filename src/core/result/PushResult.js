import { Config } from '../../Config';
import AnalyticUtil from '../../task/AnalyticUtil';
import { _ } from '../../utils';

const IN_APP_TEXT_FIELDS = ['title', 'body'];
const IN_APP_OCCASION_PATTERN = /\$\[occasion:([^:\]\r\n]+):([^:\]\r\n]+)(?::([^\]\r\n]*))?\]/g;

function readInAppTextMessage(payload) {
    let message = payload;
    if (_.isString(payload)) {
        try {
            message = JSON.parse(payload);
        } catch (_error) {
            // The presenter reports invalid messages using its existing error path.
            return undefined;
        }
    }
    if (message && message.template && message.template.id === 'image_text' && _.isObject(message.data)) {
        return message;
    }
}

function getOccasionProperty(facts, columnName) {
    const columns = columnName.split('.');
    if (columns.length === 1) return facts[columnName];
    const object = facts[columns[0]];
    if (columns.length === 2 && _.isObject(object)) return object[columns[1]];
}

export default class PushResult {
    constructor(flow) {
        this.flow = flow;
        let groupContentList = this.flow.taskJson.groupContentList;
        if (_.isArray(groupContentList) && groupContentList.length > 0) {
            let contentItem = groupContentList[0];
            if (contentItem) {
                this.contentJson = contentItem.content;
            }
        }
        if (!this.contentJson) {
            this.contentJson = {};
        }
        this.userParamsList = this.flow.taskJson.channelUserParamsList;
        if (!_.isArray(this.userParamsList)) {
            this.userParamsList = [];
        }
    }

    hasInAppMessage() {
        return Object.prototype.hasOwnProperty.call(this.contentJson, 'inAppMessage');
    }

    calculate(facts, renderInAppText) {
        let result = {
            appId: this.flow.appId,
            taskId: this.flow.taskId,
            channelMsgType: this.flow.channelMsgType,
            pushId: this.flow.triggerRecord.pushId
        };
        result.userParams = this.buildUserParamsMap(facts);
        result.opsProperties = this.buildOpsProperties();
        result.content = this.buildContentMap(facts, renderInAppText);
        return result;
    }

    buildContentMap(facts, renderInAppText) {
        let contents = {};
        _.each(this.contentJson, (value, key) => {
            if (renderInAppText && key === 'inAppMessage') {
                contents[key] = this.renderInAppMessage(value, facts);
            } else if (_.isString(value)) {
                const v = key === 'inAppMessage'
                    ? this.renderCallbackInAppMessage(value, facts)
                    : this.getOccasionValue(this.getClientValue(value, facts), facts);
                if (v) {
                    contents[key] = v;
                }
            } else if (_.isObject(value)) {
                let j = this.getOccasionJson(value, facts);
                if (j) {
                    contents[key] = j;
                }
            } else if (_.isArray(value)) {
                let newArray = [];
                for (let i = 0; i < value.length; i++) {
                    if (_.isObject(value[i])) {
                        let j = this.getOccasionJson(value[i], facts);
                        if (j) {
                            newArray.push(j);
                        }
                    } else {
                        newArray.push(value[i]);
                    }
                }
                contents[key] = newArray;
            } else {
                contents[key] = value;
            }
        });
        return contents;
    }

    renderInAppMessage(payload, facts) {
        const eventName = facts[Config.EVENT_NAME_KEY];
        if (!_.isString(eventName) || AnalyticUtil.isCompleteEvent(eventName)) return payload;
        const message = readInAppTextMessage(payload);
        if (!message) return payload;
        let data;
        for (const field of IN_APP_TEXT_FIELDS) {
            const text = message.data[field];
            if (!_.isString(text)) continue;
            const rendered = text.replace(IN_APP_OCCASION_PATTERN, (_token, event, column, fallback = '') => {
                if (event !== eventName) return '';
                const value = getOccasionProperty(facts, column);
                return value === undefined || value === null || value === '' ? fallback : String(value);
            });
            if (rendered === text) continue;
            if (!data) data = Object.assign({}, message.data);
            data[field] = rendered.trim() ? rendered : '';
        }
        if (!data) return payload;
        const rendered = Object.assign({}, message, { data });
        return _.isString(payload) ? JSON.stringify(rendered) : rendered;
    }

    renderCallbackInAppMessage(payload, facts) {
        let message;
        try {
            message = JSON.parse(payload);
        } catch (_error) {
            return payload.trim() ? payload : undefined;
        }
        let changed = false;
        const serialized = JSON.stringify(message, (_key, value) => {
            if (!_.isString(value)) return value;
            const text = this.replaceOccasionValues(this.getClientValue(value, facts), facts);
            if (text !== value) changed = true;
            return text;
        });
        return changed ? serialized : payload;
    }

    getOccasionJson(valueJson, facts) {
        if (!_.isObject(valueJson)) return undefined;
        let newJson = {};
        _.each(valueJson, (value, key) => {
            if (_.isString(value)) {
                let s = this.getOccasionValue(value, facts);
                if (s) {
                    newJson[key] = s;
                }
            } else {
                newJson[key] = value;
            }
        });
        return newJson;
    }

    getOccasionValue(value, facts) {
        const result = this.replaceOccasionValues(value, facts);
        return result.trim() ? result : undefined;
    }

    replaceOccasionValues(value, facts) {
        const pattern = /\$\[(.*?)\]/g;
        return value.replace(pattern, (match, placeholderContent) => {
            return this.getOccasionColumnValue(facts, placeholderContent);
        });
    }

    getOccasionColumnValue(facts, placeContent) {
        if (!placeContent) return ' ';
        let splits = placeContent.split(':');
        if (splits.length < 3) return ' ';
        if (splits[1] !== facts[Config.EVENT_NAME_KEY]) return '';
        let columnName = splits[2];
        if (!columnName) return ' ';
        let value = getOccasionProperty(facts, columnName);
        if (!value) {
            if (splits.length === 4 && splits[3] !== undefined) {
                value = splits[3];
            } else {
                value = ' ';
            }
        }
        return value;
    }

    getClientValue(value, facts) {
        const pattern = /\$\((.*?)\)/g;
        let result = value.replace(pattern, (match, placeholderContent) => {
            return this.getContentColumnValue(facts, placeholderContent);
        });
        return result;
    }

    getContentColumnValue(facts, placeContent) {
        if (!placeContent) return '';
        let splits = placeContent.split(':');
        let value = this.getColumnValue(facts, splits);
        if (!value) {
            if (splits.length === 3 && splits[2] !== undefined) {
                value = splits[2];
            } else {
                value = '';
            }
        }
        if (_.isDate(value)) {
            value = _.formatDate(value);
        }
        return value;
    }


    buildOpsProperties() {
        return {
            '#ops_receipt_properties': {
                'ops_project_id': this.flow.projectId,
                'ops_task_id': this.flow.taskId,
                'ops_exp_group_id': this.flow.triggerRecord.expGroupId,
                'ops_trigger_time': this.flow.triggerRecord.triggerTime,
                'ops_task_exec_detail_id': _.UUID()
            }
        };
    }

    buildUserParamsMap(facts) {
        let userParams = {};
        for (let i = 0; i < this.userParamsList.length; i++) {
            let jsonItem = this.userParamsList[i];
            if (!jsonItem) continue;
            let key = jsonItem.key;
            let value = jsonItem.value;
            if (value) {
                userParams[key] = value;
            } else {
                userParams[key] = this.getUserParamsValue(facts, jsonItem.columnName, jsonItem.defaultValue);
            }
        }
        return userParams;
    }

    getUserParamsValue(facts, placeContent, defaultValue) {
        if (!placeContent) return defaultValue;
        let splits = placeContent.split(':');
        let value = this.getColumnValue(facts, splits);
        if (!value) {
            return defaultValue;
        }
        return value;
    }

    getColumnValue(facts, splits) {
        if (!splits || splits.length < 2) return undefined;
        let columnName = splits[1];
        let value;
        if (columnName && columnName.startsWith('#')) {
            value = facts[columnName];
        }
        if (!value) {
            value = AnalyticUtil.getConfigValue(columnName);
        }
        return value;
    }
}
