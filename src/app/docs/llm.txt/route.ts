import { GET as getDocsMarkdown } from "@/app/llms.mdx/docs/[[...slug]]/route";

export async function GET(request: Request) {
  const response = await getDocsMarkdown(request, {
    params: Promise.resolve({ slug: ["llm"] }),
  });
  response.headers.set("Content-Type", "text/plain; charset=utf-8");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
