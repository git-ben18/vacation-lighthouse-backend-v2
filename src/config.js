import path from "path";

// Parse CORS origins - can be comma-separated string or "*" for all origins
function parseCorsOrigin(originEnv) {
  if (!originEnv || originEnv.trim() === "") {
    return "http://localhost:3000";
  }
  
  const origins = originEnv.split(",").map(o => o.trim()).filter(o => o);
  
  // If "*" is specified, return true to allow all origins
  if (origins.includes("*")) {
    return true;
  }
  
  // If only one origin, return it as string (for backward compatibility)
  if (origins.length === 1) {
    return origins[0];
  }
  
  // Return array for multiple origins
  return origins;
}

export const config = {
  env: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 30051),

  corsOrigin: parseCorsOrigin(process.env.CORS_ORIGIN),

  jwt: {
    secret: process.env.JWT_SECRET || "",
    issuer: process.env.JWT_ISSUER || "vacation-lighthouse-admin-api",
    audience: process.env.JWT_AUDIENCE || "vacation-lighthouse-frontend",
    expiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS || 3600)
  },

  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),

  paths: {
    contentDir: process.env.CONTENT_DIR || "./content/posts",
    publicContentDir: process.env.PUBLIC_CONTENT_DIR || "./public/content/posts",
    manifestPath: process.env.MANIFEST_PATH || "./public/content/posts/posts-manifest.json",
    usersPath: process.env.USERS_PATH || "./data/admin-users.json",
    auditLogPath: process.env.AUDIT_LOG_PATH || "./data/audit.log"
  },

  limits: {
    maxContentChars: Number(process.env.MAX_CONTENT_CHARS || 500000)
  },

  apiVersion: (process.env.API_VERSION || "").trim() || null,

  routeAliasesEnabled: String(process.env.ENABLE_ROUTE_ALIASES || "true") === "true",

  tokenBlacklistEnabled: String(process.env.ENABLE_TOKEN_BLACKLIST || "true") === "true"
};

export function assertConfig() {
  if (!config.jwt.secret || config.jwt.secret.length < 32) {
    throw new Error("JWT_SECRET is missing or too short. Use a strong random secret (32+ chars).");
  }
}
