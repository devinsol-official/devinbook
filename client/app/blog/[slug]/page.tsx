import React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import BlogPostClient from "@/components/BlogPostClient"
import { getAllPublishedBlogPosts, getPublishedBlogPostBySlug } from "@/lib/blog-api"
import { Button } from "@/components/ui/button"

export const dynamic = "force-dynamic"

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>
}): Promise<Metadata> {
    const { slug } = await params
    const post = await getPublishedBlogPostBySlug(slug)

    if (!post) {
        return {
            title: "Post Not Found | DevinBook Blog",
        }
    }

    const title = post.seo?.title || `${post.title} | DevinBook Blog`
    const description = post.seo?.description || post.description
    const keywords = post.seo?.keywords?.length ? post.seo.keywords : post.keywords
    const ogImage = post.seo?.ogImage || post.image

    return {
        title,
        description,
        keywords,
        robots: post.seo?.noindex ? "noindex, nofollow" : "index, follow",
        alternates: post.seo?.canonicalUrl
            ? { canonical: post.seo.canonicalUrl }
            : { canonical: `https://devinbook.devinsol.com/blog/${post.slug}` },
        openGraph: {
            type: "article",
            title,
            description,
            url: `https://devinbook.devinsol.com/blog/${post.slug}`,
            images: ogImage ? [{ url: ogImage, alt: post.featuredImageAlt || post.title }] : undefined,
        },
    }
}

export default async function BlogPostPage({
    params,
}: {
    params: Promise<{ slug: string }>
}) {
    const { slug } = await params
    const [post, allPosts] = await Promise.all([
        getPublishedBlogPostBySlug(slug),
        getAllPublishedBlogPosts(),
    ])

    if (!post) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
                <h1 className="text-4xl font-bold mb-4">Post not found</h1>
                <Button asChild>
                    <Link href="/blog">Back to Blog</Link>
                </Button>
            </div>
        )
    }

    const relatedPosts = allPosts.filter((p) => p.slug !== post.slug).slice(0, 2)

    return <BlogPostClient post={post} relatedPosts={relatedPosts} />
}
