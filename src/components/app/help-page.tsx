import Link from "next/link";
import { Archive, GitBranch, Grid2X2, Keyboard, LifeBuoy, Search } from "lucide-react";

const shortcuts = [
  { keys: "⌘ K  /  Ctrl K", description: "Open project search.", icon: Search },
  { keys: "/", description: "Search the current workspace.", icon: Search },
  { keys: "Tab / ⇧ Tab", description: "Move through links, menus, and form fields.", icon: Keyboard },
  { keys: "Enter / Space", description: "Open the focused control or project.", icon: Keyboard },
];

export function HelpPage() {
  return (
    <div className="page-content">
      <header className="page-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> PackaSense guide</p><h1 className="page-title">Help centre</h1><p className="page-description">Find a project, follow its packaging evidence, and explore the design workspaces.</p></div><LifeBuoy size={16} style={{ color: "var(--mint)" }} /></header>
      <div className="help-card-grid">
        <article className="panel help-card"><div className="help-icon"><Search size={14} /></div><h2>Find project work</h2><p>Search project names, product categories, descriptions, and tags. Narrow results using the status filters.</p><Link className="tool-btn" href="/projects">Browse projects</Link></article>
        <article className="panel help-card"><div className="help-icon"><Grid2X2 size={14} /></div><h2>Choose a workspace</h2><p>Each workspace follows a project through package structure, materials, requirements, and validation.</p><Link className="tool-btn" href="/workspaces">Browse workspaces</Link></article>
        <article className="panel help-card"><div className="help-icon"><GitBranch size={14} /></div><h2>Switch revisions</h2><p>Choose a revision in the project header. Project history keeps notes linked to each revision.</p></article>
        <article className="panel help-card"><div className="help-icon"><Archive size={14} /></div><h2>Manage a project</h2><p>Open a project&apos;s action menu to rename, duplicate, archive, restore, or delete it.</p><Link className="tool-btn" href="/projects">Return to projects</Link></article>
      </div>
      <section className="panel keyboard-panel">
        <div className="panel-header"><div><h2 className="panel-heading">Keyboard access</h2><span className="panel-subheading">Navigation menus and dialogs support keyboard input.</span></div><Keyboard size={15} style={{ color: "var(--mint)" }} /></div>
        <div className="panel-body shortcut-list">{shortcuts.map(({ keys, description, icon: Icon }) => (
          <div className="shortcut-row" key={keys}><Icon size={14} /><kbd>{keys}</kbd><span>{description}</span></div>
        ))}</div>
      </section>
    </div>
  );
}
