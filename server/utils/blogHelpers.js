const mongoose = require("mongoose");
const sanitizeHtml = require("sanitize-html");

const SANITIZE_OPTIONS = {
  allowedTags: [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "br",
    "hr",
    "blockquote",
    "pre",
    "code",
    "ul",
    "ol",
    "li",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "del",
    "mark",
    "small",
    "sub",
    "sup",
    "a",
    "img",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
    "caption",
    "figure",
    "figcaption",
    "div",
    "span",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel", "title"],
    img: ["src", "alt", "title", "width", "height", "loading"],
    th: ["colspan", "rowspan", "scope"],
    td: ["colspan", "rowspan"],
    code: ["class"],
    pre: ["class"],
  },
  allowedClasses: {
    code: [/^language-[a-z0-9-]+$/i],
    pre: [/^language-[a-z0-9-]+$/i],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: {
    img: ["http", "https"],
  },
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const nextAttribs = { ...attribs };
      if (nextAttribs.target === "_blank") {
        const existingRel = (nextAttribs.rel || "").split(/\s+/).filter(Boolean);
        const relSet = new Set([...existingRel, "noopener", "noreferrer"]);
        nextAttribs.rel = Array.from(relSet).join(" ");
      }
      return { tagName, attribs: nextAttribs };
    },
  },
};

function sanitizeBlogHtml(html) {
  if (typeof html !== "string") return "";
  return sanitizeHtml(html, SANITIZE_OPTIONS).trim();
}

function sanitizeSafeUrl(value, { allowRelative = true } = {}) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function slugify(value) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");
}

function stripHtmlToText(html) {
  if (typeof html !== "string") return "";
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
}

function extractExcerpt(html, maxLength = 220) {
  const plain = stripHtmlToText(html);
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}

function computeReadTime(html) {
  const plain = stripHtmlToText(html);
  const words = plain ? plain.split(/\s+/).length : 0;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

function normalizeStringArray(value) {
  if (value == null) return [];
  const rawList = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  const seen = new Set();
  const result = [];
  for (const item of rawList) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function getPublicBaseUrl() {
  const raw =
    process.env.AG_PUBLIC_BASE_URL ||
    process.env.CLIENT_URL ||
    "https://devinbook.devinsol.com";
  return raw.replace(/\/+$/, "");
}

function buildPostUrl(slug) {
  return `${getPublicBaseUrl()}/blog/${encodeURIComponent(slug)}`;
}

function encodeCursor(doc) {
  const payload = {
    c: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date(doc.createdAt).toISOString(),
    i: String(doc._id),
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeCursor(cursor) {
  if (typeof cursor !== "string" || !cursor.trim()) return null;
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.c !== "string" || typeof parsed.i !== "string") {
      return null;
    }
    const createdAt = new Date(parsed.c);
    if (Number.isNaN(createdAt.getTime())) {
      return null;
    }
    if (!mongoose.Types.ObjectId.isValid(parsed.i)) {
      return null;
    }
    return {
      createdAt,
      id: new mongoose.Types.ObjectId(parsed.i),
    };
  } catch {
    return null;
  }
}

module.exports = {
  sanitizeBlogHtml,
  sanitizeSafeUrl,
  slugify,
  stripHtmlToText,
  extractExcerpt,
  computeReadTime,
  normalizeStringArray,
  getPublicBaseUrl,
  buildPostUrl,
  encodeCursor,
  decodeCursor,
};
