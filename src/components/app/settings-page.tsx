"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Columns2, RotateCcw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useProjectStore } from "@/lib/store";
import { projectPath } from "@/lib/workspaces";

function PreferenceToggle({ title, description, checked, onChange }: { title: string; description: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="settings-option">
      <span><strong>{title}</strong><span>{description}</span></span>
      <input className="settings-switch" type="checkbox" checked={checked} onChange={onChange} aria-label={title} />
    </label>
  );
}

export function AppSettingsPage() {
  const preferences = useProjectStore((state) => state.preferences);
  const toggleRail = useProjectStore((state) => state.toggleRail);
  const setView = useProjectStore((state) => state.setGalleryView);
  const reset = useProjectStore((state) => state.resetToSeed);
  const projects = useProjectStore((state) => state.projects);
  const [resetOpen, setResetOpen] = useState(false);
  const router = useRouter();

  return (
    <div className="page-content">
      <header className="page-heading">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> Personal workspace</p><h1 className="page-title">Settings</h1><p className="page-description">Adjust your navigation and project view preferences.</p></div>
        <span className="badge">Saved on this device</span>
      </header>
      <div className="settings-layout">
        <section className="panel">
          <div className="panel-header"><div><h2 className="panel-heading">Workspace preferences</h2><span className="panel-subheading">These preferences persist on this device.</span></div><Columns2 size={15} style={{ color: "var(--mint)" }} /></div>
          <div className="panel-body settings-options">
            <PreferenceToggle title="Compact sidebar" description="Keep workspace navigation open as a 56 pixel icon rail." checked={preferences.railCollapsed} onChange={toggleRail} />
            <PreferenceToggle title="Start with list view" description="Open project results as a compact, searchable list." checked={preferences.galleryView === "list"} onChange={() => setView(preferences.galleryView === "list" ? "grid" : "list")} />
          </div>
        </section>

        <section className="panel">
          <div className="panel-header"><div><h2 className="panel-heading">Local project data</h2><span className="panel-subheading">The current project collection stays in this browser.</span></div><span className="badge">{projects.length} projects</span></div>
          <div className="panel-body settings-options">
            <div className="settings-option"><span><strong>Original reference collection</strong><span>Restore the five demonstration projects in this browser.</span></span><span className="badge">Development only</span></div>
            {process.env.NODE_ENV === "development" ? (
              <Dialog open={resetOpen} onOpenChange={setResetOpen}>
                <DialogTrigger asChild><button className="secondary-btn" type="button"><RotateCcw size={14} /> Reset demonstration projects</button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Restore demonstration projects?</DialogTitle><DialogDescription>This replaces locally saved project edits with the original five demonstration projects.</DialogDescription></DialogHeader>
                  <p className="subtle-copy">Your local project collection and gallery preferences will be reset.</p>
                  <div className="form-actions"><button type="button" className="secondary-btn" onClick={() => setResetOpen(false)}>Cancel</button><button type="button" className="primary-btn" onClick={() => { reset(); setResetOpen(false); router.push(projectPath("glass-transport")); toast.success("Demonstration projects restored."); }}><ShieldAlert size={13} /> Reset projects</button></div>
                </DialogContent>
              </Dialog>
            ) : <span className="subtle-copy"><Check size={12} style={{ display: "inline" }} /> Development reset unavailable in production.</span>}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header"><div><h2 className="panel-heading">Persistence</h2><span className="panel-subheading">Project and interface data stored by your browser.</span></div></div>
          <div className="panel-body"><p className="subtle-copy">Project details, revision choices, navigation layout, and preferred project view are saved for this browser. Your current search stays in the open session.</p></div>
        </section>
      </div>
    </div>
  );
}
