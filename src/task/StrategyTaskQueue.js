export default class StrategyTaskQueue {
    constructor() {
        this.tasks = [];
        this.timeStamp = 0;
    }

    static getInstance() {
        if (!StrategyTaskQueue.instance) {
            StrategyTaskQueue.instance = new StrategyTaskQueue();
        }
        return StrategyTaskQueue.instance;
    }

    addTask(taskFunc) {
        const task = function () {
            return taskFunc.apply(this);
        }.bind(this);
        this.tasks.push(task);
        this.run();
    }

    async run() {
        if (this.tasks.length <= 0) return;
        if (this.timeStamp === 0 || Date.now() - this.timeStamp > 3000) {
            this.timeStamp = Date.now();
            const task = this.tasks.shift();
            await task();
            this.timeStamp = 0;
            this.run();
        }
    }

}
