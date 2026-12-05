"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Box, ChevronLeft, LayoutDashboard, Layers3, LifeBuoy, PanelLeftClose, Play, Settings,
} from "lucide-react";
import { workspaces, findWorkspace, projectPath } from "@/lib/workspaces";
import type { Project } from "@/lib/project";
import { useProjectStore } from "@/lib/store";
import { cn } from "@/lib/utils";

type SidebarProps = { projects: Project[]; activeProject?: Project; onNavigate?: () => void };

function workspaceFromPath(pathname: string) {
  const id = pathname.split("/")[3];
  if (id === "settings") return undefined;
  return findWorkspace(id)?.id;
}

export function Sidebar({ projects, activeProject, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const collapsed = useProjectStore((state) => state.preferences.railCollapsed);
  const toggleRail = useProjectStore((state) => state.toggleRail);
  const icons = [
    { label: "Projects", href: "/projects", icon: LayoutDashboard, active: pathname === "/projects" || pathname.startsWith("/projects/") },
    { label: "Templates", href: "/templates", icon: Box, active: pathname === "/templates" },
    { label: "Library", href: "/library", icon: Layers3, active: pathname === "/library" },
    { label: "Video", href: "/video", icon: Play, active: pathname === "/video" },
  ];

  return (
    <nav className={cn("side-rail", collapsed && "is-collapsed")} aria-label="Main navigation">
      <div className="rail-inner">
        <div className="rail-section-label">Workspace</div>
        {icons.map(({ label, href, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            title={collapsed ? label : undefined}
            aria-current={active ? "page" : undefined}
            className={cn("rail-link", active && "active")}
            onClick={onNavigate}
          >
            <Icon className="rail-icon" size={15} strokeWidth={1.8} />
            <span className="rail-label">{label}</span>
            {label === "Projects" && <span className="rail-meta">{projects.filter((p) => p.status !== "archived").length}</span>}
          </Link>
        ))}
        <div className="rail-spacer" />
        {activeProject && (
          <>
            <div className="rail-section-label rail-project-label">Current project</div>
            <div className="rail-project">
              <span className="rail-project-title">{activeProject.name}</span>
              <div className="rail-section-label rail-project-label" style={{ padding: "0 0 5px" }}>Design workspaces</div>
            </div>
            {workspaces.map((workspace) => {
              const Icon = workspace.icon;
              const active = workspaceFromPath(pathname) === workspace.id;
              return (
                <Link
                  key={workspace.id}
                  href={projectPath(activeProject.id, workspace.id)}
                  title={collapsed ? workspace.title : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn("rail-link", active && "active")}
                  onClick={onNavigate}
                >
                  <Icon className="rail-icon" size={15} strokeWidth={1.8} />
                  <span className="rail-label">{workspace.title}</span>
                </Link>
              );
            })}
            <Link
              href={"/projects/" + encodeURIComponent(activeProject.id) + "/settings"}
              className={cn("rail-link rail-project-settings", pathname.endsWith("/settings") && "active")}
              aria-current={pathname.endsWith("/settings") ? "page" : undefined}
              title={collapsed ? "Project settings" : undefined}
              onClick={onNavigate}
            >
              <Settings className="rail-icon" size={15} />
              <span className="rail-label">Project settings</span>
            </Link>
          </>
        )}
        <div className="rail-bottom">
          <Link
            href="/settings"
            title={collapsed ? "Settings" : undefined}
            aria-current={pathname === "/settings" ? "page" : undefined}
            className={cn("rail-link", pathname === "/settings" && "active")}
            onClick={onNavigate}
          >
            <Settings className="rail-icon" size={15} strokeWidth={1.8} />
            <span className="rail-label">Settings</span>
          </Link>
          <Link href="/help" className="rail-link" title={collapsed ? "Help" : undefined} onClick={onNavigate}>
            <LifeBuoy className="rail-icon" size={15} strokeWidth={1.8} />
            <span className="rail-label">Help centre</span>
          </Link>
          <button type="button" className="rail-link rail-collapse" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleRail} title={collapsed ? "Expand sidebar" : undefined}>
            {collapsed
              ? <ChevronLeft className="rail-icon" size={15} style={{ transform: "rotate(180deg)" }} />
              : <PanelLeftClose className="rail-icon" size={15} />}
            <span className="rail-label">Collapse sidebar</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
