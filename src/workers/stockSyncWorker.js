require("dotenv").config();
const { Worker } = require("bullmq");
const redis = require("../lib/redis");
const { Pool } = require("pg"); // or mysql2/promise

const pgPool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const worker = new Worker(
  "stock-sync",
  async (job) => {
    const { productId, delta } = job.data;

    console.log(`Syncing stock for product ${productId}, delta ${delta}`);

    const client = await pgPool.connect();

    try {
      await client.query("BEGIN");

      // Option A: delta style (simplest, but needs to be ordered)
      const res = await client.query(
        "UPDATE products SET stock = stock + $1 WHERE id = $2 AND stock + $1 >= 0 RETURNING stock",
        [delta, productId],
      );

      if (res.rowCount === 0) {
        throw new Error(
          `Stock update failed – product ${productId} not found or would go negative`,
        );
      }

      // Option B: absolute value (safer if you send current Redis value)
      // await client.query(
      //   'UPDATE products SET stock = $1 WHERE id = $2',
      //   [newStockFromRedis, productId]
      // );

      await client.query("COMMIT");

      // Optional: update Redis back if needed (rare)
      // await redis.hset(`product:${productId}`, 'stock_db_synced', 'true');

      return { success: true, newStock: res.rows[0].stock };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err; // BullMQ will retry according to policy
    } finally {
      client.release();
    }
  },
  {
    connection: redis,
    concurrency: 8, // tune depending on DB capacity
    autorun: true,
  },
);

worker.on("completed", (job) => {
  console.log(`Stock sync completed for job ${job.id}`);
});

worker.on("failed", (job, err) => {
  console.error(`Stock sync failed for job ${job?.id}:`, err);
  //   TODO: send to Sentry/Discord/Slack, or dead-letter after max attempts
});

console.log("Stock sync worker started");
