"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, PanelLeft, Settings2 } from "lucide-react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { StatusBadge } from "@/components/projects/status-badge";
import type { Project } from "@/lib/project";
import { latestRevision } from "@/lib/project";
import type { Workspace } from "@/lib/workspaces";
import { useProjectStore } from "@/lib/store";

export type EngineeringWorkspaceLayoutProps = {
  project: Project;
  workspace: Workspace;
  children: ReactNode;
  toolbar?: ReactNode;
  outliner?: ReactNode;
  inspector?: ReactNode;
  bottomPanel?: ReactNode;
};

export function EngineeringWorkspaceLayout({
  project, workspace, children, toolbar, outliner, inspector, bottomPanel,
}: EngineeringWorkspaceLayoutProps) {
  const [narrow, setNarrow] = useState(false);
  const selectedRevisionId = useProjectStore((state) => state.preferences.revisionSelections[project.id]);
  useEffect(() => {
    const breakpoint = window.matchMedia("(max-width: 760px)");
    const update = () => setNarrow(breakpoint.matches);
    update();
    breakpoint.addEventListener("change", update);
    return () => breakpoint.removeEventListener("change", update);
  }, []);

  const latest = latestRevision(project);
  const workspaceLayout = (
    <ResizablePanelGroup orientation="horizontal" className="engineering-panel-group">
      {outliner && (
        <>
          <ResizablePanel defaultSize={`${inspector ? 19 : 24}%`} minSize="16%" maxSize="34%" className="engineering-sidepane">
            {outliner}
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="Resize project outliner" className="engineering-splitter" />
        </>
      )}
      <ResizablePanel defaultSize={`${inspector ? (outliner ? 57 : 73) : (outliner ? 76 : 100)}%`} minSize="45%" className="engineering-mainpane">
        <div className="engineering-main-content">{children}</div>
      </ResizablePanel>
      {inspector && (
        <>
          <ResizableHandle withHandle aria-label="Resize project inspector" className="engineering-splitter" />
          <ResizablePanel defaultSize={`${outliner ? 24 : 27}%`} minSize="17%" maxSize="45%" className="engineering-sidepane">
            {inspector}
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  );

  return (
    <div className="page-content engineering-workspace">
      <div className="workspace-crumb">
        <Link href="/projects" className="back-link"><ArrowLeft size={13} /> Projects</Link>
        <span aria-hidden="true">/</span>
        <Link className="back-link project-crumb-name" href={"/projects/" + encodeURIComponent(project.id) + "/overview"}>{project.name}</Link>
        <span aria-hidden="true">/</span>
        <span>{workspace.title}</span>
      </div>
      <header className="page-heading workspace-title-block">
        <div className="workspace-heading-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> {workspace.title} workspace</p>
          <h1 className="page-title">{workspace.title}</h1>
          <p className="page-description workspace-purpose">{workspace.purpose}</p>
          <div className="project-identity">
            <StatusBadge status={project.status} />
            <span>{project.category}</span><span aria-hidden="true">·</span>
            <span>Revision {project.revisions.find((revision) => revision.id === selectedRevisionId)?.label ?? latest.label}</span>
          </div>
        </div>
        <div className="heading-actions workspace-heading-actions">
          {narrow && outliner && (
            <Sheet>
              <SheetTrigger asChild><button className="tool-btn" aria-label="Open component outliner"><PanelLeft size={13} /> Components</button></SheetTrigger>
              <SheetContent side="left" className="engineering-drawer">
                <SheetHeader><SheetTitle>Component outliner</SheetTitle><SheetDescription>Navigate the packaging structure for {project.name}.</SheetDescription></SheetHeader>
                {outliner}
              </SheetContent>
            </Sheet>
          )}
          {narrow && inspector && (
            <Sheet>
              <SheetTrigger asChild><button className="tool-btn" aria-label="Open workspace inspector"><Settings2 size={13} /> Details</button></SheetTrigger>
              <SheetContent side="right" className="engineering-drawer">
                <SheetHeader><SheetTitle>Project details</SheetTitle><SheetDescription>Reference details for {project.name}.</SheetDescription></SheetHeader>
                {inspector}
              </SheetContent>
            </Sheet>
          )}
          {toolbar}
        </div>
      </header>

      {narrow && (
        <section aria-label={project.name + " workspace content"}>
          <div className="engineering-main-content">{children}</div>
        </section>
      )}
      {!narrow && workspaceLayout}

      {bottomPanel && (
        <ResizablePanelGroup orientation="vertical" className="engineering-bottom-group">
          <ResizablePanel defaultSize="74%" minSize="40%" className="engineering-bottom-main">
            <div className="engineering-main-content">{bottomPanel}</div>
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="Resize workspace bottom panel" className="engineering-bottom-splitter" />
          <ResizablePanel defaultSize="26%" minSize="17%" maxSize="45%" className="engineering-bottom-detail">
            <div className="engineering-main-content">
              <section className="panel">
                <div className="panel-header"><h2 className="panel-heading">Revision context</h2></div>
                <div className="panel-body subtle-copy">{latest.note}</div>
              </section>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
      <p className="workspace-footnote"><FileText size={12} /> Demonstration records are identified in each evidence list.</p>
    </div>
  );
}
