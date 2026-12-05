"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronRight, FileCheck2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { ProjectCreationPreview } from "@/components/projects/project-creation-preview";
import { ProjectCreationStage } from "@/components/projects/project-creation-stages";
import { useProjectStore } from "@/lib/store";
import { cloneProject, emptyCreationDraft, emptyProduct, entityId, type Project, type ProjectCreationDraft, type ProjectMode } from "@/lib/project";
import { projectReadiness } from "@/lib/project-creation";
import { creationPreset, templateCreationDraft, type CreationPresetId } from "@/lib/project-presets";
import { projectPath } from "@/lib/workspaces";

const stages = [
  { name: "Define", description: "Product, package or material" },
  { name: "Understand", description: "Requirements and fit" },
  { name: "Journey", description: "Handling and environment" },
  { name: "Objectives", description: "Priorities and boundaries" },
  { name: "Review", description: "Engineering brief" },
] as const;

const modes: { id: ProjectMode; title: string; statement: string; result: string; image: string }[] = [
  { id: "create", title: "Create", statement: "I have a product that needs packaging.", result: "Start with an unpackaged product and shape a first protective direction.", image: "/images/product-glass.webp" },
  { id: "improve", title: "Improve", statement: "I have existing packaging that needs improvement.", result: "Set a baseline, preserve mandatory protection, and investigate where the design can improve.", image: "/images/bottle-carton.webp" },
  { id: "discover", title: "Discover", statement: "I have a material that needs a suitable application.", result: "Record what is known, flag property gaps, and explore clearly experimental uses.", image: "/images/material-date-palm-fiber.webp" },
];

function initialDraft(templateId?: string | null, presetId?: string | null, mode?: string | null) {
  return creationPreset(presetId ?? undefined)
    ?? templateCreationDraft(templateId ?? undefined)
    ?? emptyCreationDraft(mode === "improve" || mode === "discover" ? mode : "create");
}

export function ProjectCreationWorkspace() {
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draft");
  const presetId = searchParams.get("preset");
  const templateId = searchParams.get("template");
  const mode = searchParams.get("mode");
  const key = draftId ? "draft:" + draftId : presetId ? "preset:" + presetId : templateId ? "template:" + templateId : "new:" + (mode ?? "create");
  return <ProjectCreationWorkspaceFields key={key} draftId={draftId} presetId={presetId} templateId={templateId} mode={mode} />;
}

function ProjectCreationWorkspaceFields({ draftId, presetId, templateId, mode }: { draftId: string | null; presetId: string | null; templateId: string | null; mode: string | null }) {
  const router = useRouter();
  const projects = useProjectStore((state) => state.projects);
  const savedDrafts = useProjectStore((state) => state.creationDrafts);
  const hydrated = useProjectStore((state) => state.hydrated);
  const saveDraft = useProjectStore((state) => state.saveCreationDraft);
  const deleteDraft = useProjectStore((state) => state.deleteCreationDraft);
  const createProject = useProjectStore((state) => state.createProjectFromBrief);
  const [draftState, setDraftState] = useState<ProjectCreationDraft>(() => initialDraft(templateId, presetId, mode));
  const [draftDirty, setDraftDirty] = useState(false);
  const [error, setError] = useState("");
  const [showDrafts, setShowDrafts] = useState(false);
  const restoredDraft = hydrated && draftId ? savedDrafts.find((item) => item.id === draftId) : undefined;
  const missingSavedDraft = hydrated && Boolean(draftId) && !restoredDraft;
  const draft = !draftDirty && restoredDraft ? restoredDraft : draftState;
  const displayedError = error || (missingSavedDraft ? "That saved brief is no longer available. You can start a new project or select another draft." : "");

  const onChange = (next: ProjectCreationDraft) => { setDraftState(next); setDraftDirty(true); setError(""); };
  const openPreset = (id: CreationPresetId) => {
    const preset = creationPreset(id);
    if (!preset) return;
    setDraftState(preset);
    setDraftDirty(true);
    setError("");
    setShowDrafts(false);
    router.replace("/projects/new?preset=" + encodeURIComponent(id));
  };

  const loadTemplate = (id: string) => {
    const template = templateCreationDraft(id);
    if (!template) return;
    setDraftState(template);
    setDraftDirty(true);
    setError("");
    router.replace("/projects/new?template=" + encodeURIComponent(id));
  };

  const setMode = (nextMode: ProjectMode) => {
    const next = { ...draft, mode: nextMode, previewMode: nextMode === "discover" ? "material" : nextMode === "improve" && draft.components.length ? "complete" : "product" };
    if (nextMode === "discover" && !draft.discoveredMaterial) {
      const sample = creationPreset("date-palm-discover")?.discoveredMaterial ?? null;
      next.discoveredMaterial = sample ? { ...sample, id: entityId(draft.id, "discovered-material", crypto.randomUUID()) } : null;
      next.previewImage = "/images/material-date-palm-fiber.webp";
    }
    onChange(next);
    if (nextMode === "improve" && !draft.components.length) setError("Add or import an existing packaging baseline before creating an Improve project.");
  };

  const handleImport = (setup: { name: string; product: string; category: string; classification: string; description: string; tags: string[] }) => {
    const importedProduct = {
      ...emptyProduct(draft.id, "imported-product", setup.product || "Product from imported brief"),
      category: setup.category,
      image: null,
    };
    setDraftState({ ...draft, mode: "create", name: setup.name, category: setup.category, classification: setup.classification, description: setup.description, tags: setup.tags, products: setup.product ? [importedProduct] : [], previewMode: "product" });
    setDraftDirty(true);
    setError("");
  };

  const importExistingProject = (source: Project) => {
    const imported = cloneProject(source, draft.id);
    setDraftState({
      ...draft,
      mode: "improve",
      name: source.name + " improvement",
      description: source.description,
      industry: source.category,
      category: source.category,
      classification: source.classification,
      tags: [...source.tags],
      templateId: null,
      previewImage: source.preview.src,
      previewMode: "complete",
      products: imported.products,
      components: imported.components,
      compatibilityRules: imported.compatibilityRules,
      discoveredMaterial: imported.discoveredMaterial,
      requirements: imported.requirements,
      journey: imported.journey,
      objectives: imported.objectives,
      constraints: imported.constraints,
      budget: imported.budget,
      assumptions: imported.assumptions,
    });
    setDraftDirty(true);
    setError("");
    toast.success("Project baseline copied into a new Improve brief.");
  };

  const handleSaveDraft = () => {
    try {
      const saved = saveDraft(draft);
      setDraftState(saved);
      setDraftDirty(false);
      setError("");
      router.replace("/projects/new?draft=" + encodeURIComponent(saved.id));
      toast.success("Draft saved locally.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The brief could not be saved locally.");
    }
  };

  const handleCreate = () => {
    if (!draft.name.trim()) { setDraftState({ ...draft, activeStage: 0 }); setDraftDirty(true); setError("Add a project name before creating the project."); return; }
    if (draft.mode === "discover" && !draft.discoveredMaterial?.name.trim()) { setDraftState({ ...draft, activeStage: 0 }); setDraftDirty(true); setError("Add a material name before starting a Discover project."); return; }
    if (draft.mode !== "discover" && (draft.products.length === 0 || draft.products.some((product) => !product.name.trim()))) { setDraftState({ ...draft, activeStage: 0 }); setDraftDirty(true); setError("Name or remove each product before creating the project."); return; }
    if (draft.mode === "improve" && draft.components.length === 0) { setDraftState({ ...draft, activeStage: 0 }); setDraftDirty(true); setError("Add or import an existing packaging component before creating an Improve project."); return; }
    try {
      const projectId = createProject(draft);
      toast.success("Engineering brief created as a draft. No test evidence has been assumed.");
      router.push(projectPath(projectId, "structure"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Review the brief and try again.");
    }
  };

  const handleUpload = async (file: File) => {
    const { imageFileToDataUrl } = await import("@/components/projects/project-creation-preview");
    const previewImage = await imageFileToDataUrl(file);
    setDraftState({ ...draft, previewImage, previewMode: draft.mode === "discover" ? "material" : draft.previewMode === "product" ? "product" : "complete" });
    setDraftDirty(true);
    toast.success("Reference image saved locally.");
  };

  const readiness = projectReadiness(draft);
  const activeStage = Math.min(4, Math.max(0, draft.activeStage));
  const currentMode = modes.find((item) => item.id === draft.mode) ?? modes[0];

  return <div className="page-content creation-page">
    <div className="creation-breadcrumb"><Link href="/projects" className="back-link"><ArrowLeft size={13} /> Projects</Link><ChevronRight size={12} /><span>New project</span></div>
    <header className="creation-page-heading">
      <div><p className="eyebrow"><span className="eyebrow-dot" /> Requirements intelligence · local prototype</p><h1 className="page-title">Start a Packaging Project</h1><p className="page-description">Describe what you have, what it needs to do, and the conditions it will face.</p></div>
      <div className="creation-heading-actions"><Link className="tool-btn" href="/projects">Cancel</Link><button type="button" className="secondary-btn" onClick={handleSaveDraft}><Save size={13} /> Save Draft</button><button type="button" className="primary-btn" onClick={handleCreate}><FileCheck2 size={14} /> Create project</button></div>
    </header>

    <section className="creation-mode-grid" aria-label="Choose project mode">
      {modes.map((item) => <button type="button" key={item.id} aria-pressed={draft.mode === item.id} className={"creation-mode-card" + (draft.mode === item.id ? " selected" : "")} onClick={() => setMode(item.id)}>
        <Image src={item.image} alt="" width={116} height={80} sizes="116px" />
        <span className="creation-mode-copy"><strong>{item.title}</strong><span className="creation-mode-statement">{item.statement}</span><small>{item.result}</small></span>
        {draft.mode === item.id && <span className="creation-mode-active"><Check size={12} /> Selected</span>}
      </button>)}
    </section>

    {savedDrafts.length > 0 && <section className="saved-drafts-panel"><div className="saved-drafts-heading"><div><strong>Saved project drafts</strong><span>{savedDrafts.length} local {savedDrafts.length === 1 ? "draft" : "drafts"} available</span></div><button type="button" className="text-action" aria-expanded={showDrafts} onClick={() => setShowDrafts((value) => !value)}>{showDrafts ? "Hide drafts" : "Open saved drafts"}</button></div>
      {showDrafts && <div className="saved-draft-list">{savedDrafts.map((saved) => <div className="saved-draft-row" key={saved.id}><span className="saved-draft-icon"><Save size={13} /></span><span><strong>{saved.name || "Untitled project brief"}</strong><small>{saved.mode} · {saved.products.length} products · Stage {saved.activeStage + 1}</small></span><Link className="secondary-btn" href={"/projects/new?draft=" + encodeURIComponent(saved.id)}>Continue</Link><button type="button" className="text-action danger-text" aria-label={"Delete draft " + (saved.name || "Untitled project brief")} onClick={() => { if (window.confirm("Delete this locally saved draft?")) deleteDraft(saved.id); }}>Delete</button></div>)}</div>}
    </section>}

    <nav className="creation-stage-nav" aria-label="Project setup stages">{stages.map((stage, index) => <button type="button" key={stage.name} className={"creation-stage-step" + (index === activeStage ? " active" : "") + (index < activeStage ? " complete" : "")} aria-current={index === activeStage ? "step" : undefined} onClick={() => onChange({ ...draft, activeStage: index })}><span className="stage-step-number">{index < activeStage ? <Check size={13} /> : String(index + 1).padStart(2, "0")}</span><span className="stage-step-copy"><strong>{stage.name}</strong><small>{stage.description}</small></span></button>)}</nav>

    <div className="creation-workspace-grid">
      <section className="creation-flow-panel" aria-label={stages[activeStage].name + " project definition stage"}>
        <ProjectCreationStage stage={activeStage} draft={draft} projects={projects} onChange={onChange} onPreset={openPreset} onTemplate={loadTemplate} onImport={handleImport} onImportExisting={importExistingProject} />
        {displayedError && <div className="creation-form-alert" role="alert"><AlertTriangle size={14} /><span>{displayedError}</span></div>}
    <div className="creation-stage-actions"><button type="button" className="secondary-btn" disabled={activeStage === 0} onClick={() => onChange({ ...draft, activeStage: activeStage - 1 })}><ArrowLeft size={13} /> Previous</button><span>Stage {activeStage + 1} of {stages.length}</span>{activeStage < 4 ? <button type="button" className="primary-btn" onClick={() => onChange({ ...draft, activeStage: activeStage + 1 })}>Continue to {stages[activeStage + 1].name} <ArrowRight size={13} /></button> : <span className="review-create-hint">Use Create project above when the brief is ready.</span>}</div>
      </section>
      <aside className="creation-preview-column">
        <ProjectCreationPreview draft={draft} onChange={onChange} onUpload={handleUpload} />
        <section className={"engineering-readiness readiness-" + readiness.tone}>
          <div className="readiness-topline"><span><span className="readiness-marker" /> Engineering readiness</span><span>{readiness.label}</span></div>
          <p>Completeness only · not a safety or validation result</p>
          {readiness.missing.length > 0 && <ul>{readiness.missing.slice(0, 4).map((item) => <li key={item}>{item}</li>)}</ul>}
          <div className="readiness-next"><Sparkles size={13} /><span>{draft.mode === "discover" ? "Next: characterize the material before selecting a demanding application." : "Next: review Anatomy, assumptions, and initial evidence gaps."}</span></div>
        </section>
        <section className="preview-next-panel"><p className="eyebrow"><span className="eyebrow-dot" /> After project setup</p><h3>{currentMode.title} → engineering investigation</h3><p>Requirements, materials, journey assumptions, and constraints will carry forward into the shared project record.</p><Link href="/workspaces" className="text-action">View project workspaces <ArrowRight size={12} /></Link></section>
      </aside>
    </div>
    <footer className="creation-page-footer"><span>PackaSense organizes the engineering brief; decisions remain subject to appropriate review and testing.</span><button type="button" className="text-action" onClick={() => { setDraftState(emptyCreationDraft("create")); setDraftDirty(true); setError(""); router.replace("/projects/new"); }}>Start a new brief</button></footer>
  </div>;
}
