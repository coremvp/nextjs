import { PreviewProjectDetail } from "@/components/projects/preview-projects";

export default async function ProjectPreviewPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <PreviewProjectDetail projectId={projectId} />;
}
