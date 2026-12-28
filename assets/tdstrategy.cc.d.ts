declare class TDStrategy {
    static init(config: any): void;
    static addClientParams(defaultValues: any): void;
    static removeClientParam(key: string): void;
    static fetch(appId?: string, tempCode?: string): void;
    static getSDKVersion(): string;
    static setCustomFetchParams(fetchParams: any, appId?: string): void;
    static removeCustomFetchParam(key: string, appId?: string): void;
}