require("dotenv").config();
const express = require("express");
const { createClient } = require("redis");

const sessionMiddleware = require("./utils/session");
const cartRoutes = require("./routes/cart");
const productRoutes = require("./routes/products");

const app = express();
app.use(express.json());

// ---------------------
// Redis Client
// ---------------------
const redisClient = createClient({
  url: process.env.REDIS_URL,
});

redisClient.on("error", (err) => console.error("Redis Client Error", err));

async function initializeSampleData(redis) {
  const exists = await redis.exists("product:101");
  if (exists) return; // already initialized

  const pipeline = redis.multi();

  const products = [
    { id: "101", name: "Wireless Mouse", price: 1299, stock: 84 },
    { id: "102", name: "Mechanical Keyboard", price: 4599, stock: 23 },
    { id: "103", name: "USB-C Hub", price: 2499, stock: 7 },
    { id: "104", name: '27" 4K Monitor', price: 18999, stock: 4 },
  ];

  for (const p of products) {
    pipeline.hSet(`product:${p.id}`, {
      name: p.name,
      price: p.price.toString(),
      stock: p.stock.toString(),
    });
    pipeline.sAdd("products", p.id);
  }

  await pipeline.exec();
  console.log("Sample products loaded into Redis");
}

(async () => {
  await redisClient.connect();
  console.log("Redis connected");

  // Optional: Load initial data (only once or on demand)
  await initializeSampleData(redisClient);
})();

// Routes
app.use("/api/products", productRoutes(redisClient));
app.use("/api/cart", cartRoutes(redisClient));

// 404 & error handler
app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use(require("./middleware/errorHandler"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
