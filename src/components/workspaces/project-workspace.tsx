"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, CircleDot, FileText, Leaf, PackageCheck, ShieldCheck, Target } from "lucide-react";
import { toast } from "sonner";
import { EngineeringWorkspaceLayout } from "@/components/workspaces/engineering-workspace-layout";
import { AnatomyStudio } from "@/components/anatomy/anatomy-studio";
import { StatusBadge } from "@/components/projects/status-badge";
import type {
  Component, LifecycleRecord, MaterialAssignment, Objective, Project, Risk, Simulation,
} from "@/lib/project";
import { latestRevision, resolveRevision } from "@/lib/project";
import { resolveProjectAtTwinRevision } from "@/lib/digital-twin";
import { findWorkspace, projectPath, type WorkspaceId } from "@/lib/workspaces";
import { useProjectStore } from "@/lib/store";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { ChevronDown, Plus, Eye, Box } from "lucide-react";
import { AlternativesRecords, EmptyRecordState, EvidenceBadge } from "@/components/workspaces/engineering-records";
import { ValidationWorkspace } from "@/components/workspaces/validation-workspace";
import { RevisionComparison } from "@/components/workspaces/revision-comparison";
import { buildDecisionBrief } from "@/lib/decision-brief";

function EmptyWorkspace({ name, detail }: { name: string; detail: string }) {
  return <EmptyRecordState name={"No " + name.toLowerCase() + " recorded"} detail={detail} />;
}

function ProjectOverview({ project, objectives, revisionId }: { project: Project; objectives: Objective[]; revisionId: Project["revisions"][number]["id"] }) {
  const brief = buildDecisionBrief(project, revisionId);
  return (
    <div className="workspace-content-column">
      <section className="panel decision-brief" aria-label="Decision brief">
        <div><p className="eyebrow">Goal</p><p>{brief.goal}</p></div>
        <div><p className="eyebrow">Open decision</p><p>{brief.decision}</p></div>
        <div><p className="eyebrow">Next action</p><Link className="tool-btn" href={brief.href}>{brief.action}</Link><p className="subtle-copy">Evidence: {brief.evidence}</p></div>
      </section>
      <section className="panel overview-preview-panel">
        <div className="preview-frame">
          <Image className="preview-large" src={project.preview.src} alt={project.preview.alt} width={1152} height={768} sizes="(max-width: 760px) 94vw, 67vw" style={{ objectPosition: project.preview.position }} priority />
        </div>
        <div className="panel-body overview-project-copy">
          <div>
            <p className="eyebrow" style={{ marginBottom: 5 }}>Package brief</p>
            <h2 className="panel-heading">{project.product.name}</h2>
            <p className="page-description" style={{ marginTop: 7 }}>{project.description}</p>
            <div className="template-tags" style={{ margin: "10px 0 0" }}>{project.tags.map((tag) => <span className="badge" key={tag}>{tag}</span>)}</div>
          </div>
          <div className="objective-summary">
            <span className="objective-count">{objectives.length.toString().padStart(2, "0")}</span>
            <span className="subtle-copy">design<br />objectives</span>
          </div>
        </div>
      </section>
      <section className="panel">
        <div className="panel-header">
          <div><h2 className="panel-heading">Design objectives</h2><span className="panel-subheading">Direction for material and protection choices</span></div>
          <span className="badge">{objectives.length} objectives</span>
        </div>
        <div className="panel-body objectives-list">
          {objectives.length ? objectives.map((objective) => (
            <div className="objective-row" key={objective.id}>
              <Target size={14} className="objective-icon" />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="objective-name">{objective.name}</div>
                <div className="objective-detail">{objective.note}</div>
              </div>
              <EvidenceBadge source={objective.source} status={objective.status} />
            </div>
          )) : (
            <p className="subtle-copy">Set design priorities that guide this project&apos;s packaging choices.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function ProjectInspector({ project }: { project: Project }) {
  const currentRevision = useProjectStore((state) => state.preferences.revisionSelections[project.id]);
  const selectRevision = useProjectStore((state) => state.selectRevision);
  return (
    <div className="inspector-content">
      <section className="inspector-section">
        <p className="eyebrow">Revision history</p>
        <div className="revision-list">
          {project.revisions.slice().reverse().map((revision) => (
            <button
              className={"revision-row" + ((currentRevision ?? latestRevision(project).id) === revision.id ? " revision-row-active" : "")}
              type="button"
              key={revision.id}
              aria-pressed={(currentRevision ?? latestRevision(project).id) === revision.id}
              onClick={() => selectRevision(project.id, revision)}
            >
              <span className="revision-dot" />
              <span className="revision-copy"><strong>{revision.label}</strong><span>{revision.note}</span></span>
              {(currentRevision ?? latestRevision(project).id) === revision.id && <Check size={13} className="revision-check" />}
            </button>
          ))}
        </div>
      </section>
      <section className="inspector-section">
        <p className="eyebrow">Packaging profile</p>
        <Detail name="Category" value={project.category || "Unspecified"} />
        <Detail name="Classification" value={project.classification || "Unspecified"} />
        <Detail name="Current product" value={project.product.name} />
        <Detail name="Product status" value={<StatusBadge status={project.status} />} />
      </section>
      <section className="inspector-section">
        <p className="eyebrow">Engineering records</p>
        <div className="inspector-count-grid">
          <CountItem title="Components" count={project.components.length} />
          <CountItem title="Materials" count={project.materialAssignments.length} />
          <CountItem title="Requirements" count={project.requirements.length} />
          <CountItem title="Simulations" count={project.simulations.length} />
        </div>
      </section>
    </div>
  );
}

function CountItem({ title, count }: { title: string; count: number }) {
  return <div className="inspector-count"><strong>{String(count).padStart(2, "0")}</strong><span>{title}</span></div>;
}

function Detail({ name, value }: { name: string; value: ReactNode }) {
  return <div className="detail-row"><span>{name}</span><span>{value}</span></div>;
}

function StructureOutliner({ project }: { project: Project }) {
  const roots = project.components.filter((component) => !component.parentId);
  const nestedComponents = (parent: Component) => project.components.filter((component) => component.parentId === parent.id);
  return (
    <section className="panel outliner-panel">
      <div className="panel-header"><h2 className="panel-heading">Package structure</h2><Link className="tool-btn" href={projectPath(project.id, "anatomy")}><Box size={12} /> Open in Anatomy</Link></div>
      <div className="panel-body">
        <div className="outliner-product"><PackageCheck size={14} /> {project.product.name}</div>
        {roots.length ? roots.map((component) => <OutlinerComponent key={component.id} component={component} nestedComponents={nestedComponents(component)} />) : <p className="subtle-copy">Add the first component to begin your package structure.</p>}
      </div>
    </section>
  );
}

function OutlinerComponent({ component, nestedComponents }: { component: Component; nestedComponents: Component[] }) {
  return (
    <div className="outliner-branch">
      <div className="outliner-component"><span className="outliner-tree-mark">└</span><Box size={13} /><span className="outliner-component-name">{component.name}</span>{component.source === "demonstration" && <span className="outliner-demo">D</span>}</div>
      {nestedComponents.map((child) => <div className="outliner-component outliner-child" key={child.id}><span className="outliner-tree-mark">└</span><Box size={12} /><span className="outliner-component-name">{child.name}</span>{child.id.endsWith(":divider-grid") && <span className="outliner-demo">D</span>}</div>)}
    </div>
  );
}

function DataTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <section className="panel workspace-record-panel">
      <div className="table-wrap"><table className="data-table">
        <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table></div>
    </section>
  );
}

function ComponentsTable({ project }: { project: Project }) {
  return (
    <>
      {project.components.length
        ? <DataTable headers={["Component", "Role", "Parent", "Evidence"]}>
          {project.components.map((component) => (
            <tr key={component.id}><td><strong>{component.name}</strong></td><td><span className="badge">{component.role}</span></td><td>{project.components.find((item) => item.id === component.parentId)?.name ?? project.product.name}</td><td><EvidenceBadge source={component.source} status={component.status} /></td></tr>
          ))}
        </DataTable>
        : <EmptyWorkspace name="Components" detail="Choose the structures that protect and present your product." />}
    </>
  );
}

function RequirementsWorkspace({ project }: { project: Project }) {
  return project.requirements.length
    ? <section className="panel"><div className="panel-header"><h2 className="panel-heading">Project requirements</h2><span className="badge">{project.requirements.length} requirements</span></div><div className="panel-body record-list">{project.requirements.map((requirement) => <div className="record-row" key={requirement.id}><ListCheckIcon /><div className="record-primary"><div className="record-name">{requirement.name}</div><div className="record-detail">{requirement.note}</div></div><EvidenceBadge source={requirement.source} status={requirement.status} /></div>)}</div></section>
    : <EmptyWorkspace name="Requirements" detail="Define measurable packaging requirements and constraints for this product." />;
}

function ListCheckIcon() {
  return <Check size={14} style={{ flex: "0 0 14px", marginTop: 2, color: "var(--mint)" }} />;
}

function LifecycleWorkspace({ records }: { records: LifecycleRecord[] }) {
  const stages = ["sourcing", "manufacture", "distribution", "use", "end-of-life"] as const;
  if (!records.length) return <EmptyWorkspace name="Lifecycle records" detail="Add sourcing, production, distribution, and end-of-life considerations to map this pack&apos;s material journey." />;
  return (
    <section className="panel"><div className="panel-header"><h2 className="panel-heading">Material life cycle</h2><span className="badge">{records.length} records</span></div><div className="panel-body lifecycle-list">{stages.map((stage) => { const stageItems = records.filter((record) => record.stage === stage); return <div className="lifecycle-stage" key={stage}><span className="lifecycle-marker"><Leaf size={12} /></span><div className="lifecycle-stage-copy"><h3>{stage.replaceAll("-", " ")}</h3>{stageItems.length ? stageItems.map((record) => <p key={record.id}>{record.name} <span>· {record.note}</span></p>) : <span className="subtle-copy">No records for this stage.</span>}</div></div>; })}</div></section>
  );
}

function RiskWorkspace({ records }: { records: Risk[] }) {
  return records.length
    ? <section className="panel"><div className="panel-header"><h2 className="panel-heading">Packaging risks</h2><span className="badge">{records.length} identified</span></div><div className="panel-body record-list">{records.map((risk) => <div className="record-row" key={risk.id}><ShieldCheck size={15} className="record-leading-icon" /><div className="record-primary"><div className="record-name">{risk.name}</div><div className="record-detail">{risk.note}</div></div><span className={"risk-severity risk-severity-" + risk.severity}>{risk.severity}</span></div>)}</div></section>
    : <EmptyWorkspace name="Risks" detail="Use the risk register to identify potential handling, storage, and end-of-life issues." />;
}

const methodLabels: Record<Simulation["method"], string> = {
  drop: "Drop test",
  compression: "Compression",
  vibration: "Vibration",
  thermal: "Thermal",
};

function SimulationWorkspace({ project, simulations }: { project: Project; simulations: Simulation[] }) {
  const current = useProjectStore((state) => state.preferences.revisionSelections[project.id]);
  const selectedRevision = resolveRevision(project, current);
  return (
    <section className="panel">
      <div className="panel-header"><div><h2 className="panel-heading">Simulation evidence</h2><span className="panel-subheading">Results linked to the selected project revision.</span></div><span className="badge">{selectedRevision.label}</span></div>
      {simulations.filter((record) => record.revisionId === selectedRevision.id).length
        ? <div className="panel-body record-list">{simulations.filter((record) => record.revisionId === selectedRevision.id).map((record) => (
          <div className="record-row" key={record.id}>
            <div className="simulation-icon"><PackageCheck size={15} /></div>
            <div className="record-primary">
              <div className="record-name">{record.name}</div><div className="record-detail">{methodLabels[record.method]} · {record.componentIds.map((id) => project.components.find((component) => component.id === id)?.name).filter(Boolean).join(", ")}</div>
              <div className="simulation-note">{record.note}</div>
            </div>
            <EvidenceBadge source={record.source} status={record.status} />
          </div>
        ))}</div>
        : <EmptyWorkspace name={"simulations for " + selectedRevision.label} detail="Simulation evidence will appear here when the project has recorded and reviewed test results." />}
    </section>
  );
}

function MaterialLinks({ project, records }: { project: Project; records: MaterialAssignment[] }) {
  return records.length
    ? <DataTable headers={["Material", "Component", "Family", "Evidence"]}>
      {records.map((record) => <tr key={record.id}><td><strong>{record.name}</strong><div className="table-caption">{record.specification}</div></td><td>{project.components.find((item) => item.id === record.componentId)?.name ?? "Package"}</td><td>{record.family}</td><td><EvidenceBadge source={record.source} status={record.status} /></td></tr>)}
    </DataTable>
    : <EmptyWorkspace name="Materials" detail="Specify a material for each component to build the packaging material library." />;
}

function ContextInspector({ project, workspaceId }: { project: Project; workspaceId: WorkspaceId }) {
  return (
    <div className="inspector-content">
      <section className="inspector-section">
        <p className="eyebrow">In this workspace</p>
        <div className="subtle-copy">{findWorkspace(workspaceId)?.purpose}</div>
      </section>
      <section className="inspector-section">
        <p className="eyebrow">Project references</p>
        <Detail name="Product" value={project.product.name} />
        <Detail name="Category" value={project.category || "Unspecified"} />
        <Detail name="Revision" value={latestRevision(project).label} />
        <Detail name="Components" value={project.components.length.toString()} />
      </section>
      <section className="inspector-section">
        <p className="eyebrow">Project details</p>
        <div className="subtle-copy">{project.description || "Add a product description to this project brief."}</div>
        <Link className="tool-btn" href={projectPath(project.id)} style={{ marginTop: 11 }}><FileText size={13} /> Review project overview</Link>
      </section>
    </div>
  );
}

function WorkspaceToolbar({ project, workspaceId }: { project: Project; workspaceId: WorkspaceId }) {
  const workspace = findWorkspace(workspaceId);
  const Icon = workspace?.icon ?? CircleDot;
  return (
    <span className="workspace-toolbar-context">
      <Icon size={13} /> <span>{project.product.name}</span>
    </span>
  );
}

function workspaceRecords(project: Project, workspaceId: WorkspaceId) {
  switch (workspaceId) {
    case "structure": return { outliner: <StructureOutliner project={project} />, main: <ComponentsTable project={project} /> };
    case "materials": return { main: <MaterialLinks project={project} records={project.materialAssignments} /> };
    case "requirements": return { main: <RequirementsWorkspace project={project} /> };
    case "lifecycle": return { main: <LifecycleWorkspace records={project.lifecycle} /> };
    case "risk-analysis": return { main: <RiskWorkspace records={project.risks} /> };
    case "simulation": return { main: <SimulationWorkspace project={project} simulations={project.simulations} /> };
    case "sensors": return { main: <EmptyWorkspace name="sensor placements" detail="Sensor and measurement records appear here when instrumentation is planned for this package." /> };
    case "experience": return { main: <EmptyWorkspace name="experience maps" detail="Capture how people handle, open, and reuse or discard this package." /> };
    case "alternatives": return { main: <AlternativesRecords project={project} /> };
    case "validation": return { main: <ValidationWorkspace project={project} /> };
    case "overview": return { main: null };
    default: return { main: <EmptyWorkspace name="workspace records" detail="This project workspace is ready for packaging records." /> };
  }
}

export function ProjectWorkspace({ projectId, workspaceId, query = {} }: { projectId: string; workspaceId: WorkspaceId; query?: { revision?: string; component?: string; base?: string } }) {
  const project = useProjectStore((state) => state.projects.find((item) => item.id === projectId));
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const revisions = useProjectStore((state) => state.preferences.revisionSelections);
  useEffect(() => {
    if (!query.revision) return;
    const state = useProjectStore.getState();
    const current = state.projects.find((item) => item.id === projectId);
    const revision = current?.revisions.find((item) => item.id === query.revision);
    if (revision && state.preferences.revisionSelections[projectId] !== revision.id) state.selectRevision(projectId, revision);
  }, [projectId, query.revision]);

  if (!project) {
    return (
      <div className="page-not-found">
        <p className="eyebrow"><span className="eyebrow-dot" /> Local project unavailable</p>
        <h1 className="page-title">This project is no longer in your collection.</h1>
        <p className="page-description">It may have been deleted, or this browser has a different local project collection.</p>
        <Link href="/projects" className="primary-btn" style={{ marginTop: 16 }}>Return to projects</Link>
      </div>
    );
  }

  const workspace = findWorkspace(workspaceId);
  if (!workspace) return null;
  const resolvedRevision = resolveRevision(project, revisions[project.id]);
  if (workspaceId === "anatomy") return <AnatomyStudio key={`${project.id}@${resolvedRevision.id}@${query.component ?? ""}`} projectId={project.id} initialComponentId={query.component} />;
  const resolvedProject = workspaceId === "structure" || workspaceId === "materials"
    ? resolveProjectAtTwinRevision(project, resolvedRevision.id)
    : project;
  const parts = workspaceId === "validation" ? { main: <ValidationWorkspace key={`${project.id}@${resolvedRevision.id}@${query.component ?? ""}`} project={project} revisionId={resolvedRevision.id} componentId={query.component} /> } : workspaceId === "alternatives" ? { main: <RevisionComparison key={`${project.id}@${resolvedRevision.id}@${query.base ?? ""}@${query.component ?? ""}`} project={project} revisionId={resolvedRevision.id} baseId={query.base} componentId={query.component} /> } : workspaceRecords(resolvedProject, workspaceId);
  const overviewObjectives = project.objectives;

  if (workspaceId === "overview") {
    const toolbar = (
      <DropdownMenu open={revisionsOpen} onOpenChange={setRevisionsOpen}>
        <DropdownMenuTrigger asChild><button className="tool-btn"><Plus size={14} /> New revision <ChevronDown size={12} /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => {
            const revision = useProjectStore.getState().createRevision(project.id);
            if (revision) toast.success("Revision " + revision.label + " created.");
          }}><Plus size={13} /> Create revision</DropdownMenuItem>
          <DropdownMenuSeparator />
          {project.revisions.slice().reverse().map((revision) => (
            <DropdownMenuItem key={revision.id} onSelect={() => {
              useProjectStore.getState().selectRevision(project.id, revision);
              toast.success("Revision " + revision.label + " selected.");
            }}><Check size={13} /> Select {revision.label}</DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );

    return (
      <EngineeringWorkspaceLayout
        project={project}
        workspace={workspace}
        toolbar={toolbar}
        inspector={<ProjectInspector project={project} />}
      >
        <ProjectOverview project={project} objectives={overviewObjectives} revisionId={resolvedRevision.id} />
      </EngineeringWorkspaceLayout>
    );
  }

  return (
    <EngineeringWorkspaceLayout
      project={project}
      workspace={workspace}
      toolbar={<WorkspaceToolbar project={project} workspaceId={workspaceId} />}
      outliner={parts.outliner}
      inspector={<ContextInspector project={project} workspaceId={workspaceId} />}
      bottomPanel={workspaceId === "simulation" && project.simulations.length > 0 ? <SimulationSummary project={project} revisionName={resolvedRevision.label} /> : undefined}
    >
      {parts.main}
    </EngineeringWorkspaceLayout>
  );
}

function SimulationSummary({ project, revisionName }: { project: Project; revisionName: string }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div><h2 className="panel-heading">Selected revision</h2><span className="panel-subheading">Simulation evidence context</span></div>
        <span className="badge">{revisionName}</span>
      </div>
      <div className="panel-body subtle-copy">{project.simulations.length} demonstration record(s) are scoped to this project&apos;s own component and revision IDs.</div>
    </section>
  );
}

export function ProjectLibraryContent() {
  const projects = useProjectStore((state) => state.projects).filter((project) => project.status !== "archived");
  const assignments = useMemo(() => projects.flatMap((project) => project.materialAssignments.map((assignment) => ({ project, assignment }))), [projects]);
  const [query, setQuery] = useState("");
  const filtered = assignments.filter(({ project, assignment }) => [assignment.name, assignment.family, assignment.specification, project.name].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const familyCount = new Set(assignments.map(({ assignment }) => assignment.family)).size;

  return (
    <div className="page-content">
      <header className="page-heading">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> Project library</p><h1 className="page-title">Materials</h1><p className="page-description">Search the material assignments linked to your packaging projects.</p></div>
        <span className="badge">{assignments.length} assignments</span>
      </header>
      <div className="stat-grid" style={{ marginTop: 0 }}>
        <div className="stat-card"><div className="stat-value">{assignments.length}</div><div className="stat-label">Material assignments</div></div>
        <div className="stat-card"><div className="stat-value">{familyCount}</div><div className="stat-label">Material families</div></div>
        <div className="stat-card"><div className="stat-value">{projects.length}</div><div className="stat-label">Active projects</div></div>
        <div className="stat-card"><div className="stat-value">{assignments.filter(({ assignment }) => assignment.source === "demonstration").length}</div><div className="stat-label">Demonstration records</div></div>
      </div>
      <label className="search-wrap" style={{ margin: "0 0 15px", width: "100%", maxWidth: 350 }}>
        <Eye size={14} /><input className="search-input" aria-label="Search materials and project assignments" placeholder="Search materials and projects" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {filtered.length ? (
        <section className="material-catalog" aria-label="Material assignments">
          {filtered.map(({ project, assignment }) => (
            <article className="material-catalog-row" key={assignment.id}>
              <span className="material-swatch" />
              <div className="material-catalog-body"><h2>{assignment.name}</h2><p>{assignment.family} · {assignment.specification}</p><span>{assignment.note}</span></div>
              <div className="material-catalog-project"><span>{project.name}</span><EvidenceBadge source={assignment.source} status={assignment.status} /><Link href={projectPath(project.id, "materials")} className="back-link">Project materials <ArrowIcon /></Link></div>
            </article>
          ))}
        </section>
      ) : (
        <EmptyWorkspace name={query ? "matching material assignments" : "material assignments"} detail={query ? "Try another material, family, specification, or project name." : "Create or open a project and record material assignments to build a searchable reference library."} />
      )}
    </div>
  );
}

function ArrowIcon() {
  return <Plus size={12} style={{ transform: "rotate(45deg)" }} />;
}
