import { MetadataRoute } from "next"
import { getAllPublishedBlogPosts } from "@/lib/blog-api"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const baseUrl = "https://devinbook.devinsol.com"

    // Base routes
    const routes = ["", "/blog"].map((route) => ({
        url: `${baseUrl}${route}`,
        lastModified: new Date().toISOString().split("T")[0],
        changeFrequency: "weekly" as const,
        priority: route === "" ? 1.0 : 0.8,
    }))

    const posts = await getAllPublishedBlogPosts()

    // Blog post routes
    const blogRoutes = posts.map((post) => {
        const parsed = new Date(post.publishedAt || post.date)
        const lastModified = Number.isNaN(parsed.getTime())
            ? new Date().toISOString().split("T")[0]
            : parsed.toISOString().split("T")[0]

        return {
            url: `${baseUrl}/blog/${post.slug}`,
            lastModified,
            changeFrequency: "monthly" as const,
            priority: 0.7,
        }
    })

    return [...routes, ...blogRoutes]
}
