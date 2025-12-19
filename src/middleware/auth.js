import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { fail } from "../utils/responses.js";
import { findUserById } from "../services/userStore.js";

export function requireAuth(tokenBlacklist) {
  return async (req, res, next) => {
    const auth = req.headers.authorization || "";
    const m = auth.match(/^Bearer\s+(.+)$/i);
    if (!m) return fail(res, 401, "Missing or invalid Authorization header", "UNAUTHORIZED");

    const token = m[1];

    if (tokenBlacklist?.has(token)) {
      return fail(res, 401, "Invalid or expired token", "INVALID_TOKEN");
    }

    try {
      const payload = jwt.verify(token, config.jwt.secret, {
        issuer: config.jwt.issuer,
        audience: config.jwt.audience
      });

      const user = await findUserById(payload.userId);
      if (!user) return fail(res, 401, "Token invalid (user not found)", "INVALID_TOKEN");

      req.user = {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        email: user.email
      };
      req.token = token;
      req.tokenPayload = payload;
      next();
    } catch (e) {
      return fail(res, 401, "Invalid or expired token", "INVALID_TOKEN");
    }
  };
}

export function requireAdmin(req, res, next) {
  if (!req.user) return fail(res, 401, "Not authenticated", "UNAUTHORIZED");
  if (req.user.role !== "admin") return fail(res, 403, "Forbidden", "FORBIDDEN");
  next();
}
