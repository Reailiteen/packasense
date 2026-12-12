import { z } from "zod";
import type { DigitalTwinProjectData } from "@/lib/digital-twin";

export const projectStatuses = ["in-progress", "in-review", "completed", "draft", "archived"] as const;
export type ProjectStatus = (typeof projectStatuses)[number];
export type CurrentStatus = Exclude<ProjectStatus, "archived">;

export const statusLabels: Record<ProjectStatus, string> = {
  "in-progress": "In Progress",
  "in-review": "In Review",
  completed: "Completed",
  draft: "Draft",
  archived: "Archived",
};

export type Preview = {
  src: string;
  alt: string;
  position: `${number}% ${number}%`;
};

export type ProjectId = string;
export type EntityId<Kind extends string> = `${ProjectId}:${Kind}:${string}`;
export const entityId = <Kind extends string>(projectId: ProjectId, kind: Kind, key: string): EntityId<Kind> =>
  `${projectId}:${kind}:${key}`;

type Entity<Kind extends string> = { id: EntityId<Kind>; name: string };
export type EvidenceStatus = "planned" | "recorded" | "validated";
type Evidence<Kind extends string> = Entity<Kind> & {
  source: "demonstration" | "project";
  status: EvidenceStatus;
  note: string;
};

export type Product = Entity<"product">;
export const productGeometryKinds = ["rectangular", "cylinder", "bottle", "jar", "flat", "flexible", "irregular"] as const;
export type ProductGeometryKind = (typeof productGeometryKinds)[number];
export type ProductDimensions = {
  length: number | null;
  width: number | null;
  height: number | null;
  unit: "mm" | "cm" | "in";
  weightGrams: number | null;
};
export type ProductDefinition = Product & {
  category: string;
  image: string | null;
  geometry: ProductGeometryKind;
  dimensions: ProductDimensions;
  quantity: number;
  material: string;
  fragility: "low" | "moderate" | "high" | "very-high" | "unknown";
  orientation: "any" | "keep-upright" | "fixed-side" | "unknown";
  environmentalSensitivity: string[];
  handlingRestrictions: string[];
  protectionRequirements: string[];
};

export type ProjectMode = "create" | "improve" | "discover";
export type RequirementPriority = "mandatory" | "important" | "flexible" | "not-applicable" | "unknown";
export type EngineeringRequirement = Requirement & {
  category?: string;
  priority?: RequirementPriority;
  linkedProductIds?: ProductDefinition["id"][];
  rationale?: string;
  origin?: "customer" | "suggested" | "preset";
};
export type ProductCompatibilityRule = {
  id: EntityId<"product-rule">;
  type: "separate" | "may-touch" | "upright" | "no-load" | "individual-cushioning" | "environmental-isolation";
  productIds: ProductDefinition["id"][];
};

export const componentCategories = [
  "primary-container", "outer-carton", "internal-divider", "protective-cushioning", "top-insert", "bottom-insert",
  "environmental-barrier", "closure", "label", "handle", "pallet", "stretch-film", "reusable-container", "other",
] as const;
export type ComponentCategory = (typeof componentCategories)[number];
export type Component = Evidence<"component"> & {
  role: "container" | "insert" | "cushion" | "closure" | "liner";
  parentId?: Component["id"];
  category?: ComponentCategory;
  material?: string;
  quantity?: number;
  dimensions?: ProductDimensions;
  thicknessMm?: number | null;
  estimatedWeightGrams?: number | null;
  estimatedCost?: number | null;
  protectionFunction?: string;
};
export type MaterialAssignment = Evidence<"material"> & {
  componentId: Component["id"];
  family: string;
  specification: string;
};
export type Requirement = Evidence<"requirement"> & { componentId?: Component["id"] };
export type ObjectiveKind = "protection" | "recyclability" | "weight" | "presentation" | "thermal" | "freshness"
  | "reduce-material" | "reduce-cost" | "reduce-volume" | "reduce-transport-weight" | "customer-experience"
  | "recycled-content" | "reuse" | "environmental-impact" | "packing-efficiency" | "eliminate-packaging"
  | "consolidate-protection" | "redistribute-protection";
export type Objective = Evidence<"objective"> & { kind: ObjectiveKind; priorityOrder?: number; weight?: number };
export type Constraint = Evidence<"constraint"> & {
  componentId?: Component["id"];
  hard?: boolean;
  value?: number | string | null;
  unit?: string;
  category?: string;
};
export type LifecycleRecord = Evidence<"lifecycle"> & {
  componentId?: Component["id"];
  stage: "sourcing" | "manufacture" | "distribution" | "use" | "end-of-life";
};
export type Risk = Evidence<"risk"> & { componentId?: Component["id"]; severity: "low" | "medium" | "high" };
export type Revision = { id: EntityId<"revision">; label: string; createdAt: string; note: string };
export type Simulation = Evidence<"simulation"> & {
  revisionId: Revision["id"];
  componentIds: Component["id"][];
  method: "drop" | "compression" | "vibration" | "thermal";
};
export type Sensor = Evidence<"sensor"> & { componentId?: Component["id"]; measure: string };
export type ExperienceRecord = Evidence<"experience"> & { componentId?: Component["id"] };
export type Alternative = Evidence<"alternative"> & {
  componentId?: Component["id"];
  materialAssignmentId?: MaterialAssignment["id"];
};
export type Adaptation = Evidence<"adaptation"> & { alternativeId?: Alternative["id"] };
export type Validation = Evidence<"validation"> & {
  revisionId: Revision["id"];
  requirementIds: Requirement["id"][];
  simulationIds: Simulation["id"][];
  check?: {
    componentId?: string;
    method: string;
    successCriterion: string;
    results: ValidationResult[];
    priorResults?: { checkId: EntityId<"validation">; resultId: string }[];
  };
};

export type ValidationResult = {
  id: string;
  testedAt: string;
  outcome: "met" | "did-not-meet" | "inconclusive";
  observation: string;
  sourceReference: string;
  revisionId: Revision["id"];
  testedInputs: string;
};

export type JourneyTransportation = "local-delivery" | "road-freight" | "air-freight" | "maritime-freight" | "facility-transfer" | "multiple" | "unknown";
export type JourneyStage = {
  id: EntityId<"journey">;
  name: string;
  duration: string;
  transportation: JourneyTransportation;
  handling: string;
  temperatureC: number | null;
  humidityPercent: number | null;
  stacking: string;
  shockExposure: string;
  vibrationExposure: string;
  storageConditions: string;
  environmentalHazards: string;
  packagingAdded: string[];
  packagingRemoved: string[];
  unknownFields: string[];
};

export type MaterialProperty = { value: number | null; unit: string; unknown: boolean };
export type MaterialDefinition = {
  id: EntityId<"discovered-material">;
  name: string;
  category: string;
  source: string;
  classification: "virgin" | "recycled" | "waste-derived";
  availableQuantityKg: number | null;
  costPerKg: number | null;
  properties: {
    density: MaterialProperty;
    stiffness: MaterialProperty;
    mechanicalStrength: MaterialProperty;
    moistureResistance: MaterialProperty;
    thermalConductivity: MaterialProperty;
  };
  manufacturingCompatibility: string[];
  recycledContentPercent: number | null;
  recoveryOptions: string[];
  limitations: string;
  laboratoryReports: string[];
  potentialApplications: { name: string; detail: string; evidence: "unvalidated" }[];
  experimental: boolean;
};

export type ProjectBudget = {
  simulation: number | null;
  physicalTesting: number | null;
  currency: string;
  deadline: string;
  confidence: "screening" | "engineering-review" | "high-confidence" | "unknown";
  availableMeasurements: string[];
  sensorWillingness: "yes" | "maybe" | "no" | "unknown";
};
export type EngineeringAssumption = { id: EntityId<"assumption">; text: string; source: "customer" | "preset" | "rule" };
export type EvidenceGap = { id: EntityId<"evidence-gap">; name: string; detail: string; priority: "critical" | "recommended" | "optional"; status: "open" };

export type ProjectCreationDraft = {
  /** Stable project ID used to scope all records, even while this is a local draft. */
  id: ProjectId;
  mode: ProjectMode;
  name: string;
  description: string;
  industry: string;
  category: string;
  classification: string;
  tags: string[];
  templateId: string | null;
  previewImage: string | null;
  previewMode: string;
  activeStage: number;
  products: ProductDefinition[];
  compatibilityRules: ProductCompatibilityRule[];
  components: Component[];
  discoveredMaterial: MaterialDefinition | null;
  requirements: EngineeringRequirement[];
  dismissedSuggestionIds: string[];
  journey: JourneyStage[];
  objectives: Objective[];
  constraints: Constraint[];
  budget: ProjectBudget;
  assumptions: EngineeringAssumption[];
  updatedAt: string;
};

export const projectSetupSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter a project name."),
  product: z.string().trim().default(""),
  category: z.string().trim().default(""),
  classification: z.string().trim().default(""),
  description: z.string().trim().default(""),
  tags: z.array(z.string().trim().min(1, "Tags must contain text.")).default([]),
});

export type ProjectSetup = z.output<typeof projectSetupSchema>;
export type ActivityType = "created" | "imported" | "updated" | "renamed" | "duplicated" | "archived" | "restored" | "deleted" | "revised";

export type ProjectActivity = {
  id: EntityId<"activity">;
  projectId: ProjectId;
  projectName: string;
  type: ActivityType;
  at: string;
};

type ProjectRecords = {
  components: Component[];
  materialAssignments: MaterialAssignment[];
  requirements: EngineeringRequirement[];
  objectives: Objective[];
  constraints: Constraint[];
  lifecycle: LifecycleRecord[];
  risks: Risk[];
  simulations: Simulation[];
  sensors: Sensor[];
  experience: ExperienceRecord[];
  alternatives: Alternative[];
  adaptations: Adaptation[];
  validation: Validation[];
};

export type Project = Omit<ProjectSetup, "product"> & ProjectRecords & {
  id: ProjectId;
  product: Product;
  mode: ProjectMode;
  products: ProductDefinition[];
  compatibilityRules: ProductCompatibilityRule[];
  discoveredMaterial: MaterialDefinition | null;
  journey: JourneyStage[];
  budget: ProjectBudget;
  assumptions: EngineeringAssumption[];
  evidenceGaps: EvidenceGap[];
  status: ProjectStatus;
  previousStatus?: CurrentStatus;
  preview: Preview;
  createdAt: string;
  updatedAt: string;
  revisions: [Revision, ...Revision[]];
  digitalTwin?: DigitalTwinProjectData;
  activity: ProjectActivity[];
};

export function emptyProjectBudget(): ProjectBudget {
  return {
    simulation: null,
    physicalTesting: null,
    currency: "USD",
    deadline: "",
    confidence: "unknown",
    availableMeasurements: [],
    sensorWillingness: "unknown",
  };
}

export function emptyProduct(projectId: ProjectId, key: string, name = "New product"): ProductDefinition {
  return {
    id: entityId(projectId, "product", key),
    name,
    category: "",
    image: null,
    geometry: "rectangular",
    dimensions: { length: null, width: null, height: null, unit: "mm", weightGrams: null },
    quantity: 1,
    material: "",
    fragility: "unknown",
    orientation: "unknown",
    environmentalSensitivity: [],
    handlingRestrictions: [],
    protectionRequirements: [],
  };
}

export function emptyCreationDraft(mode: ProjectMode = "create"): ProjectCreationDraft {
  const id = "new-project";
  return {
    id,
    mode,
    name: "",
    description: "",
    industry: "",
    category: "",
    classification: "",
    tags: [],
    templateId: null,
    previewImage: null,
    previewMode: mode === "discover" ? "material" : "product",
    activeStage: 0,
    products: [],
    compatibilityRules: [],
    components: [],
    discoveredMaterial: null,
    requirements: [],
    dismissedSuggestionIds: [],
    journey: defaultJourney(id),
    objectives: [],
    constraints: [],
    budget: emptyProjectBudget(),
    assumptions: [],
    updatedAt: new Date(0).toISOString(),
  };
}

export function defaultJourney(projectId: ProjectId): JourneyStage[] {
  const stages = ["Manufacturing", "Packing", "Storage", "Transportation", "Distribution", "Customer use", "Recovery"];
  return stages.map((name, index) => ({
    id: entityId(projectId, "journey", `stage-${index + 1}`),
    name,
    duration: "",
    transportation: "unknown",
    handling: "",
    temperatureC: null,
    humidityPercent: null,
    stacking: "",
    shockExposure: "unknown",
    vibrationExposure: "unknown",
    storageConditions: "",
    environmentalHazards: "",
    packagingAdded: [],
    packagingRemoved: [],
    unknownFields: [],
  }));
}

/** Re-scope all entity identifiers and references when an unsaved draft receives its stable project ID. */
export function rebaseCreationDraft(draft: ProjectCreationDraft, projectId: ProjectId): ProjectCreationDraft {
  const copy = structuredClone(draft);
  const oldId = copy.id;
  const rebase = (value: unknown): unknown => {
    if (typeof value === "string") return value.startsWith(oldId + ":") ? projectId + value.slice(oldId.length) : value;
    if (Array.isArray(value)) return value.map(rebase);
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, rebase(nested)]));
    }
    return value;
  };
  return { ...rebase(copy) as ProjectCreationDraft, id: projectId };
}

export function emptyRecords(): ProjectRecords {
  return {
    components: [],
    materialAssignments: [],
    requirements: [],
    objectives: [],
    constraints: [],
    lifecycle: [],
    risks: [],
    simulations: [],
    sensors: [],
    experience: [],
    alternatives: [],
    adaptations: [],
    validation: [],
  };
}

export const emptySetup: ProjectSetup = {
  name: "",
  product: "",
  category: "",
  classification: "",
  description: "",
  tags: [],
};

export function setupFromProject(project: Project): ProjectSetup {
  const { name, product, category, classification, description, tags } = project;
  return { name, product: product.name, category, classification, description, tags };
}

export function normalizeTags(tags: string[]) {
  const unique = new Map<string, string>();
  for (const tag of tags) {
    const key = tag.toLowerCase();
    if (tag && !unique.has(key)) unique.set(key, tag);
  }
  return Array.from(unique.values());
}

const projectFileSchema = z.strictObject({ version: z.literal(1), project: projectSetupSchema });

export function parseProjectFile(content: string): ProjectSetup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("This file contains invalid JSON.");
  }

  const result = projectFileSchema.safeParse(parsed);
  if (result.success) return result.data.project;

  const issue = result.error.issues[0];
  if (issue.path[0] === "version") throw new Error("Use PackaSense file version 1.");
  if (issue.path.join(".") === "project.name") throw new Error("Enter a project name in project.name.");
  const path = issue.path.join(".");
  throw new Error(path ? path + " — " + issue.message : issue.message);
}

export const projectFileExample = {
  version: 1,
  project: {
    name: "Bottle Transport Carton",
    product: "Six glass bottles",
    category: "Beverage",
    classification: "Secondary packaging",
    description: "A divided carton for parcel shipping.",
    tags: ["glass", "corrugated"],
  },
};

export function latestRevision(project: Project): Revision {
  return project.revisions.at(-1) ?? project.revisions[0];
}

export function resolveRevision(project: Project, id?: Revision["id"]): Revision {
  return project.revisions.find((revision) => revision.id === id) ?? latestRevision(project);
}

function rebaseId<Kind extends string>(id: EntityId<Kind>, projectId: ProjectId): EntityId<Kind> {
  return (projectId + id.slice(id.indexOf(":"))) as EntityId<Kind>;
}

function rebaseProjectReferences<Value>(value: Value, fromProjectId: ProjectId, toProjectId: ProjectId): Value {
  if (typeof value === "string") {
    return (value.startsWith(fromProjectId + ":") ? toProjectId + value.slice(fromProjectId.length) : value) as Value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => rebaseProjectReferences(item, fromProjectId, toProjectId)) as Value;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, nested]) => [
      key.startsWith(fromProjectId + ":") ? toProjectId + key.slice(fromProjectId.length) : key,
      rebaseProjectReferences(nested, fromProjectId, toProjectId),
    ])) as Value;
  }
  return value;
}

export function cloneProject(source: Project, id: ProjectId): Project {
  const project = structuredClone(source);
  const scope = <Kind extends string>(recordId: EntityId<Kind>) => rebaseId(recordId, id);
  const entity = <Kind extends string, T extends { id: EntityId<Kind> }>(record: T): T => ({
    ...record,
    id: scope(record.id),
  });
  const componentRecord = <T extends { id: EntityId<string>; componentId?: Component["id"] }>(record: T): T => ({
    ...entity(record),
    componentId: record.componentId ? scope(record.componentId) : undefined,
  });
  const [firstRevision, ...remainingRevisions] = project.revisions;

  return {
    ...project,
    id,
    product: entity(project.product),
    products: project.products.map(entity),
    compatibilityRules: project.compatibilityRules.map((record) => ({
      ...entity(record),
      productIds: record.productIds.map(scope),
    })),
    discoveredMaterial: project.discoveredMaterial ? entity(project.discoveredMaterial) : null,
    components: project.components.map((record) => ({
      ...entity(record),
      parentId: record.parentId ? scope(record.parentId) : undefined,
    })),
    materialAssignments: project.materialAssignments.map((record) => ({
      ...entity(record),
      componentId: scope(record.componentId),
    })),
    requirements: project.requirements.map((record) => ({
      ...componentRecord(record),
      linkedProductIds: record.linkedProductIds?.map(scope),
    })),
    objectives: project.objectives.map(entity),
    constraints: project.constraints.map(componentRecord),
    lifecycle: project.lifecycle.map(componentRecord),
    risks: project.risks.map(componentRecord),
    simulations: project.simulations.map((record) => ({
      ...entity(record),
      revisionId: scope(record.revisionId),
      componentIds: record.componentIds.map(scope),
    })),
    sensors: project.sensors.map(componentRecord),
    experience: project.experience.map(componentRecord),
    alternatives: project.alternatives.map((record) => ({
      ...componentRecord(record),
      materialAssignmentId: record.materialAssignmentId ? scope(record.materialAssignmentId) : undefined,
    })),
    adaptations: project.adaptations.map((record) => ({
      ...entity(record),
      alternativeId: record.alternativeId ? scope(record.alternativeId) : undefined,
    })),
    validation: project.validation.map((record) => ({
      ...entity(record),
      revisionId: scope(record.revisionId),
      requirementIds: record.requirementIds.map(scope),
      simulationIds: record.simulationIds.map(scope),
      check: record.check ? {
        ...record.check,
        componentId: record.check.componentId ? rebaseProjectReferences(record.check.componentId, source.id, id) : undefined,
        priorResults: record.check.priorResults?.map((reference) => ({ ...reference, checkId: scope(reference.checkId) })),
        results: record.check.results.map((result) => {
          let testedInputs = result.testedInputs;
          try { testedInputs = JSON.stringify(rebaseProjectReferences(JSON.parse(testedInputs), source.id, id)); } catch { /* Preserve unreadable historical evidence. */ }
          return { ...result, revisionId: scope(result.revisionId), testedInputs };
        }),
      } : undefined,
    })),
    revisions: [entity(firstRevision), ...remainingRevisions.map(entity)],
    journey: project.journey.map(entity),
    assumptions: project.assumptions.map(entity),
    evidenceGaps: project.evidenceGaps.map(entity),
    digitalTwin: project.digitalTwin ? (() => {
      const twin = rebaseProjectReferences(project.digitalTwin, source.id, id);
      return { ...twin, snapshots: Object.fromEntries(Object.entries(twin.snapshots).map(([revisionId, snapshot]) => [revisionId, { ...snapshot, projectId: id }])) };
    })() : undefined,
    activity: [],
  };
}
