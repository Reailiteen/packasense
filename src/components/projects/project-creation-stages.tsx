"use client";

import Image from "next/image";
import { useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Box, Check, Copy, FileUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  componentCategories, emptyProduct, entityId, type Component, type EngineeringRequirement, type JourneyStage,
  type MaterialProperty, type Project, type ProjectCreationDraft, type ProductDefinition, type RequirementPriority,
} from "@/lib/project";
import { constraintOptions, geometryOptions, objectiveOptions, projectReadiness, requirementGroups, requirementSuggestions, type RequirementSuggestion } from "@/lib/project-creation";
import { creationPresets, type CreationPresetId } from "@/lib/project-presets";
import { imageFileToDataUrl } from "@/components/projects/project-creation-preview";

type Props = {
  draft: ProjectCreationDraft;
  projects: Project[];
  onChange: (draft: ProjectCreationDraft) => void;
  onPreset: (id: CreationPresetId) => void;
  onTemplate: (id: string) => void;
  onImport: (setup: { name: string; product: string; category: string; classification: string; description: string; tags: string[] }) => void;
  onImportExisting: (project: Project) => void;
};

const priorityOptions: RequirementPriority[] = ["mandatory", "important", "flexible", "not-applicable", "unknown"];
const priorityLabels: Record<RequirementPriority, string> = { mandatory: "Mandatory constraint", important: "Important preference", flexible: "Flexible preference", "not-applicable": "Not applicable", unknown: "Unknown" };
const transportOptions = ["local-delivery", "road-freight", "air-freight", "maritime-freight", "facility-transfer", "multiple", "unknown"] as const;

function newProduct(projectId: string, index: number): ProductDefinition {
  return emptyProduct(projectId, "item-" + index + "-" + crypto.randomUUID().slice(0, 6));
}

function newComponent(projectId: string, category: Component["category"] = "outer-carton"): Component {
  const resolvedCategory = category ?? "outer-carton";
  const role: Component["role"] = resolvedCategory === "outer-carton" || resolvedCategory === "primary-container" || resolvedCategory === "reusable-container"
    ? "container" : resolvedCategory === "protective-cushioning" ? "cushion"
      : resolvedCategory === "closure" || resolvedCategory === "label" || resolvedCategory === "handle" ? "closure"
        : resolvedCategory === "environmental-barrier" || resolvedCategory === "stretch-film" ? "liner" : "insert";
  return {
    id: entityId(projectId, "component", crypto.randomUUID()),
    name: categoryLabel(resolvedCategory), role, category: resolvedCategory, material: "", quantity: 1,
    dimensions: { length: null, width: null, height: null, unit: "mm", weightGrams: null },
    thicknessMm: null, estimatedWeightGrams: null, estimatedCost: null, protectionFunction: "",
    source: "project", status: "planned", note: "Customer-entered baseline; dimensions and performance are not verified.",
  };
}

function categoryLabel(category: string) {
  if (category === "other") return "Other protective component";
  return category.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function componentDescendants(components: Component[], rootId: Component["id"]) {
  const result = new Set<Component["id"]>();
  const pending = [rootId];
  while (pending.length) {
    const parentId = pending.pop()!;
    for (const child of components) {
      if (child.parentId === parentId && !result.has(child.id)) {
        result.add(child.id);
        pending.push(child.id);
      }
    }
  }
  return result;
}

function Field({ label, children, hint, className = "" }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return <label className={"creation-field " + className}><span className="creation-field-label">{label}</span>{children}{hint && <span className="creation-field-hint">{hint}</span>}</label>;
}

function TextField({ label, value, onChange, placeholder, hint, type = "text", min, max, step }: {
  label: string; value: string | number; onChange: (value: string) => void; placeholder?: string; hint?: string;
  type?: string; min?: number; max?: number; step?: number;
}) {
  return <Field label={label} hint={hint}><input className="form-input" type={type} value={value} placeholder={placeholder} min={min} max={max} step={step} onChange={(event) => onChange(event.target.value)} /></Field>;
}

function SelectField({ label, value, options, onChange, hint }: { label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void; hint?: string }) {
  return <Field label={label} hint={hint}><select className="form-select" value={value} onChange={(event) => onChange(event.target.value)}>{options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>;
}

function ProjectImportDialog({ onImport }: { onImport: Props["onImport"] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const importFile = async (file?: File) => {
    setError("");
    setFileName(file?.name ?? "");
    if (!file) return;
    try {
      const content = JSON.parse(await file.text()) as { version?: number; project?: Record<string, unknown> };
      if (content.version !== 1 || !content.project || typeof content.project !== "object" || Array.isArray(content.project)) throw new Error("Choose a version 1 PackaSense project JSON file.");
      const project = content.project;
      if (typeof project.name !== "string" || !project.name.trim()) throw new Error("Enter a project name in project.name.");
      if (Object.keys(project).some((key) => !["name", "product", "category", "classification", "description", "tags"].includes(key))) throw new Error("This file contains fields that version 1 does not support.");
      const requiredFields = ["name", "product", "category", "classification", "description", "tags"];
      if (requiredFields.some((key) => !(key in project))) throw new Error("Version 1 project data must include name, product, category, classification, description, and tags.");
      const tags = project.tags;
      if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string")) throw new Error("project.tags must be a list of text values.");
      for (const key of ["product", "category", "classification", "description"] as const) {
        if (project[key] !== undefined && typeof project[key] !== "string") throw new Error("project." + key + " must be text.");
      }
      onImport({
        name: project.name.trim(), product: String(project.product ?? ""), category: String(project.category ?? ""),
        classification: String(project.classification ?? ""), description: String(project.description ?? ""), tags: tags as string[],
      });
      setOpen(false);
      toast.success("Project brief imported. Review the details before creating it.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The file could not be read.");
    }
  };
  const sample = { version: 1, project: { name: "Bottle transit brief", product: "Amber glass bottles", category: "Beverage", classification: "Transit packaging", description: "A protective shipping brief.", tags: ["glass", "corrugated"] } };
  return <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) setError(""); }}>
    <DialogTrigger asChild><button type="button" className="tool-btn"><FileUp size={13} /> Import brief</button></DialogTrigger>
    <DialogContent>
      <DialogHeader><DialogTitle>Import project brief</DialogTitle><DialogDescription>Only PackaSense JSON version 1 project setup fields are imported. Review the generated inputs before continuing.</DialogDescription></DialogHeader>
      <p className="creation-field-label">Example format</p><pre className="json-sample">{JSON.stringify(sample, null, 2)}</pre>
      <input className="file-input" type="file" accept=".json,application/json" aria-label="Choose a version 1 PackaSense JSON file" onChange={(event) => void importFile(event.target.files?.[0])} />
      <label className="secondary-btn"><FileUp size={13} /> Choose JSON file<input className="file-input" type="file" accept=".json,application/json" aria-label="Select PackaSense project brief file" onChange={(event) => void importFile(event.target.files?.[0])} /></label>
      {fileName && <p className="creation-field-hint">Selected: {fileName}</p>}{error && <p className="form-error" role="alert">{error}</p>}
    </DialogContent>
  </Dialog>;
}

function ProductEditor({ product, index, onChange }: { product: ProductDefinition; index: number; onChange: (next: ProductDefinition) => void }) {
  const update = <Key extends keyof ProductDefinition>(key: Key, value: ProductDefinition[Key]) => onChange({ ...product, [key]: value });
  const updateDimensions = (key: "length" | "width" | "height" | "weightGrams", value: string) => onChange({
    ...product, dimensions: { ...product.dimensions, [key]: value === "" ? null : Number(value) },
  });
  const upload = async (file?: File) => {
    if (!file) return;
    try { update("image", await imageFileToDataUrl(file)); toast.success("Product reference image added."); }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : "Image upload failed."); }
  };
  return <details className="product-editor" open={index === 0}>
    <summary><span className="product-editor-index">{String(index + 1).padStart(2, "0")}</span><span>{product.name || "New product"}</span><span className="product-editor-quantity">Qty {product.quantity}</span></summary>
    <div className="product-editor-body">
      <div className="creation-form-grid">
        <TextField label="Product name" value={product.name} onChange={(value) => update("name", value)} placeholder="e.g. Glass bottle" />
        <TextField label="Category" value={product.category} onChange={(value) => update("category", value)} placeholder="e.g. Beverage" />
      </div>
      <div className="geometry-grid" role="group" aria-label={product.name + " geometry type"}>
        {geometryOptions.map((geometry) => <button type="button" key={geometry.id} aria-pressed={product.geometry === geometry.id} className={"geometry-option" + (product.geometry === geometry.id ? " selected" : "")} onClick={() => onChange({ ...product, geometry: geometry.id, image: product.image?.startsWith("data:") ? product.image : geometry.image })}>
          <Image src={geometry.image} alt="" width={84} height={60} sizes="84px" />
          <span>{geometry.label}</span>
        </button>)}
      </div>
      <p className="creation-field-hint">{geometryOptions.find((geometry) => geometry.id === product.geometry)?.size}{product.geometry === "irregular" ? " · Represented by an estimated bounding volume." : ""}</p>
      <div className="creation-subhead"><div><strong>Dimensions & physical properties</strong><span>Unknown is acceptable; missing values become evidence gaps.</span></div><button type="button" className="tool-btn" onClick={() => document.getElementById("product-image-" + product.id)?.click()}><ImagePlusFallback /> Product image</button>
        <input id={"product-image-" + product.id} className="file-input" type="file" accept="image/*" aria-label={"Upload image for " + product.name} onChange={(event) => void upload(event.target.files?.[0])} />
      </div>
      <div className="creation-form-grid creation-form-grid-four">
        {(["length", "width", "height"] as const).map((dimension) => <TextField key={dimension} label={dimension[0].toUpperCase() + dimension.slice(1)} type="number" min={0} step={0.1} value={product.dimensions[dimension] ?? ""} onChange={(value) => updateDimensions(dimension, value)} placeholder="Unknown" />)}
        <SelectField label="Unit" value={product.dimensions.unit} options={[{ value: "mm", label: "Millimetres" }, { value: "cm", label: "Centimetres" }, { value: "in", label: "Inches" }]} onChange={(value) => onChange({ ...product, dimensions: { ...product.dimensions, unit: value as ProductDefinition["dimensions"]["unit"] } })} />
        <TextField label="Weight (g)" type="number" min={0} step={0.1} value={product.dimensions.weightGrams ?? ""} onChange={(value) => updateDimensions("weightGrams", value)} placeholder="Unknown" />
        <TextField label="Quantity" type="number" min={1} step={1} value={product.quantity} onChange={(value) => update("quantity", Math.max(1, Number(value) || 1))} />
        <TextField label="Product material" value={product.material} onChange={(value) => update("material", value)} placeholder="e.g. Amber glass" />
      </div>
      <div className="creation-form-grid">
        <SelectField label="Fragility" value={product.fragility} options={[{ value: "unknown", label: "Unknown" }, { value: "low", label: "Low" }, { value: "moderate", label: "Moderate" }, { value: "high", label: "High" }, { value: "very-high", label: "Very high" }]} onChange={(value) => update("fragility", value as ProductDefinition["fragility"])} />
        <SelectField label="Orientation" value={product.orientation} options={[{ value: "unknown", label: "Unknown" }, { value: "any", label: "Any orientation" }, { value: "keep-upright", label: "Keep upright" }, { value: "fixed-side", label: "Fixed side up" }]} onChange={(value) => update("orientation", value as ProductDefinition["orientation"])} />
      </div>
      <TagChecklist label="Environmental sensitivity" options={["Temperature", "Humidity", "Moisture", "Light", "Static"]} selected={product.environmentalSensitivity} onChange={(values) => update("environmentalSensitivity", values)} />
      <TagChecklist label="Handling restrictions" options={["Do not drop", "Keep upright", "Do not stack", "Keep dry", "Avoid direct contact"]} selected={product.handlingRestrictions} onChange={(values) => update("handlingRestrictions", values)} />
      <TextField label="Special protection requirements" value={product.protectionRequirements.join(", ")} onChange={(value) => update("protectionRequirements", value.split(",").map((item) => item.trim()).filter(Boolean))} placeholder="Impact cushioning, static shielding, barrier needs…" hint="Separate requirements with commas. You can also review them in Understand." />
      <p className="creation-field-hint">Product record ID: <code>{product.id}</code> · measurements are customer supplied until verified.</p>
    </div>
  </details>;
}

function ImagePlusFallback() { return <span aria-hidden="true">＋</span>; }

function TagChecklist({ label, options, selected, onChange }: { label: string; options: string[]; selected: string[]; onChange: (value: string[]) => void }) {
  return <fieldset className="tag-checklist"><legend>{label}</legend><div>{options.map((option) => <label key={option} className="check-chip"><input type="checkbox" checked={selected.includes(option)} onChange={() => onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option])} />{option}</label>)}</div></fieldset>;
}

function ProductCompatibility({ draft, onChange }: { draft: ProjectCreationDraft; onChange: (next: ProjectCreationDraft) => void }) {
  const options = [
    ["separate", "Must remain separated"], ["may-touch", "May touch"], ["upright", "Must remain upright"],
    ["no-load", "Cannot support other products"], ["individual-cushioning", "Requires individual cushioning"], ["environmental-isolation", "Requires environmental isolation"],
  ] as const;
  const [first, setFirst] = useState<ProductDefinition["id"]>(draft.products[0]?.id ?? ("" as ProductDefinition["id"]));
  const [second, setSecond] = useState<ProductDefinition["id"]>(draft.products[1]?.id ?? ("" as ProductDefinition["id"]));
  if (draft.mode === "discover") return null;
  if (draft.products.length < 2) return <p className="creation-field-hint">Add a second product to define relationships such as separation or whether items may touch.</p>;
  const hasRule = (type: string) => draft.compatibilityRules.some((rule) => rule.type === type && rule.productIds.includes(first) && rule.productIds.includes(second));
  const toggle = (type: (typeof options)[number][0]) => {
    const existing = draft.compatibilityRules.find((rule) => rule.type === type && rule.productIds.includes(first) && rule.productIds.includes(second));
    onChange({ ...draft, compatibilityRules: existing
      ? draft.compatibilityRules.filter((rule) => rule.id !== existing.id)
      : [...draft.compatibilityRules, { id: entityId(draft.id, "product-rule", crypto.randomUUID()), type, productIds: [first, second] }] });
  };
  return <section className="creation-section"><div className="creation-subhead"><div><strong>Product compatibility</strong><span>Relationships remain linked to the selected products.</span></div></div>
    <div className="creation-form-grid"><SelectField label="Product A" value={first} options={draft.products.map((product) => ({ value: product.id, label: product.name || "Unnamed product" }))} onChange={(value) => setFirst(value as ProductDefinition["id"])} /><SelectField label="Product B" value={second} options={draft.products.filter((product) => product.id !== first).map((product) => ({ value: product.id, label: product.name || "Unnamed product" }))} onChange={(value) => setSecond(value as ProductDefinition["id"])} /></div>
    <div className="creation-chip-grid">{options.map(([type, label]) => <button type="button" key={type} className={"objective-choice" + (hasRule(type) ? " selected" : "")} aria-pressed={hasRule(type)} onClick={() => toggle(type)}>{hasRule(type) && <Check size={12} />}{label}</button>)}</div>
  </section>;
}

function MaterialCharacterization({ draft, onChange }: { draft: ProjectCreationDraft; onChange: (next: ProjectCreationDraft) => void }) {
  const material = draft.discoveredMaterial;
  if (!material) return null;
  const update = (patch: Partial<typeof material>) => onChange({ ...draft, discoveredMaterial: { ...material, ...patch } });
  const properties: { key: keyof typeof material.properties; name: string }[] = [
    { key: "density", name: "Density" }, { key: "stiffness", name: "Stiffness" },
    { key: "mechanicalStrength", name: "Mechanical strength" }, { key: "moistureResistance", name: "Moisture resistance" },
    { key: "thermalConductivity", name: "Thermal conductivity" },
  ];
  const updateProperty = (key: keyof typeof material.properties, patch: Partial<MaterialProperty>) => update({ properties: { ...material.properties, [key]: { ...material.properties[key], ...patch } } });
  return <section className="creation-section">
    <div className="creation-subhead"><div><strong>Material characterization</strong><span>Unknown properties remain evidence gaps. They do not block project creation.</span></div><span className="badge badge-sand">{material.experimental ? "Experimental" : "Material"}</span></div>
    <div className="creation-form-grid">
      <TextField label="Material name" value={material.name} onChange={(value) => update({ name: value })} placeholder="e.g. Date-palm fibre" />
      <TextField label="Material category" value={material.category} onChange={(value) => update({ category: value })} placeholder="e.g. Plant fibre" />
      <TextField label="Source" value={material.source} onChange={(value) => update({ source: value })} placeholder="Supplier, process, or stream" />
      <SelectField label="Material classification" value={material.classification} options={[{ value: "virgin", label: "Virgin" }, { value: "recycled", label: "Recycled" }, { value: "waste-derived", label: "Waste-derived" }]} onChange={(value) => update({ classification: value as typeof material.classification })} />
      <TextField label="Available quantity (kg)" type="number" min={0} step={0.1} value={material.availableQuantityKg ?? ""} onChange={(value) => update({ availableQuantityKg: value === "" ? null : Number(value) })} placeholder="Unknown" />
      <TextField label="Estimated cost per kg" type="number" min={0} step={0.01} value={material.costPerKg ?? ""} onChange={(value) => update({ costPerKg: value === "" ? null : Number(value) })} placeholder="Unknown" />
      <TextField label="Recycled content (%)" type="number" min={0} max={100} step={1} value={material.recycledContentPercent ?? ""} onChange={(value) => update({ recycledContentPercent: value === "" ? null : Number(value) })} placeholder="Unknown" />
      <Field label="Known limitations"><textarea className="form-textarea" value={material.limitations} onChange={(event) => update({ limitations: event.target.value })} placeholder="What is not yet known about this material?" /></Field>
    </div>
    <div className="material-property-list">{properties.map(({ key, name }) => {
      const property = material.properties[key];
      return <div className="material-property-row" key={key}><strong>{name}</strong><span>{property.unit}</span><input className="form-input" type="number" disabled={property.unknown} value={property.value ?? ""} placeholder="Unknown" onChange={(event) => updateProperty(key, { value: event.target.value === "" ? null : Number(event.target.value) })} /><label className="check-chip"><input type="checkbox" checked={property.unknown} onChange={(event) => updateProperty(key, { unknown: event.target.checked, value: event.target.checked ? null : property.value })} /> Unknown</label></div>;
    })}</div>
    <div className="creation-form-grid">
      <TagChecklist label="Manufacturing compatibility" options={["Moulded fibre", "Pulp forming", "Compression moulding", "Die cutting", "Unknown"]} selected={material.manufacturingCompatibility} onChange={(value) => update({ manufacturingCompatibility: value })} />
      <TagChecklist label="Recovery options" options={["Fibre recycling", "Composting assessment", "Reuse", "Industrial recovery", "Unknown"]} selected={material.recoveryOptions} onChange={(value) => update({ recoveryOptions: value })} />
    </div>
    <TextField label="Laboratory reports available" value={material.laboratoryReports.join(", ")} onChange={(value) => update({ laboratoryReports: value.split(",").map((item) => item.trim()).filter(Boolean) })} placeholder="Report names, separated by commas" />
    <div className="application-concepts"><strong>Potential applications · unvalidated concepts</strong>{material.potentialApplications.map((application) => <p key={application.name}><Box size={12} /> <span>{application.name}<small>{application.detail}</small></span><span className="badge badge-sand">Not validated</span></p>)}</div>
  </section>;
}

function RequirementsStage({ draft, onChange }: { draft: ProjectCreationDraft; onChange: (next: ProjectCreationDraft) => void }) {
  const suggestions = requirementSuggestions(draft);
  const toggleRequirement = (name: string, category: string) => {
    const existing = draft.requirements.find((item) => item.name === name);
    if (existing) onChange({ ...draft, requirements: draft.requirements.filter((item) => item.id !== existing.id) });
    else {
      const id = entityId(draft.id, "requirement", crypto.randomUUID());
      const item: EngineeringRequirement = { id, name, category, priority: "important", linkedProductIds: draft.products.map((product) => product.id), rationale: "Customer-selected requirement.", origin: "customer", source: "project", status: "planned", note: "Requirement is not yet verified." };
      onChange({ ...draft, requirements: [...draft.requirements, item] });
    }
  };
  const decideSuggestion = (suggestion: RequirementSuggestion, accepted: boolean) => {
    const updated = { ...draft, dismissedSuggestionIds: [...new Set([...draft.dismissedSuggestionIds, suggestion.id])] };
    if (accepted) updated.requirements = [...draft.requirements, {
      id: entityId(draft.id, "requirement", suggestion.id), name: suggestion.name, category: suggestion.category,
      priority: suggestion.priority, linkedProductIds: draft.products.map((product) => product.id), rationale: suggestion.rationale,
      origin: "suggested", source: "project", status: "planned", note: "Rule-based prompt; confirm and refine with the customer.",
    }];
    onChange(updated);
  };
  const updatePriority = (id: string, priority: RequirementPriority) => onChange({ ...draft, requirements: draft.requirements.map((item) => item.id === id ? { ...item, priority } : item) });
  return <div className="stage-panel-stack">
    <div className="stage-intro"><p className="eyebrow"><span className="eyebrow-dot" /> 02 · Understand</p><h2>What must this package do?</h2><p>Select relevant requirements and classify their importance. Mandatory constraints remain distinct from preferences.</p></div>
    {suggestions.length > 0 && <section className="suggestion-panel"><div className="creation-subhead"><div><strong>Suggested investigations</strong><span>Transparent rules-based prompts · not an AI or validated engineering assessment.</span></div><span className="badge">{suggestions.length} suggestions</span></div>
      {suggestions.map((suggestion) => <div className="suggestion-row" key={suggestion.id}><div><strong>{suggestion.name}</strong><p>{suggestion.rationale}</p></div><SelectPriority priority={suggestion.priority} onChange={(priority) => { const next = { ...draft, dismissedSuggestionIds: [...new Set([...draft.dismissedSuggestionIds, suggestion.id])] }; next.requirements = [...draft.requirements, { id: entityId(draft.id, "requirement", suggestion.id), name: suggestion.name, category: suggestion.category, priority, linkedProductIds: draft.products.map((product) => product.id), rationale: suggestion.rationale, origin: "suggested", source: "project", status: "planned", note: "Rule-based prompt; confirm and refine with the customer." }]; onChange(next); }} /><span className="suggestion-actions"><button type="button" className="secondary-btn" onClick={() => decideSuggestion(suggestion, true)}>Accept</button><button type="button" className="text-action" onClick={() => decideSuggestion(suggestion, false)}>Reject</button></span></div>)}
    </section>}
    <div className="requirement-group-list">{requirementGroups.map((group, index) => <details key={group.id} className="requirement-group" open={index === 0}><summary><span>{group.title}</span><span>{draft.requirements.filter((item) => item.category === group.id).length} selected</span></summary><div className="requirement-options">{group.items.map((name) => {
      const requirement = draft.requirements.find((item) => item.name === name);
      return <div className={"requirement-option" + (requirement ? " is-active" : "")} key={name}><label><input type="checkbox" checked={Boolean(requirement)} onChange={() => toggleRequirement(name, group.id)} />{name}</label>{requirement && <select aria-label={name + " importance"} className="form-select priority-select" value={requirement.priority ?? "unknown"} onChange={(event) => updatePriority(requirement.id, event.target.value as RequirementPriority)}>{priorityOptions.map((value) => <option key={value} value={value}>{priorityLabels[value]}</option>)}</select>}</div>;
    })}</div></details>)}</div>
    <ProductCompatibility draft={draft} onChange={onChange} />
    <div className="creation-note"><AlertTriangle size={14} /><span>PackaSense records the requirements you choose; it does not decide whether a package is safe or compliant.</span></div>
  </div>;
}

function SelectPriority({ priority, onChange }: { priority: RequirementPriority; onChange: (priority: RequirementPriority) => void }) {
  return <select aria-label="Suggested requirement importance" className="form-select priority-select" value={priority} onChange={(event) => onChange(event.target.value as RequirementPriority)}>{priorityOptions.map((value) => <option key={value} value={value}>{priorityLabels[value]}</option>)}</select>;
}

function JourneyStageEditor({ stage, index, draft, onChange }: { stage: JourneyStage; index: number; draft: ProjectCreationDraft; onChange: (next: ProjectCreationDraft) => void }) {
  const update = (patch: Partial<JourneyStage>) => onChange({ ...draft, journey: draft.journey.map((item) => item.id === stage.id ? { ...item, ...patch } : item) });
  const move = (offset: number) => {
    const next = [...draft.journey];
    const target = index + offset;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...draft, journey: next });
  };
  const setUnknown = (field: string, value: boolean) => update({ unknownFields: value ? [...new Set([...stage.unknownFields, field])] : stage.unknownFields.filter((item) => item !== field) });
  return <details className="journey-stage" open={index === 0}><summary><span className="journey-index">{String(index + 1).padStart(2, "0")}</span><span className="journey-stage-title">{stage.name || "Journey stage"}</span><span>{stage.duration || "Duration unknown"}</span><span className="journey-reorder"><button type="button" aria-label={"Move " + stage.name + " up"} disabled={index === 0} onClick={(event) => { event.preventDefault(); event.stopPropagation(); move(-1); }}><ArrowUp size={12} /></button><button type="button" aria-label={"Move " + stage.name + " down"} disabled={index === draft.journey.length - 1} onClick={(event) => { event.preventDefault(); event.stopPropagation(); move(1); }}><ArrowDown size={12} /></button></span></summary>
    <div className="journey-editor-body"><div className="creation-form-grid">
      <TextField label="Stage name" value={stage.name} onChange={(value) => update({ name: value })} placeholder="Stage name" />
      <TextField label="Duration" value={stage.duration} onChange={(value) => update({ duration: value })} placeholder="e.g. 2 days, unknown" />
      <SelectField label="Transportation method" value={stage.transportation} options={transportOptions.map((value) => ({ value, label: categoryLabel(value) }))} onChange={(value) => update({ transportation: value as JourneyStage["transportation"] })} />
      <TextField label="Handling operations" value={stage.handling} onChange={(value) => update({ handling: value })} placeholder="Loading, sorting, manual handling..." />
      <TextField label="Temperature (°C)" type="number" value={stage.temperatureC ?? ""} onChange={(value) => update({ temperatureC: value === "" ? null : Number(value) })} placeholder="Unknown" />
      <TextField label="Humidity (%)" type="number" min={0} max={100} value={stage.humidityPercent ?? ""} onChange={(value) => update({ humidityPercent: value === "" ? null : Number(value) })} placeholder="Unknown" />
      <TextField label="Stacking conditions" value={stage.stacking} onChange={(value) => update({ stacking: value })} placeholder="Load, orientation, or unknown" />
      <SelectField label="Shock exposure" value={stage.shockExposure} options={[{ value: "unknown", label: "Unknown" }, { value: "low", label: "Low" }, { value: "expected", label: "Expected" }, { value: "high", label: "High" }]} onChange={(value) => update({ shockExposure: value })} />
      <SelectField label="Vibration exposure" value={stage.vibrationExposure} options={[{ value: "unknown", label: "Unknown" }, { value: "low", label: "Low" }, { value: "expected", label: "Expected" }, { value: "high", label: "High" }]} onChange={(value) => update({ vibrationExposure: value })} />
      <TextField label="Storage conditions" value={stage.storageConditions} onChange={(value) => update({ storageConditions: value })} placeholder="Palletized, dry, chilled..." />
      <TextField label="Environmental hazards" value={stage.environmentalHazards} onChange={(value) => update({ environmentalHazards: value })} placeholder="Rain, dust, sunlight, condensation..." />
      <TextField label="Packaging added" value={stage.packagingAdded.join(", ")} onChange={(value) => update({ packagingAdded: value.split(",").map((item) => item.trim()).filter(Boolean) })} placeholder="Items added at this stage" />
      <TextField label="Packaging removed" value={stage.packagingRemoved.join(", ")} onChange={(value) => update({ packagingRemoved: value.split(",").map((item) => item.trim()).filter(Boolean) })} placeholder="Items removed at this stage" />
    </div><div className="journey-unknown-row"><span>Mark as unknown:</span>{["duration", "temperature", "humidity", "handling", "stacking"].map((field) => <label className="check-chip" key={field}><input type="checkbox" checked={stage.unknownFields.includes(field)} onChange={(event) => setUnknown(field, event.target.checked)} />{field}</label>)}</div>
      <button type="button" className="text-action danger-text" onClick={() => onChange({ ...draft, journey: draft.journey.filter((item) => item.id !== stage.id) })}><Trash2 size={12} /> Remove journey stage</button>
    </div></details>;
}

function ObjectivesStage({ draft, onChange }: { draft: ProjectCreationDraft; onChange: (next: ProjectCreationDraft) => void }) {
  const toggleObjective = (id: string, name: string) => {
    const existing = draft.objectives.find((item) => item.kind === id);
    onChange({ ...draft, objectives: existing ? draft.objectives.filter((item) => item.id !== existing.id) : [...draft.objectives, {
      id: entityId(draft.id, "objective", id), name, kind: id as Project["objectives"][number]["kind"],
      priorityOrder: draft.objectives.length + 1, weight: 3, source: "project", status: "planned", note: "Customer-selected optimization objective; subordinate to mandatory constraints.",
    }] });
  };
  const reorder = (index: number, delta: number) => {
    const next = [...draft.objectives].sort((a, b) => (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99));
    const destination = index + delta;
    if (destination < 0 || destination >= next.length) return;
    [next[index], next[destination]] = [next[destination], next[index]];
    onChange({ ...draft, objectives: next.map((objective, order) => ({ ...objective, priorityOrder: order + 1 })) });
  };
  const addConstraint = () => onChange({ ...draft, constraints: [...draft.constraints, {
    id: entityId(draft.id, "constraint", crypto.randomUUID()), name: "Maximum packaging cost", category: "max-cost", value: null, unit: "currency / pack", hard: true,
    source: "project", status: "planned", note: "Customer-defined limit; value is not yet set.",
  }] });
  const updateConstraint = (id: string, patch: Partial<Project["constraints"][number]>) => onChange({ ...draft, constraints: draft.constraints.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const orderedObjectives = [...draft.objectives].sort((a, b) => (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99));
  return <div className="stage-panel-stack">
    <div className="stage-intro"><p className="eyebrow"><span className="eyebrow-dot" /> 04 · Objectives</p><h2>What should improve?</h2><p>Choose priorities and hard boundaries. Mandatory constraints take precedence over all optimization objectives.</p></div>
    <section className="creation-section"><div className="creation-subhead"><div><strong>Optimization objectives</strong><span>Rank selected objectives; optional weights are directional.</span></div></div><div className="objective-option-grid">{objectiveOptions.map(([id, name, detail]) => {
      const selected = draft.objectives.some((item) => item.kind === id);
      return <button type="button" key={id} aria-pressed={selected} className={"objective-option" + (selected ? " selected" : "")} onClick={() => toggleObjective(id, name)}><span className="objective-option-head">{selected ? <Check size={13} /> : <span className="objective-option-mark" />}{name}</span><span>{detail}</span></button>;
    })}</div>
      {orderedObjectives.length > 0 && <div className="objective-order-list">{orderedObjectives.map((objective, index) => <div key={objective.id}><span className="objective-order-num">{index + 1}</span><strong>{objective.name}</strong><label>Weight <input className="form-input" aria-label={objective.name + " weight"} type="number" min={1} max={5} value={objective.weight ?? 3} onChange={(event) => onChange({ ...draft, objectives: draft.objectives.map((item) => item.id === objective.id ? { ...item, weight: Number(event.target.value) } : item) })} /></label><button type="button" aria-label={"Move " + objective.name + " up"} disabled={index === 0} onClick={() => reorder(index, -1)}><ArrowUp size={12} /></button><button type="button" aria-label={"Move " + objective.name + " down"} disabled={index === orderedObjectives.length - 1} onClick={() => reorder(index, 1)}><ArrowDown size={12} /></button></div>)}</div>}
    </section>
    <section className="creation-section"><div className="creation-subhead"><div><strong>Hard constraints</strong><span>These boundaries cannot be overridden by an optimization objective.</span></div><button type="button" className="secondary-btn" onClick={addConstraint}><Plus size={12} /> Add constraint</button></div>
      {draft.constraints.length === 0 ? <p className="subtle-copy">No hard constraints yet. Add the limits your package must satisfy.</p> : draft.constraints.map((constraint) => <div className="constraint-row" key={constraint.id}>
        <SelectField label="Constraint type" value={constraint.category ?? "max-cost"} options={constraintOptions.map((option) => ({ value: option.id, label: option.label }))} onChange={(value) => { const option = constraintOptions.find((item) => item.id === value); updateConstraint(constraint.id, { category: value, name: option?.label ?? "Constraint", unit: option?.unit ?? "" }); }} />
        <TextField label="Limit or detail" value={String(constraint.value ?? "")} onChange={(value) => updateConstraint(constraint.id, { value: value === "" ? undefined : value })} placeholder="Enter value or describe limit" />
        <label className="hard-constraint-toggle"><input type="checkbox" checked={constraint.hard !== false} onChange={(event) => updateConstraint(constraint.id, { hard: event.target.checked })} /> Hard boundary</label>
        <button type="button" aria-label={"Remove " + constraint.name} className="icon-action danger-text" onClick={() => onChange({ ...draft, constraints: draft.constraints.filter((item) => item.id !== constraint.id) })}><Trash2 size={14} /></button>
      </div>)}
    </section>
    <section className="creation-section budget-section"><div className="creation-subhead"><div><strong>Engineering budget & decision context</strong><span>Set resources for an appropriate investigation strategy.</span></div><span className="badge">No safety guarantee</span></div>
      <p className="creation-note-copy">PackaSense uses requirements, uncertainty, and available resources to recommend an investigation strategy. An insufficient testing budget never makes a design acceptable.</p>
      <div className="creation-form-grid">
        <TextField label="Simulation budget" type="number" min={0} step={50} value={draft.budget.simulation ?? ""} onChange={(value) => onChange({ ...draft, budget: { ...draft.budget, simulation: value === "" ? null : Number(value) } })} placeholder="Unknown" />
        <TextField label="Physical testing budget" type="number" min={0} step={50} value={draft.budget.physicalTesting ?? ""} onChange={(value) => onChange({ ...draft, budget: { ...draft.budget, physicalTesting: value === "" ? null : Number(value) } })} placeholder="Unknown" />
        <SelectField label="Currency" value={draft.budget.currency} options={[{ value: "USD", label: "USD" }, { value: "EUR", label: "EUR" }, { value: "GBP", label: "GBP" }, { value: "QAR", label: "QAR" }, { value: "AED", label: "AED" }]} onChange={(value) => onChange({ ...draft, budget: { ...draft.budget, currency: value } })} />
        <TextField label="Project deadline" type="date" value={draft.budget.deadline} onChange={(value) => onChange({ ...draft, budget: { ...draft.budget, deadline: value } })} />
        <SelectField label="Required engineering confidence" value={draft.budget.confidence} options={[{ value: "unknown", label: "Unknown" }, { value: "screening", label: "Initial screening" }, { value: "engineering-review", label: "Engineering review" }, { value: "high-confidence", label: "High confidence" }]} onChange={(value) => onChange({ ...draft, budget: { ...draft.budget, confidence: value as ProjectCreationDraft["budget"]["confidence"] } })} />
        <SelectField label="Willingness to deploy sensors" value={draft.budget.sensorWillingness} options={[{ value: "unknown", label: "Unknown" }, { value: "yes", label: "Yes" }, { value: "maybe", label: "Maybe" }, { value: "no", label: "No" }]} onChange={(value) => onChange({ ...draft, budget: { ...draft.budget, sensorWillingness: value as ProjectCreationDraft["budget"]["sensorWillingness"] } })} />
      </div>
      <TagChecklist label="Physical measurements already available" options={["Product dimensions", "Product weight", "Material specification", "Drop test", "Compression test", "Transit observations"]} selected={draft.budget.availableMeasurements} onChange={(value) => onChange({ ...draft, budget: { ...draft.budget, availableMeasurements: value } })} />
    </section>
  </div>;
}

function ReviewStage({ draft }: { draft: ProjectCreationDraft }) {
  const readiness = projectReadiness(draft);
  const nextActions = draft.mode === "discover"
    ? ["Establish material property ranges", "Review processing compatibility", "Select a non-critical sample application"]
    : ["Create initial digital twin", "Review the packaging anatomy", "Generate an initial risk assessment", "Configure a measurement plan"];
  return <div className="stage-panel-stack">
    <div className="stage-intro"><p className="eyebrow"><span className="eyebrow-dot" /> 05 · Review</p><h2>Engineering brief</h2><p>Review the customer-provided inputs and open evidence gaps before starting the project.</p></div>
    <section className={"readiness-card readiness-" + readiness.tone}><div><span className="readiness-marker" /><strong>{readiness.label}</strong></div><p>Readiness measures information completeness. It is not a safety, performance, or validation score.</p></section>
    <div className="review-summary-grid">
      <ReviewFact label="Project mode" value={draft.mode} />
      <ReviewFact label="Industry / application" value={draft.industry || "Not specified"} />
      <ReviewFact label="Product types" value={draft.mode === "discover" ? draft.discoveredMaterial?.name || "Not specified" : draft.products.length + " defined"} />
      <ReviewFact label="Existing components" value={draft.mode === "improve" ? draft.components.length + " baseline components" : draft.components.length ? draft.components.length + " provisional concepts" : "None assumed"} />
      <ReviewFact label="Requirements" value={draft.requirements.length + " selected"} />
      <ReviewFact label="Journey stages" value={draft.journey.length + " configured"} />
      <ReviewFact label="Optimization objectives" value={draft.objectives.length + " selected"} />
      <ReviewFact label="Constraints" value={draft.constraints.length + " defined"} />
      <ReviewFact label="Simulation / testing budget" value={(draft.budget.simulation ?? "Not set") + " / " + (draft.budget.physicalTesting ?? "Not set") + " " + draft.budget.currency} />
      <ReviewFact label="Deadline" value={draft.budget.deadline || "Not set"} />
      <ReviewFact label="Engineering confidence requested" value={categoryLabel(draft.budget.confidence)} />
      <ReviewFact label="Sensor deployment" value={categoryLabel(draft.budget.sensorWillingness)} />
      <ReviewFact label="Available measurements" value={draft.budget.availableMeasurements.length ? draft.budget.availableMeasurements.join(", ") : "None listed"} />
    </div>
    <ReviewList title="Products" items={draft.products.map((product) => `${product.quantity} × ${product.name || "Unnamed product"} · ${product.geometry} · ${product.dimensions.length ?? "?"} × ${product.dimensions.width ?? "?"} × ${product.dimensions.height ?? "?"} ${product.dimensions.unit}`)} empty={draft.mode === "discover" ? "This is a material-driven study; no product is assumed." : "No products have been defined."} />
    <ReviewList title="Existing packaging hierarchy" items={draft.components.map((item) => `${categoryLabel(item.category ?? item.role)} · ${item.name} · ${item.material || "Material unknown"}`)} empty="No existing packaging assembly is included." />
    <ReviewList title="Product requirements" items={draft.requirements.map((item) => `${item.name} · ${priorityLabels[item.priority ?? "unknown"]}`)} empty="No requirements are selected yet." />
    <ReviewList title="Journey" items={draft.journey.map((stage, index) => `${index + 1}. ${stage.name} · ${stage.duration || "duration unknown"} · ${categoryLabel(stage.transportation)}`)} empty="No journey stages are configured." />
    <ReviewList title="Objectives & constraints" items={[...draft.objectives.map((item) => `Objective: ${item.name} (priority ${item.priorityOrder ?? "—"})`), ...draft.constraints.map((item) => `Constraint: ${item.name} · ${item.value ?? "value missing"} · ${item.hard === false ? "preference" : "mandatory boundary"}`)]} empty="No objectives or constraints are selected." />
    <ReviewList title="Engineering assumptions" items={draft.assumptions.map((item) => item.text)} empty="No explicit assumptions have been added." />
    <ReviewList title="Missing information & evidence gaps" items={readiness.missing} empty="No optional gaps were detected from the information entered. Physical verification is still required." warning />
    <ReviewList title="Recommended initial investigations" items={nextActions} empty="No investigation recommendations." />
    {draft.discoveredMaterial && <><ReviewList title="Material characterization" items={[
      `${draft.discoveredMaterial.name} · ${draft.discoveredMaterial.category} · ${draft.discoveredMaterial.classification}`,
      `Source: ${draft.discoveredMaterial.source || "Not specified"}`,
      ...Object.entries(draft.discoveredMaterial.properties).map(([name, property]) => `${categoryLabel(name)}: ${property.unknown || property.value === null ? "Unknown · characterization required" : property.value + " " + property.unit}`),
      ...draft.discoveredMaterial.potentialApplications.map((application) => `Potential use: ${application.name} · not validated`),
      ...(draft.discoveredMaterial.laboratoryReports.length ? [`Reports: ${draft.discoveredMaterial.laboratoryReports.join(", ")}`] : ["No laboratory reports listed."]),
    ]} empty="No material has been defined." warning /><section className="creation-note"><AlertTriangle size={14} /><span>Date-palm fibre applications are experimental concepts. Unknown properties require material characterization; no application is treated as validated.</span></section></>}
  </div>;
}

function ReviewFact({ label, value }: { label: string; value: string }) { return <div className="review-fact"><span>{label}</span><strong>{value}</strong></div>; }
function ReviewList({ title, items, empty, warning = false }: { title: string; items: string[]; empty: string; warning?: boolean }) {
  return <section className="review-list"><h3>{title}{warning && <AlertTriangle size={13} />}</h3>{items.length ? <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>{empty}</p>}</section>;
}

export function ProjectCreationStage({ stage, draft, projects, onChange, onPreset, onTemplate, onImport, onImportExisting }: Props & { stage: number }) {
  const [existingProjectId, setExistingProjectId] = useState("");
  const [templateId, setTemplateId] = useState(draft.templateId ?? "");
  const [templateConfirmed, setTemplateConfirmed] = useState(Boolean(draft.templateId));
  const [assemblyTemplateId, setAssemblyTemplateId] = useState("");
  const updateProduct = (id: string, product: ProductDefinition) => onChange({ ...draft, products: draft.products.map((item) => item.id === id ? product : item) });
  const addPackagingComponent = (category: Component["category"] = "outer-carton") => onChange({ ...draft, components: [...draft.components, newComponent(draft.id, category)] });
  const duplicateComponent = (component: Component) => onChange({ ...draft, components: [...draft.components, { ...structuredClone(component), id: entityId(draft.id, "component", crypto.randomUUID()), name: component.name + " copy", parentId: component.parentId ? component.parentId : undefined }] });
  const updateComponent = (id: string, patch: Partial<Component>) => onChange({ ...draft, components: draft.components.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const loadComponentTemplate = () => {
    const isElectronics = assemblyTemplateId === "electronics";
    const category = isElectronics ? "protective-cushioning" : "internal-divider";
    const base = newComponent(draft.id, "outer-carton");
    base.name = isElectronics ? "Corrugated laptop shipper" : "Corrugated transit carton";
    base.material = isElectronics ? "Recycled corrugated board" : "32 ECT corrugated board";
    const child = newComponent(draft.id, category);
    child.name = isElectronics ? "Molded fibre end cushions" : "Cardboard divider grid";
    child.material = isElectronics ? "Molded recycled pulp" : "B-flute kraft corrugated board";
    child.parentId = base.id;
    onChange({ ...draft, components: [...draft.components, base, child], previewImage: isElectronics ? "/images/laptop-shipper.webp" : "/images/bottle-carton.webp", previewMode: "complete" });
    toast.success("Illustrative package baseline added. Confirm its parts and measurements.");
  };

  if (stage === 0) return <div className="stage-panel-stack">
    <div className="stage-intro"><p className="eyebrow"><span className="eyebrow-dot" /> 01 · Define</p><h2>Start with what you have</h2><p>Describe the product, current packaging, or available material. Unknowns can be captured and revisited later.</p></div>
    <section className="creation-section"><div className="creation-subhead"><div><strong>Project brief</strong><span>Set a clear working title and application.</span></div><ProjectImportDialog onImport={onImport} /></div>
      <div className="creation-form-grid">
        <TextField label="Project name" value={draft.name} onChange={(value) => onChange({ ...draft, name: value })} placeholder="e.g. Transit pack for six glass bottles" />
        <TextField label="Industry or application" value={draft.industry} onChange={(value) => onChange({ ...draft, industry: value })} placeholder="e.g. Beverage, electronics, agriculture" />
        <TextField label="Product category" value={draft.category} onChange={(value) => onChange({ ...draft, category: value })} placeholder="e.g. Personal care" />
        <SelectField label="Packaging classification" value={draft.classification} options={[{ value: "", label: "Select when known" }, { value: "Primary packaging", label: "Primary packaging" }, { value: "Secondary packaging", label: "Secondary packaging" }, { value: "Transit packaging", label: "Transit packaging" }, { value: "Protective packaging", label: "Protective packaging" }, { value: "Presentation packaging", label: "Presentation packaging" }, { value: "Thermal shipping packaging", label: "Thermal shipping packaging" }, { value: "Experimental material development", label: "Material development" }]} onChange={(value) => onChange({ ...draft, classification: value })} />
        <Field label="Project description" className="full-span"><textarea className="form-textarea" value={draft.description} onChange={(event) => onChange({ ...draft, description: event.target.value })} placeholder="What is changing, where will it go, and what is the main problem?" /></Field>
        <TextField label="Search tags" value={draft.tags.join(", ")} onChange={(value) => onChange({ ...draft, tags: value.split(",").map((item) => item.trim()).filter(Boolean) })} placeholder="Separate with commas" />
        <SelectField label="Start from a project template" value={templateId} options={[{ value: "", label: "Choose a template" }, { value: "glass-transit", label: "Six-bottle transit carton" }, { value: "electronics-shipper", label: "Laptop shipping kit" }, { value: "care-gift-box", label: "Botanical care set" }, { value: "cold-chain", label: "Temperature-sensitive shipper" }, { value: "produce-punnet", label: "Fresh produce punnet" }, { value: "blank-kraft", label: "Custom kraft shipper" }]} onChange={(value) => { setTemplateId(value); setTemplateConfirmed(false); }} />
      </div>
      {templateId && !templateConfirmed && <button type="button" className="secondary-btn" onClick={() => onTemplate(templateId)}>Load template starting point</button>}
    </section>

    {draft.mode === "discover" ? <MaterialCharacterization draft={draft} onChange={onChange} /> : <section className="creation-section">
      <div className="creation-subhead"><div><strong>Products</strong><span>Define products independently; quantities and requirements can differ.</span></div><button type="button" className="secondary-btn" onClick={() => onChange({ ...draft, products: [...draft.products, newProduct(draft.id, draft.products.length + 1)] })}><Plus size={12} /> Add product</button></div>
      {draft.products.length ? draft.products.map((product, index) => <div className="product-editor-wrap" key={product.id}><ProductEditor product={product} index={index} onChange={(next) => updateProduct(product.id, next)} /><div className="product-actions"><button type="button" className="text-action" onClick={() => onChange({ ...draft, products: [...draft.products, { ...structuredClone(product), id: entityId(draft.id, "product", crypto.randomUUID()), name: product.name + " copy" }] })}><Copy size={12} /> Duplicate</button><button type="button" className="text-action danger-text" onClick={() => onChange({ ...draft, products: draft.products.filter((item) => item.id !== product.id), compatibilityRules: draft.compatibilityRules.filter((rule) => !rule.productIds.includes(product.id)), requirements: draft.requirements.map((item) => ({ ...item, linkedProductIds: item.linkedProductIds?.filter((linkedId) => linkedId !== product.id) })) })}><Trash2 size={12} /> Remove</button></div></div>) : <div className="empty-input-state"><Box size={15} /><span>No product is assumed. Add one to personalize the project preview.</span><button type="button" className="secondary-btn" onClick={() => onChange({ ...draft, products: [newProduct(draft.id, 1)] })}>Add first product</button></div>}
    </section>}

    {draft.mode !== "discover" && <section className="creation-section"><div className="creation-subhead"><div><strong>{draft.mode === "improve" ? "Existing packaging baseline" : "Packaging direction · optional"}</strong><span>{draft.mode === "improve" ? "Improve starts from a real or documented packaging assembly." : "Create begins without an existing package. Add a provisional concept only if useful."}</span></div></div>
      {draft.mode === "create" && <div className="creation-concept-grid">{[
        ["/images/blank-kraft.webp", "Kraft carton", "outer-carton"], ["/images/pulp-insert.webp", "Moulded fibre insert", "protective-cushioning"], ["/images/mailer.webp", "Fibre mailer", "outer-carton"],
      ].map(([image, title, category]) => <button type="button" key={title} className="concept-choice" onClick={() => onChange({ ...draft, previewImage: image, previewMode: "complete", components: [...draft.components, newComponent(draft.id, category as Component["category"])] })}><Image src={image} alt="" width={100} height={60} sizes="100px" /><span>{title}<small>Provisional direction</small></span></button>)}</div>}
      {draft.mode === "improve" && <div className="baseline-import-row"><SelectField label="Import a local project baseline" value={existingProjectId} options={[{ value: "", label: "Choose an existing project" }, ...projects.filter((project) => project.status !== "archived").map((project) => ({ value: project.id, label: project.name }))]} onChange={setExistingProjectId} /><button type="button" className="secondary-btn" disabled={!existingProjectId} onClick={() => { const project = projects.find((item) => item.id === existingProjectId); if (project) onImportExisting(project); }}>Use existing project</button><span className="creation-field-hint">Imports a local baseline into this new brief; it does not edit the source project.</span></div>}
      <div className="baseline-toolbar"><SelectField label="Initialize assembly from a preset" value={assemblyTemplateId} options={[{ value: "", label: "Choose assembly" }, { value: "glass", label: "Corrugated bottle transit pack" }, { value: "electronics", label: "Laptop shipper with pulp cushions" }]} onChange={setAssemblyTemplateId} /><button type="button" className="secondary-btn" disabled={!assemblyTemplateId} onClick={loadComponentTemplate}>Add assembly template</button><button type="button" className="secondary-btn" title="Choose a packaging reference image" onClick={() => document.getElementById("packaging-reference-input")?.click()}><ImagePlusFallback /> Packaging image</button><input id="packaging-reference-input" className="file-input" type="file" accept="image/*" aria-label="Upload existing packaging image" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; try { const previewImage = await imageFileToDataUrl(file); onChange({ ...draft, previewImage, previewMode: "complete" }); toast.success("Packaging reference image added."); } catch (error) { toast.error(error instanceof Error ? error.message : "The image could not be read."); } }} />
        <button type="button" className="tool-btn" title="Engineering geometry import is planned for the Anatomy workspace and is not available in this prototype." disabled><FileUp size={12} /> Engineering file · coming soon</button>
      </div>
      {draft.mode === "create" && draft.components.length === 0 && <p className="creation-inline-note">No existing package is assumed. You can define a product first and add a provisional concept later.</p>}
      {draft.mode === "improve" && draft.components.length === 0 && <div className="empty-input-state"><Box size={15} /><span>No existing packaging baseline is defined yet.</span><button type="button" className="secondary-btn" onClick={() => addPackagingComponent()}>Add first component</button></div>}
      {draft.components.length > 0 && <div className="component-tree"><div className="creation-subhead"><div><strong>Assembly hierarchy</strong><span>{draft.components.length} components · selected IDs remain project-scoped</span></div><button type="button" className="secondary-btn" onClick={() => addPackagingComponent()}><Plus size={12} /> Add component</button></div>
        {draft.components.map((component) => <div className={"component-editor" + (component.parentId ? " child-component" : "")} key={component.id}>
          <div className="component-editor-head"><span className="component-tree-mark">{component.parentId ? "└" : "▣"}</span><TextField label="Component name" value={component.name} onChange={(value) => updateComponent(component.id, { name: value })} placeholder="Component name" /><SelectField label="Component category" value={component.category ?? "other"} options={componentCategories.map((value) => ({ value, label: categoryLabel(value) }))} onChange={(value) => updateComponent(component.id, { category: value as Component["category"] })} /><button type="button" className="icon-action" aria-label={"Duplicate " + component.name} onClick={() => duplicateComponent(component)}><Copy size={13} /></button><button type="button" className="icon-action danger-text" aria-label={"Remove " + component.name} onClick={() => onChange({ ...draft, components: draft.components.filter((item) => item.id !== component.id).map((item) => item.parentId === component.id ? { ...item, parentId: undefined } : item) })}><Trash2 size={13} /></button></div>
          <div className="component-editor-fields"><TextField label="Material" value={component.material ?? ""} onChange={(value) => updateComponent(component.id, { material: value })} placeholder="Known material or unknown" /><TextField label="Quantity" type="number" min={1} value={component.quantity ?? 1} onChange={(value) => updateComponent(component.id, { quantity: Math.max(1, Number(value) || 1) })} /><TextField label="Length (mm)" type="number" min={0} value={component.dimensions?.length ?? ""} onChange={(value) => updateComponent(component.id, { dimensions: { ...(component.dimensions ?? { length: null, width: null, height: null, unit: "mm" as const, weightGrams: null }), length: value === "" ? null : Number(value) } })} placeholder="Unknown" /><TextField label="Width (mm)" type="number" min={0} value={component.dimensions?.width ?? ""} onChange={(value) => updateComponent(component.id, { dimensions: { ...(component.dimensions ?? { length: null, width: null, height: null, unit: "mm" as const, weightGrams: null }), width: value === "" ? null : Number(value) } })} placeholder="Unknown" /><TextField label="Height (mm)" type="number" min={0} value={component.dimensions?.height ?? ""} onChange={(value) => updateComponent(component.id, { dimensions: { ...(component.dimensions ?? { length: null, width: null, height: null, unit: "mm" as const, weightGrams: null }), height: value === "" ? null : Number(value) } })} placeholder="Unknown" /><TextField label="Thickness (mm)" type="number" min={0} step={0.1} value={component.thicknessMm ?? ""} onChange={(value) => updateComponent(component.id, { thicknessMm: value === "" ? null : Number(value) })} placeholder="Unknown" /><TextField label="Est. weight (g)" type="number" min={0} value={component.estimatedWeightGrams ?? ""} onChange={(value) => updateComponent(component.id, { estimatedWeightGrams: value === "" ? null : Number(value) })} placeholder="Unknown" /><TextField label="Est. cost" type="number" min={0} step={0.01} value={component.estimatedCost ?? ""} onChange={(value) => updateComponent(component.id, { estimatedCost: value === "" ? null : Number(value) })} placeholder="Unknown" /><TextField label="Protection function" value={component.protectionFunction ?? ""} onChange={(value) => updateComponent(component.id, { protectionFunction: value })} placeholder="e.g. Separates bottles" /><SelectField label="Parent component" value={component.parentId ?? ""} options={[{ value: "", label: "Assembly root" }, ...draft.components.filter((item) => item.id !== component.id && !componentDescendants(draft.components, component.id).has(item.id)).map((item) => ({ value: item.id, label: item.name }))]} onChange={(value) => updateComponent(component.id, { parentId: (value || undefined) as Component["id"] | undefined })} /></div>
        </div>)}
        <div className="component-add-row">{componentCategories.map((category) => <button type="button" key={category} className="text-action" onClick={() => addPackagingComponent(category)}><Plus size={11} /> {categoryLabel(category)}</button>)}</div>
      </div>}
    </section>}
    <section className="creation-section"><div className="creation-subhead"><div><strong>Demonstration presets</strong><span>Load a complete editable starting brief for each entry mode.</span></div></div><div className="preset-choice-grid">{creationPresets.map((preset) => <button type="button" key={preset.id} className="creation-preset-card" onClick={() => onPreset(preset.id)}><Image src={preset.image} alt="" width={96} height={64} sizes="96px" /><span><strong>{preset.title}</strong><small>{preset.description}</small></span></button>)}</div></section>
  </div>;

  if (stage === 1) return <RequirementsStage draft={draft} onChange={onChange} />;

  if (stage === 2) return <div className="stage-panel-stack">
    <div className="stage-intro"><p className="eyebrow"><span className="eyebrow-dot" /> 03 · Journey</p><h2>Where does the package go?</h2><p>Describe known stages, handling, and environments. Unknown duration or exposure is an acceptable starting point.</p></div>
    <div className="journey-rail" aria-label="Product journey overview">{draft.journey.map((stage, index) => <div key={stage.id} className="journey-rail-stage"><span>{String(index + 1).padStart(2, "0")}</span><strong>{stage.name}</strong>{index < draft.journey.length - 1 && <i />}</div>)}</div>
    <div className="journey-stage-list">{draft.journey.map((stage, index) => <JourneyStageEditor key={stage.id} stage={stage} index={index} draft={draft} onChange={onChange} />)}</div>
    <button type="button" className="secondary-btn" onClick={() => onChange({ ...draft, journey: [...draft.journey, { id: entityId(draft.id, "journey", crypto.randomUUID()), name: "New journey stage", duration: "", transportation: "unknown", handling: "", temperatureC: null, humidityPercent: null, stacking: "", shockExposure: "unknown", vibrationExposure: "unknown", storageConditions: "", environmentalHazards: "", packagingAdded: [], packagingRemoved: [], unknownFields: [] }] })}><Plus size={13} /> Add journey stage</button>
    <div className="creation-note"><AlertTriangle size={14} /><span>Transport hazards and durations are customer-entered assumptions until supported by measurements or test evidence.</span></div>
  </div>;

  if (stage === 3) return <ObjectivesStage draft={draft} onChange={onChange} />;
  return <ReviewStage draft={draft} />;
}
