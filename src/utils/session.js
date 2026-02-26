module.exports = (redis) => {
  return async (req, res, next) => {
    let sessionId = req.headers["x-session-id"];

    if (!sessionId) {
      sessionId = `sess:${Math.random().toString(36).slice(2)}_${Date.now()}`;
      res.setHeader("X-Session-ID", sessionId);
    }

    req.sessionId = sessionId;
    req.cartKey = `cart:${sessionId}`;

    // Optional: touch TTL
    await redis.expire(req.cartKey, 86400); // 24h

    next();
  };
};
