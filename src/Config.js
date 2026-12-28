export var Config = {
    LIB_VERSION: 'R_VERSION',
    STRATEGY_TEMPLATE_CODE: 'td_strategy',
    STR_TYPE: 'varchar',
    DATE_TYPE: 'timestamp',
    BOOLEAN_TYPE: 'boolean',
    INTEGER_TYPE: 'integer',
    BIGINT_TYPE: 'bigint',
    DOUBLE_TYPE: 'double',
    DECIMAL_TYPE: 'decimal',
    ARRAY_VARCHAR_TYPE: 'array(varchar)',
    ARRAY_ROW_TYPE: 'array_row',
    EVENT_NAME_KEY: '#event_name',
    EVENT_TYPE_KEY: '#type',
    FIRST_CHECK_ID_KEY: '#first_check_id',
    EVENT_ZONE_OFFSET: '#zone_offset',
    EVENT_TIME_KEY: '#time',
    DATA_BASE_LIMIT: 900,
    DATA_TIME_LIMIT: 31
};

export const TimeCycleUnit = {
    DAY: 'day',
    WEEK: 'week',
    MONTH: 'month',
    HOUR: 'hour',
    MINUTE: 'minute'
};
