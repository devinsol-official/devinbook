import sanitizeHtml from "sanitize-html";
import { BLOG_POSTS, BlogPost } from "@/lib/blog-data";

export interface PublicBlogPost extends BlogPost {
  publishedAt?: string | null;
  featuredImageAlt?: string;
  categories?: string[];
  subcategories?: string[];
  tags?: string[];
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
    canonicalUrl?: string;
    ogImage?: string;
    noindex?: boolean;
  };
}

const CLIENT_SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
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

export function sanitizeClientBlogHtml(html: string): string {
  if (typeof html !== "string") return "";
  return sanitizeHtml(html, CLIENT_SANITIZE_OPTIONS).trim();
}

function getBackendApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://api-devinbook.vercel.app/api"
      : "http://localhost:5000/api")
  );
}

function normalizePost(raw: PublicBlogPost): PublicBlogPost {
  return {
    ...raw,
    image: raw.image || "/blogs/finance-mastery.png",
    content: sanitizeClientBlogHtml(raw.content || ""),
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
  };
}

export async function getAllPublishedBlogPosts(): Promise<PublicBlogPost[]> {
  const staticPosts = BLOG_POSTS.map((p) => normalizePost(p));

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${getBackendApiBase()}/blog`, {
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return staticPosts;
    }

    const data = await res.json();
    const dbPosts: PublicBlogPost[] = Array.isArray(data?.items)
      ? data.items.map((item: PublicBlogPost) => normalizePost(item))
      : [];

    const seenSlugs = new Set<string>();
    const combined: PublicBlogPost[] = [];

    for (const post of [...dbPosts, ...staticPosts]) {
      if (!post.slug || seenSlugs.has(post.slug)) continue;
      seenSlugs.add(post.slug);
      combined.push(post);
    }

    return combined;
  } catch {
    return staticPosts;
  }
}

export async function getPublishedBlogPostBySlug(slug: string): Promise<PublicBlogPost | null> {
  const cleanSlug = (slug || "").trim().toLowerCase();
  if (!cleanSlug) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${getBackendApiBase()}/blog/${encodeURIComponent(cleanSlug)}`, {
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data?.item) {
        return normalizePost(data.item);
      }
    }
  } catch {
    // Fallback to static posts if backend is unreachable
  }

  const staticMatch = BLOG_POSTS.find((p) => p.slug === cleanSlug);
  return staticMatch ? normalizePost(staticMatch) : null;
}
