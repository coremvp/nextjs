import { notFound } from "next/navigation";

import {
  blogSocialImageContentType,
  blogSocialImageSize,
  createBlogSocialImage,
} from "@/components/blog/blog-open-graph-image";
import { getBlogPage } from "@/lib/blog-source";

type ImageProps = {
  params: Promise<{ slug: string }>;
};

export const size = blogSocialImageSize;
export const contentType = blogSocialImageContentType;

export function generateImageMetadata({
  params,
}: {
  params: { slug: string };
}) {
  const page = getBlogPage(params.slug);

  return page
    ? [{ id: "default", alt: page.data.title, size, contentType }]
    : [];
}

export default async function OpenGraphImage({ params }: ImageProps) {
  const { slug } = await params;
  const page = getBlogPage(slug);

  if (!page) notFound();

  return createBlogSocialImage(page.data.title, slug);
}
