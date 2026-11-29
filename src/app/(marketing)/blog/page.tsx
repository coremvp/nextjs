import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BlogCard, formatDate } from "@/components/blog/blog-card";
import { getBlogCardComposition } from "@/components/blog/open-graph/registry";
import { Container } from "@/components/container";
import { Button } from "@/components/ui/button";
import { getBlogPages } from "@/lib/blog-source";
import { createPublicMetadata } from "@/lib/seo";

export default function BlogIndexPage() {
  const pages = getBlogPages();
  const sortedPosts = [...pages].sort(
    (first, second) =>
      new Date(second.data.date).getTime() -
      new Date(first.data.date).getTime(),
  );
  const featured =
    sortedPosts.find((post) => post.data.featured) ?? sortedPosts[0];
  const otherPosts = sortedPosts.filter((post) => post !== featured);
  const secondaryPosts = otherPosts.slice(0, 4);
  const remainingPosts = otherPosts.slice(4);

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-white text-gray-900">
      <Container className="relative z-10 w-full pt-16 pb-24 lg:pt-28">
        {featured ? (
          <>
            <article className="group grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <time
                  dateTime={featured.data.date}
                  className="text-sm text-gray-500"
                >
                  {formatDate(featured.data.date)}
                </time>
                <h1 className="mt-5 max-w-lg text-4xl leading-[1.06] font-normal tracking-[-0.045em] text-gray-950 sm:text-5xl lg:text-6xl">
                  <Link
                    href={featured.url}
                    className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
                  >
                    {featured.data.title}
                  </Link>
                </h1>
                <p className="mt-7 max-w-lg text-lg leading-8 text-gray-700">
                  {featured.data.description}
                </p>
                <Button
                  asChild
                  variant="outline"
                  className="mt-8 h-12 rounded-full px-6 text-base font-normal shadow-none"
                >
                  <Link href={featured.url}>
                    Read more{" "}
                    <ArrowRight aria-hidden="true" className="ml-2 size-4" />
                  </Link>
                </Button>
              </div>
              <Link
                href={featured.url}
                aria-label={`Read ${featured.data.title}`}
                className="block aspect-[16/9] overflow-hidden rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950 lg:col-span-7"
              >
                {getBlogCardComposition(
                  featured.slugs.join("/"),
                  featured.data.title,
                )}
              </Link>
            </article>
            {secondaryPosts.length > 0 && (
              <section
                className="mt-16 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4"
                aria-label="More articles"
              >
                {secondaryPosts.map((post) => (
                  <BlogCard
                    key={post.url}
                    href={`/blog/${post.slugs.join("/")}`}
                    slug={post.slugs.join("/")}
                    title={post.data.title}
                    date={post.data.date}
                    compact
                  />
                ))}
              </section>
            )}
            {remainingPosts.length > 0 && (
              <section
                aria-label="Earlier articles"
                className="mt-16 divide-y divide-gray-200 border-t border-gray-200"
              >
                {remainingPosts.map((post) => (
                  <article
                    key={post.url}
                    className="flex flex-col gap-3 py-7 sm:flex-row sm:items-center sm:gap-12"
                  >
                    <time
                      dateTime={post.data.date}
                      className="shrink-0 text-sm text-gray-500"
                    >
                      {formatDate(post.data.date)}
                    </time>
                    <h2 className="text-xl font-normal tracking-tight">
                      <Link
                        href={post.url}
                        className="rounded-sm hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
                      >
                        {post.data.title}
                      </Link>
                    </h2>
                  </article>
                ))}
              </section>
            )}
          </>
        ) : (
          <div className="py-20 text-center">
            <h1 className="text-4xl font-normal tracking-tight">Blog</h1>
            <p className="mt-6 text-gray-500">No posts yet.</p>
          </div>
        )}
      </Container>
    </main>
  );
}

export function generateMetadata(): Metadata {
  const title = "Blog";
  const description =
    "Example articles powered by the template’s local MDX content.";

  return createPublicMetadata({
    title,
    description,
    path: "/blog",
    image: null,
  });
}
