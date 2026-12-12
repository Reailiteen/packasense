import { notFound } from "next/navigation";
import { ProjectWorkspace } from "@/components/workspaces/project-workspace";
import { findWorkspace } from "@/lib/workspaces";

export default async function ProjectWorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string; workspaceId: string }>;
  searchParams: Promise<{ revision?: string | string[]; component?: string | string[]; base?: string | string[] }>;
}) {
  const { projectId, workspaceId } = await params;
  const query = await searchParams;
  const workspace = findWorkspace(workspaceId);
  if (!workspace) notFound();
  return <ProjectWorkspace projectId={projectId} workspaceId={workspace.id} query={{ revision: typeof query.revision === "string" ? query.revision : undefined, component: typeof query.component === "string" ? query.component : undefined, base: typeof query.base === "string" ? query.base : undefined }} />;
}
