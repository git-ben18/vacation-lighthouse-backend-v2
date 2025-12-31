import fs from "fs/promises";
import path from "path";
import lockfile from "proper-lockfile";
import YAML from "yaml";
import { v4 as uuidv4 } from "uuid";
import { config } from "../config.js";
import { slugify } from "../utils/slugify.js";
import { atomicWriteFile } from "../utils/atomicWrite.js";
import { estimateReadingTimeMinutes } from "../utils/readingTime.js";


function normalizeIncoming(payload) {
  const p = { ...(payload || {}) };

  // Accept snake_case aliases (helps compatibility across clients)
  if (p.published_date && !p.publishedDate) p.publishedDate = p.published_date;
  if (p.last_modified && !p.lastModified) p.lastModified = p.last_modified;
  if (p.featured_image && !p.featuredImage) p.featuredImage = p.featured_image;
  if (p.is_featured != null && p.isFeatured == null) p.isFeatured = p.is_featured;
  if (p.is_published != null && p.isPublished == null) p.isPublished = p.is_published;
  if (p.reading_time != null && p.readingTime == null) p.readingTime = p.reading_time;

  // Accept content variants
  if (p.rawContent && !p.content) p.content = p.rawContent;

  return p;
}


function safeSlugOrThrow(slug) {
  const s = String(slug || "").trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) {
    throw new Error("Invalid slug format");
  }
  return s;
}

function splitFrontmatter(raw) {
  const text = String(raw || "");
  if (!text.startsWith("---")) {
    return { fm: {}, body: text, raw: text };
  }
  const idx = text.indexOf("\n---", 3);
  if (idx === -1) return { fm: {}, body: text, raw: text };

  const fmText = text.slice(3, idx).trim();
  const body = text.slice(idx + 4).replace(/^\s+/, "");
  const fm = YAML.parse(fmText) || {};
  return { fm, body, raw: text };
}

function buildMarkdown(frontmatterObj, markdownBody) {
  const fm = YAML.stringify(frontmatterObj).trimEnd();
  return `---\n${fm}\n---\n\n${String(markdownBody || "").trim()}\n`;
}

async function readManifest() {
  try {
    const raw = await fs.readFile(config.paths.manifestPath, "utf8");
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

async function writeManifest(slugs) {
  const sorted = Array.from(new Set(slugs)).sort();
  await atomicWriteFile(config.paths.manifestPath, JSON.stringify(sorted, null, 2) + "\n");
  return sorted;
}

function postPath(baseDir, slug) {
  return path.join(baseDir, `${slug}.md`);
}

async function readPostRawBySlug(slug) {
  const s = safeSlugOrThrow(slug);
  const file = postPath(config.paths.contentDir, s);
  const raw = await fs.readFile(file, "utf8");
  return raw;
}

async function writePostToBoth(slug, markdownRaw) {
  const s = safeSlugOrThrow(slug);
  const p1 = postPath(config.paths.contentDir, s);
  const p2 = postPath(config.paths.publicContentDir, s);

  await atomicWriteFile(p1, markdownRaw);
  await atomicWriteFile(p2, markdownRaw);
}

async function deletePostFromBoth(slug) {
  const s = safeSlugOrThrow(slug);
  const p1 = postPath(config.paths.contentDir, s);
  const p2 = postPath(config.paths.publicContentDir, s);

  await fs.rm(p1, { force: true });
  await fs.rm(p2, { force: true });
}

export async function ensurePostDirs() {
  await fs.mkdir(config.paths.contentDir, { recursive: true });
  await fs.mkdir(config.paths.publicContentDir, { recursive: true });
  await fs.mkdir(path.dirname(config.paths.manifestPath), { recursive: true });

  try {
    await fs.access(config.paths.manifestPath);
  } catch {
    await atomicWriteFile(config.paths.manifestPath, JSON.stringify([], null, 2) + "\n");
  }
}

export async function listPosts({ includeDrafts = true, search, page = 1, limit = 100 } = {}) {
  const slugs = await readManifest();
  
  // Log for debugging
  console.log(`[listPosts] Reading manifest from: ${config.paths.manifestPath}`);
  console.log(`[listPosts] Content directory: ${config.paths.contentDir}`);
  console.log(`[listPosts] Found ${slugs.length} slugs in manifest`);
  console.log(`[listPosts] includeDrafts=${includeDrafts}, search=${search || 'none'}, page=${page}, limit=${limit}`);

  const start = (page - 1) * limit;
  const end = start + limit;

  const items = [];
  for (const slug of slugs) {
    try {
      const raw = await readPostRawBySlug(slug);
      const { fm, body } = splitFrontmatter(raw);

      const isPublished = Boolean(fm.isPublished);
      if (!includeDrafts && !isPublished) continue;

      let matches = true;
      if (search) {
        const q = String(search).toLowerCase();
        const hay = `${fm.title || ""}\n${fm.excerpt || ""}\n${body || ""}`.toLowerCase();
        matches = hay.includes(q);
      }
      if (!matches) continue;

      items.push({
        _id: fm.id || slug,
        id: fm.id || slug,
        title: fm.title || "",
        slug,
        excerpt: fm.excerpt || "",
        publishedDate: fm.publishedDate || null,
        lastModified: fm.lastModified || null,
        featuredImage: fm.featuredImage || null,
        categories: fm.categories || [],
        tags: fm.tags || [],
        isFeatured: Boolean(fm.isFeatured),
        isPublished,
        readingTime: fm.readingTime || null,
        seo: fm.seo || {}
      });
    } catch (error) {
      // Log errors for debugging but skip broken/missing file
      console.error(`[listPosts] Error reading post "${slug}":`, error.message);
    }
  }

  const total = items.length;
  const paged = items.slice(start, end);
  return { items: paged, total, page, limit };
}

export async function getPost(idOrSlug) {
  const manifest = await readManifest();
  let slug = null;

  const maybeSlug = String(idOrSlug || "").trim();
  if (manifest.includes(maybeSlug)) slug = maybeSlug;

  if (!slug) {
    for (const s of manifest) {
      try {
        const raw = await readPostRawBySlug(s);
        const { fm } = splitFrontmatter(raw);
        if (fm.id === idOrSlug) {
          slug = s;
          break;
        }
      } catch {}
    }
  }

  if (!slug) return null;

  const raw = await readPostRawBySlug(slug);
  const { fm, body } = splitFrontmatter(raw);

  return {
    _id: fm.id || slug,
    id: fm.id || slug,
    title: fm.title || "",
    slug,
    content: body || "",
    rawContent: raw,
    excerpt: fm.excerpt || "",
    publishedDate: fm.publishedDate || null,
    lastModified: fm.lastModified || null,
    featuredImage: fm.featuredImage || null,
    categories: fm.categories || [],
    tags: fm.tags || [],
    isFeatured: Boolean(fm.isFeatured),
    isPublished: Boolean(fm.isPublished),
    readingTime: fm.readingTime || null,
    seo: fm.seo || {}
  };
}

function validateCreateOrUpdate(payload, { isCreate }) {
  const details = {};

  const title = payload.title;
  const content = payload.content;

  if (isCreate) {
    if (!title || typeof title !== "string" || !title.trim()) details.title = "Title is required";
    if (title && title.length > 200) details.title = "Title max 200 characters";
    if (!content || typeof content !== "string" || !content.trim()) details.content = "Content is required";
    if (!payload.publishedDate || Number.isNaN(Date.parse(payload.publishedDate))) {
      details.publishedDate = "PublishedDate must be a valid ISO date string";
    }
  } else {
    if (Object.keys(payload).length === 0) details.body = "At least one field must be provided";
    if (title && (typeof title !== "string" || !title.trim())) details.title = "Title must be non-empty string";
    if (title && title.length > 200) details.title = "Title max 200 characters";
    if (content && (typeof content !== "string" || !content.trim())) details.content = "Content must be non-empty string";
    if (payload.publishedDate && Number.isNaN(Date.parse(payload.publishedDate))) {
      details.publishedDate = "PublishedDate must be a valid ISO date string";
    }
  }

  if (payload.content && payload.content.length > config.limits.maxContentChars) {
    details.content = `Content too large (max ${config.limits.maxContentChars} chars)`;
  }

  if (payload.content && /<script\\b/i.test(payload.content)) {
    details.content = "Content contains forbidden <script> tag";
  }

  for (const f of ["categories", "tags"]) {
    if (payload[f] != null) {
      if (!Array.isArray(payload[f])) details[f] = `${f} must be an array`;
      else {
        const bad = payload[f].find((x) => typeof x !== "string" || x.length > 50);
        if (bad) details[f] = `${f} items must be strings (max 50 chars)`;
      }
    }
  }

  if (Object.keys(details).length) return details;
  return null;
}

export async function createPost(payload) {
  payload = normalizeIncoming(payload);

  const validation = validateCreateOrUpdate(payload, { isCreate: true });
  if (validation) return { error: { code: "VALIDATION_ERROR", details: validation } };

  const manifestLock = await lockfile.lock(config.paths.manifestPath, { retries: 5 });

  try {
    const manifest = await readManifest();

    const id = uuidv4();
    const baseSlug = payload.slug ? slugify(payload.slug) : slugify(payload.title);
    let slug = baseSlug;
    let i = 2;
    while (manifest.includes(slug)) {
      slug = `${baseSlug}-${i++}`;
    }

    const nowIso = new Date().toISOString();
    const publishedIso = new Date(payload.publishedDate).toISOString();

    const readingTime = payload.readingTime ?? estimateReadingTimeMinutes(payload.content);
    const excerpt = payload.excerpt ?? payload.content.slice(0, 160).replace(/\\s+/g, " ").trim();

    const fm = {
      id,
      title: payload.title,
      slug,
      publishedDate: publishedIso,
      lastModified: payload.lastModified ? new Date(payload.lastModified).toISOString() : nowIso,
      excerpt,
      featuredImage: payload.featuredImage || null,
      categories: payload.categories || [],
      tags: payload.tags || [],
      isFeatured: Boolean(payload.isFeatured),
      isPublished: Boolean(payload.isPublished),
      readingTime,
      seo: payload.seo || {}
    };

    const rawMd = buildMarkdown(fm, payload.content);
    await writePostToBoth(slug, rawMd);

    await writeManifest([...manifest, slug]);

    return {
      post: {
        _id: id,
        id,
        ...fm,
        content: payload.content
      }
    };
  } finally {
    await manifestLock.release().catch(() => {});
  }
}

export async function updatePost(idOrSlug, payload) {
  payload = normalizeIncoming(payload);

  const validation = validateCreateOrUpdate(payload, { isCreate: false });
  if (validation) return { error: { code: "VALIDATION_ERROR", details: validation } };

  const manifestLock = await lockfile.lock(config.paths.manifestPath, { retries: 5 });

  try {
    const existing = await getPost(idOrSlug);
    if (!existing) return { error: { code: "NOT_FOUND" } };

    const manifest = await readManifest();
    const oldSlug = existing.slug;

    const raw = await readPostRawBySlug(oldSlug);
    const { fm: oldFm, body: oldBody } = splitFrontmatter(raw);

    const nextTitle = payload.title ?? oldFm.title ?? "";
    const nextContent = payload.content ?? oldBody ?? "";

    let nextSlug = oldSlug;
    if (payload.slug) {
      const candidate = slugify(payload.slug);
      if (candidate !== oldSlug && manifest.includes(candidate)) {
        return { error: { code: "DUPLICATE_SLUG" } };
      }
      nextSlug = candidate;
    }

    const nowIso = new Date().toISOString();

    const nextFm = {
      ...oldFm,
      title: nextTitle,
      slug: nextSlug,
      excerpt: payload.excerpt ?? oldFm.excerpt ?? nextContent.slice(0, 160).replace(/\\s+/g, " ").trim(),
      publishedDate: payload.publishedDate ? new Date(payload.publishedDate).toISOString() : oldFm.publishedDate,
      lastModified: nowIso,
      featuredImage: payload.featuredImage ?? oldFm.featuredImage ?? null,
      categories: payload.categories ?? oldFm.categories ?? [],
      tags: payload.tags ?? oldFm.tags ?? [],
      isFeatured: payload.isFeatured != null ? Boolean(payload.isFeatured) : Boolean(oldFm.isFeatured),
      isPublished: payload.isPublished != null ? Boolean(payload.isPublished) : Boolean(oldFm.isPublished),
      readingTime:
        payload.readingTime ??
        oldFm.readingTime ??
        estimateReadingTimeMinutes(nextContent),
      seo: payload.seo ?? oldFm.seo ?? {}
    };

    const nextRaw = buildMarkdown(nextFm, nextContent);

    if (nextSlug !== oldSlug) {
      await writePostToBoth(nextSlug, nextRaw);
      await deletePostFromBoth(oldSlug);

      const newManifest = manifest.map((s) => (s === oldSlug ? nextSlug : s));
      await writeManifest(newManifest);
    } else {
      await writePostToBoth(oldSlug, nextRaw);
    }

    return {
      post: {
        _id: nextFm.id || nextSlug,
        id: nextFm.id || nextSlug,
        ...nextFm,
        content: nextContent
      }
    };
  } finally {
    await manifestLock.release().catch(() => {});
  }
}

export async function deletePost(idOrSlug) {
  const manifestLock = await lockfile.lock(config.paths.manifestPath, { retries: 5 });

  try {
    const existing = await getPost(idOrSlug);
    if (!existing) return { error: { code: "NOT_FOUND" } };

    const manifest = await readManifest();
    const slug = existing.slug;

    await deletePostFromBoth(slug);

    const newManifest = manifest.filter((s) => s !== slug);
    await writeManifest(newManifest);

    return { ok: true };
  } finally {
    await manifestLock.release().catch(() => {});
  }
}
