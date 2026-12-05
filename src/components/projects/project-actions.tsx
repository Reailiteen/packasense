"use client";

import { Archive, Copy, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Project } from "@/lib/project";
import { projectPath } from "@/lib/workspaces";
import { useProjectStore } from "@/lib/store";

export function ProjectActions({ project }: { project: Project }) {
  const router = useRouter();
  const rename = useProjectStore((state) => state.renameProject);
  const duplicate = useProjectStore((state) => state.duplicateProject);
  const archive = useProjectStore((state) => state.archiveProject);
  const restore = useProjectStore((state) => state.restoreProject);
  const remove = useProjectStore((state) => state.deleteProject);

  const renameProject = () => {
    const name = window.prompt("Rename project", project.name);
    if (name === null || !name.trim()) return;
    rename(project.id, name);
    toast.success("Project renamed.");
  };

  const duplicateProject = () => {
    const newId = duplicate(project.id);
    if (!newId) return;
    toast.success("Draft copy created.");
    router.push(projectPath(newId));
  };

  const archiveProject = () => {
    if (!window.confirm('Archive "' + project.name + '"? You can restore it from the archive at any time.')) return;
    archive(project.id);
    toast.success("Project moved to the archive.");
    if (window.location.pathname.includes(project.id)) router.push("/projects");
  };

  const restoreProject = () => {
    restore(project.id);
    toast.success("Project restored.");
  };

  const deleteProject = () => {
    if (!window.confirm('Permanently delete "' + project.name + '"? This cannot be undone.')) return;
    remove(project.id);
    toast.success("Project permanently deleted.");
    if (window.location.pathname.includes(project.id)) router.push("/projects");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={"Actions for " + project.name}
          className="menu-trigger"
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {project.status !== "archived" ? (
          <>
            <DropdownMenuItem onSelect={renameProject}><Pencil /> Rename</DropdownMenuItem>
            <DropdownMenuItem onSelect={duplicateProject}><Copy /> Make a copy</DropdownMenuItem>
            <DropdownMenuItem onSelect={archiveProject}><Archive /> Archive</DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem onSelect={restoreProject}><RotateCcw /> Restore</DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={deleteProject}><Trash2 /> Delete permanently</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
