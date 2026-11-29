import type { MetadataRoute } from "next";

import { getBlogPages } from "@/lib/blog-source";
import { getChangelogPages } from "@/lib/changelog-source";
import { isPageGated } from "@/lib/gating";
import { getAbsoluteUrl } from "@/lib/seo";
import { source } from "@/lib/source";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    "/",
    "/blog",
    "/pricing",
    "/pricing/subscription",
  ].map((path) => ({ url: getAbsoluteUrl(path) }));

  const docsPages: MetadataRoute.Sitemap = source
    .getPages()
    .filter((page) => !isPageGated(page.slugs))
    .map((page) => ({ url: getAbsoluteUrl(page.url) }));

  const blogPages: MetadataRoute.Sitemap = getBlogPages().map((page) => ({
    url: getAbsoluteUrl(page.url),
    lastModified: page.data.updated ?? page.data.date,
  }));

  const lastModified = getChangelogPages().reduce((latest, page) => {
    const modified = page.data.updated ?? page.data.date;
    return modified > latest ? modified : latest;
  }, "");
  const changelogPage = {
    url: getAbsoluteUrl("/changelog"),
    ...(lastModified ? { lastModified } : {}),
  };

  return [...staticPages, changelogPage, ...docsPages, ...blogPages];
}
