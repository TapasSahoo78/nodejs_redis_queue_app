const express = require("express");
const createProductService = require("../services/productService");

module.exports = (redisClient) => {
  const router = express.Router();
  const products = createProductService(redisClient);

  // GET /api/products
  router.get("/", async (req, res) => {
    const items = await products.listProducts();
    res.json(items);
  });

  // GET /api/products/:id
  router.get("/:id", async (req, res) => {
    const product = await products.getProduct(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  });

  // GET /api/products/:id/stock
  router.get("/:id/stock", async (req, res) => {
    const stock = await products.getStock(req.params.id);
    if (stock === null)
      return res.status(404).json({ error: "Product not found" });
    res.json({ stock });
  });

  // POST /api/products/:id/decrease
  router.post("/:id/decrease", async (req, res) => {
    const { quantity = 1 } = req.body;
    const result = await products.decreaseStock(
      req.params.id,
      Number(quantity),
    );

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json({
      success: true,
      message: "Stock updated",
      remaining: result.currentStock,
    });
  });

  return router;
};
