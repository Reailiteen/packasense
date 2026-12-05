"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, FileBox, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProjectStore } from "@/lib/store";
import { matchesProject, normalizeSearch } from "@/lib/gallery";
import { projectPath } from "@/lib/workspaces";
import type { Project } from "@/lib/project";
import { StatusBadge } from "@/components/projects/status-badge";

export function ProjectSearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [query, setQuery] = useState("");
  const projects = useProjectStore((state) => state.projects);
  const router = useRouter();
  const foundProjects = projects.filter((project) => matchesProject(project, normalizeSearch(query)));

  const openProject = (project: Project) => {
    onOpenChange(false);
    setQuery("");
    router.push(projectPath(project.id));
  };

  const searchAll = () => {
    const href = query.trim() ? "/projects?search=" + encodeURIComponent(query.trim()) : "/projects";
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) setQuery(""); }}>
      <DialogContent className="search-dialog">
        <DialogHeader>
          <DialogTitle>Search PackaSense</DialogTitle>
          <DialogDescription>Find a project by name, category, description, or tag.</DialogDescription>
        </DialogHeader>
        <div className="search-dialog-top">
          <Search size={15} />
          <input
            autoFocus
            aria-label="Search projects"
            className="search-dialog-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") searchAll(); }}
            placeholder="Search projects and tags…"
          />
        </div>
        <p className="search-dialog-hint">{query.trim() ? "Matching projects" : "Recent projects"}</p>
        {foundProjects.slice(0, 5).map((project) => (
          <button key={project.id} className="search-result" type="button" onClick={() => openProject(project)}>
            <Image src={project.preview.src} alt="" width={76} height={68} sizes="38px" />
            <span style={{ display: "flex", flex: 1, justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <span>{project.name}</span>
              <StatusBadge status={project.status} />
            </span>
          </button>
        ))}
        {foundProjects.length === 0 && <p className="subtle-copy">No project matches “{query.trim()}”.</p>}
        <button type="button" className="tool-btn" onClick={searchAll} style={{ marginTop: 12, width: "100%" }}>
          <FileBox size={14} /> Show results in Projects <ArrowRight size={13} />
        </button>
      </DialogContent>
    </Dialog>
  );
}
