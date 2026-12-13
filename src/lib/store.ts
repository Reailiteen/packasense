"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import {
  cloneProject, defaultJourney, emptyProduct, emptyProjectBudget, entityId, emptyRecords,
  latestRevision, normalizeTags, projectSetupSchema, rebaseCreationDraft,
  type CurrentStatus, type Project, type ProjectActivity, type ProjectId,
  type ProjectCreationDraft, type ProjectSetup, type Revision, type Validation, type ValidationResult,
} from "@/lib/project";
import {
  ensureTwinProjectData,
  forkTwinSnapshot,
  makeTwinChange,
  markAffectedEvidenceStale,
  snapshotChangedComponentIds,
  resolveTwinSnapshot,
  validationInputs,
  type TwinSnapshot,
} from "@/lib/digital-twin";
import { seededActivity, seededProjects } from "@/lib/seed";
import { findTemplate } from "@/lib/templates";
import { copyCartonCase } from "@/lib/carton-case";

export type ViewportPreferences = {
  zoom: number;
  projection: "perspective" | "orthographic";
  showGrid: boolean;
};

export type ProjectWorkspacePreferences = {
  selectedComponents: Record<ProjectId, string | null>;
  analyticalLayers: Record<ProjectId, string[]>;
  viewport: Record<ProjectId, ViewportPreferences>;
};

export type AppPreferences = ProjectWorkspacePreferences & {
  railCollapsed: boolean;
  galleryView: "grid" | "list";
  revisionSelections: Record<ProjectId, Revision["id"]>;
};

type ProjectStore = {
  projects: Project[];
  activity: ProjectActivity[];
  creationDrafts: ProjectCreationDraft[];
  anatomyDrafts: Record<string, TwinSnapshot>;
  preferences: AppPreferences;
  hydrated: boolean;
  storageIssue: "unavailable" | "invalid" | "write" | null;
  rehydrate: () => Promise<void>;
  setHydrated: (value: boolean) => void;
  setGalleryView: (view: "grid" | "list") => void;
  toggleRail: () => void;
  selectRevision: (projectId: ProjectId, revision: Revision) => void;
  createProject: (setup: ProjectSetup, templateId?: string, action?: "created" | "imported") => ProjectId;
  createProjectFromBrief: (draft: ProjectCreationDraft) => ProjectId;
  saveCartonCase: (cutoutMm: number) => ProjectId;
  saveCreationDraft: (draft: ProjectCreationDraft) => ProjectCreationDraft;
  deleteCreationDraft: (id: ProjectId) => void;
  updateProject: (id: ProjectId, setup: ProjectSetup) => void;
  createRevision: (id: ProjectId, sourceRevisionId?: string) => Revision | undefined;
  saveDigitalTwinSnapshot: (id: ProjectId, snapshot: TwinSnapshot) => boolean;
  planValidation: (id: ProjectId, input: { name: string; revisionId: Revision["id"]; componentId?: string; requirementIds: Validation["requirementIds"]; method: string; successCriterion: string }) => boolean;
  recordValidationResult: (id: ProjectId, checkId: Validation["id"], input: Pick<ValidationResult, "testedAt" | "outcome" | "observation" | "sourceReference">) => boolean;
  referenceValidationResult: (id: ProjectId, checkId: Validation["id"], sourceCheckId: Validation["id"], resultId: string) => boolean;
  setDigitalTwinDraft: (id: ProjectId, revisionId: string, snapshot: TwinSnapshot) => void;
  discardDigitalTwinDraft: (id: ProjectId, revisionId: string) => void;
  renameProject: (id: ProjectId, name: string) => void;
  duplicateProject: (id: ProjectId) => ProjectId | undefined;
  archiveProject: (id: ProjectId) => void;
  restoreProject: (id: ProjectId) => void;
  deleteProject: (id: ProjectId) => void;
  resetToSeed: () => void;
};

function uniqueProjectId(name: string): ProjectId {
  const normalized = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const slug = normalized
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 42) || "project";
  return slug + "-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

function withActivity(
  current: ProjectStore,
  project: Project,
  type: ProjectActivity["type"],
  at = new Date().toISOString(),
): { project: Project; activity: ProjectActivity[] } {
  const activity: ProjectActivity = {
    id: entityId(project.id, "activity", crypto.randomUUID()),
    projectId: project.id,
    projectName: project.name,
    type,
    at,
  };
  const normalized = ensureTwinProjectData(project);
  const updated: Project = { ...normalized, updatedAt: at, activity: [activity, ...project.activity].slice(0, 20) };
  return {
    project: updated,
    activity: [activity, ...current.activity].slice(0, 40),
  };
}

function recordActivity(
  current: ProjectStore,
  project: Project,
  type: ProjectActivity["type"],
  at?: string,
): Pick<ProjectStore, "projects" | "activity"> {
  const result = withActivity(current, project, type, at);
  return {
    projects: current.projects.map((item) => item.id === project.id ? result.project : item),
    activity: result.activity,
  };
}

const defaultPreferences = (): AppPreferences => ({
  railCollapsed: false,
  galleryView: "grid",
  revisionSelections: {},
  selectedComponents: {},
  analyticalLayers: {},
  viewport: {},
});

const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

type PersistedProjectState = Pick<ProjectStore, "projects" | "activity" | "creationDrafts" | "preferences">;
type MissingValue = typeof missingValue;
const missingValue = Symbol("missing");

class InvalidPersistedDataError extends Error {}

let lastStoredState: unknown | MissingValue = missingValue;
let storageIssue: ProjectStore["storageIssue"] = null;
let skipNextStorageWrite = false;
let suppressStorageWrites = false;
let applyMergedState: ((state: PersistedProjectState) => void) | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function equalPersistedValue(left: unknown | MissingValue, right: unknown | MissingValue): boolean {
  if (left === missingValue || right === missingValue) return left === right;
  if (left === right) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right)
      && left.length === right.length
      && left.every((item, index) => equalPersistedValue(item, right[index]));
  }
  if (isRecord(left) || isRecord(right)) {
    if (!isRecord(left) || !isRecord(right)) return false;
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length
      && leftKeys.every((key, index) => key === rightKeys[index]
        && equalPersistedValue(left[key], right[key]));
  }
  return false;
}

// Persistence writes the full saved slice after every store update. Compare the stale
// tab's state with its last read and merge it into the newest browser copy before writing.
function mergePersistedValue(
  base: unknown | MissingValue,
  local: unknown | MissingValue,
  remote: unknown | MissingValue,
): unknown | MissingValue {
  if (equalPersistedValue(local, base)) return remote;
  if (equalPersistedValue(remote, base) || equalPersistedValue(local, remote)) return local;

  if (isRecord(base) && isRecord(local) && isRecord(remote)) {
    const merged: Record<string, unknown> = {};
    const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)]);
    for (const key of keys) {
      const value = mergePersistedValue(
        Object.hasOwn(base, key) ? base[key] : missingValue,
        Object.hasOwn(local, key) ? local[key] : missingValue,
        Object.hasOwn(remote, key) ? remote[key] : missingValue,
      );
      if (value !== missingValue) merged[key] = value;
    }
    return merged;
  }

  const isEntityArray = (value: unknown | MissingValue): value is Array<Record<string, unknown>> | MissingValue =>
    value === missingValue || (Array.isArray(value) && value.every((item) => isRecord(item) && typeof item.id === "string"));
  if (isEntityArray(base) && isEntityArray(local) && isEntityArray(remote)) {
    const byId = (items: Array<Record<string, unknown>> | MissingValue) => new Map(
      items === missingValue ? [] : items.map((item) => [item.id as string, item] as const),
    );
    const baseItems = byId(base);
    const localItems = byId(local);
    const remoteItems = byId(remote);
    const ids = [...new Set([...remoteItems.keys(), ...localItems.keys(), ...baseItems.keys()])];
    const merged: Record<string, unknown>[] = [];
    for (const id of ids) {
      const baseItem = baseItems.get(id);
      const localItem = localItems.get(id);
      const remoteItem = remoteItems.get(id);
      if (baseItem && !localItem) {
        if (remoteItem && !equalPersistedValue(remoteItem, baseItem)) merged.push(remoteItem);
        continue;
      }
      if (baseItem && !remoteItem) {
        if (localItem && !equalPersistedValue(localItem, baseItem)) merged.push(localItem);
        continue;
      }
      const item = mergePersistedValue(
        baseItem ?? missingValue,
        localItem ?? missingValue,
        remoteItem ?? missingValue,
      );
      if (item !== missingValue && isRecord(item)) merged.push(item);
    }
    return merged;
  }

  return local;
}

function persistedEnvelopeState(raw: string): Record<string, unknown> {
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    storageIssue = "invalid";
    skipNextStorageWrite = true;
    throw new InvalidPersistedDataError("Saved project data is not valid JSON.");
  }
  if (!isRecord(envelope) || !isRecord(envelope.state)) {
    storageIssue = "invalid";
    skipNextStorageWrite = true;
    throw new InvalidPersistedDataError("Saved project data has an invalid format.");
  }
  return envelope.state;
}

const projectStorage: StateStorage = {
  getItem: (name) => {
    let raw: string | null;
    try {
      raw = window.localStorage.getItem(name);
    } catch (error) {
      storageIssue = "unavailable";
      skipNextStorageWrite = true;
      throw error;
    }
    if (raw === null) {
      lastStoredState = missingValue;
      storageIssue = null;
      skipNextStorageWrite = false;
      return null;
    }
    try {
      lastStoredState = persistedEnvelopeState(raw);
      storageIssue = null;
      skipNextStorageWrite = false;
      return raw;
    } catch (error) {
      storageIssue = "invalid";
      skipNextStorageWrite = true;
      throw error;
    }
  },
  setItem: (name, value) => {
    if (suppressStorageWrites) return;
    if (skipNextStorageWrite) {
      skipNextStorageWrite = false;
      return;
    }
    if (storageIssue && storageIssue !== "write") {
      throw new Error("Saved project data could not be read. Retry before saving changes.");
    }
    try {
      const localEnvelope = JSON.parse(value) as { state?: unknown; [key: string]: unknown };
      if (!isRecord(localEnvelope.state)) throw new Error("Project state could not be saved.");
      const localState = localEnvelope.state;
      const remoteRaw = window.localStorage.getItem(name);
      const remoteState = remoteRaw === null
        ? (lastStoredState === missingValue ? missingValue : lastStoredState)
        : persistedEnvelopeState(remoteRaw);
      const merged = mergePersistedValue(lastStoredState, localState, remoteState);
      if (!isRecord(merged)) throw new Error("Project state could not be merged.");
      const serialized = JSON.stringify({ ...localEnvelope, state: merged });
      window.localStorage.setItem(name, serialized);
      lastStoredState = merged;
      storageIssue = null;

      if (!equalPersistedValue(merged, localState) && applyMergedState) {
        const synchronized: PersistedProjectState = {
          projects: Array.isArray(merged.projects) ? merged.projects.map((project) => upgradeProject(project as Project)) : [],
          activity: Array.isArray(merged.activity) ? merged.activity as ProjectActivity[] : [],
          creationDrafts: Array.isArray(merged.creationDrafts) ? merged.creationDrafts as ProjectCreationDraft[] : [],
          preferences: { ...defaultPreferences(), ...(isRecord(merged.preferences) ? merged.preferences as Partial<AppPreferences> : {}) },
        };
        suppressStorageWrites = true;
        try { applyMergedState(synchronized); } finally { suppressStorageWrites = false; }
      }
    } catch (error) {
      storageIssue = error instanceof InvalidPersistedDataError ? "invalid" : "write";
      throw error;
    }
  },
  removeItem: (name) => {
    window.localStorage.removeItem(name);
    lastStoredState = missingValue;
    storageIssue = null;
  },
};

function initialState() {
  return {
    projects: seededProjects.map((project) => upgradeProject(structuredClone(project))),
    activity: seededActivity.map((activity) => structuredClone(activity)),
    creationDrafts: [],
    anatomyDrafts: {},
    preferences: defaultPreferences(),
    hydrated: false,
    storageIssue: null as ProjectStore["storageIssue"],
  };
}

function upgradeProject(value: Project): Project {
  const project = value as Project & Partial<Project>;
  const product = project.product ?? { id: entityId(project.id, "product", "primary"), name: project.name };
  const fallbackProduct = {
    ...emptyProduct(project.id, "primary", product.name),
    id: product.id,
    category: project.category ?? "",
    image: project.preview?.src ?? null,
  };
  return ensureTwinProjectData({
    ...emptyRecords(),
    ...project,
    product,
    mode: project.mode ?? "improve",
    products: Array.isArray(project.products) ? project.products : [fallbackProduct],
    compatibilityRules: Array.isArray(project.compatibilityRules) ? project.compatibilityRules : [],
    discoveredMaterial: project.discoveredMaterial ?? null,
    journey: Array.isArray(project.journey) ? project.journey : defaultJourney(project.id),
    budget: project.budget ?? emptyProjectBudget(),
    assumptions: Array.isArray(project.assumptions) ? project.assumptions : [],
    evidenceGaps: Array.isArray(project.evidenceGaps) ? project.evidenceGaps : [],
  });
}

function projectFromCreationDraft(draft: ProjectCreationDraft, id: ProjectId): Project {
  const scoped = rebaseCreationDraft(draft, id);
  const projectName = scoped.name.trim();
  const primary = scoped.products[0];
  const materialName = scoped.discoveredMaterial?.name ?? "";
  const productName = primary?.name ?? (materialName || projectName);
  const missingDimension = scoped.products.some((product) =>
    product.dimensions.length === null || product.dimensions.width === null || product.dimensions.height === null,
  );
  const missingWeight = scoped.products.some((product) => product.dimensions.weightGrams === null);
  const evidenceGaps: Project["evidenceGaps"] = [];
  const addGap = (key: string, name: string, detail: string, priority: "critical" | "recommended" | "optional") => {
    evidenceGaps.push({ id: entityId(id, "evidence-gap", key), name, detail, priority, status: "open" });
  };
  if (missingDimension) addGap("product-dimensions", "Product dimensions", "Measured product dimensions have not been provided for every product.", "recommended");
  if (missingWeight) addGap("product-weight", "Product weight", "Measured product weight is still needed to refine the protection brief.", "recommended");
  if (scoped.requirements.length === 0) addGap("initial-requirements", "Initial engineering requirements", "No engineering requirements have been selected; confirm protection and handling needs before concept review.", "recommended");
  if (scoped.requirements.some((requirement) => requirement.priority === "unknown")) addGap("requirement-importance", "Requirement importance", "One or more selected requirements have unknown importance and need customer review.", "recommended");
  if (scoped.journey.some((stage) => stage.transportation === "unknown" || stage.unknownFields.length > 0 || !stage.duration)) addGap("journey-characterization", "Journey conditions", "One or more journey stages still need duration, handling, transportation, or environmental information.", "recommended");
  if (scoped.mode === "discover" && scoped.discoveredMaterial) {
    const unknownProperties = Object.entries(scoped.discoveredMaterial.properties).filter(([, property]) => property.unknown).map(([name]) => name);
    if (unknownProperties.length) addGap("material-characterization", "Material characterization", "Unknown properties: " + unknownProperties.join(", ") + ". Experimental applications remain unvalidated.", "critical");
  }
  addGap("physical-validation", "Physical validation", "No physical test results have been supplied for this new project.", "recommended");
  const now = new Date().toISOString();
  const setup = projectSetupSchema.parse({
    name: projectName,
    product: productName,
    category: scoped.category || scoped.discoveredMaterial?.category || "",
    classification: scoped.classification || "",
    description: scoped.description || "",
    tags: normalizeTags(scoped.tags),
  });
  const materialAssignments = scoped.components.filter((component) => component.material?.trim()).map((component) => ({
    id: entityId(id, "material", component.id.slice(component.id.lastIndexOf(":") + 1)),
    name: component.material!,
    componentId: component.id,
    family: component.material!,
    specification: component.material!,
    source: component.source,
    status: "planned" as const,
    note: "Material listed in the project baseline; properties have not been verified.",
  }));
  const revision: Revision = { id: entityId(id, "revision", "v1-0"), label: "v1.0", createdAt: now, note: "Initial engineering brief" };
  return {
    ...emptyRecords(),
    ...setup,
    id,
    mode: scoped.mode,
    product: { id: primary?.id ?? entityId(id, "product", "material-study"), name: productName },
    products: scoped.products,
    compatibilityRules: scoped.compatibilityRules,
    discoveredMaterial: scoped.discoveredMaterial,
    components: scoped.components,
    materialAssignments,
    requirements: scoped.requirements.map((requirement) => ({ ...requirement, status: "planned" as const })),
    objectives: scoped.objectives.map((objective) => ({ ...objective, status: "planned" as const })),
    constraints: scoped.constraints,
    journey: scoped.journey,
    budget: scoped.budget,
    assumptions: scoped.assumptions,
    evidenceGaps,
    status: "draft",
    preview: {
      src: scoped.previewImage ?? primary?.image ?? (scoped.mode === "discover" ? "/images/material-date-palm-fiber.webp" : "/images/blank-kraft.webp"),
      alt: scoped.mode === "discover" ? "Illustrative material sample for an experimental packaging study" : "Product reference image for " + productName,
      position: "50% 50%",
    },
    createdAt: now,
    updatedAt: now,
    revisions: [revision],
    activity: [],
  };
}

function resetPayload() {
  return {
    ...initialState(),
    hydrated: true,
  };
}

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set, get) => ({
      ...initialState(),
      setHydrated: (value) => set({ hydrated: value }),
      rehydrate: async () => {
        try {
          await useProjectStore.persist.rehydrate();
        } catch {
          // The recovery notice exposes retry and backup options without discarding stored bytes.
        } finally {
          set({ hydrated: true, storageIssue });
        }
      },
      setGalleryView: (view) => set((state) => ({ preferences: { ...state.preferences, galleryView: view } })),
      toggleRail: () => set((state) => ({ preferences: { ...state.preferences, railCollapsed: !state.preferences.railCollapsed } })),
      saveCartonCase: (cutoutMm) => {
        const id = uniqueProjectId("carton-case");
        const project = copyCartonCase(cutoutMm, id);
        const before = get();
        const updated = withActivity(before, project, "created");
        try {
          set({ projects: [updated.project, ...before.projects], activity: updated.activity, preferences: { ...before.preferences, revisionSelections: { ...before.preferences.revisionSelections, [id]: project.revisions[1].id } } });
        } catch (error) {
          // Zustand updates memory before persistence; restore it if localStorage rejects the write.
          try { set({ projects: before.projects, activity: before.activity, preferences: before.preferences }); } catch { /* The previous persisted data remains intact. */ }
          throw error;
        }
        return id;
      },
      selectRevision: (projectId, revision) => set((state) => ({
        preferences: {
          ...state.preferences,
          revisionSelections: { ...state.preferences.revisionSelections, [projectId]: revision.id },
        },
        projects: state.projects.map((project) => project.id === projectId
          ? {
              ...project,
              revisions: project.revisions.some((item) => item.id === revision.id)
                ? project.revisions
                : [...project.revisions, revision],
            }
          : project),
      })),
      createProject: (rawSetup, templateId, action = "created") => {
        const setup = projectSetupSchema.parse({ ...rawSetup, tags: normalizeTags(rawSetup.tags) });
        const template = findTemplate(templateId);
        const id = uniqueProjectId(setup.name);
        const now = new Date().toISOString();
        const revision: Revision = {
          id: entityId(id, "revision", "v1-0"),
          label: "v1.0",
          createdAt: now,
          note: "Initial project",
        };
        const project: Project = {
          ...emptyRecords(),
          id,
          name: setup.name,
          product: { id: entityId(id, "product", "primary"), name: setup.product || setup.name },
          mode: "create",
          products: [{
            ...emptyProduct(id, "primary", setup.product || setup.name),
            category: setup.category,
            image: template?.image.src ?? null,
          }],
          compatibilityRules: [],
          discoveredMaterial: null,
          journey: defaultJourney(id),
          budget: emptyProjectBudget(),
          assumptions: [],
          evidenceGaps: [],
          category: setup.category,
          classification: setup.classification,
          description: setup.description,
          tags: setup.tags,
          status: "draft",
          preview: template?.image ?? {
            src: "/images/blank-kraft.webp",
            alt: "Open uncoated kraft shipper, a reusable concept image for this new packaging project",
            position: "50% 50%",
          },
          createdAt: now,
          updatedAt: now,
          revisions: [revision],
          activity: [],
        };
        set((state) => {
          const updated = withActivity(state, project, action);
          return {
            projects: [updated.project, ...state.projects],
            activity: updated.activity,
            preferences: {
              ...state.preferences,
              revisionSelections: { ...state.preferences.revisionSelections, [id]: revision.id },
            },
          };
        });
        return id;
      },
      createProjectFromBrief: (draft) => {
        if (!draft.name.trim()) throw new Error("Enter a project name before creating the project.");
        if (draft.mode === "discover" && !draft.discoveredMaterial?.name.trim()) throw new Error("Enter a material name before creating a Discover project.");
        if (draft.mode !== "discover" && (draft.products.length === 0 || draft.products.some((product) => !product.name.trim()))) throw new Error("Name or remove each product before creating the project.");
        if (draft.mode === "improve" && draft.components.length === 0) throw new Error("Add an existing packaging component before creating an Improve project.");
        const occupied = get().projects.some((project) => project.id === draft.id);
        const id = draft.id !== "new-project" && !occupied ? draft.id : uniqueProjectId(draft.name || "packaging-project");
        const project = projectFromCreationDraft(draft, id);
        set((state) => {
          const updated = withActivity(state, project, "created");
          return {
            projects: [updated.project, ...state.projects],
            activity: updated.activity,
            creationDrafts: state.creationDrafts.filter((item) => item.id !== draft.id),
            preferences: {
              ...state.preferences,
              revisionSelections: { ...state.preferences.revisionSelections, [id]: project.revisions[0].id },
            },
          };
        });
        return id;
      },
      saveCreationDraft: (draft) => {
        let saved = draft;
        const occupied = get().projects.some((project) => project.id === draft.id);
        if (draft.id === "new-project" || occupied) {
          saved = rebaseCreationDraft(draft, uniqueProjectId(draft.name || "untitled-project"));
        }
        saved = { ...saved, updatedAt: new Date().toISOString() };
        set((state) => ({
          creationDrafts: [saved, ...state.creationDrafts.filter((item) => item.id !== saved.id)],
        }));
        return saved;
      },
      deleteCreationDraft: (id) => set((state) => ({
        creationDrafts: state.creationDrafts.filter((draft) => draft.id !== id),
      })),
      renameProject: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const current = get();
        const project = current.projects.find((item) => item.id === id);
        if (!project || project.name === trimmed) return;
        const renamed: Project = {
          ...project,
          name: trimmed,
          product: project.product.name === project.name ? { ...project.product, name: trimmed } : project.product,
        };
        set((state) => recordActivity(state, renamed, "renamed"));
      },
      updateProject: (id, rawSetup) => {
        const setup = projectSetupSchema.parse({ ...rawSetup, tags: normalizeTags(rawSetup.tags) });
        set((state) => {
          const project = state.projects.find((item) => item.id === id);
          if (!project || project.status === "archived") return state;
          const nameBeforeEdit = project.name;
          const updated: Project = {
            ...project,
            ...setup,
            product: {
              ...project.product,
              name: project.product.name === nameBeforeEdit || project.product.name === project.name
                ? (setup.product || setup.name)
                : (setup.product || project.product.name),
            },
          };
          return recordActivity(state, updated, "updated");
        });
      },
      createRevision: (id, requestedSourceRevisionId) => {
        let created: Revision | undefined;
        set((state) => {
          const project = state.projects.find((item) => item.id === id);
          if (!project || project.status === "archived") return state;
          const current = latestRevision(project);
          const currentLabel = /^v(\d+)\.(\d+)$/.exec(current.label);
          const nextLabel = currentLabel
            ? `v${currentLabel[1]}.${Number(currentLabel[2]) + 1}`
            : `v1.${project.revisions.length}`;
          created = {
            id: entityId(id, "revision", crypto.randomUUID()),
            label: nextLabel,
            createdAt: new Date().toISOString(),
            note: "New project revision",
          };
          const normalized = ensureTwinProjectData(project);
          const sourceRevisionId = requestedSourceRevisionId ?? state.preferences.revisionSelections[id] ?? latestRevision(project).id;
          const sourceSnapshot = normalized.digitalTwin?.snapshots[sourceRevisionId]
            ?? normalized.digitalTwin?.snapshots[latestRevision(project).id];
          const snapshots = { ...(normalized.digitalTwin?.snapshots ?? {}) };
          if (sourceSnapshot) snapshots[created.id] = forkTwinSnapshot(sourceSnapshot, created);
          const updated = {
            ...normalized,
            digitalTwin: { version: 1 as const, snapshots },
            revisions: [...project.revisions, created] as [Revision, ...Revision[]],
          };
          const activity = recordActivity(state, updated, "revised");
          return {
            ...activity,
            preferences: {
              ...state.preferences,
              revisionSelections: { ...state.preferences.revisionSelections, [id]: created.id },
            },
          };
        });
        return created;
      },
      setDigitalTwinDraft: (id, revisionId, snapshot) => set((state) => ({
        anatomyDrafts: { ...state.anatomyDrafts, [`${id}@${revisionId}`]: snapshot },
      })),
      discardDigitalTwinDraft: (id, revisionId) => set((state) => {
        const anatomyDrafts = { ...state.anatomyDrafts };
        delete anatomyDrafts[`${id}@${revisionId}`];
        return { anatomyDrafts };
      }),
      planValidation: (id, input) => {
        let saved = false;
        set((state) => {
          const project = state.projects.find((item) => item.id === id);
          if (!project || project.status === "archived" || !project.revisions.some((revision) => revision.id === input.revisionId) || !input.name.trim() || !input.method.trim() || !input.successCriterion.trim()) return state;
          const snapshot = resolveTwinSnapshot(project, input.revisionId);
          if (input.componentId && !snapshot.components.some((item) => item.id === input.componentId)) return state;
          if (input.requirementIds.some((requirementId) => !project.requirements.some((item) => item.id === requirementId))) return state;
          const check: Validation = { id: entityId(id, "validation", crypto.randomUUID()), name: input.name.trim(), revisionId: input.revisionId, source: "project", status: "planned", note: "", requirementIds: input.requirementIds, simulationIds: [], check: { componentId: input.componentId, method: input.method.trim(), successCriterion: input.successCriterion.trim(), results: [] } };
          saved = true;
          return recordActivity(state, { ...project, validation: [...project.validation, check] }, "updated");
        });
        return saved;
      },
      recordValidationResult: (id, checkId, input) => {
        let saved = false;
        set((state) => {
          const project = state.projects.find((item) => item.id === id);
          const check = project?.validation.find((item) => item.id === checkId);
          if (!project || project.status === "archived" || !check?.check || !project.revisions.some((revision) => revision.id === check.revisionId) || !input.testedAt || !input.observation.trim() || !input.sourceReference.trim() || !["met", "did-not-meet", "inconclusive"].includes(input.outcome)) return state;
          const snapshot = resolveTwinSnapshot(project, check.revisionId);
          if (check.check.componentId && !snapshot.components.some((item) => item.id === check.check?.componentId)) return state;
          const result: ValidationResult = { ...input, observation: input.observation.trim(), sourceReference: input.sourceReference.trim(), id: crypto.randomUUID(), revisionId: check.revisionId, testedInputs: validationInputs(snapshot, project, check.requirementIds, check.check.componentId) };
          const validation = project.validation.map((item) => item.id === checkId ? { ...item, status: "recorded" as const, check: { ...check.check!, results: [...check.check!.results, result] } } : item);
          saved = true;
          return recordActivity(state, { ...project, validation }, "updated");
        });
        return saved;
      },
      referenceValidationResult: (id, checkId, sourceCheckId, resultId) => {
        let saved = false;
        set((state) => {
          const project = state.projects.find((item) => item.id === id);
          const target = project?.validation.find((item) => item.id === checkId);
          const source = project?.validation.find((item) => item.id === sourceCheckId);
          const result = source?.check?.results.find((item) => item.id === resultId);
          const sourceIndex = project?.revisions.findIndex((revision) => revision.id === result?.revisionId) ?? -1;
          const targetIndex = project?.revisions.findIndex((revision) => revision.id === target?.revisionId) ?? -1;
          if (!project || project.status === "archived" || !target?.check || !result || sourceIndex < 0 || targetIndex <= sourceIndex || target.check.priorResults?.some((item) => item.checkId === sourceCheckId && item.resultId === resultId)) return state;
          const validation = project.validation.map((item) => item.id === checkId ? { ...item, check: { ...target.check!, priorResults: [...(target.check!.priorResults ?? []), { checkId: sourceCheckId, resultId }] } } : item);
          saved = true;
          return recordActivity(state, { ...project, validation }, "updated");
        });
        return saved;
      },
      saveDigitalTwinSnapshot: (id, snapshot) => {
        let saved = false;
        set((state) => {
          const project = state.projects.find((item) => item.id === id);
          const revision = project?.revisions.find((item) => item.id === snapshot.revisionId);
          if (!project || !revision || snapshot.projectId !== id || snapshot.revisionKind !== "draft" || project.status === "archived") return state;
          const normalized = ensureTwinProjectData(project);
          const previous = normalized.digitalTwin?.snapshots[snapshot.revisionId];
          if (!previous || previous.revisionKind !== "draft") return state;
          const changedIds = snapshotChangedComponentIds(previous, snapshot);
          let nextSnapshot = markAffectedEvidenceStale(snapshot, changedIds);
          if (changedIds.length && nextSnapshot.history.length <= previous.history.length) {
            const generated = changedIds.map((componentId) => {
              const before = previous.components.find((item) => item.id === componentId);
              const after = nextSnapshot.components.find((item) => item.id === componentId);
              const kind = !before ? "added" as const : !after ? "removed" as const : "geometry" as const;
              return makeTwinChange(componentId, kind, "component", before?.name ?? null, after?.name ?? null);
            });
            nextSnapshot = { ...nextSnapshot, history: [...nextSnapshot.history, ...generated] };
          }
          nextSnapshot = { ...nextSnapshot, updatedAt: new Date().toISOString() };
          const updated = {
            ...normalized,
            digitalTwin: {
              version: 1 as const,
              snapshots: { ...(normalized.digitalTwin?.snapshots ?? {}), [snapshot.revisionId]: nextSnapshot },
            },
          };
          const activity = withActivity(state, updated, "updated");
          const anatomyDrafts = { ...state.anatomyDrafts };
          delete anatomyDrafts[`${id}@${snapshot.revisionId}`];
          saved = true;
          return { projects: state.projects.map((item) => item.id === id ? activity.project : item), activity: activity.activity, anatomyDrafts };
        });
        return saved;
      },
      duplicateProject: (id) => {
        const current = get();
        const source = current.projects.find((project) => project.id === id);
        if (!source) return;
        const duplicate = cloneProject(source, uniqueProjectId(source.name));
        duplicate.name = source.name + " copy";
        duplicate.product = {
          ...duplicate.product,
          name: source.product.name === source.name ? duplicate.name : source.product.name,
        };
        duplicate.status = "draft";
        duplicate.previousStatus = undefined;
        duplicate.createdAt = new Date().toISOString();
        duplicate.updatedAt = duplicate.createdAt;
        duplicate.activity = [];
        set((state) => {
          const updated = withActivity(state, duplicate, "duplicated");
          return {
            projects: [updated.project, ...state.projects],
            activity: updated.activity,
            preferences: {
              ...state.preferences,
              revisionSelections: { ...state.preferences.revisionSelections, [duplicate.id]: latestRevision(duplicate).id },
            },
          };
        });
        return duplicate.id;
      },
      archiveProject: (id) => set((state) => {
        const project = state.projects.find((item) => item.id === id);
        if (!project || project.status === "archived") return state;
        const archived: Project = { ...project, status: "archived", previousStatus: project.status as CurrentStatus };
        return recordActivity(state, archived, "archived");
      }),
      restoreProject: (id) => set((state) => {
        const project = state.projects.find((item) => item.id === id);
        if (!project || project.status !== "archived") return state;
        const { previousStatus, ...restored } = project;
        return recordActivity(state, {
          ...restored,
          status: previousStatus ?? "in-progress",
        } as Project, "restored");
      }),
      deleteProject: (id) => set((state) => {
        const project = state.projects.find((item) => item.id === id);
        if (!project) return state;
        const activity: ProjectActivity = {
          id: entityId(project.id, "activity", crypto.randomUUID()),
          projectId: project.id,
          projectName: project.name,
          type: "deleted",
          at: new Date().toISOString(),
        };
        const withoutProject = <Value,>(values: Record<ProjectId, Value>) =>
          Object.fromEntries(Object.entries(values).filter(([key]) => key !== id)) as Record<ProjectId, Value>;
        const revisionSelections = withoutProject(state.preferences.revisionSelections);
        const selectedComponents = withoutProject(state.preferences.selectedComponents);
        const analyticalLayers = withoutProject(state.preferences.analyticalLayers);
        const viewport = withoutProject(state.preferences.viewport);
        return {
          projects: state.projects.filter((item) => item.id !== id),
          activity: [activity, ...state.activity].slice(0, 40),
          creationDrafts: state.creationDrafts.filter((draft) => draft.id !== id),
          preferences: { ...state.preferences, revisionSelections, selectedComponents, analyticalLayers, viewport },
        };
      }),
      resetToSeed: () => set(resetPayload()),
    }),
    {
      name: "packasense:projects",
      version: 3,
      skipHydration: true,
      storage: createJSONStorage(() => typeof window === "undefined" ? serverStorage : projectStorage),
      migrate: (persisted) => {
        const saved = persisted as Partial<ProjectStore> | undefined;
        if (!saved) return {};
        return {
          projects: Array.isArray(saved.projects) ? saved.projects.map(upgradeProject) : [],
          activity: Array.isArray(saved.activity) ? saved.activity : [],
          creationDrafts: Array.isArray(saved.creationDrafts) ? saved.creationDrafts : [],
          preferences: { ...defaultPreferences(), ...(saved.preferences ?? {}) },
        };
      },
      partialize: (state) => ({
        projects: state.projects,
        activity: state.activity,
        creationDrafts: state.creationDrafts,
        preferences: state.preferences,
      }),
      merge: (persisted, current) => {
        if (!persisted || typeof persisted !== "object") return { ...current, hydrated: true };
        const saved = persisted as Partial<Pick<ProjectStore, "projects" | "activity" | "creationDrafts" | "preferences">>;
        return {
          ...current,
          projects: Array.isArray(saved.projects) ? saved.projects.map(upgradeProject) : current.projects,
          activity: Array.isArray(saved.activity) ? saved.activity : current.activity,
          creationDrafts: Array.isArray(saved.creationDrafts) ? saved.creationDrafts : current.creationDrafts,
          preferences: {
            ...current.preferences,
            ...(saved.preferences ?? {}),
          },
          hydrated: true,
        };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) storageIssue ??= "unavailable";
        state?.setHydrated(true);
      },
    },
  ),
);

applyMergedState = (state) => {
  useProjectStore.setState((current) => ({
    ...current,
    projects: state.projects,
    activity: state.activity,
    creationDrafts: state.creationDrafts,
    preferences: state.preferences,
  }));
};
