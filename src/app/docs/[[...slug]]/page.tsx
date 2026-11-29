import { getMDXComponents } from "../../../../mdx-components";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from "fumadocs-ui/page";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MarkdownCopyButton } from "@/components/docs/page-actions";
import { Feedback } from "@/components/feedback";
import { GatedContent } from "@/components/gated-content";

import { getUserPurchaseStatus } from "@/lib/auth/server";
import { siteConfig } from "@/config/site.config";
import { onRateAction } from "@/lib/feedback-action";
import { isPageGated } from "@/lib/gating";
import {
  createNoIndexMetadata,
  getAbsoluteUrl,
  getSocialImageUrl,
} from "@/lib/seo";
import { source } from "@/lib/source";

interface PageProps {
  params: Promise<{ slug?: string[] }>;
}

export default async function Page(props: PageProps) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pageData = page.data as any;
  const MDX = pageData.body;
  const toc = pageData.toc;

  // Check if page is gated
  const gated = isPageGated(params.slug);

  // Check user authentication and purchase status
  const purchaseStatus = gated ? await getUserPurchaseStatus() : null;
  const hasPurchase = purchaseStatus?.hasPurchase || false;

  // Show paywall if gated and user doesn't have purchase
  const showPaywall = gated && !hasPurchase;

  // Extract preview text from description or first 200 chars
  const previewText =
    page.data.description ||
    "Sign in to check your access to this guide.";

  // Build URLs for LLM features
  const markdownUrl = `/docs/${params.slug?.join("/") || ""}.md`;

  return (
    <DocsPage
      toc={showPaywall ? [] : toc}
      tableOfContent={{
        style: "clerk",
        header: (
          <div className="flex flex-row gap-2 mb-4">
            {showPaywall ? null : (
              <MarkdownCopyButton markdownUrl={markdownUrl} />
            )}
          </div>
        ),
      }}
    >
      <DocsTitle className="text-3xl font-bold">{page.data.title}</DocsTitle>
      <DocsDescription className="text-lg text-muted-foreground">
        {page.data.description}
      </DocsDescription>
      <DocsBody>
        {showPaywall ? (
          <GatedContent
            preview={previewText}
            title={pageData.title}
            description={pageData.description}
          />
        ) : (
          <>
            <MDX components={getMDXComponents()} />
            <Feedback onRateAction={onRateAction} />
          </>
        )}
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const gated = isPageGated(params.slug);

  if (gated) {
    return createNoIndexMetadata(page.data.title, page.data.description);
  }

  const url = getAbsoluteUrl(page.url);
  const imageUrl = getSocialImageUrl();

  return {
    title: page.data.title,
    description: page.data.description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: page.data.title,
      description: page.data.description,
      url,
      siteName: siteConfig.name,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: page.data.title,
        },
      ],
      locale: siteConfig.locale,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: page.data.title,
      description: page.data.description,
      images: [imageUrl],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}
