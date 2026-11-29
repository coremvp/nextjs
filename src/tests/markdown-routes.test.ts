import { beforeAll, describe, expect, mock, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { renderToStaticMarkup } from "react-dom/server";

import { buildLlmsText } from "@/lib/agent-discovery";
import {
  getLLMText,
  markdownAccessDeniedResponse,
  markdownNotFoundResponse,
  markdownResponse,
} from "@/lib/get-llm-text";
import { getMarkdownRewritePath } from "@/lib/markdown-routes";

mock.module("server-only", () => ({}));

let gated = false;
let hasPurchase = false;
let guideAvailable = true;

const agentGuide = {
  data: {
    title: "Agent guide",
    getText: async () => "Follow the setup prerequisites.",
  },
  url: "/docs/llm",
};

const publicDoc = {
  data: {
    title: "Configuration",
    getText: async () => "Run `./coremvp env sync`.",
  },
  url: "/docs/getting-started/configuration",
};

const gatedDoc = {
  data: {
    title: "Premium Example",
    getText: async () => "PRIVATE IMPLEMENTATION BODY",
  },
  url: "/docs/customization/premium-example",
};

const publicBlogPage = {
  slugs: ["seo-before-you-ship"],
  data: {
    index: true,
    title: "SEO Before You Ship",
    description: "Use one canonical owner.",
    date: "2026-08-26",
    tags: ["seo"],
    getText: async () => "Use one canonical owner.",
  },
  url: "/blog/seo-before-you-ship",
};

const hiddenBlogPage = {
  slugs: ["private-draft"],
  data: {
    index: false,
    title: "Private Draft",
    description: "A controlled non-indexable article.",
    date: "2026-08-27",
    tags: ["seo"],
    getText: async () => "NON-INDEXABLE DRAFT BODY",
  },
  url: "/blog/private-draft",
};

const blogPages = [publicBlogPage, hiddenBlogPage];

const changelogPage = {
  slugs: ["account-update"],
  data: {
    title: "Account update",
    date: "2026-10-01T12:00:00.000Z",
    updated: "2026-10-02T12:00:00.000Z",
    pullRequest: "https://github.com/example/application/pull/7",
    relatedPullRequests: ["https://github.com/example/application/pull/8"],
    getText: async () => "Save your account changes explicitly.",
  },
};

mock.module("@/lib/changelog-source", () => ({
  getChangelogPages: () => [changelogPage],
  getChangelogEntryUrl: () => "/changelog#account-update",
  getChangelogReferences: () => [
    { title: "Shipped in", urls: [changelogPage.data.pullRequest] },
    {
      title: "Related merged work",
      urls: changelogPage.data.relatedPullRequests,
    },
  ],
}));

mock.module("@/lib/auth/server", () => ({
  getUserPurchaseStatus: async () => ({
    authenticated: hasPurchase,
    hasPurchase,
  }),
}));

mock.module("@/lib/gating", () => ({
  isPageGated: () => gated,
}));

mock.module("@/lib/source", () => ({
  source: {
    getPage: (slug?: string[]) => {
      if (slug?.join("/") === "llm")
        return guideAvailable ? agentGuide : undefined;
      if (slug?.includes("missing")) return undefined;
      return gated ? gatedDoc : publicDoc;
    },
    getPages: () => [],
  },
}));

mock.module("@/lib/blog-source", () => ({
  getBlogPage: (slug: string) =>
    slug === "missing"
      ? undefined
      : blogPages.find((page) => page.slugs[0] === slug),
  getBlogPages: () => blogPages.filter((page) => page.data.index === true),
  isBlogPageIndexable: (slug: string) =>
    blogPages.find((page) => page.slugs[0] === slug)?.data.index === true,
  generateBlogParams: () => blogPages.map((page) => ({ slug: page.slugs[0] })),
}));

describe("Markdown route selection", () => {
  test("keeps the plain-text guide on its own reader even when Markdown is preferred", () => {
    for (const method of ["GET", "HEAD"]) {
      expect(
        getMarkdownRewritePath("/docs/llm.txt", false, method),
      ).toBeUndefined();
      expect(
        getMarkdownRewritePath("/docs/llm.txt", true, method),
      ).toBeUndefined();
    }
    expect(getMarkdownRewritePath("/docs/llm.md", false)).toBe(
      "/llms.mdx/docs/llm",
    );
  });

  test("rewrites only GET and HEAD requests for source-backed Docs and Blog", () => {
    expect(getMarkdownRewritePath("/docs", true)).toBe("/llms.mdx/docs/");
    expect(getMarkdownRewritePath("/docs/getting-started.md", false)).toBe(
      "/llms.mdx/docs/getting-started",
    );
    expect(getMarkdownRewritePath("/docs/getting-started.mdx", false)).toBe(
      "/llms.mdx/docs/getting-started",
    );
    expect(getMarkdownRewritePath("/blog/seo-before-you-ship.md", false)).toBe(
      "/llms.mdx/blog/seo-before-you-ship",
    );
    expect(getMarkdownRewritePath("/blog/private-draft.md", false)).toBe(
      "/llms.mdx/blog/private-draft",
    );
    expect(getMarkdownRewritePath("/blog/private-draft", true)).toBe(
      "/llms.mdx/blog/private-draft",
    );
    expect(
      getMarkdownRewritePath("/blog/private-draft.mdx", false),
    ).toBeUndefined();
    expect(
      getMarkdownRewritePath("/blog/seo-before-you-ship", true, "HEAD"),
    ).toBe("/llms.mdx/blog/seo-before-you-ship");
    expect(getMarkdownRewritePath("/pricing", true)).toBeUndefined();
    expect(
      getMarkdownRewritePath("/docs/getting-started.md", false, "POST"),
    ).toBeUndefined();
  });

  test("builds source-equivalent Markdown and truthful response headers", async () => {
    expect(await getLLMText(publicDoc)).toBe(
      "# Configuration (/docs/getting-started/configuration)\n\nRun `./coremvp env sync`.",
    );

    const publicResponse = markdownResponse("public");
    expect(publicResponse.status).toBe(200);
    expect(publicResponse.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(publicResponse.headers.get("vary")).toBe("Accept");

    const gatedResponse = markdownResponse("private", true);
    expect(gatedResponse.headers.get("cache-control")).toBe(
      "private, no-store",
    );
    expect(gatedResponse.headers.get("vary")).toBe("Accept, Cookie");

    const denied = markdownAccessDeniedResponse();
    expect(denied.status).toBe(403);
    expect(await denied.text()).toBe("Access to this page requires authorization.");

    const missing = markdownNotFoundResponse();
    expect(missing.status).toBe(404);
    expect(await missing.text()).toContain(
      "https://github.com/coremvp/nextjs",
    );
  });

  test("selects public Changelog Markdown without rewriting mutations or unrelated paths", () => {
    expect(getMarkdownRewritePath("/changelog", true)).toBe(
      "/llms.mdx/changelog",
    );
    expect(getMarkdownRewritePath("/changelog.md", false)).toBe(
      "/llms.mdx/changelog",
    );
    expect(getMarkdownRewritePath("/changelog", true, "HEAD")).toBe(
      "/llms.mdx/changelog",
    );
    expect(getMarkdownRewritePath("/changelog", false)).toBeUndefined();
    expect(
      getMarkdownRewritePath("/changelog.md", true, "POST"),
    ).toBeUndefined();
    expect(
      getMarkdownRewritePath("/changelog/not-a-page.md", false),
    ).toBeUndefined();
  });
});

describe("machine-readable route handlers", () => {
  let getDocsMarkdown: typeof import("../app/llms.mdx/docs/[[...slug]]/route").GET;
  let headDocsMarkdown: typeof import("../app/llms.mdx/docs/[[...slug]]/route").HEAD;
  let getBlogMarkdown: typeof import("../app/llms.mdx/blog/[slug]/route").GET;
  let headBlogMarkdown: typeof import("../app/llms.mdx/blog/[slug]/route").HEAD;
  let getAgentGuide: typeof import("../app/docs/llm.txt/route").GET;
  let getChangelogMarkdown: typeof import("../app/llms.mdx/changelog/route").GET;
  let headChangelogMarkdown: typeof import("../app/llms.mdx/changelog/route").HEAD;

  beforeAll(async () => {
    ({ GET: getChangelogMarkdown, HEAD: headChangelogMarkdown } = await import(
      "../app/llms.mdx/changelog/route"
    ));
    ({ GET: getAgentGuide } = await import("../app/docs/llm.txt/route"));
    ({ GET: getDocsMarkdown, HEAD: headDocsMarkdown } = await import(
      "../app/llms.mdx/docs/[[...slug]]/route"
    ));
    ({ GET: getBlogMarkdown, HEAD: headBlogMarkdown } = await import(
      "../app/llms.mdx/blog/[slug]/route"
    ));
  });

  test("serves Changelog source and references as public Markdown with bodyless HEAD", async () => {
    const response = await getChangelogMarkdown();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(response.headers.get("vary")).toBe("Accept");
    const markdown = await response.text();
    expect(markdown).toContain(await changelogPage.data.getText());
    expect(markdown).toContain(changelogPage.data.pullRequest);
    expect(markdown).toContain(changelogPage.data.relatedPullRequests[0]);
    expect(markdown).toContain("updated 2026-10-02");
    expect(markdown).toContain("/changelog#account-update");
    const head = await headChangelogMarkdown();
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(await head.text()).toBe("");
  });

  test("selects the canonical agent page and serves its full source as plain text", async () => {
    gated = false;
    guideAvailable = true;
    const response = await getAgentGuide(
      new Request("https://example.com/docs/llm.txt"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate",
    );
    expect(await response.text()).toBe(await getLLMText(agentGuide));
  });

  test("preserves denied access and a real missing-source 404 for the guide", async () => {
    gated = true;
    hasPurchase = false;
    const request = new Request("https://example.com/docs/llm.txt");
    const denied = await getAgentGuide(request);
    expect(denied.status).toBe(403);
    expect(denied.headers.get("cache-control")).toBe("private, no-store");
    expect(denied.headers.get("vary")).toBe("Accept, Cookie");
    expect(await denied.text()).not.toMatch(/Agent guide|setup prerequisites/);

    guideAvailable = false;
    const missing = await getAgentGuide(request);
    expect(missing.status).toBe(404);
    expect(missing.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(await missing.text()).not.toMatch(/Agent guide|setup prerequisites/);
    guideAvailable = true;
  });

  test("serves public Docs and Blog Markdown from their source", async () => {
    gated = false;
    hasPurchase = false;

    const docs = await getDocsMarkdown(
      new Request("https://example.com/docs/configuration.md"),
      {
        params: Promise.resolve({ slug: ["getting-started", "configuration"] }),
      },
    );
    const blog = await getBlogMarkdown(
      new Request("https://example.com/blog/seo-before-you-ship.md"),
      { params: Promise.resolve({ slug: "seo-before-you-ship" }) },
    );

    expect(docs.status).toBe(200);
    expect(docs.headers.get("vary")).toBe("Accept");
    expect(await docs.text()).toContain("Run `./coremvp env sync`.");
    expect(blog.status).toBe(200);
    expect(blog.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(await blog.text()).toContain("Use one canonical owner.");
  });

  test("returns 404 for Blog Markdown whose source is not indexable", async () => {
    const hidden = await getBlogMarkdown(
      new Request("https://example.com/blog/private-draft.md"),
      { params: Promise.resolve({ slug: "private-draft" }) },
    );

    expect(hidden.status).toBe(404);
    expect(hidden.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(await hidden.text()).not.toContain("NON-INDEXABLE DRAFT BODY");

    const head = await headBlogMarkdown(
      new Request("https://example.com/blog/private-draft.md", {
        method: "HEAD",
      }),
      { params: Promise.resolve({ slug: "private-draft" }) },
    );
    expect(head.status).toBe(404);
    expect(await head.text()).toBe("");
  });

  test("denies anonymous gated Docs without leaking source and serves purchasers privately", async () => {
    gated = true;
    hasPurchase = false;

    const denied = await getDocsMarkdown(
      new Request("https://example.com/docs/premium.md"),
      {
        params: Promise.resolve({ slug: ["customization", "premium-example"] }),
      },
    );
    const denialBody = await denied.text();

    expect(denied.status).toBe(403);
    expect(denied.headers.get("cache-control")).toBe("private, no-store");
    expect(denied.headers.get("vary")).toBe("Accept, Cookie");
    expect(denialBody).not.toMatch(
      /Premium Example|PRIVATE IMPLEMENTATION BODY/,
    );

    hasPurchase = true;
    const purchased = await getDocsMarkdown(
      new Request("https://example.com/docs/premium.md"),
      {
        params: Promise.resolve({ slug: ["customization", "premium-example"] }),
      },
    );

    expect(purchased.status).toBe(200);
    expect(purchased.headers.get("cache-control")).toBe("private, no-store");
    expect(purchased.headers.get("vary")).toBe("Accept, Cookie");
    expect(await purchased.text()).toContain("PRIVATE IMPLEMENTATION BODY");
  });

  test("returns real machine 404s and bodyless HEAD responses", async () => {
    gated = false;
    const missing = await getDocsMarkdown(
      new Request("https://example.com/docs/missing.md"),
      {
        params: Promise.resolve({ slug: ["missing"] }),
      },
    );
    const head = await headDocsMarkdown(
      new Request("https://example.com/docs/configuration.md"),
      {
        params: Promise.resolve({ slug: ["getting-started", "configuration"] }),
      },
    );

    expect(missing.status).toBe(404);
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(await head.text()).toBe("");
  });
});

describe("controlled index:false Blog readers", () => {
  test("emits noindex metadata without canonical or social ownership", async () => {
    const { generateMetadata } = await import(
      "../app/(marketing)/blog/[slug]/page"
    );
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "private-draft" }),
    });

    expect(metadata).toEqual({
      title: "Private Draft",
      description: "A controlled non-indexable article.",
      robots: { index: false, follow: false },
      openGraph: null,
      twitter: null,
    });
    expect(metadata.alternates).toBeUndefined();
  });

  test("excludes the same page from the sitemap and Blog listing", async () => {
    const [{ default: sitemap }, { default: BlogIndexPage }] =
      await Promise.all([
        import("../app/sitemap"),
        import("../app/(marketing)/blog/page"),
      ]);

    const paths = sitemap().map((entry) => new URL(entry.url).pathname);
    expect(paths).toContain("/blog/seo-before-you-ship");
    expect(paths).not.toContain("/blog/private-draft");

    const html = renderToStaticMarkup(BlogIndexPage());
    expect(html).toContain("/blog/seo-before-you-ship");
    expect(html).not.toMatch(/private-draft|Private Draft/);
  });
});

describe("agent discovery and Ask AI removal", () => {
  test("discovers the dedicated docs agent guide on the selected origin", () => {
    const text = buildLlmsText("https://docs.example.test/ignored-path");
    const links = [...text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(
      (match) => match[1],
    );

    expect(links).toContain("https://docs.example.test/docs/llm.txt");
    expect(links).not.toContain("https://nextjs.coremvp.com/docs/llm.txt");
  });

  test("keeps llms.txt small, public, and demo-specific", () => {
    const text = buildLlmsText("https://nextjs.coremvp.com");
    const links = [...text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(
      (match) => match[1],
    );

    expect(text.match(/^# /gm)).toHaveLength(1);
    expect(links).toContain("https://github.com/coremvp/nextjs");
    expect(links).toContain(
      "https://nextjs.coremvp.com/docs/reference/api-routes",
    );
    expect(links.some((link) => link.includes("premium-example"))).toBe(false);
    expect(
      links.some((link) => new URL(link).pathname.startsWith("/api/")),
    ).toBe(false);
    expect(text).not.toContain("llms-full.txt");
  });

  test("has no Ask AI source, route, dependency, env, or customer Docs claim", async () => {
    const customerDocPaths = await Array.fromAsync(
      new Bun.Glob("src/content/docs/**/*.mdx").scan("."),
    );
    const files = await Promise.all(
      [
        "package.json",
        ".env.example",
        "src/api/app.ts",
        "src/app/docs/layout.tsx",
        "src/app/docs/[[...slug]]/page.tsx",
        "scripts/deploy/env-list.sh",
        "scripts/deploy/hosted-smoke.sh",
        ...customerDocPaths,
      ].map((path) => readFile(path, "utf8")),
    );
    const source = files.join("\n");

    expect(source).not.toMatch(
      /Ask AI|GOOGLE_API_KEY|@ai-sdk|\/api\/chat|\bchat\b/i,
    );
    expect(source).toContain(".md`");
  });

  test("customer Docs teach the implemented content-gating configuration", async () => {
    const [documentation, gating] = await Promise.all([
      readFile("src/content/docs/features/documentation.mdx", "utf8"),
      readFile("src/content/docs/customization/gating.mdx", "utf8"),
    ]);

    expect(documentation).not.toContain("gatedFolders");
    expect(documentation).toContain("gated: true");
    expect(documentation).toContain("`gatedPaths`");
    expect(gating).toContain("const gatedPaths = [");
    expect(gating).toContain("gated: true");
  });

  test("Copy Markdown always rechecks the server and is hidden behind the paywall", async () => {
    const [copyButton, docsPage] = await Promise.all([
      readFile("src/components/docs/page-actions.tsx", "utf8"),
      readFile("src/app/docs/[[...slug]]/page.tsx", "utf8"),
    ]);

    expect(copyButton).not.toMatch(/new Map|cache\.get|cache\.set/);
    expect(copyButton).toContain("fetch(markdownUrl)");
    expect(docsPage).toMatch(
      /showPaywall \? null : \(\s*<MarkdownCopyButton markdownUrl=\{markdownUrl\}/,
    );
  });
});
