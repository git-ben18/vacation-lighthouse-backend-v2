import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { ok, fail } from "../utils/responses.js";
import { findUserByUsername, findUserById } from "../services/userStore.js";
import { loginLimiter } from "../middleware/rateLimiters.js";
import { audit } from "../services/auditLog.js";

export function adminAuthRouter(tokenBlacklist) {
  const router = express.Router();

  router.post("/login", loginLimiter, async (req, res) => {
    const { username, password } = req.body || {};
    const details = {};

    if (!username || typeof username !== "string" || !username.trim()) details.username = "Username is required";
    if (username && username.length > 100) details.username = "Username max 100 characters";
    if (!password || typeof password !== "string" || !password.trim()) details.password = "Password is required";
    if (password && password.length < 6) details.password = "Password min 6 characters";

    if (Object.keys(details).length) {
      return fail(res, 400, "Validation failed", "VALIDATION_ERROR", details);
    }

    const user = await findUserByUsername(username);
    if (!user) {
      await audit({ action: "login_failed", username, reason: "no_user" });
      return fail(res, 401, "Invalid username or password", "INVALID_CREDENTIALS");
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await audit({ action: "login_failed", username, reason: "bad_password" });
      return fail(res, 401, "Invalid username or password", "INVALID_CREDENTIALS");
    }

    const now = Math.floor(Date.now() / 1000);
    const exp = now + config.jwt.expiresInSeconds;

    const token = jwt.sign(
      { userId: user.id, username: user.username, role: user.role, iat: now, exp },
      config.jwt.secret,
      { issuer: config.jwt.issuer, audience: config.jwt.audience }
    );

    await audit({ action: "login_success", userId: user.id, username: user.username });

    return ok(res, {
      token,
      expiresIn: config.jwt.expiresInSeconds,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        email: user.email
      }
    });
  });

  router.post("/logout", async (req, res) => {
    const auth = req.headers.authorization || "";
    const m = auth.match(/^Bearer\s+(.+)$/i);
    const token = (req.body && req.body.token) || (m ? m[1] : null);

    if (!token) return fail(res, 401, "Invalid or expired token", "INVALID_TOKEN");

    try {
      const payload = jwt.verify(token, config.jwt.secret, {
        issuer: config.jwt.issuer,
        audience: config.jwt.audience
      });

      if (tokenBlacklist) tokenBlacklist.add(token, payload.exp);

      await audit({ action: "logout", userId: payload.userId, username: payload.username });
      return ok(res, { success: true });
    } catch {
      return fail(res, 401, "Invalid or expired token", "INVALID_TOKEN");
    }
  });

  router.get("/verify", async (req, res) => {
    const auth = req.headers.authorization || "";
    const m = auth.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      return fail(res, 401, "Token expired or invalid", "INVALID_TOKEN");
}

    const token = m[1];

    if (tokenBlacklist?.has(token)) {
      return fail(res, 401, "Token expired or invalid", "INVALID_TOKEN");
}

    try {
      const payload = jwt.verify(token, config.jwt.secret, {
        issuer: config.jwt.issuer,
        audience: config.jwt.audience
      });

      const user = await findUserById(payload.userId);
      if (!user) {
        return fail(res, 401, "Token expired or invalid", "INVALID_TOKEN");
}

      return ok(res, {
        valid: true,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
          email: user.email
        }
      });
    } catch {
      return fail(res, 401, "Token expired or invalid", "INVALID_TOKEN");
}
  });

  return router;
}
