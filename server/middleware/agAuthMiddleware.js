const crypto = require("crypto");

function safeTokenEqual(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") return false;
  if (!provided || !expected) return false;
  const providedHash = crypto.createHash("sha256").update(provided, "utf8").digest();
  const expectedHash = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

function parseConfiguredPermissions() {
  const raw = process.env.AG_BLOG_API_PERMISSIONS;
  if (!raw || !raw.trim()) {
    return { canRead: true, canPublish: true };
  }
  const perms = new Set(
    raw
      .split(",")
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean)
  );
  return {
    canRead: perms.has("read"),
    canPublish: perms.has("publish"),
  };
}

function authenticateAgToken(req, res, next) {
  const expectedToken = (process.env.AG_BLOG_API_TOKEN || "").trim();
  if (!expectedToken) {
    console.error("[AG Blog Auth] AG_BLOG_API_TOKEN is not configured on the server");
    return res.status(503).json({ error: "Blog automation API is not configured" });
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader !== "string") {
    return res.status(401).json({ error: "Unauthorized: missing Authorization header" });
  }

  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!match || !match[1]) {
    return res.status(401).json({ error: "Unauthorized: invalid Authorization header format" });
  }

  const providedToken = match[1];
  if (!safeTokenEqual(providedToken, expectedToken)) {
    return res.status(401).json({ error: "Unauthorized: invalid token" });
  }

  req.agAuth = parseConfiguredPermissions();
  return next();
}

function requireAgPermission(permission) {
  return (req, res, next) => {
    if (!req.agAuth) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const allowed = permission === "read" ? req.agAuth.canRead : req.agAuth.canPublish;
    if (!allowed) {
      return res.status(403).json({ error: `Forbidden: missing ${permission} permission` });
    }
    return next();
  };
}

module.exports = {
  safeTokenEqual,
  authenticateAgToken,
  requireAgPermission,
};
