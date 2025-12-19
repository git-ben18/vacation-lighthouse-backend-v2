import express from "express";
import { ok, fail } from "../utils/responses.js";
import { listPosts, getPost } from "../services/blogStore.js";
import { incrementMetric, getMetrics } from "../services/metricsStore.js";

/**
 * Public blog endpoints expected by frontend:
 * - GET /blogs/list
 * - GET /blogs/:id
 * - GET /blogs/slug/:slug
 * - POST /blogs/:id/like
 * - POST /blogs/:id/share
 * - GET /blogs/:id/metrics
 */

export function publicBlogsRouter() {
  const router = express.Router();

  router.get("/list", async (req, res) => {
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const search = req.query.search ? String(req.query.search) : undefined;

    if (Number.isNaN(page) || page < 1) return fail(res, 400, "Validation failed", "VALIDATION_ERROR", { page: "Page must be a positive integer" });
    if (Number.isNaN(limit) || limit < 1 || limit > 100) return fail(res, 400, "Validation failed", "VALIDATION_ERROR", { limit: "Limit must be between 1 and 100" });

    const result = await listPosts({ includeDrafts: false, search, page, limit });

    // Keep response shape similar to admin list (data array + pagination keys)
    return res.status(200).json({
      success: true,
      status: 200,
      data: result.items,
      total: result.total,
      page: result.page,
      limit: result.limit
    });
  });

  // slug route must be defined before :id route
  router.get("/slug/:slug", async (req, res) => {
    const slug = req.params.slug;
    const post = await getPost(slug);
    if (!post || !post.isPublished) return fail(res, 404, "Blog post not found", "NOT_FOUND");

    // optional view tracking
    await incrementMetric(post._id || post.slug, "views").catch(() => {});
    return ok(res, post);
  });

  router.get("/:id", async (req, res) => {
    const id = req.params.id;
    const post = await getPost(id);
    if (!post || !post.isPublished) return fail(res, 404, "Blog post not found", "NOT_FOUND");

    await incrementMetric(post._id || post.slug, "views").catch(() => {});
    return ok(res, post);
  });

  router.post("/:id/like", async (req, res) => {
    const id = req.params.id;
    const post = await getPost(id);
    if (!post || !post.isPublished) return fail(res, 404, "Blog post not found", "NOT_FOUND");

    const key = post._id || post.slug;
    const metrics = await incrementMetric(key, "likes");
    return ok(res, { id: key, ...metrics });
  });

  router.post("/:id/share", async (req, res) => {
    const id = req.params.id;
    const post = await getPost(id);
    if (!post || !post.isPublished) return fail(res, 404, "Blog post not found", "NOT_FOUND");

    const key = post._id || post.slug;
    const metrics = await incrementMetric(key, "shares");
    return ok(res, { id: key, ...metrics });
  });

  router.get("/:id/metrics", async (req, res) => {
    const id = req.params.id;
    const post = await getPost(id);
    if (!post || !post.isPublished) return fail(res, 404, "Blog post not found", "NOT_FOUND");

    const key = post._id || post.slug;
    const metrics = await getMetrics(key);
    return ok(res, { id: key, ...metrics });
  });

  return router;
}
