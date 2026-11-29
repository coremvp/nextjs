import type { Metadata } from "next";

import { siteConfig } from "@/config/site.config";
import { getBaseUrl } from "@/lib/env";

type PublicMetadataOptions = {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  absoluteTitle?: boolean;
};

export function getSiteOrigin(): string {
  return new URL(getBaseUrl()).origin;
}

export function getAbsoluteUrl(path: string): string {
  return new URL(path, `${getSiteOrigin()}/`).toString();
}

export function getSocialImageUrl(image?: string): string {
  return getAbsoluteUrl(image ?? siteConfig.socialImage.path);
}

export function createPublicMetadata({
  title,
  description,
  path,
  image,
  absoluteTitle = false,
}: PublicMetadataOptions): Metadata {
  const url = getAbsoluteUrl(path);
  const imageUrl = image === null ? null : getSocialImageUrl(image);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      ...(imageUrl
        ? {
            images: [
              {
                url: imageUrl,
                width: siteConfig.socialImage.width,
                height: siteConfig.socialImage.height,
                alt: title,
              },
            ],
          }
        : {}),
      locale: siteConfig.locale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
    robots: { index: true, follow: true },
  };
}

export function createNoIndexMetadata(
  title: string,
  description?: string,
): Metadata {
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: null,
    twitter: null,
  };
}
