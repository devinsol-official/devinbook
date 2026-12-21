const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const BlogPost = require("../models/BlogPost");
const { createAgAuthMiddleware, requireAgScopes } = require("../middleware/agAuthMiddleware");
const {
  sanitizeBlogHtml,
  sanitizeSafeUrl,
  slugify,
  extractExcerpt,
  computeReadTime,
  normalizeStringArray,
  buildPostUrl,
  encodeCursor,
  decodeCursor,
} = require("../utils/blogHelpers");

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

function normalizeStatusInput(status) {
  if (typeof status !== "string") return null;
  const val = status.trim().toLowerCase();
  if (val === "publish" || val === "published") return "published";
  if (val === "draft") return "draft";
  return null;
}

function parseFeaturedImage(input, warnings) {
  if (input == null || input === "") return { url: null, alt: "" };
  if (typeof input === "string") {
    const safeUrl = sanitizeSafeUrl(input, { allowRelative: true });
    if (!safeUrl) {
      warnings.push("Invalid featuredImage URL was ignored.");
      return { url: null, alt: "" };
    }
    return { url: safeUrl, alt: "" };
  }
  if (typeof input === "object" && !Array.isArray(input)) {
    const rawUrl = typeof input.url === "string" ? input.url : typeof input.src === "string" ? input.src : "";
    const alt = typeof input.alt === "string" ? input.alt.trim() : "";
    if (!rawUrl.trim()) return { url: null, alt };
    const safeUrl = sanitizeSafeUrl(rawUrl, { allowRelative: true });
    if (!safeUrl) {
      warnings.push("Invalid featuredImage URL was ignored.");
      return { url: null, alt };
    }
    return { url: safeUrl, alt };
  }
  warnings.push("Unsupported featuredImage format was ignored.");
  return { url: null, alt: "" };
}

function parseAuthor(input, warnings) {
  if (input == null || input === "") {
    return { name: "Team Devinsol", meta: null };
  }
  if (typeof input === "string") {
    const trimmed = input.trim();
    return { name: trimmed || "Team Devinsol", meta: null };
  }
  if (typeof input === "object" && !Array.isArray(input)) {
    const name =
      typeof input.name === "string" && input.name.trim()
        ? input.name.trim()
        : typeof input.displayName === "string" && input.displayName.trim()
          ? input.displayName.trim()
          : "Team Devinsol";
    return { name, meta: input };
  }
  warnings.push("Unsupported author format; defaulted to Team Devinsol.");
  return { name: "Team Devinsol", meta: null };
}

function parseSeo(input, warnings) {
  if (input == null) {
    return {
      title: "",
      description: "",
      keywords: [],
      canonicalUrl: "",
      ogImage: "",
      noindex: false,
      extra: null,
    };
  }
  if (typeof input !== "object" || Array.isArray(input)) {
    warnings.push("Invalid seo payload was ignored.");
    return {
      title: "",
      description: "",
      keywords: [],
      canonicalUrl: "",
      ogImage: "",
      noindex: false,
      extra: null,
    };
  }

  const title =
    typeof input.title === "string"
      ? input.title.trim()
      : typeof input.metaTitle === "string"
        ? input.metaTitle.trim()
        : "";
  const description =
    typeof input.description === "string"
      ? input.description.trim()
      : typeof input.metaDescription === "string"
        ? input.metaDescription.trim()
        : "";
  const keywords = normalizeStringArray(
    input.keywords !== undefined ? input.keywords : input.focusKeywords
  );

  let canonicalUrl = "";
  if (typeof input.canonicalUrl === "string" && input.canonicalUrl.trim()) {
    const safeCanonical = sanitizeSafeUrl(input.canonicalUrl, { allowRelative: false });
    if (safeCanonical) {
      canonicalUrl = safeCanonical;
    } else {
      warnings.push("Invalid seo.canonicalUrl was ignored.");
    }
  }

  let ogImage = "";
  if (typeof input.ogImage === "string" && input.ogImage.trim()) {
    const safeOg = sanitizeSafeUrl(input.ogImage, { allowRelative: true });
    if (safeOg) {
      ogImage = safeOg;
    } else {
      warnings.push("Invalid seo.ogImage was ignored.");
    }
  }

  const noindex = Boolean(input.noindex);

  const knownKeys = new Set([
    "title",
    "metaTitle",
    "description",
    "metaDescription",
    "keywords",
    "canonicalUrl",
    "ogImage",
    "noindex",
  ]);
  const extraEntries = Object.entries(input).filter(([k]) => !knownKeys.has(k));
  const extra = extraEntries.length > 0 ? Object.fromEntries(extraEntries) : null;

  return { title, description, keywords, canonicalUrl, ogImage, noindex, extra };
}

async function resolveUniqueSlug(requestedSlug, title, warnings) {
  let baseSlug = "";
  if (typeof requestedSlug === "string" && requestedSlug.trim()) {
    baseSlug = slugify(requestedSlug);
    if (!baseSlug) {
      warnings.push("Requested slug was invalid and regenerated from title.");
      baseSlug = slugify(title);
    }
  } else {
    baseSlug = slugify(title);
  }

  if (!baseSlug) {
    baseSlug = `post-${Date.now()}`;
  }

  let candidate = baseSlug;
  let suffix = 2;
  while (await BlogPost.exists({ slug: candidate })) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
    if (suffix > 20) {
      candidate = `${baseSlug}-${crypto.randomBytes(3).toString("hex")}`;
      break;
    }
  }

  if (candidate !== baseSlug && typeof requestedSlug === "string" && requestedSlug.trim()) {
    warnings.push(`Slug "${baseSlug}" already existed; saved as "${candidate}".`);
  }

  return candidate;
}

function formatCreateOrIdempotentResponse(doc, warnings = []) {
  return {
    id: String(doc._id),
    externalId: doc.externalId,
    url: buildPostUrl(doc.slug),
    status: doc.status,
    warnings,
  };
}

function createAgBlogRouter({ publicKey } = {}) {
  const router = express.Router();
  const authenticateAgToken = createAgAuthMiddleware(publicKey);

  async function ensureDbConnected() {
    if (mongoose.connection.readyState === 1) return;
    const connectDB = require("../config/db");
    await connectDB();
  }

  // 1. GET /ag/health
  router.get(
    "/health",
    authenticateAgToken,
    requireAgScopes(["blog:read", "blog:publish"]),
    (req, res) => {
      res.json({
        status: "ok",
        canRead: Boolean(req.agAuth.canRead),
        canPublish: Boolean(req.agAuth.canPublish),
      });
    }
  );

  // 2. GET /ag/blog
  router.get("/blog", authenticateAgToken, requireAgScopes("blog:read"), async (req, res) => {
  try {
    await ensureDbConnected();
    let limit = DEFAULT_LIMIT;
    if (req.query.limit !== undefined) {
      const rawLimit = String(req.query.limit).trim();
      if (!/^\d+$/.test(rawLimit)) {
        return res.status(400).json({ error: "Invalid limit parameter; must be a positive integer" });
      }
      const parsed = Number.parseInt(rawLimit, 10);
      if (!Number.isFinite(parsed) || parsed < 1) {
        return res.status(400).json({ error: "Invalid limit parameter; must be at least 1" });
      }
      limit = Math.min(parsed, MAX_LIMIT);
    }

    const filter = {
      source: "autogeneratic",
      externalId: { $exists: true, $ne: null },
    };

    if (req.query.cursor !== undefined && String(req.query.cursor).trim() !== "") {
      const decoded = decodeCursor(String(req.query.cursor).trim());
      if (!decoded) {
        return res.status(400).json({ error: "Invalid cursor parameter" });
      }
      filter.$or = [
        { createdAt: { $lt: decoded.createdAt } },
        { createdAt: decoded.createdAt, _id: { $lt: decoded.id } },
      ];
    }

    const docs = await BlogPost.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const pageDocs = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor = hasMore && pageDocs.length > 0 ? encodeCursor(pageDocs[pageDocs.length - 1]) : null;

    const items = pageDocs.map((doc) => ({
      id: String(doc._id),
      externalId: doc.externalId,
      title: doc.title,
      slug: doc.slug,
      url: buildPostUrl(doc.slug),
      status: doc.status,
      publishedAt: doc.publishedAt ? new Date(doc.publishedAt).toISOString() : null,
    }));

    return res.json({ items, nextCursor });
  } catch (err) {
    console.error("[AG Blog] Failed to list posts:", err);
    return res.status(500).json({ error: "Failed to list AutoGeneratic blog posts" });
  }
});

  // 3. POST /ag/blog
  router.post("/blog", authenticateAgToken, requireAgScopes("blog:publish"), async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(422).json({ error: "Request body must be a JSON object" });
    }

    const validationErrors = [];
    const externalId = typeof body.externalId === "string" ? body.externalId.trim() : "";
    if (!externalId) {
      validationErrors.push("externalId is required and must be a non-empty string");
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      validationErrors.push("title is required and must be a non-empty string");
    }

    const rawContent = typeof body.content === "string" ? body.content : "";
    if (!rawContent.trim()) {
      validationErrors.push("content is required and must be a non-empty string");
    }

    const normalizedStatus = normalizeStatusInput(body.status);
    if (!normalizedStatus) {
      validationErrors.push('status is required and must be "publish" or "draft"');
    }

    if (validationErrors.length > 0) {
      return res.status(422).json({
        error: "externalId, title, content and a valid status are required.",
        details: validationErrors,
      });
    }

    await ensureDbConnected();

    // Idempotent check for existing externalId
    const existing = await BlogPost.findOne({ externalId }).lean();
    if (existing) {
      return res.status(200).json(formatCreateOrIdempotentResponse(existing, []));
    }

    const warnings = [];
    const sanitizedContent = sanitizeBlogHtml(rawContent);
    if (!sanitizedContent) {
      return res.status(422).json({
        error: "content is empty after HTML sanitization.",
        details: ["content is empty after HTML sanitization"],
      });
    }

    if (/<script\b|javascript:/i.test(rawContent)) {
      warnings.push("Unsafe HTML or script content was removed during sanitization.");
    }

    const slug = await resolveUniqueSlug(body.slug, title, warnings);
    const excerpt =
      typeof body.excerpt === "string" && body.excerpt.trim()
        ? body.excerpt.trim()
        : extractExcerpt(sanitizedContent);
    const featured = parseFeaturedImage(body.featuredImage, warnings);
    const categories = normalizeStringArray(body.categories);
    const subcategories = normalizeStringArray(body.subcategories);
    const tags = normalizeStringArray(body.tags);
    const author = parseAuthor(body.author, warnings);
    const seo = parseSeo(body.seo, warnings);
    const publishedAt = normalizedStatus === "published" ? new Date() : null;
    const readTime = computeReadTime(sanitizedContent);

    const payload = {
      source: "autogeneratic",
      externalId,
      title,
      slug,
      excerpt,
      content: sanitizedContent,
      status: normalizedStatus,
      publishedAt,
      featuredImage: featured.url,
      featuredImageAlt: featured.alt,
      categories,
      subcategories,
      tags,
      author: author.name,
      authorMeta: author.meta,
      seo,
      readTime,
    };

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const created = await BlogPost.create(payload);
        return res.status(201).json(formatCreateOrIdempotentResponse(created, warnings));
      } catch (err) {
        if (err && err.code === 11000) {
          if (err.keyPattern && err.keyPattern.externalId) {
            const raceExisting = await BlogPost.findOne({ externalId }).lean();
            if (raceExisting) {
              return res.status(200).json(formatCreateOrIdempotentResponse(raceExisting, []));
            }
          }
          if (err.keyPattern && err.keyPattern.slug) {
            payload.slug = `${slug}-${crypto.randomBytes(3).toString("hex")}`;
            continue;
          }
        }
        throw err;
      }
    }

    return res.status(409).json({ error: "Could not allocate unique slug after retries" });
  } catch (err) {
    console.error("[AG Blog] Failed to create post:", err);
    return res.status(500).json({ error: "Failed to publish blog post" });
  }
});

  return router;
}

const defaultRouter = createAgBlogRouter();
defaultRouter.createAgBlogRouter = createAgBlogRouter;

module.exports = defaultRouter;
