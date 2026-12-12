import {
  Activity, Box, Boxes, GitCompareArrows, Hand, Layers3, LayoutDashboard,
  ListChecks, Radio, Recycle, ShieldAlert, Stamp,
} from "lucide-react";

export const workspaces = [
  { id: "overview", title: "Overview", icon: LayoutDashboard, purpose: "Review project goals, the package brief, and recent changes." },
  { id: "anatomy", title: "Anatomy", icon: Boxes, purpose: "Inspect and revise the physical packaging assembly in a shared digital twin." },
  { id: "structure", title: "Structure", icon: Box, purpose: "Inspect the components that make up the packaging assembly." },
  { id: "materials", title: "Materials", icon: Layers3, purpose: "Review the materials assigned to packaging components." },
  { id: "requirements", title: "Requirements", icon: ListChecks, purpose: "Define the requirements and constraints the package must meet." },
  { id: "lifecycle", title: "Lifecycle", icon: Recycle, purpose: "Track the package from material sourcing to end of life." },
  { id: "risk-analysis", title: "Risk Analysis", icon: ShieldAlert, purpose: "Identify packaging risks and track their severity." },
  { id: "simulation", title: "Simulation", icon: Activity, purpose: "Review the simulation evidence linked to this project revision." },
  { id: "sensors", title: "Sensors", icon: Radio, purpose: "Plan where to monitor conditions across the package." },
  { id: "experience", title: "Experience", icon: Hand, purpose: "Document handling and unboxing across the package journey." },
  { id: "alternatives", title: "Alternatives", icon: GitCompareArrows, purpose: "Compare design alternatives and record adaptations." },
  { id: "validation", title: "Validation", icon: Stamp, purpose: "Trace test evidence back to project requirements and revisions." },
] as const;

export type Workspace = (typeof workspaces)[number];
export type WorkspaceId = Workspace["id"];

export function findWorkspace(id?: string): Workspace | undefined {
  return workspaces.find((workspace) => workspace.id === id);
}

export function projectPath(projectId: string, workspace: WorkspaceId = "overview") {
  return "/projects/" + encodeURIComponent(projectId) + "/" + workspace;
}
