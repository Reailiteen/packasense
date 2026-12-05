"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";

import { emptySetup, projectSetupSchema, setupFromProject, type ProjectSetup } from "@/lib/project";
import { useProjectStore } from "@/lib/store";
import { projectPath } from "@/lib/workspaces";

export function ProjectSettings({ projectId }: { projectId: string }) {
  const project = useProjectStore((state) => state.projects.find((item) => item.id === projectId));
  const updateProject = useProjectStore((state) => state.updateProject);
  const [submitted, setSubmitted] = useState(false);
  const [values, setValues] = useState<ProjectSetup>(() => project ? setupFromProject(project) : emptySetup);
  const [error, setError] = useState("");

  if (!project) {
    return (
      <div className="page-content">
        <p className="eyebrow"><span className="eyebrow-dot" /> Project settings</p>
        <div className="panel gallery-empty" style={{ marginTop: 18 }}><h2 className="gallery-empty-title">Project not found</h2><p className="gallery-empty-copy">This project is no longer in your local collection.</p><Link className="secondary-btn" href="/projects">Open projects</Link></div>
      </div>
    );
  }

  const update = <Key extends keyof ProjectSetup>(key: Key, value: ProjectSetup[Key]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError("");
    setSubmitted(false);
  };

  const save = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = projectSetupSchema.safeParse(values);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Check your project details.");
      return;
    }
    updateProject(project.id, result.data);
    setSubmitted(true);
    toast.success("Project details saved.");
  };

  return (
    <div className="page-content">
      <Link className="back-link" href={projectPath(project.id)} style={{ marginBottom: 18 }}><ArrowLeft size={13} /> Project overview</Link>
      <header className="page-heading">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> Project settings</p><h1 className="page-title">{project.name}</h1><p className="page-description">Edit the product and packaging details used throughout this project.</p></div>
        <span className="badge">Project preferences</span>
      </header>
      <form className="panel" style={{ maxWidth: 840 }} onSubmit={save}>
        <div className="panel-header"><h2 className="panel-heading">Packaging brief</h2></div>
        <div className="panel-body">
          <div className="form-grid">
            {([
              ["name", "Project name", "Rename your project."],
              ["product", "Product", "Describe the packaged product."],
              ["category", "Category", "Set a category for filtering."],
              ["classification", "Classification", "For example, primary, secondary or transit packaging."],
            ] as const).map(([key, label, hint]) => (
              <label key={key}><span className="field-label">{label}</span><input className="form-input" value={values[key]} maxLength={120} onChange={(event) => update(key, event.target.value)} /><span className="field-hint">{hint}</span></label>
            ))}
            <label className="full-span"><span className="field-label">Description</span><textarea className="form-textarea" value={values.description} maxLength={500} onChange={(event) => update("description", event.target.value)} /></label>
            <label className="full-span"><span className="field-label">Tags</span><input className="form-input" value={values.tags.join(", ")} onChange={(event) => update("tags", event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean))} /></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions"><p className="subtle-copy">Saving adds a timestamped entry to project activity.</p><button className="primary-btn" type="submit"><Save size={14} /> {submitted ? "Saved" : "Save changes"}</button></div>
        </div>
      </form>
    </div>
  );
}
