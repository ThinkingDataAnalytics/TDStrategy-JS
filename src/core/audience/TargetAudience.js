import { parseCompound } from '../../rules/filters/condition/ConditionRule.js';
import AnalyticUtil, { CLIENT_QP_IS_FALSE, PUSH_ID_IS_NULL, TARGET_USER_IS_FALSE } from '../../task/AnalyticUtil.js';
import { logger } from '../../utils.js';
export default class TargetAudience {

    constructor(flow, isTargetUser, clientQp, pushId) {
        this.flow = flow;
        this.isTargetUser = isTargetUser;
        this.pushId = pushId;
        this.columns = [];
        this.compositeRule = parseCompound(clientQp.relation, clientQp.filts, flow.zoneOffset, this.columns);
    }

    async isTargetAudience(facts) {
        //服务端目标用户判断
        if (!this.isTargetUser) {
            this.flow.triggerRecord.status = TARGET_USER_IS_FALSE;
            AnalyticUtil.trackTriggerEvent(this.flow.triggerRecord);
            return false;
        }

        let isTargetRule;
        for (let i = 0; i < this.columns.length; i++) {
            let key = this.columns[i];
            let value = AnalyticUtil.getConfigValue(key);
            if (value !== undefined) {
                facts[key] = value;
            }
        }

        if (this.compositeRule) {
            logger.info('TargetAudience------start trigger rules------');
            isTargetRule = await this.compositeRule.evaluate(facts);
            logger.info('TargetAudience------end trigger rules------result is ' + isTargetRule);
        } else {
            isTargetRule = true;
        }

        if (!isTargetRule) {
            this.flow.triggerRecord.status = CLIENT_QP_IS_FALSE;
            AnalyticUtil.trackTriggerEvent(this.flow.triggerRecord);
            return false;
        }
        let pId = this.getPushId(facts);
        this.flow.triggerRecord.pushId = pId;
        logger.info('Push ID :' + pId);
        if (!pId) {
            this.flow.triggerRecord.status = PUSH_ID_IS_NULL;
            AnalyticUtil.trackTriggerEvent(this.flow.triggerRecord);
            return false;
        }
        return true;
    }

    getPushId(facts) {
        if (!this.pushId) return '';
        if (!this.pushId.includes('client:')) {
            return this.pushId;
        }
        let splits = this.pushId.split(':');
        if (splits.length < 2) return '';
        let columnName = splits[1];
        let s1 = facts[columnName];
        if (s1 === undefined) {
            s1 = AnalyticUtil.getConfigValue(columnName);
        }
        if (s1 !== undefined) {
            return s1.toString();
        }
        return '';
    }
}
