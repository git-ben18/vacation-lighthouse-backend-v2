import path from "path";

export const config = {
  env: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 30051),

  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:3000",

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
