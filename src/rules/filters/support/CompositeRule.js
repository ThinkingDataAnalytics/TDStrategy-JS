class CompositeRule {

    constructor() {
        this.rules = [];
    }

    addRule(rule) {
        if (rule) {
            this.rules.push(rule);
        }
    }

    evaluate(_facts) {
        return false;
    }

}

/**
 * 或
 */
class ActivationRuleGroup extends CompositeRule {

    constructor() {
        super();
    }

    async evaluate(facts) {
        for (let i = 0; i < this.rules.length; i++) {
            let result = await this.rules[i].evaluate(facts);
            if (result) {
                return true;
            }
        }
        return false;
    }

}

/**
 * 且
 */
class UnitRuleGroup extends CompositeRule {

    constructor() {
        super();
    }

    async evaluate(facts) {
        if (this.rules.length <= 0) return false;
        for (let i = 0; i < this.rules.length; i++) {
            let result = await this.rules[i].evaluate(facts);
            if (!result) {
                return false;
            }
        }
        return true;
    }
}

export {
    UnitRuleGroup,
    ActivationRuleGroup
};
