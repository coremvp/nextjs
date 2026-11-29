import { loader } from "fumadocs-core/source";
import { blog } from "fumadocs-mdx:collections/server";

import { filterIndexableBlogPages } from "@/lib/blog-indexability";

export const blogSource = loader({
  baseUrl: "/blog",
  source: blog.toFumadocsSource(),
});

export function getBlogPage(slug: string | undefined) {
  return blogSource.getPage(slug ? [slug] : undefined);
}

export function getBlogPages() {
  return filterIndexableBlogPages(blogSource.getPages());
}

export function isBlogPageIndexable(slug: string | undefined) {
  return getBlogPage(slug)?.data.index === true;
}

export function generateBlogParams() {
  return blogSource
    .generateParams()
    .filter((param) => param.slug.length > 0)
    .map((param) => {
      if (param.slug.length !== 1) {
        throw new Error(
          `Blog articles must use one URL segment; received "${param.slug.join("/")}".`,
        );
      }

      return { slug: param.slug[0] };
    });
}
