const express = require("express");

module.exports = (redisClient) => {
  const router = express.Router();
  const carts = require("../services/cartService")(redisClient);
  const products = require("../services/productService")(redisClient);

  // GET /api/cart
  router.get("/", async (req, res) => {
    const cart = await carts.getCart(req.sessionId);
    res.json(cart);
  });

  // POST /api/cart/items
  router.post("/items", async (req, res) => {
    const { productId, quantity = 1 } = req.body;

    if (!productId) {
      return res.status(400).json({ error: "productId required" });
    }

    try {
      const result = await carts.addToCart(
        req.sessionId,
        productId,
        Number(quantity),
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // PATCH /api/cart/items/:productId
  router.patch("/items/:productId", async (req, res) => {
    const { quantity } = req.body;

    if (quantity === undefined) {
      return res.status(400).json({ error: "quantity required" });
    }

    try {
      const result = await carts.updateCartQuantity(
        req.sessionId,
        req.params.productId,
        Number(quantity),
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // DELETE /api/cart/items/:productId
  router.delete("/items/:productId", async (req, res) => {
    const result = await carts.removeFromCart(
      req.sessionId,
      req.params.productId,
    );
    res.json(result);
  });

  // DELETE /api/cart
  router.delete("/", async (req, res) => {
    await carts.clearCart(req.sessionId);
    res.json({ success: true });
  });

  return router;
};
