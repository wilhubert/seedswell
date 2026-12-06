import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Markdown from "@/components/Markdown";
import { formatDate, getPost, getPosts } from "@/lib/blog";
import "../blog.css";

// Fully static: posts live in the repo, so the pages are prerendered
// at build time.
export function generateStaticParams() {
  return getPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) {
    return {};
  }
  return {
    title: post.title,
    description: post.summary,
    openGraph: { title: post.title, description: post.summary, url: `/blog/${post.slug}` },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) {
    notFound();
  }

  return (
    <main>
      <article className="blog post">
        <Link href="/blog" className="post__back">
          ← blog
        </Link>
        <h1>{post.title}</h1>
        <p className="post__date">{formatDate(post.date)}</p>
        <Markdown text={post.body} />
      </article>
    </main>
  );
}
