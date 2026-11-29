const PUBLIC_LINKS = [
  ["Template demo", "/"],
  ["Documentation", "/docs"],
  ["Blog", "/blog"],
  ["Changelog", "/changelog"],
  ["Pricing demos", "/pricing"],
  ["Next.js template source", "https://github.com/coremvp/nextjs"],
  ["API route reference", "/docs/reference/api-routes"],
  ["Sitemap", "/sitemap.xml"],
] as const;

export function buildLlmsText(baseUrl: string) {
  const origin = new URL(baseUrl).origin;
  const docsAgentUrl = new URL("/docs/llm.txt", origin).toString();
  const links = PUBLIC_LINKS.map(([label, path]) => {
    const url = path.startsWith("http")
      ? path
      : new URL(path, origin).toString();
    return `- [${label}](${url})`;
  }).join("\n");

  return `# CoreMVP Next.js template demo

This domain is the live demo of the CoreMVP Next.js template. It runs as one Next.js application, with embedded Hono owning same-origin \`/api/*\` routes.

Use the Documentation for implementation and customer-operation details. Use the Blog for template-specific articles. The template is free and open source under Apache-2.0; its source is at https://github.com/coremvp/nextjs.

## Read the docs

- [Guide for coding agents](${docsAgentUrl}): Read this complete guide first. It explains how to choose the user's setup path, follow the docs, reuse configured values, and check the next action.

For individual docs pages, append \`.md\` to the URL path before any fragment, or request the page with \`Accept: text/markdown\`. Fetch the pages needed for the task as you follow their links.

## Public resources

${links}
`;
}
