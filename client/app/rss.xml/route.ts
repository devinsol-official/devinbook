import { NextResponse } from "next/server"
import { getAllPublishedBlogPosts } from "@/lib/blog-api"

export const dynamic = "force-dynamic"

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

export async function GET() {
  const baseUrl = "https://devinbook.devinsol.com"
  const posts = await getAllPublishedBlogPosts()

  const itemsXml = posts
    .map((post) => {
      const link = `${baseUrl}/blog/${encodeURIComponent(post.slug)}`
      const parsedDate = new Date(post.publishedAt || post.date)
      const pubDate = Number.isNaN(parsedDate.getTime())
        ? new Date().toUTCString()
        : parsedDate.toUTCString()
      const description = post.description || post.subtitle || ""

      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
        `      <description>${escapeXml(description)}</description>`,
        "    </item>",
      ].join("\n")
    })
    .join("\n")

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>DevinBook Blog</title>
    <link>${baseUrl}/blog</link>
    <description>Expert insights on personal finance, business bookkeeping, and digital security by DevinBook.</description>
    <language>en-us</language>
    <atom:link href="${baseUrl}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
