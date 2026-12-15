import React from "react"
import BlogListClient from "@/components/BlogListClient"
import { getAllPublishedBlogPosts } from "@/lib/blog-api"

export const dynamic = "force-dynamic"

export default async function BlogPage() {
    const posts = await getAllPublishedBlogPosts()
    return <BlogListClient posts={posts} />
}
