/**
 * @param {RedisClient} redis
 */
module.exports = (redis) => ({
  async getCart(sessionId) {
    const key = `cart:${sessionId}`;
    const items = await redis.hGetAll(key);

    if (Object.keys(items).length === 0) return { items: [], total: 0 };

    const productKeys = Object.keys(items).map((id) => `product:${id}`);
    const multi = redis.multi();

    for (const pk of productKeys) {
      multi.hGetAll(pk);
    }

    const products = await multi.exec();

    let total = 0;
    const cartItems = [];

    Object.entries(items).forEach(([id, qtyStr], index) => {
      const p = products[index];
      if (!p || !p.name) return; // product deleted meanwhile

      const qty = Number(qtyStr);
      const price = Number(p.price);
      const subtotal = qty * price;

      cartItems.push({
        id,
        name: p.name,
        price,
        quantity: qty,
        subtotal,
      });

      total += subtotal;
    });

    return { items: cartItems, total };
  },

  async addToCart(sessionId, productId, quantity = 1) {
    if (quantity < 1) throw new Error("Quantity must be positive");

    const productKey = `product:${productId}`;
    const cartKey = `cart:${sessionId}`;

    // Watch both keys (stock + cart)
    await redis.watch(productKey, cartKey);

    const [stockStr, cartQtyStr] = await Promise.all([
      redis.hGet(productKey, "stock"),
      redis.hGet(cartKey, productId),
    ]);

    if (stockStr === null) {
      await redis.unwatch();
      throw new Error("Product not found");
    }

    const available = Number(stockStr);
    const inCartAlready = cartQtyStr ? Number(cartQtyStr) : 0;
    const newTotalQty = inCartAlready + quantity;

    if (newTotalQty > available) {
      await redis.unwatch();
      throw new Error(
        `Only ${available} items available (already have ${inCartAlready} in cart)`,
      );
    }

    const multi = redis.multi();
    multi.hSet(cartKey, productId, newTotalQty.toString());
    multi.expire(cartKey, 86400); // refresh TTL

    const result = await multi.exec();
    if (result === null) {
      // conflict → someone else modified → retry or inform user
      throw new Error("Conflict - please try again");
    }

    return { success: true, quantityInCart: newTotalQty };
  },

  async removeFromCart(sessionId, productId) {
    const cartKey = `cart:${sessionId}`;
    const removed = await redis.hDel(cartKey, productId);
    return { success: removed > 0 };
  },

  async updateCartQuantity(sessionId, productId, quantity) {
    if (quantity < 1) {
      return this.removeFromCart(sessionId, productId);
    }

    const productKey = `product:${productId}`;
    const cartKey = `cart:${sessionId}`;

    await redis.watch(productKey, cartKey);

    const [stockStr, _] = await Promise.all([
      redis.hGet(productKey, "stock"),
      redis.hGet(cartKey, productId), // just to check existence
    ]);

    if (stockStr === null) {
      await redis.unwatch();
      throw new Error("Product not found");
    }

    if (Number(stockStr) < quantity) {
      await redis.unwatch();
      throw new Error(`Only ${stockStr} available`);
    }

    const multi = redis.multi();
    multi.hSet(cartKey, productId, quantity.toString());
    multi.expire(cartKey, 86400);

    const result = await multi.exec();
    if (result === null) {
      throw new Error("Conflict - try again");
    }

    return { success: true, quantity };
  },

  async clearCart(sessionId) {
    const key = `cart:${sessionId}`;
    await redis.del(key);
    return { success: true };
  },
});
