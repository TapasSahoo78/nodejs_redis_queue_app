const { createClient } = require("redis");

/**
 * @param {ReturnType<typeof createClient>} redis
 */
module.exports = (redis) => ({
  async listProducts() {
    const ids = await redis.sMembers("products");
    if (ids.length === 0) return [];

    const multi = redis.multi();
    for (const id of ids) {
      multi.hGetAll(`product:${id}`);
    }
    const results = await multi.exec();

    return results.map((fields, i) => ({
      id: ids[i],
      name: fields.name,
      price: Number(fields.price),
      stock: Number(fields.stock),
    }));
  },

  async getProduct(id) {
    const key = `product:${id}`;
    const data = await redis.hGetAll(key);
    if (!Object.keys(data).length) return null;

    return {
      id,
      name: data.name,
      price: Number(data.price),
      stock: Number(data.stock),
    };
  },

  /**
   * Decrease stock using WATCH + MULTI (optimistic concurrency)
   * Returns { success: boolean, currentStock: number, message? }
   */
  async decreaseStock(id, quantity = 1) {
    const key = `product:${id}`;

    while (true) {
      await redis.watch(key);

      const data = await redis.hGetAll(key);
      if (!Object.keys(data).length) {
        await redis.unwatch();
        return { success: false, message: "Product not found" };
      }

      const current = Number(data.stock);
      if (current < quantity) {
        await redis.unwatch();
        return {
          success: false,
          currentStock: current,
          message: "Insufficient stock",
        };
      }

      const multi = redis.multi();
      multi.hIncrBy(key, "stock", -quantity);

      const result = await multi.exec();
      if (result === null) {
        // Someone else modified → retry
        continue;
      }

      if (result.success) {
        // Fire and forget – very fast
        await stockSyncQueue.add(
          "sync-stock",
          {
            productId: id,
            delta: -quantity, // or new absolute value
            changedAt: Date.now(),
            // optional: requestedBy: userId, orderId, ...
          },
          {
            // optional: priority: 1–10, delay: 5000, ...
          },
        );
      }

      return { success: true, currentStock: current - quantity };
    }
  },

  /**
   * Reserve stock for X seconds (e.g. during checkout)
   * Useful for "reserve for 15 minutes" pattern
   */
  async reserveStock(id, quantity = 1, ttlSeconds = 900) {
    const lockKey = `lock:product:${id}:reserve`;
    const lock = await redis.set(lockKey, "1", {
      NX: true,
      EX: 10, // lock timeout 10s
    });

    if (!lock)
      return { success: false, message: "Someone is reserving right now" };

    try {
      const data = await redis.hGetAll(`product:${id}`);
      if (!data.stock || Number(data.stock) < quantity) {
        return { success: false, message: "Not enough stock" };
      }

      await redis.hIncrBy(`product:${id}`, "stock", -quantity);
      // You can also store reservation info in another key if needed
      return {
        success: true,
        reservedUntil: new Date(Date.now() + ttlSeconds * 1000),
      };
    } finally {
      await redis.del(lockKey);
    }
  },

  async getStock(id) {
    const stock = await redis.hGet(`product:${id}`, "stock");
    return stock !== null ? Number(stock) : null;
  },
});
