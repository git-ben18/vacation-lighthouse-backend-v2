import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import fs from "fs/promises";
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
  
  // CORS configuration - supports single origin, multiple origins, or all origins
  const corsOptions = {
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true);
      
      // If corsOrigin is true, allow all origins
      if (config.corsOrigin === true) {
        return callback(null, true);
      }
      
      // If corsOrigin is a string, check exact match
      if (typeof config.corsOrigin === "string") {
        if (origin === config.corsOrigin) {
          return callback(null, true);
        }
        // Also allow ngrok URLs if localhost is configured (for development)
        if (config.corsOrigin.includes("localhost") && origin.includes("ngrok")) {
          return callback(null, true);
        }
      }
      
      // If corsOrigin is an array, check if origin is in the list
      if (Array.isArray(config.corsOrigin)) {
        if (config.corsOrigin.includes(origin)) {
          return callback(null, true);
        }
        // Also allow ngrok URLs if localhost is in the list
        if (config.corsOrigin.some(o => o.includes("localhost")) && origin.includes("ngrok")) {
          return callback(null, true);
        }
      }
      
      callback(new Error("Not allowed by CORS"));
    },
    credentials: false
  };
  
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));
  app.use(morgan("dev"));

  app.get("/health", (req, res) => res.json({ ok: true }));

  // Diagnostic endpoint to check file paths and manifest status (no auth required for debugging)
  app.get("/admin/diagnostics", async (req, res) => {
    try {
      const diagnostics = {
        paths: {
          contentDir: config.paths.contentDir,
          publicContentDir: config.paths.publicContentDir,
          manifestPath: config.paths.manifestPath
        },
        manifest: {
          exists: false,
          count: 0,
          slugs: [],
          error: null
        },
        directories: {
          contentDirExists: false,
          publicContentDirExists: false,
          manifestDirExists: false
        },
        samplePostCheck: {
          hasPosts: false,
          sampleSlugs: []
        }
      };

      // Check manifest
      try {
        const raw = await fs.readFile(config.paths.manifestPath, "utf8");
        const manifest = JSON.parse(raw);
        diagnostics.manifest.exists = true;
        diagnostics.manifest.count = Array.isArray(manifest) ? manifest.length : 0;
        diagnostics.manifest.slugs = Array.isArray(manifest) ? manifest : [];
      } catch (error) {
        diagnostics.manifest.error = error.message;
      }

      // Check directories
      try {
        await fs.access(config.paths.contentDir);
        diagnostics.directories.contentDirExists = true;
        
        // Check for markdown files
        const files = await fs.readdir(config.paths.contentDir);
        const mdFiles = files.filter(f => f.endsWith('.md'));
        diagnostics.samplePostCheck.hasPosts = mdFiles.length > 0;
        diagnostics.samplePostCheck.sampleSlugs = mdFiles.slice(0, 5).map(f => f.replace('.md', ''));
      } catch (error) {
        diagnostics.directories.contentDirExists = false;
        diagnostics.directories.contentDirError = error.message;
      }

      try {
        await fs.access(config.paths.publicContentDir);
        diagnostics.directories.publicContentDirExists = true;
      } catch (error) {
        diagnostics.directories.publicContentDirExists = false;
        diagnostics.directories.publicContentDirError = error.message;
      }

      try {
        await fs.access(config.paths.manifestPath);
        diagnostics.directories.manifestDirExists = true;
      } catch (error) {
        diagnostics.directories.manifestDirExists = false;
      }

      return res.status(200).json({
        success: true,
        status: 200,
        data: diagnostics
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        status: 500,
        message: "Error running diagnostics",
        error: error.message
      });
    }
  });

  // Handle common typo: /admin/blog (singular) -> redirect to /admin/blogs (plural)
  app.get("/admin/blog", (req, res) => {
    const queryString = new URLSearchParams(req.query).toString();
    const redirectUrl = `/admin/blogs${queryString ? `?${queryString}` : ""}`;
    return res.redirect(301, redirectUrl);
  });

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
