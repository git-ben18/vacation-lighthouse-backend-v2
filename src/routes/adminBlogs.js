import express from "express";
import { ok, fail } from "../utils/responses.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { adminLimiter } from "../middleware/rateLimiters.js";
import { audit } from "../services/auditLog.js";
import { createPost, updatePost, deletePost, getPost, listPosts } from "../services/blogStore.js";

export function adminBlogsRouter(tokenBlacklist) {
  const router = express.Router();

  router.use(adminLimiter);
  router.use(requireAuth(tokenBlacklist));
  router.use(requireAdmin);

  router.post("/", async (req, res) => {
    const result = await createPost(req.body || {});
    if (result.error) {
      if (result.error.code === "VALIDATION_ERROR") {
        return fail(res, 400, "Validation failed", "VALIDATION_ERROR", result.error.details);
      }
      if (result.error.code === "DUPLICATE_SLUG") {
        return fail(res, 409, "Slug already exists", "DUPLICATE_SLUG");
      }
      return fail(res, 500, "Internal server error", "INTERNAL_ERROR");
    }

    await audit({ action: "blog_create", userId: req.user.id, slug: result.post.slug });
    return ok(res, result.post, 201);
  });

  router.put("/:id", async (req, res) => {
    const id = req.params.id;
    const result = await updatePost(id, req.body || {});

    if (result.error) {
      if (result.error.code === "VALIDATION_ERROR") {
        return fail(res, 400, "Validation failed", "VALIDATION_ERROR", result.error.details);
      }
      if (result.error.code === "DUPLICATE_SLUG") {
        return fail(res, 409, "Slug already exists", "DUPLICATE_SLUG");
      }
      if (result.error.code === "NOT_FOUND") {
        return fail(res, 404, "Blog post not found", "NOT_FOUND");
      }
      return fail(res, 500, "Internal server error", "INTERNAL_ERROR");
    }

    await audit({ action: "blog_update", userId: req.user.id, slug: result.post.slug });
    return ok(res, result.post);
  });

  router.delete("/:id", async (req, res) => {
    const id = req.params.id;
    const result = await deletePost(id);

    if (result.error?.code === "NOT_FOUND") {
      return fail(res, 404, "Blog post not found", "NOT_FOUND");
    }
    if (result.error) {
      return fail(res, 500, "Internal server error", "INTERNAL_ERROR");
    }

    await audit({ action: "blog_delete", userId: req.user.id, id });
    return res.status(200).json({ success: true, status: 200, message: "Blog post deleted successfully" });
  });

  // List all posts - MUST come before /:id route to avoid route matching issues
  router.get("/", async (req, res) => {
    try {
      const includeDrafts = req.query.includeDrafts !== "false"; // default true
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const search = req.query.search ? String(req.query.search) : undefined;

      if (Number.isNaN(page) || page < 1) return fail(res, 400, "Validation failed", "VALIDATION_ERROR", { page: "Page must be a positive integer" });
      if (Number.isNaN(limit) || limit < 1 || limit > 100) return fail(res, 400, "Validation failed", "VALIDATION_ERROR", { limit: "Limit must be between 1 and 100" });

      const result = await listPosts({ includeDrafts, search, page, limit });
      
      // Log for debugging
      console.log(`[GET /admin/blogs] Found ${result.total} posts (returning ${result.items.length} on page ${page})`);
      
      return res.status(200).json({
        success: true,
        status: 200,
        data: result.items,
        total: result.total,
        page: result.page,
        limit: result.limit
      });
    } catch (error) {
      console.error("[GET /admin/blogs] Error:", error);
      return fail(res, 500, "Internal server error", "INTERNAL_ERROR");
    }
  });

  // Get single post by ID - MUST come after / route
  router.get("/:id", async (req, res) => {
    const id = req.params.id;
    const post = await getPost(id);

    if (!post) return fail(res, 404, "Blog post not found", "NOT_FOUND");
    return ok(res, post);
  });

  return router;
}
