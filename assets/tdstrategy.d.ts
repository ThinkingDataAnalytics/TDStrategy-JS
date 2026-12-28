declare class TDStrategy {
    private constructor();
    static init(config: TDStrategy.InitOptions): Promise<void>;
    static getSDKVersion(): string;
    static setLogPrintListener(listener: ((message: string) => void) | null): void;
    static addClientParams(params: Record<string, unknown>): void;
    static removeClientParam(key: string): void;
    static fetch(): void;
    static setCustomFetchParams(params: Record<string, unknown>, appId?: string): void;
    static removeCustomFetchParam(key: string, appId?: string): void;
}

declare namespace TDStrategy {
    interface InitOptions {
        appId: string;
        serverUrl: string;
        enableLog?: boolean;
        debugMode?: 'normal' | 'debug' | 'debugOnly';
        popupStrategy?: 'single' | 'queue' | 'stack';
        customFetchParams?: Record<string, unknown>;
        customBucketId?: Record<string, string>;
        triggerListener?: (result: TriggerResult) => void;
        onLocalCacheReady?: () => void;
        onFetchSuccess?: () => void;
        onFetchFailure?: (code: number, message: string) => void;
    }

    interface TriggerResult {
        appId: string;
        taskId: string | number;
        channelMsgType: string;
        pushId: string;
        userParams: Record<string, unknown>;
        opsProperties: Record<string, unknown>;
        content: Record<string, unknown>;
    }
}

export = TDStrategy;
