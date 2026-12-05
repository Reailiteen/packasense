"use client";

import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { workspaces, projectPath, type Workspace } from "@/lib/workspaces";
import { useProjectStore } from "@/lib/store";
import { StatusBadge } from "@/components/projects/status-badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function WorkspacePicker({ workspace }: { workspace: Workspace }) {
  const projects = useProjectStore((state) => state.projects).filter((project) => project.status !== "archived");
  if (!projects.length) {
    return (
      <Link className="primary-btn" href="/projects/new">Create a project <Plus size={13} /></Link>
    );
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="secondary-btn">Choose project <ArrowRight size={13} /></button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Choose a project</DialogTitle>
          <DialogDescription>Open {workspace.title} in one of your packaging projects.</DialogDescription>
        </DialogHeader>
        <div className="record-list" style={{ marginTop: 8 }}>
          {projects.map((project) => (
            <Link className="objective-row" href={projectPath(project.id, workspace.id)} style={{ textDecoration: "none" }} key={project.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="objective-name">{project.name}</div>
                <div className="objective-detail">{project.category || "Packaging design"}</div>
              </div>
              <StatusBadge status={project.status} />
            </Link>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WorkspacesBrowser() {
  return (
    <div className="page-content">
      <header className="page-heading">
        <div>
          <p className="eyebrow"><span className="eyebrow-dot" /> Pack development</p>
          <h1 className="page-title">Design workspaces</h1>
          <p className="page-description">Choose a workspace and open it for an existing packaging project.</p>
        </div>
        <Link className="tool-btn" href="/projects">View projects <ArrowRight size={13} /></Link>
      </header>
      <section className="workspace-directory-grid" aria-label="Choose a design workspace">
        {workspaces.map((workspace, index) => {
          const Icon = workspace.icon;
          return (
            <article className="workspace-tile" key={workspace.id}>
              <span className="workspace-tile-icon"><Icon size={16} strokeWidth={1.8} /></span>
              <span className="workspace-tile-count">{String(index + 1).padStart(2, "0")}</span>
              <h2>{workspace.title}</h2>
              <p>{workspace.purpose}</p>
              <WorkspacePicker workspace={workspace} />
            </article>
          );
        })}
      </section>
    </div>
  );
}
