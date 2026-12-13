"use client";

import { useEffect, useMemo, useState } from "react";
import { Menu, Search, Settings2, LifeBuoy } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { ProjectSearchDialog } from "@/components/shell/project-search-dialog";
import { Sidebar } from "@/components/shell/sidebar";
import { NotificationsMenu } from "@/components/shell/notifications";
import { findWorkspace } from "@/lib/workspaces";
import { useProjectStore } from "@/lib/store";
import type { Project } from "@/lib/project";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Toaster } from "sonner";
import Link from "next/link";

function activeProjectForPath(pathname: string, projects: Project[]) {
  if (!pathname.startsWith("/projects/")) return undefined;
  const projectId = pathname.split("/")[2];
  return projects.find((project) => project.id === projectId);
}

function HeaderProjectBar({ project }: { project: Project }) {
  const pathname = usePathname();
  const router = useRouter();
  const projects = useProjectStore((state) => state.projects);
  const preferences = useProjectStore((state) => state.preferences);
  const selectRevision = useProjectStore((state) => state.selectRevision);
  const workspaceId = pathname.split("/")[3];
  const currentRevisionId = preferences.revisionSelections[project.id] ?? project.revisions.at(-1)?.id;
  const currentWorkspace = findWorkspace(workspaceId)?.id ?? "overview";

  return (
    <div className="project-bar" aria-label="Active project and revision">
      <span className="header-project-dot" aria-hidden="true" />
      <select
        aria-label="Switch project"
        value={project.id}
        onChange={(event) => {
          const selected = event.target.value;
          if (projects.some((item) => item.id === selected)) {
            router.push("/projects/" + encodeURIComponent(selected) + "/" + currentWorkspace);
          }
        }}
      >
        {projects.filter((item) => item.status !== "archived" || item.id === project.id).map((item) => (
          <option key={item.id} value={item.id}>{item.name}</option>
        ))}
      </select>
      <span className="header-rule" />
      <select
        aria-label="Select revision"
        className="project-bar-rev"
        value={currentRevisionId}
        onChange={(event) => {
          const revision = project.revisions.find((item) => item.id === event.target.value);
          if (revision) selectRevision(project.id, revision);
        }}
      >
        {project.revisions.map((revision) => (
          <option value={revision.id} key={revision.id}>{revision.label}</option>
        ))}
      </select>
    </div>
  );
}

function StorageRecoveryNotice() {
  const issue = useProjectStore((state) => state.storageIssue);
  const rehydrate = useProjectStore((state) => state.rehydrate);
  const [backupMessage, setBackupMessage] = useState("");
  if (!issue) return null;

  const downloadBackup = () => {
    try {
      const raw = window.localStorage.getItem("packasense:projects");
      if (raw === null) {
        setBackupMessage("There is no saved project data to download.");
        return;
      }
      const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "packasense-projects-backup.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setBackupMessage("Backup downloaded.");
    } catch {
      setBackupMessage("Browser storage is still unavailable. Keep this tab open and retry after restoring access.");
    }
  };

  return (
    <div className="storage-recovery" role="alert">
      <div>
        <strong>PackaSense could not read your saved projects.</strong>
        <p>{issue === "invalid"
          ? "The saved data format is unreadable. It has not been overwritten; download a backup before restoring it."
          : "Browser storage may be temporarily unavailable. Your existing data has not been overwritten; restore access and retry."}</p>
        {backupMessage && <span role="status">{backupMessage}</span>}
      </div>
      <div className="storage-recovery-actions">
        <button type="button" className="tool-btn" onClick={() => { setBackupMessage(""); void rehydrate(); }}>Retry</button>
        <button type="button" className="tool-btn" onClick={downloadBackup}>Download backup</button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const hydrated = useProjectStore((state) => state.hydrated);
  const rehydrate = useProjectStore((state) => state.rehydrate);
  const projects = useProjectStore((state) => state.projects);
  const project = useMemo(() => activeProjectForPath(pathname, projects), [pathname, projects]);

  useEffect(() => {
    void rehydrate();
  }, [rehydrate]);

  useEffect(() => {
    const handleSearch = (event: KeyboardEvent) => {
      const editing = event.target instanceof HTMLElement
        && (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName));
      if (!editing && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (!editing && event.key === "/") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleSearch);
    return () => window.removeEventListener("keydown", handleSearch);
  }, []);

  if (pathname === "/") return <>{children}</>;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-left">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button className="mobile-trigger" aria-label="Open navigation menu"><Menu size={16} /></button>
            </SheetTrigger>
            <SheetContent side="left" showCloseButton className="mobile-drawer" aria-describedby={undefined}>
              <div style={{ padding: "20px 17px 10px" }}><Brand /></div>
              <Sidebar projects={projects} activeProject={project} onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>
          <Link href="/projects" className="desktop-wordmark" aria-label="PackaSense home">
            <Brand />
          </Link>
          <span className="header-rule desktop-wordmark" />
          {project
            ? <HeaderProjectBar project={project} />
            : (
              <div className="top-crumb">
                <span className="crumb-chevron">›</span>
                <strong>{pathname.startsWith("/templates") ? "Templates" : pathname.startsWith("/library") ? "Library" : pathname === "/video" ? "Video" : pathname === "/settings" ? "Settings" : pathname === "/help" ? "Help centre" : pathname === "/workspaces" ? "Workspaces" : pathname === "/projects/new" ? "New project" : "Projects"}</strong>
              </div>
            )}
        </div>
        <div className="header-actions">
          <button className="tool-btn button-icon-only" type="button" aria-label="Search projects" onClick={() => setSearchOpen(true)}>
            <Search size={15} strokeWidth={1.8} />
          </button>
          <NotificationsMenu />
          <Link href="/help" aria-label="Help centre" title="Help centre" className="tool-btn button-icon-only optional-header-action">
            <LifeBuoy size={15} strokeWidth={1.8} />
          </Link>
          <span className="header-rule optional-header-action" />
          <Link href={project ? "/projects/" + encodeURIComponent(project.id) + "/settings" : "/settings"} aria-label="Settings" title="Settings" className="tool-btn button-icon-only optional-header-action">
            <Settings2 size={15} strokeWidth={1.8} />
          </Link>
        </div>
      </header>
      <div className="shell-body">
        <Sidebar projects={projects} activeProject={project} />
        <main className="workspace-scroll" id="main-content">
          <StorageRecoveryNotice />
          {hydrated ? children : <div className="page-not-found" aria-label="Loading projects"><p className="subtle-copy">Opening your projects…</p></div>}
        </main>
      </div>
      <ProjectSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <Toaster position="bottom-right" duration={3000} theme="dark" toastOptions={{ className: "toast-style" }} />
    </div>
  );
}
