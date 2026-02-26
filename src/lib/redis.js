const { Redis } = require("ioredis");

const redis = new Redis({
  host: process.env.REDIS_HOST || "localhost",
  port: process.env.REDIS_PORT || 6379,
  // password: '...', db: 0, tls: ... etc
});

redis.on("error", (err) => console.error("Redis error", err));

module.exports = redis;
