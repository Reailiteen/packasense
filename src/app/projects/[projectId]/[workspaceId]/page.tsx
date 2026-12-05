import { notFound } from "next/navigation";
import { ProjectWorkspace } from "@/components/workspaces/project-workspace";
import { findWorkspace } from "@/lib/workspaces";

export default async function ProjectWorkspacePage({
  params,
}: {
  params: Promise<{ projectId: string; workspaceId: string }>;
}) {
  const { projectId, workspaceId } = await params;
  const workspace = findWorkspace(workspaceId);
  if (!workspace) notFound();
  return <ProjectWorkspace projectId={projectId} workspaceId={workspace.id} />;
}
