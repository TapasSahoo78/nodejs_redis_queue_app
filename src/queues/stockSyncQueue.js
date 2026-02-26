const { Queue } = require("bullmq");
const redis = require("../lib/redis");

const stockSyncQueue = new Queue("stock-sync", {
  connection: redis,
  defaultJobOptions: {
    attempts: 5, // retry up to 5 times
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: { age: 3600 * 24 }, // keep success 1 day
    removeOnFail: { count: 1000 },
  },
});

module.exports = stockSyncQueue;
