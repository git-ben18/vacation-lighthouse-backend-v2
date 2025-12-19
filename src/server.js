import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import { config, assertConfig } from "./config.js";
import { ensureBootstrapAdmin } from "./services/userStore.js";
import { ensurePostDirs } from "./services/blogStore.js";
import { TokenBlacklist } from "./services/tokenBlacklist.js";
import { adminAuthRouter } from "./routes/adminAuth.js";
import { adminBlogsRouter } from "./routes/adminBlogs.js";
import { publicBlogsRouter } from "./routes/blogs.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

async function main() {
  assertConfig();
  await ensureBootstrapAdmin();
  await ensurePostDirs();

  const tokenBlacklist = new TokenBlacklist(config.tokenBlacklistEnabled);

  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin, credentials: false }));
  app.use(express.json({ limit: "1mb" }));
  app.use(morgan("dev"));

  app.get("/health", (req, res) => res.json({ ok: true }));

  const auth = adminAuthRouter(tokenBlacklist);
  const adminBlogs = adminBlogsRouter(tokenBlacklist);
  const publicBlogs = publicBlogsRouter();

  function mountAt(prefix) {
    app.use(`${prefix}/admin/auth`, auth);
    app.use(`${prefix}/admin/blogs`, adminBlogs);
    app.use(`${prefix}/blogs`, publicBlogs);
  }

  // primary routes
  mountAt("");

  // optional /api alias and versioned aliases for compatibility with different frontend clients
  if (config.routeAliasesEnabled) {
    mountAt("/api");
    if (config.apiVersion) {
      mountAt(`/${config.apiVersion}`);
      mountAt(`/api/${config.apiVersion}`);
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  app.listen(config.port, () => {
    console.log(`Admin API listening on http://localhost:${config.port}`);
  });
}

main().catch((e) => {
  console.error("Fatal startup error:", e);
  process.exit(1);
});
