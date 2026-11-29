import { LiveProjectDetail } from "@/components/projects/live-projects";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <LiveProjectDetail projectId={projectId} />;
}
