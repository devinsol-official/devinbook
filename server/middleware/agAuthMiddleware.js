const jwt = require("jsonwebtoken");
const {
  AG_JWT_PUBLIC_KEY,
  AG_JWT_ISSUER,
  AG_JWT_AUDIENCE,
  AG_JWT_SUBJECT,
} = require("../config/agAuth");

function parseScopes(scopeClaim) {
  if (Array.isArray(scopeClaim)) {
    return new Set(
      scopeClaim
        .filter((item) => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    );
  }
  if (typeof scopeClaim === "string") {
    return new Set(
      scopeClaim
        .split(/[\s,]+/)
        .map((item) => item.trim())
        .filter(Boolean)
    );
  }
  return new Set();
}

function createAgAuthMiddleware(publicKey = AG_JWT_PUBLIC_KEY) {
  if (typeof publicKey !== "string" || !publicKey.includes("BEGIN PUBLIC KEY")) {
    throw new Error("Invalid RS256 public key configuration for /ag auth");
  }

  return function authenticateAgToken(req, res, next) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== "string") {
      return res.status(401).json({ error: "Unauthorized: missing Authorization header" });
    }

    const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
    if (!match || !match[1]) {
      return res.status(401).json({ error: "Unauthorized: invalid Authorization header format" });
    }

    const token = match[1];

    try {
      const decoded = jwt.verify(token, publicKey, {
        algorithms: ["RS256"],
        issuer: AG_JWT_ISSUER,
        audience: AG_JWT_AUDIENCE,
        subject: AG_JWT_SUBJECT,
      });

      const scopes = parseScopes(decoded && decoded.scope);
      req.agAuth = {
        sub: decoded.sub,
        scopes,
        canRead: scopes.has("blog:read"),
        canPublish: scopes.has("blog:publish"),
      };
      return next();
    } catch {
      return res.status(401).json({ error: "Unauthorized: invalid or expired token" });
    }
  };
}

function requireAgScopes(requiredScopes) {
  const scopeList = Array.isArray(requiredScopes) ? requiredScopes : [requiredScopes];

  return (req, res, next) => {
    if (!req.agAuth || !(req.agAuth.scopes instanceof Set)) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    for (const scope of scopeList) {
      if (!req.agAuth.scopes.has(scope)) {
        return res.status(403).json({ error: `Forbidden: missing required scope (${scope})` });
      }
    }
    return next();
  };
}

const authenticateAgToken = createAgAuthMiddleware();

module.exports = {
  createAgAuthMiddleware,
  authenticateAgToken,
  requireAgScopes,
};
