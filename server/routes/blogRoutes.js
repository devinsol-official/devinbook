const express = require("express");
const mongoose = require("mongoose");
const BlogPost = require("../models/BlogPost");
const { sanitizeBlogHtml, sanitizeSafeUrl } = require("../utils/blogHelpers");

const router = express.Router();

async function ensureDbConnected() {
  if (mongoose.connection.readyState === 1) return;
  const connectDB = require("../config/db");
  await connectDB();
}

function formatPublicPost(doc) {
  return {
    id: String(doc._id),
    slug: doc.slug,
    title: doc.title,
    subtitle: doc.excerpt || "",
    description: doc.seo?.description || doc.excerpt || "",
    date: doc.publishedAt
      ? new Date(doc.publishedAt).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "",
    publishedAt: doc.publishedAt ? new Date(doc.publishedAt).toISOString() : null,
    author: doc.author || "Team Devinsol",
    image: sanitizeSafeUrl(doc.featuredImage, { allowRelative: true }) || "/blogs/finance-mastery.png",
    featuredImage: sanitizeSafeUrl(doc.featuredImage, { allowRelative: true }),
    featuredImageAlt: doc.featuredImageAlt || doc.title,
    category: (Array.isArray(doc.categories) && doc.categories[0]) || "Insights",
    categories: Array.isArray(doc.categories) ? doc.categories : [],
    subcategories: Array.isArray(doc.subcategories) ? doc.subcategories : [],
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    readTime: doc.readTime || "5 min read",
    keywords:
      Array.isArray(doc.seo?.keywords) && doc.seo.keywords.length > 0
        ? doc.seo.keywords
        : Array.isArray(doc.tags)
          ? doc.tags
          : [],
    seo: {
      title: doc.seo?.title || doc.title,
      description: doc.seo?.description || doc.excerpt || "",
      keywords: Array.isArray(doc.seo?.keywords) ? doc.seo.keywords : [],
      canonicalUrl: sanitizeSafeUrl(doc.seo?.canonicalUrl, { allowRelative: false }) || "",
      ogImage: sanitizeSafeUrl(doc.seo?.ogImage, { allowRelative: true }) || "",
      noindex: Boolean(doc.seo?.noindex),
    },
    content: sanitizeBlogHtml(doc.content),
  };
}

// Public: list published blog posts
router.get("/", async (req, res) => {
  try {
    await ensureDbConnected();
    const docs = await BlogPost.find({ status: "published" })
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean();

    res.json({ items: docs.map(formatPublicPost) });
  } catch (err) {
    console.error("[Public Blog] Failed to fetch blog posts:", err);
    res.status(500).json({ error: "Failed to load blog posts" });
  }
});

// Public: get single published blog post by slug
router.get("/:slug", async (req, res) => {
  try {
    await ensureDbConnected();
    const slug = typeof req.params.slug === "string" ? req.params.slug.trim().toLowerCase() : "";
    if (!slug) {
      return res.status(400).json({ error: "Invalid slug" });
    }

    const doc = await BlogPost.findOne({ slug, status: "published" }).lean();
    if (!doc) {
      return res.status(404).json({ error: "Blog post not found" });
    }

    res.json({ item: formatPublicPost(doc) });
  } catch (err) {
    console.error("[Public Blog] Failed to fetch blog post:", err);
    res.status(500).json({ error: "Failed to load blog post" });
  }
});

module.exports = router;
