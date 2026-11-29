import { afterEach, describe, expect, test } from "bun:test";

import { siteConfig } from "@/config/site.config";
import { BuildYourFirstFeatureArtwork } from "@/components/blog/open-graph/build-your-first-feature";
import { DefaultBlogArtworkComposition } from "@/components/blog/open-graph/default";
import { FromStarterToProductArtwork } from "@/components/blog/open-graph/from-starter-to-product";
import {
  getBlogArtworkCompositionComponent,
  getBlogCardComposition,
  getBlogOpenGraphComposition,
} from "@/components/blog/open-graph/registry";
import { SeoBeforeYouShipArtwork } from "@/components/blog/open-graph/seo-before-you-ship";
import {
  createNoIndexMetadata,
  createPublicMetadata,
  getAbsoluteUrl,
  getSiteOrigin,
  getSocialImageUrl,
} from "@/lib/seo";

const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const originalVercelUrl = process.env.VERCEL_URL;

afterEach(() => {
  if (originalAppUrl === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  }

  if (originalSiteUrl === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  }

  if (originalVercelUrl === undefined) {
    delete process.env.VERCEL_URL;
  } else {
    process.env.VERCEL_URL = originalVercelUrl;
  }
});

describe("SEO metadata", () => {
  test("uses one slug-owned composition for card and social formats", () => {
    expect(getBlogArtworkCompositionComponent("build-your-first-feature")).toBe(
      DefaultBlogArtworkComposition,
    );
    expect(getBlogArtworkCompositionComponent("from-starter-to-product")).toBe(
      DefaultBlogArtworkComposition,
    );
    expect(getBlogArtworkCompositionComponent("seo-before-you-ship")).toBe(
      SeoBeforeYouShipArtwork,
    );
    expect(getBlogArtworkCompositionComponent("new-article")).toBe(
      DefaultBlogArtworkComposition,
    );
    expect(BuildYourFirstFeatureArtwork).toBe(DefaultBlogArtworkComposition);
    expect(FromStarterToProductArtwork).toBe(DefaultBlogArtworkComposition);

    const card = getBlogCardComposition(
      "seo-before-you-ship",
      "SEO Before You Ship",
    );
    const social = getBlogOpenGraphComposition(
      "seo-before-you-ship",
      "SEO Before You Ship",
    );

    expect(card.type).toBe(SeoBeforeYouShipArtwork);
    expect(card.props.format).toBe("card");
    expect(social.type).toBe(SeoBeforeYouShipArtwork);
    expect(social.props.format).toBe("social");
  });

  test("uses the documented app URL as the canonical origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com/path?preview=1";
    process.env.NEXT_PUBLIC_SITE_URL = "https://legacy.example.com";

    expect(getSiteOrigin()).toBe("https://app.example.com");
    expect(getAbsoluteUrl("/docs")).toBe("https://app.example.com/docs");
    expect(getAbsoluteUrl("docs")).toBe("https://app.example.com/docs");
  });

  test("uses the local fallback without rewriting absolute source covers", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";

    expect(getSocialImageUrl()).toBe("https://example.com/og/default.png");
    expect(getSocialImageUrl("https://images.example.com/cover.png")).toBe(
      "https://images.example.com/cover.png",
    );
  });

  test("builds complete public leaf metadata from one site identity", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";

    const metadata = createPublicMetadata({
      title: "Blog",
      description: "Source-owned articles.",
      path: "/blog",
    });

    expect(metadata).toEqual({
      title: "Blog",
      description: "Source-owned articles.",
      alternates: { canonical: "https://example.com/blog" },
      openGraph: {
        title: "Blog",
        description: "Source-owned articles.",
        url: "https://example.com/blog",
        siteName: siteConfig.name,
        images: [
          {
            url: "https://example.com/og/default.png",
            width: 1200,
            height: 630,
            alt: "Blog",
          },
        ],
        locale: siteConfig.locale,
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title: "Blog",
        description: "Source-owned articles.",
        images: ["https://example.com/og/default.png"],
      },
      robots: { index: true, follow: true },
    });
  });

  test("preserves descriptive metadata for a file-based social image", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";

    const metadata = createPublicMetadata({
      title: "Blog",
      description: "Source-owned articles.",
      path: "/blog",
      image: null,
    });

    expect(metadata.description).toBe("Source-owned articles.");
    expect(metadata.alternates).toEqual({
      canonical: "https://example.com/blog",
    });
    expect(metadata.openGraph).toMatchObject({
      title: "Blog",
      description: "Source-owned articles.",
      type: "website",
    });
    expect((metadata.openGraph as { images?: unknown }).images).toBeUndefined();
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Blog",
      description: "Source-owned articles.",
    });
    expect((metadata.twitter as { images?: unknown }).images).toBeUndefined();
  });

  test("noindex metadata creates no canonical owner", () => {
    const metadata = createNoIndexMetadata("Dashboard", "Manage your account.");

    expect(metadata).toEqual({
      title: "Dashboard",
      description: "Manage your account.",
      robots: { index: false, follow: false },
      openGraph: null,
      twitter: null,
    });
  });
});
