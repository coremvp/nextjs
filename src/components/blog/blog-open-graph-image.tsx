import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import {
  getBlogBackground,
  getBlogOpenGraphComposition,
} from "@/components/blog/open-graph/registry";

export const blogSocialImageSize = {
  width: 1200,
  height: 630,
};

export const blogSocialImageContentType = "image/png";

const isCloudflareWorker = () =>
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

async function readWorkerAsset(path: string) {
  const assets = getCloudflareContext().env.ASSETS;
  if (!assets) throw new Error("Missing ASSETS binding for social images.");
  const response = await assets.fetch(new URL(path, "https://assets.invalid"));
  if (!response.ok) throw new Error(`Unable to load social image asset: ${path}`);
  return Buffer.from(await response.arrayBuffer());
}

// Cache the loaded bytes, not the promise: on Workers a promise is tied to the request that created it.
let geistFont: Buffer | undefined;

async function getGeistFont() {
  geistFont ??= isCloudflareWorker()
    ? await readWorkerAsset("/fonts/Geist-SemiBold.ttf")
    : await readFile(join(process.cwd(), "public/fonts/Geist-SemiBold.ttf"));
  return geistFont;
}

export async function createBlogSocialImage(title: string, slug?: string) {
  const [geist, background] = await Promise.all([
    getGeistFont(),
    isCloudflareWorker()
      ? readWorkerAsset(getBlogBackground(slug))
      : readFile(join(process.cwd(), "public", getBlogBackground(slug))),
  ]);

  return new ImageResponse(
    getBlogOpenGraphComposition(
      slug,
      title,
      `data:image/jpeg;base64,${background.toString("base64")}`,
    ),
    {
      ...blogSocialImageSize,
      fonts: [
        {
          name: "Geist",
          data: geist,
          style: "normal",
          weight: 600,
        },
      ],
    },
  );
}
