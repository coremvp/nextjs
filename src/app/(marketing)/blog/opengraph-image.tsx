import {
  blogSocialImageContentType,
  blogSocialImageSize,
  createBlogSocialImage,
} from "@/components/blog/blog-open-graph-image";

export const alt = "CoreMVP Blog";
export const size = blogSocialImageSize;
export const contentType = blogSocialImageContentType;

export default function OpenGraphImage() {
  return createBlogSocialImage("Blog");
}
