import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, getPosts } from "@/lib/blog";
import "./blog.css";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Build notes from Seedswell — a public countdown board for people shipping software.",
};

export default function BlogPage() {
  const posts = getPosts();

  return (
    <main>
      <section className="blog">
        <h1>Blog</h1>
        <p className="blog__sub">
          Build notes from the Seedswell team. Ships, misses, and what the clock taught us.
        </p>
        {posts.length === 0 ? (
          <p className="blog__empty">Nothing posted yet — the first one is coming.</p>
        ) : (
          <ol className="blog__list">
            {posts.map((post) => (
              <li key={post.slug}>
                <Link href={`/blog/${post.slug}`} className="blog__post">
                  <span className="blog__post-title">{post.title}</span>
                  <span className="blog__post-date">{formatDate(post.date)}</span>
                  <span className="blog__post-summary">{post.summary}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
