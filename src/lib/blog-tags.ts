const BLOG_TAG_LABELS = {
  product: "Product",
  engineering: "Engineering",
  deployment: "Deployment",
  writing: "Writing",
} as const;

export function formatBlogTag(tag: string) {
  const normalizedTag = tag.toLowerCase();
  const label = BLOG_TAG_LABELS[normalizedTag as keyof typeof BLOG_TAG_LABELS];

  if (label) return label;

  return normalizedTag
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
