import { compareTwinSnapshots, resolveTwinSnapshot } from "@/lib/digital-twin";
import { validationDisplayStatus } from "@/lib/validation-status";
import { resolveRevision, type Project, type Revision } from "@/lib/project";
import { projectPath, type WorkspaceId } from "@/lib/workspaces";

export type DecisionBrief = {
  goal: string;
  decision: string;
  action: string;
  href: string;
  evidence: string;
};

export function buildDecisionBrief(project: Project, revisionId?: Revision["id"]): DecisionBrief {
  const revision = resolveRevision(project, revisionId);
  const snapshot = resolveTwinSnapshot(project, revision.id);
  const isBottleCase = snapshot.components.filter((item) => item.geometry.kind === "bottle").length === 6 && snapshot.components.some((item) => item.geometry.kind === "divider-grid");
  const goal = isBottleCase ? "Make the bottles easier to remove while keeping them separated in transit." : project.objectives[0]?.name || project.description || project.product.name;
  const decision = isBottleCase ? "Can the divider improve access without compromising bottle separation?" : project.requirements[0]?.name || project.description || "What should the team verify before approving this design?";
  const link = (workspace: WorkspaceId, componentId?: string, baseId?: string, checkId?: string) => {
    const params = new URLSearchParams({ revision: revision.id });
    if (componentId && snapshot.components.some((item) => item.id === componentId)) params.set("component", componentId);
    if (baseId) params.set("base", baseId);
    return `${projectPath(project.id, workspace)}?${params}${checkId ? `#${encodeURIComponent(checkId)}` : ""}`;
  };
  const checks = project.validation.filter((item) => item.revisionId === revision.id && item.check);
  const review = checks.find((item) => {
    return ["did-not-meet", "inconclusive", "retest-required"].includes(validationDisplayStatus(project, item));
  });
  if (review) return { goal, decision, action: `Review ${review.name}`, href: link("validation", review.check?.componentId, undefined, review.id), evidence: `${revision.label} · ${review.source} check · ${validationDisplayStatus(project, review).replaceAll("-", " ")}` };

  const index = project.revisions.findIndex((item) => item.id === revision.id);
  const parent = project.revisions.find((item) => item.id === snapshot.basedOnRevisionId && item.id !== revision.id) ?? (index > 0 ? project.revisions[index - 1] : undefined);
  if (parent) {
    const changes = compareTwinSnapshots(resolveTwinSnapshot(project, parent.id), snapshot);
    if (changes.length) return { goal, decision, action: `Review changes from ${parent.label}`, href: link("alternatives", changes[0].componentId, parent.id), evidence: `${revision.label} · saved design comparison` };
  }
  const planned = project.validation.find((item) => item.revisionId === revision.id && (item.check ? !item.check.results.length : item.status === "planned"));
  if (planned) return { goal, decision, action: `Run ${planned.name}`, href: link("validation", planned.check?.componentId, undefined, planned.id), evidence: `${revision.label} · ${planned.source} · planned check` };
  const priorities = { critical: 5, high: 4, medium: 3, low: 2, info: 1 };
  const finding = snapshot.findings.slice().sort((a, b) => priorities[b.severity] - priorities[a.severity])[0];
  if (finding) return { goal, decision, action: `Inspect ${finding.title}`, href: link("anatomy", finding.componentIds[0]), evidence: `${revision.label} · ${finding.origin.replaceAll("-", " ")} · ${finding.status.replaceAll("-", " ")}` };
  return { goal, decision, action: "Open Anatomy", href: link("anatomy"), evidence: `${revision.label} · project brief` };
}
