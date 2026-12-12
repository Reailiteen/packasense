import type {
  Component as ProjectComponent,
  EvidenceStatus,
  MaterialAssignment,
  ProductDefinition,
  Project,
  Revision,
} from "@/lib/project";

export type Vec3 = [number, number, number];
export type Rotation3 = [number, number, number];
export type TwinTransform = { positionMm: Vec3; rotationDeg: Rotation3 };

export type GeometryDefinition =
  | { kind: "group" }
  | { kind: "carton"; widthMm: number; heightMm: number; depthMm: number; wallMm: number; flapMm: number; open: boolean }
  | { kind: "bottle"; diameterMm: number; heightMm: number; neckDiameterMm: number; neckHeightMm: number; shoulderHeightMm: number; capHeightMm: number }
  | { kind: "divider-grid"; widthMm: number; heightMm: number; depthMm: number; thicknessMm: number; rows: number; columns: number; fingerCutoutMm: number; fingerCutoutPattern?: "single" | "per-cell" }
  | { kind: "pulp-tray"; widthMm: number; heightMm: number; depthMm: number; wallMm: number; cavityDiameterMm: number; cavityCount: number; rows: number; columns: number; supportOnly?: boolean }
  | { kind: "rounded-box"; widthMm: number; heightMm: number; depthMm: number; radiusMm: number }
  | { kind: "cylinder"; diameterMm: number; heightMm: number; wallMm: number }
  | { kind: "sheet"; widthMm: number; heightMm: number; depthMm: number }
  | { kind: "sleeve"; widthMm: number; heightMm: number; depthMm: number; wallMm: number }
  | { kind: "stretch-wrap"; widthMm: number; heightMm: number; depthMm: number; thicknessMm: number }
  | { kind: "corner-protector"; widthMm: number; heightMm: number; depthMm: number; wallMm: number }
  | { kind: "cushion"; widthMm: number; heightMm: number; depthMm: number; bevelMm: number }
  | { kind: "crate"; widthMm: number; heightMm: number; depthMm: number; railMm: number }
  | { kind: "pallet"; widthMm: number; heightMm: number; depthMm: number; boardMm: number; slats: number }
  | { kind: "sensor"; widthMm: number; heightMm: number; depthMm: number; module: "motion" | "environmental" | "structural" | "generic" }
  | { kind: "flexible"; widthMm: number; heightMm: number; depthMm: number }
  | { kind: "irregular"; widthMm: number; heightMm: number; depthMm: number; label: string };

export const geometryRegistry: { kind: GeometryDefinition["kind"]; label: string; category: string }[] = [
  { kind: "carton", label: "Corrugated carton", category: "Containers" },
  { kind: "crate", label: "Reusable crate", category: "Containers" },
  { kind: "cylinder", label: "Cylindrical container", category: "Containers" },
  { kind: "sleeve", label: "Protective sleeve", category: "Barriers" },
  { kind: "stretch-wrap", label: "Stretch-wrap restraint", category: "Barriers" },
  { kind: "divider-grid", label: "Interlocking divider", category: "Dividers" },
  { kind: "pulp-tray", label: "Molded-pulp tray", category: "Inserts" },
  { kind: "cushion", label: "Protective cushion", category: "Cushioning" },
  { kind: "corner-protector", label: "L-shaped corner protector", category: "Cushioning" },
  { kind: "sheet", label: "Protective sheet", category: "Cushioning" },
  { kind: "rounded-box", label: "Rounded product / electronics", category: "Products" },
  { kind: "bottle", label: "Bottle", category: "Products" },
  { kind: "flexible", label: "Flexible product envelope", category: "Products" },
  { kind: "irregular", label: "Representative irregular product", category: "Products" },
  { kind: "pallet", label: "Pallet shipping system", category: "Pallets" },
  { kind: "sensor", label: "Reusable sensor module", category: "Sensors" },
];

export type TwinLayerId = "structure" | "materials" | "physics" | "sensory" | "risk" | "circularity" | "economics" | "experience";
export const twinLayers: { id: TwinLayerId; label: string; color: string }[] = [
  { id: "structure", label: "Structure", color: "#c2cbc7" },
  { id: "materials", label: "Materials", color: "#b8996d" },
  { id: "physics", label: "Physics", color: "#719acb" },
  { id: "sensory", label: "Sensory", color: "#8bc5b2" },
  { id: "risk", label: "Risk", color: "#d6a45e" },
  { id: "circularity", label: "Circularity", color: "#8fbd78" },
  { id: "economics", label: "Economics", color: "#d7c17d" },
  { id: "experience", label: "Experience", color: "#b393e2" },
];

export type EvidenceOrigin = "user-provided" | "reference-database" | "supplier-specification" | "engineering-calculation" | "numerical-simulation" | "physical-sensor" | "laboratory-test" | "customer-feedback" | "demonstration-fixture" | "unknown";
export type EngineeringEvidenceStatus = "unknown" | "assumed" | "estimated" | "simulated" | "measured" | "validated" | "requires-reassessment";
export type FunctionalRole = "containment" | "separation" | "impact-absorption" | "vibration-damping" | "load-distribution" | "compression-resistance" | "moisture-protection" | "thermal-protection" | "closure" | "identification" | "handling" | "accessibility" | "presentation" | "instrumentation" | "product" | "transport";

export type TwinMaterial = {
  id: string;
  name: string;
  family: string;
  color: string;
  roughness: number;
  metalness: number;
  transparency: number;
  origin: EvidenceOrigin;
  status: EngineeringEvidenceStatus;
  note: string;
  densityKgM3: number | null;
  recycledContentPercent: number | null;
  recyclability: string | null;
};

export type TwinComponent = {
  id: string;
  parentId?: string;
  name: string;
  componentType: string;
  packagingLevel: "product" | "primary" | "secondary" | "tertiary" | "shared";
  geometry: GeometryDefinition;
  localTransform: TwinTransform;
  assembledTransform: TwinTransform;
  material: TwinMaterial;
  roles: FunctionalRole[];
  quantity: number;
  visible: boolean;
  investigativelyExcluded?: boolean;
  locked: boolean;
  simplified: boolean;
  isProduct: boolean;
  sourceComponentId?: string;
  productId?: string;
  evidenceOrigin: EvidenceOrigin;
  evidenceStatus: EngineeringEvidenceStatus;
  evidenceNote: string;
  sensor?: SensorPlacement;
};

export type ComponentRelationship = {
  id: string;
  sourceComponentId: string;
  targetComponentId: string;
  type: "contains" | "supports" | "separates" | "cushions" | "protects" | "attached-to" | "contacts" | "depends-on" | "covers" | "restricts-movement" | "provides-access-to" | "shares-load-path-with";
  description: string;
  evidenceStatus: EngineeringEvidenceStatus;
  origin: EvidenceOrigin;
};

export type SensorPlacement = {
  id: string;
  name: string;
  module: "motion" | "environmental" | "structural" | "generic";
  attachmentComponentId: string;
  positionLocalMm: Vec3;
  orientationDeg: Rotation3;
  mountingMethod: string;
  capabilities: string[];
  samplingConfiguration: string;
  lastObservation: string;
  connectionStatus: "proposed" | "offline" | "connected";
  calibrationStatus: "not-calibrated" | "calibration-due" | "calibrated";
  origin: EvidenceOrigin;
};

export type MeasurementAnchor = { componentId: string; localPointMm: Vec3 };
export type TwinMeasurement = {
  id: string;
  name: string;
  start: MeasurementAnchor;
  end: MeasurementAnchor;
  valueMm: number;
  method: "two-point" | "bounding-dimensions" | "geometric-calculation";
  revisionId: string;
  origin: EvidenceOrigin;
  status: EngineeringEvidenceStatus;
  createdAt: string;
};

export type TwinFinding = {
  id: string;
  layer: TwinLayerId;
  componentIds: string[];
  title: string;
  description: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  status: EngineeringEvidenceStatus;
  origin: EvidenceOrigin;
  sourceRecordId?: string;
  sourceRevisionId: string;
  recommendedAction: string;
  anchorMm?: Vec3;
};

export type TwinChange = {
  id: string;
  componentId: string;
  type: "geometry" | "transform" | "material" | "added" | "removed" | "duplicated" | "renamed" | "sensor-placement" | "measurement";
  field: string;
  previousValue: string;
  nextValue: string;
  at: string;
};

export type TwinSnapshot = {
  projectId: string;
  revisionId: string;
  revisionKind: "baseline" | "draft" | "archived";
  basedOnRevisionId?: string;
  createdAt: string;
  updatedAt: string;
  components: TwinComponent[];
  relationships: ComponentRelationship[];
  sensorPlacements: SensorPlacement[];
  measurements: TwinMeasurement[];
  findings: TwinFinding[];
  history: TwinChange[];
  migrationNote?: string;
};

export type DigitalTwinProjectData = {
  version: 1;
  snapshots: Record<string, TwinSnapshot>;
};

const mm = (value: number) => Math.round(value * 100) / 100;
export const millimetersToScene = (value: number) => value / 1000;
export const sceneToMillimeters = (value: number) => value * 1000;
export const degreesToRadians = (value: number) => value * Math.PI / 180;

function rotateByEuler(vector: Vec3, rotationDeg: Rotation3): Vec3 {
  const [rx, ry, rz] = rotationDeg.map(degreesToRadians);
  const x1 = vector[0];
  const y1 = vector[1] * Math.cos(rx) - vector[2] * Math.sin(rx);
  const z1 = vector[1] * Math.sin(rx) + vector[2] * Math.cos(rx);
  const x2 = x1 * Math.cos(ry) + z1 * Math.sin(ry);
  const y2 = y1;
  const z2 = -x1 * Math.sin(ry) + z1 * Math.cos(ry);
  return [x2 * Math.cos(rz) - y2 * Math.sin(rz), x2 * Math.sin(rz) + y2 * Math.cos(rz), z2];
}

export function worldPointToLocal(pointMm: Vec3, parent: TwinTransform): Vec3 {
  const [rx, ry, rz] = parent.rotationDeg.map((value) => value * Math.PI / 180);
  const translated: Vec3 = [pointMm[0] - parent.positionMm[0], pointMm[1] - parent.positionMm[1], pointMm[2] - parent.positionMm[2]];
  const x2 = translated[0] * Math.cos(rz) + translated[1] * Math.sin(rz);
  const y2 = -translated[0] * Math.sin(rz) + translated[1] * Math.cos(rz);
  const z2 = translated[2];
  const x1 = x2 * Math.cos(ry) - z2 * Math.sin(ry);
  const y1 = y2;
  const z1 = x2 * Math.sin(ry) + z2 * Math.cos(ry);
  return [x1, y1 * Math.cos(rx) + z1 * Math.sin(rx), -y1 * Math.sin(rx) + z1 * Math.cos(rx)];
}

export function recomputeAssembledTransforms(components: TwinComponent[]): TwinComponent[] {
  const byId = new Map(components.map((item) => [item.id, item]));
  const resolved = new Map<string, TwinTransform>();
  const resolve = (item: TwinComponent, path = new Set<string>()): TwinTransform => {
    const cached = resolved.get(item.id);
    if (cached) return cached;
    if (path.has(item.id)) return item.localTransform;
    const nextPath = new Set(path).add(item.id);
    const parent = item.sensor
      ? byId.get(item.sensor.attachmentComponentId)
      : item.parentId ? byId.get(item.parentId) : undefined;
    const parentTransform = parent ? resolve(parent, nextPath) : undefined;
    const localTransform = item.sensor
      ? { positionMm: item.sensor.positionLocalMm, rotationDeg: item.sensor.orientationDeg }
      : item.localTransform;
    const position = parentTransform
      ? (() => {
          const rotated = rotateByEuler(localTransform.positionMm, parentTransform.rotationDeg);
          return [0, 1, 2].map((index) => parentTransform.positionMm[index] + rotated[index]) as Vec3;
        })()
      : localTransform.positionMm;
    const rotation = parentTransform
      ? [0, 1, 2].map((index) => parentTransform.rotationDeg[index] + localTransform.rotationDeg[index]) as Rotation3
      : localTransform.rotationDeg;
    const result = { positionMm: [...position] as Vec3, rotationDeg: [...rotation] as Rotation3 };
    resolved.set(item.id, result);
    return result;
  };
  return components.map((item) => ({
    ...item,
    localTransform: item.sensor
      ? { positionMm: [...item.sensor.positionLocalMm] as Vec3, rotationDeg: [...item.sensor.orientationDeg] as Rotation3 }
      : item.localTransform,
    assembledTransform: resolve(item),
  }));
}

function transform(positionMm: Vec3 = [0, 0, 0], rotationDeg: Rotation3 = [0, 0, 0]): TwinTransform {
  return { positionMm, rotationDeg };
}

function materialFor(name: string, id: string, knownAssignment?: MaterialAssignment): TwinMaterial {
  const label = knownAssignment?.name ?? name;
  const lower = (knownAssignment?.family ?? label).toLowerCase();
  const glass = lower.includes("glass") || lower.includes("ceramic");
  const corrugated = lower.includes("corrugated") || lower.includes("kraft") || lower.includes("paperboard");
  const pulp = !corrugated && (lower.includes("pulp") || lower.includes("fiber") || lower.includes("fibre"));
  const metal = lower.includes("metal") || lower.includes("aluminium") || lower.includes("aluminum");
  const plastic = lower.includes("plastic") || lower.includes("polymer");
  return {
    id: knownAssignment?.id ?? id,
    name: label || "Material not assigned",
    family: knownAssignment?.family ?? (glass ? "Glass" : pulp ? "Molded fibre" : metal ? "Metal" : plastic ? "Polymer" : "Unspecified"),
    color: glass ? "#9a7447" : pulp ? "#b9ad91" : metal ? "#aa9a75" : plastic ? "#595d59" : "#bd8954",
    roughness: glass ? 0.18 : metal ? 0.38 : 0.88,
    metalness: metal ? 0.72 : 0.02,
    transparency: glass ? 0.34 : 0,
    origin: knownAssignment?.source === "project" ? "user-provided" : knownAssignment ? "demonstration-fixture" : "unknown",
    status: knownAssignment ? mapEvidenceStatus(knownAssignment.status) : "unknown",
    note: knownAssignment?.note ?? "Material properties have not been supplied.",
    densityKgM3: null,
    recycledContentPercent: null,
    recyclability: null,
  };
}

function mapEvidenceStatus(status: EvidenceStatus): EngineeringEvidenceStatus {
  if (status === "validated") return "validated";
  if (status === "recorded") return "measured";
  return "assumed";
}

function component(input: Omit<TwinComponent, "localTransform" | "assembledTransform" | "visible" | "locked" | "quantity" | "simplified" | "evidenceOrigin" | "evidenceStatus" | "evidenceNote"> & Partial<Pick<TwinComponent, "localTransform" | "assembledTransform" | "visible" | "locked" | "quantity" | "simplified" | "evidenceOrigin" | "evidenceStatus" | "evidenceNote">>): TwinComponent {
  const localTransform = input.localTransform ?? transform();
  return {
    ...input,
    localTransform,
    assembledTransform: input.assembledTransform ?? structuredClone(localTransform),
    visible: input.visible ?? true,
    locked: input.locked ?? false,
    quantity: input.quantity ?? 1,
    simplified: input.simplified ?? false,
    evidenceOrigin: input.evidenceOrigin ?? "demonstration-fixture",
    evidenceStatus: input.evidenceStatus ?? "assumed",
    evidenceNote: input.evidenceNote ?? "Illustrative geometry; verify dimensions before engineering use.",
  };
}

function relation(sourceComponentId: string, targetComponentId: string, type: ComponentRelationship["type"], description: string, id: string): ComponentRelationship {
  return { id, sourceComponentId, targetComponentId, type, description, evidenceStatus: "assumed", origin: "demonstration-fixture" };
}

function emptySnapshot(project: Project, revision: Revision): TwinSnapshot {
  return {
    projectId: project.id,
    revisionId: revision.id,
    revisionKind: "baseline",
    createdAt: revision.createdAt,
    updatedAt: revision.createdAt,
    components: [],
    relationships: [],
    sensorPlacements: [],
    measurements: [],
    findings: [],
    history: [],
    migrationNote: "Geometry was initialized from the existing project records. Historical component geometry was not available before Anatomy was added.",
  };
}

function knownComponentGeometry(record: ProjectComponent, project: Project): { geometry: GeometryDefinition; position: Vec3; level: TwinComponent["packagingLevel"]; roles: FunctionalRole[]; materialName: string } {
  const name = record.name.toLowerCase();
  const productName = project.product.name.toLowerCase();
  const glassProject = project.id === "glass-transport" || name.includes("bottle") || productName.includes("bottle");
  if (name.includes("divider")) return { geometry: { kind: "divider-grid", widthMm: 240, heightMm: 210, depthMm: 162, thicknessMm: 3, rows: 2, columns: 3, fingerCutoutMm: 0 }, position: [0, -7, 0], level: "secondary", roles: ["separation", "load-distribution", "accessibility"], materialName: record.material ?? "Natural kraft corrugated board" };
  if (name.includes("top") && (name.includes("insert") || name.includes("pulp"))) return { geometry: { kind: "pulp-tray", widthMm: 240, heightMm: 10, depthMm: 162, wallMm: 3, cavityDiameterMm: 72, cavityCount: 6, rows: 2, columns: 3 }, position: [0, 110, 0], level: "secondary", roles: ["impact-absorption", "load-distribution"], materialName: record.material ?? "Recycled molded pulp" };
  if (name.includes("bottom") && (name.includes("insert") || name.includes("pulp") || name.includes("base"))) return { geometry: { kind: "pulp-tray", widthMm: 240, heightMm: 10, depthMm: 162, wallMm: 3, cavityDiameterMm: 72, cavityCount: 6, rows: 2, columns: 3 }, position: [0, -112, 0], level: "secondary", roles: ["impact-absorption", "load-distribution"], materialName: record.material ?? "Recycled molded pulp" };
  if (name.includes("carton") || name.includes("shipper") || name.includes("outer box") || name.includes("punnet")) {
    const produce = project.id === "produce-punnet" || name.includes("punnet");
    return { geometry: { kind: "carton", widthMm: produce ? 220 : 248, heightMm: produce ? 70 : 244, depthMm: produce ? 150 : 170, wallMm: 3, flapMm: produce ? 0 : 62, open: true }, position: [0, 0, 0], level: "secondary", roles: ["containment", "compression-resistance"], materialName: record.material ?? "Natural kraft corrugated board" };
  }
  if (name.includes("pulp") || name.includes("insert") || name.includes("end-support")) return { geometry: { kind: "pulp-tray", widthMm: 300, heightMm: 32, depthMm: 220, wallMm: 4, cavityDiameterMm: 0, cavityCount: 0, rows: 1, columns: 1 }, position: [0, -85, 0], level: "secondary", roles: ["impact-absorption", "load-distribution"], materialName: record.material ?? "Molded fibre" };
  if (name.includes("notebook") || name.includes("laptop") || name.includes("computer")) return { geometry: { kind: "rounded-box", widthMm: 320, heightMm: 15, depthMm: 225, radiusMm: 10 }, position: [0, 0, 0], level: "product", roles: ["product"], materialName: "Aluminium and glass electronics" };
  if (name.includes("bottle") || glassProject && record.role === "closure") return { geometry: { kind: "bottle", diameterMm: 66, heightMm: 210, neckDiameterMm: 28, neckHeightMm: 32, shoulderHeightMm: 35, capHeightMm: 14 }, position: [0, 0, 0], level: "product", roles: ["product"], materialName: "Amber glass" };
  if (record.role === "cushion") return { geometry: { kind: "cushion", widthMm: 64, heightMm: 170, depthMm: 64, bevelMm: 6 }, position: [0, 0, 0], level: "primary", roles: ["impact-absorption", "vibration-damping"], materialName: record.material ?? "Molded fibre" };
  return { geometry: { kind: "rounded-box", widthMm: 90, heightMm: 55, depthMm: 60, radiusMm: 7 }, position: [0, 0, 0], level: "secondary", roles: ["containment"], materialName: record.material ?? "Material not assigned" };
}

function geometryFromProduct(product: ProductDefinition): GeometryDefinition {
  const length = product.dimensions.length ?? 100;
  const width = product.dimensions.width ?? 100;
  const height = product.dimensions.height ?? 100;
  switch (product.geometry) {
    case "bottle": return { kind: "bottle", diameterMm: Math.min(length, width), heightMm: height, neckDiameterMm: Math.min(30, Math.min(length, width) * 0.42), neckHeightMm: Math.min(32, height * 0.16), shoulderHeightMm: Math.min(34, height * 0.18), capHeightMm: 12 };
    case "cylinder":
    case "jar": return { kind: "cylinder", diameterMm: Math.min(length, width), heightMm: height, wallMm: 2 };
    case "flat": return { kind: "rounded-box", widthMm: length, heightMm: Math.max(8, height), depthMm: width, radiusMm: 6 };
    case "flexible": return { kind: "flexible", widthMm: length, heightMm: height, depthMm: width };
    case "irregular": return { kind: "irregular", widthMm: length, heightMm: height, depthMm: width, label: product.name };
    default: return { kind: "rounded-box", widthMm: length, heightMm: height, depthMm: width, radiusMm: 5 };
  }
}

function geometrySize(geometry: GeometryDefinition): Vec3 {
  switch (geometry.kind) {
    case "bottle": return [geometry.diameterMm, geometry.heightMm, geometry.diameterMm];
    case "cylinder": return [geometry.diameterMm, geometry.heightMm, geometry.diameterMm];
    case "group": return [0, 0, 0];
    default: return [geometry.widthMm, geometry.heightMm, geometry.depthMm];
  }
}

function centeredPositions(count: number, pitch: number): number[] {
  return Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * pitch);
}

function addFlagshipAssembly(snapshot: TwinSnapshot, project: Project): void {
  const componentByKey = (key: string) => project.components.find((item) => item.id.endsWith(":" + key))?.id ?? `${project.id}:component:${key}`;
  const bottleSetId = componentByKey("glass-bottle-set");
  const cartonId = componentByKey("outer-carton");
  const dividerId = componentByKey("divider-grid");
  const topInsertId = componentByKey("top-pulp-insert");
  const bottomInsertId = componentByKey("bottom-pulp-insert");
  const wrapsId = componentByKey("paper-wrap");
  const cartonMaterial = project.materialAssignments.find((assignment) => assignment.componentId === cartonId);
  const dividerMaterial = project.materialAssignments.find((assignment) => assignment.componentId === dividerId);
  const topMaterial = project.materialAssignments.find((assignment) => assignment.componentId === topInsertId);
  const bottomMaterial = project.materialAssignments.find((assignment) => assignment.componentId === bottomInsertId);
  const product = project.products[0];
  const packGroupId = `${project.id}:component:packaging-assembly`;
  const sensorGroupId = `${project.id}:component:sensor-network`;

  snapshot.components.push(
    component({ id: packGroupId, name: "Packaging assembly", componentType: "assembly", packagingLevel: "secondary", geometry: { kind: "group" }, material: materialFor("", `${project.id}:material:assembly`), roles: ["containment", "transport"], isProduct: false, evidenceOrigin: "demonstration-fixture", evidenceNote: "Digital assembly grouping; not a physical component." }),
    component({ id: cartonId, parentId: packGroupId, name: "Outer transit carton", componentType: "carton", packagingLevel: "secondary", geometry: { kind: "carton", widthMm: 248, heightMm: 244, depthMm: 170, wallMm: 4, flapMm: 62, open: true }, material: materialFor("Kraft corrugated board", `${project.id}:material:outer-kraft`, cartonMaterial), roles: ["containment", "compression-resistance", "load-distribution"], isProduct: false, sourceComponentId: cartonId, localTransform: transform([0, 0, 0]), evidenceStatus: "assumed", evidenceNote: "Illustrative 248 × 244 × 170 mm outer assembly; fit assumptions require physical verification." }),
    component({ id: bottleSetId, parentId: packGroupId, name: "Bottle group · 6 × 500 mL", componentType: "product-group", packagingLevel: "product", geometry: { kind: "group" }, material: materialFor("Amber glass", `${project.id}:material:glass`), roles: ["product"], isProduct: true, productId: product?.id, evidenceOrigin: "demonstration-fixture", evidenceNote: "Individual bottles are generated from the linked product record." }),
    component({ id: dividerId, parentId: packGroupId, name: "3 × 2 bottle divider", componentType: "divider-grid", packagingLevel: "secondary", geometry: { kind: "divider-grid", widthMm: 240, heightMm: 204, depthMm: 162, thicknessMm: 3, rows: 2, columns: 3, fingerCutoutMm: 0, fingerCutoutPattern: "single" }, material: materialFor("Natural kraft corrugated board", `${project.id}:material:divider`, dividerMaterial), roles: ["separation", "load-distribution", "accessibility"], isProduct: false, sourceComponentId: dividerId, localTransform: transform([0, -7, 0]), evidenceStatus: "assumed", evidenceNote: "Three columns × two rows; 3 mm interlocking partitions, illustrative fit." }),
    component({ id: topInsertId, parentId: packGroupId, name: "Molded-pulp top insert", componentType: "pulp-tray", packagingLevel: "secondary", geometry: { kind: "pulp-tray", widthMm: 240, heightMm: 10, depthMm: 162, wallMm: 3, cavityDiameterMm: 72, cavityCount: 6, rows: 2, columns: 3, supportOnly: true }, material: materialFor("Recycled molded pulp", `${project.id}:material:top-pulp`, topMaterial), roles: ["impact-absorption", "load-distribution"], isProduct: false, sourceComponentId: topInsertId, localTransform: transform([0, 70, 0]), evidenceStatus: "assumed", evidenceNote: "Illustrative shoulder support ring, with six bottle clearances." }),
    component({ id: bottomInsertId, parentId: packGroupId, name: "Molded-pulp base insert", componentType: "pulp-tray", packagingLevel: "secondary", geometry: { kind: "pulp-tray", widthMm: 240, heightMm: 10, depthMm: 162, wallMm: 3, cavityDiameterMm: 72, cavityCount: 6, rows: 2, columns: 3 }, material: materialFor("Recycled molded pulp", `${project.id}:material:bottom-pulp`, bottomMaterial), roles: ["impact-absorption", "load-distribution"], isProduct: false, sourceComponentId: bottomInsertId, localTransform: transform([0, -112, 0]), evidenceStatus: "assumed", evidenceNote: "Illustrative base support, with six bottle heel pockets." }),
  );

  if (project.components.some((item) => item.id === wrapsId)) {
    snapshot.components.push(component({ id: wrapsId, parentId: dividerId, name: "Bottle shoulder wraps", componentType: "sleeve", packagingLevel: "primary", geometry: { kind: "sleeve", widthMm: 70, heightMm: 45, depthMm: 70, wallMm: 1 }, material: materialFor("Kraft tissue", `${project.id}:material:wraps`), roles: ["impact-absorption"], isProduct: false, sourceComponentId: wrapsId, evidenceStatus: "assumed", evidenceNote: "Optional demonstration wrap; omitted from the default visible assembly." , visible: false }));
  }

  const xs = centeredPositions(3, 76);
  const zs = centeredPositions(2, 76);
  const bottleIds: string[] = [];
  const capIds: string[] = [];
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const index = row * 3 + column + 1;
      const bottleId = `${project.id}:component:bottle-${String(index).padStart(2, "0")}`;
      const capId = `${project.id}:component:bottle-cap-${String(index).padStart(2, "0")}`;
      bottleIds.push(bottleId);
      capIds.push(capId);
      snapshot.components.push(
        component({ id: bottleId, parentId: bottleSetId, name: `Amber bottle ${String(index).padStart(2, "0")}`, componentType: "bottle", packagingLevel: "product", geometry: { kind: "bottle", diameterMm: 66, heightMm: 210, neckDiameterMm: 28, neckHeightMm: 32, shoulderHeightMm: 35, capHeightMm: 14 }, material: materialFor("Amber glass", `${project.id}:material:glass`), roles: ["product"], isProduct: true, productId: product?.id, localTransform: transform([xs[column], 0, zs[row]]), evidenceOrigin: "demonstration-fixture", evidenceNote: "Illustrative 500 mL bottle body; geometry is not a manufacturing drawing." }),
        component({ id: capId, parentId: bottleId, name: `Brushed-gold cap ${String(index).padStart(2, "0")}`, componentType: "closure", packagingLevel: "primary", geometry: { kind: "cylinder", diameterMm: 30, heightMm: 14, wallMm: 1 }, material: { ...materialFor("Metal closure", `${project.id}:material:metal`), color: "#b59a5b", metalness: 0.7, roughness: 0.3 }, roles: ["closure"], isProduct: false, localTransform: transform([0, 105, 0]), assembledTransform: transform([xs[column], 105, zs[row]]), evidenceNote: "Illustrative closure dimensions." }),
        component({ id: `${project.id}:component:bottle-label-${String(index).padStart(2, "0")}`, parentId: bottleId, name: `Bottle label ${String(index).padStart(2, "0")}`, componentType: "label", packagingLevel: "primary", geometry: { kind: "sheet", widthMm: 52, heightMm: 48, depthMm: 0.8 }, material: { ...materialFor("Printed paper", `${project.id}:material:label`), color: "#dcc9a2" }, roles: ["identification", "presentation"], isProduct: false, localTransform: transform([0, -10, 33]), assembledTransform: transform([xs[column], -10, zs[row] + 33]), evidenceNote: "Neutral unbranded illustrative label." }),
      );
    }
  }

  const sensorModules: SensorPlacement[] = [
    { id: `${project.id}:sensor:S-01`, name: "S-01 · Motion module", module: "motion", attachmentComponentId: cartonId, positionLocalMm: [126, 10, 0], orientationDeg: [0, 0, 90], mountingMethod: "Exterior adhesive mount", capabilities: ["Accelerometer", "Gyroscope", "Shock and vibration events"], samplingConfiguration: "Illustrative event-triggered sampling; configure in Sense.", lastObservation: "Demonstration shock event · transport handling", connectionStatus: "proposed", calibrationStatus: "not-calibrated", origin: "demonstration-fixture" },
    { id: `${project.id}:sensor:S-02`, name: "S-02 · Environmental module", module: "environmental", attachmentComponentId: cartonId, positionLocalMm: [86, 86, 54], orientationDeg: [0, 0, 0], mountingMethod: "Interior adhesive mount", capabilities: ["Temperature", "Relative humidity"], samplingConfiguration: "Illustrative 5-minute interval; configure in Sense.", lastObservation: "No live telemetry; demonstration record only.", connectionStatus: "proposed", calibrationStatus: "not-calibrated", origin: "demonstration-fixture" },
    { id: `${project.id}:sensor:S-03`, name: "S-03 · Structural module", module: "structural", attachmentComponentId: dividerId, positionLocalMm: [0, -5, 80], orientationDeg: [0, 0, 0], mountingMethod: "Conceptual bonded strain element", capabilities: ["Local force/strain concept"], samplingConfiguration: "Measurement modality and calibration remain unverified.", lastObservation: "No sensor observation supplied.", connectionStatus: "proposed", calibrationStatus: "not-calibrated", origin: "demonstration-fixture" },
  ];
  snapshot.components.push(component({ id: sensorGroupId, name: "Sensor network", componentType: "sensor-group", packagingLevel: "shared", geometry: { kind: "group" }, material: materialFor("Hardware", `${project.id}:material:hardware`), roles: ["instrumentation"], isProduct: false, evidenceNote: "Proposed reusable sensing devices; no live hardware is connected." }));
  for (const sensor of sensorModules) {
    const geometry: GeometryDefinition = { kind: "sensor", widthMm: sensor.module === "motion" ? 27 : 25, heightMm: sensor.module === "motion" ? 12 : 10, depthMm: sensor.module === "motion" ? 34 : 30, module: sensor.module };
    snapshot.components.push(component({ id: sensor.id, parentId: sensorGroupId, name: sensor.name, componentType: "sensor", packagingLevel: "shared", geometry, material: { ...materialFor("Industrial sensor housing", `${project.id}:material:hardware`), color: "#343a3a" }, roles: ["instrumentation"], isProduct: false, localTransform: transform([...sensor.positionLocalMm], [...sensor.orientationDeg]), sensor, evidenceOrigin: sensor.origin, evidenceNote: "Proposed hardware configuration; verify attachment, capability and calibration." }));
  }
  snapshot.sensorPlacements = sensorModules;

  snapshot.relationships.push(
    relation(packGroupId, cartonId, "contains", "The outer carton contains the complete product and protection assembly.", `${project.id}:relationship:assembly-carton`),
    relation(cartonId, bottleSetId, "contains", "The carton encloses six individually separated bottles.", `${project.id}:relationship:carton-bottles`),
    ...bottleIds.map((id, index) => relation(dividerId, id, "separates", `Divider cell ${index + 1} maintains nominal bottle spacing.`, `${project.id}:relationship:divider-bottle-${index + 1}`)),
    relation(bottomInsertId, cartonId, "supports", "The lower insert supports bottle bases; performance remains unvalidated.", `${project.id}:relationship:base-carton`),
    relation(topInsertId, bottleSetId, "cushions", "The upper insert locates bottle shoulders.", `${project.id}:relationship:top-bottles`),
    relation(sensorModules[0].id, cartonId, "attached-to", "The motion module is proposed on the carton exterior.", `${project.id}:relationship:s01-carton`),
    relation(sensorModules[2].id, dividerId, "attached-to", "The structural module is a concept attached to the divider.", `${project.id}:relationship:s03-divider`),
  );

  const sourceRevisionId = snapshot.revisionId;
  const existingRiskRecords = project.risks.map((risk) => ({
    id: risk.id,
    layer: "risk" as const,
    componentIds: risk.componentId ? [risk.componentId] : [cartonId],
    title: risk.name,
    description: risk.note,
    severity: risk.severity === "high" ? "high" as const : risk.severity === "medium" ? "medium" as const : "low" as const,
    status: "assumed" as const,
    origin: "demonstration-fixture" as const,
    sourceRecordId: risk.id,
    sourceRevisionId,
    recommendedAction: "Review in Risk Analysis and define a physical or simulation check.",
    anchorMm: [118, 92, 80] as Vec3,
  }));
  snapshot.findings.push(...existingRiskRecords);
  snapshot.findings.push({
    id: `${project.id}:finding:divider-accessibility`,
    layer: "experience",
    componentIds: [dividerId, ...bottleIds],
    title: "Bottle removal may be difficult",
    description: "Illustrative customer feedback: users report limited finger clearance when lifting bottles from the divider. This sample is not a measured customer study.",
    severity: "medium",
    status: "assumed",
    origin: "demonstration-fixture",
    sourceRevisionId,
    recommendedAction: "Investigate a finger-access cutout and reassess divider separation and bottle restraint.",
    anchorMm: [0, 86, 0],
  });
  snapshot.findings.push({
    id: `${project.id}:finding:physics-demo`,
    layer: "physics",
    componentIds: [cartonId, dividerId],
    title: "Illustrative handling load direction",
    description: "Conceptual force direction for interface demonstration. No stress solver or validated load case is connected.",
    severity: "info",
    status: "assumed",
    origin: "demonstration-fixture",
    sourceRevisionId,
    recommendedAction: "Open Simulation to define a load case and obtain reviewed evidence.",
    anchorMm: [0, 120, 0],
  });
  snapshot.findings.push({
    id: `${project.id}:finding:material-gap`,
    layer: "materials",
    componentIds: [cartonId, dividerId, topInsertId, bottomInsertId],
    title: "Material properties are incomplete",
    description: "Supplier density, moisture resistance, compressive strength and recycled content are not available for all assigned materials.",
    severity: "info",
    status: "unknown",
    origin: "unknown",
    sourceRevisionId,
    recommendedAction: "Review component assignments and attach supplier or laboratory evidence in Materials.",
  });
  snapshot.findings.push({
    id: `${project.id}:finding:circularity`,
    layer: "circularity",
    componentIds: [cartonId, dividerId],
    title: "Separate fibre components for recovery",
    description: "A fibre recovery pathway is listed in the project records; local collection and actual recovery have not been verified.",
    severity: "info",
    status: "assumed",
    origin: "demonstration-fixture",
    sourceRevisionId,
    recommendedAction: "Confirm local recovery infrastructure and any coatings or attachments.",
  });
  snapshot.findings.push({
    id: `${project.id}:finding:economics-gap`,
    layer: "economics",
    componentIds: [cartonId, dividerId, topInsertId, bottomInsertId],
    title: "Component costs are not supplied",
    description: "No supplier prices or manufacturing assumptions are linked. Cost contribution cannot be calculated from geometry alone.",
    severity: "info",
    status: "unknown",
    origin: "unknown",
    sourceRevisionId,
    recommendedAction: "Add material and process cost assumptions in Adapt or Compare.",
  });
}

function addProductComponents(snapshot: TwinSnapshot, project: Project): void {
  const products = project.products.length ? project.products : [];
  if (project.mode === "discover" && project.discoveredMaterial && !products.length) {
    const sample = project.discoveredMaterial;
    snapshot.components.push(component({ id: sample.id, name: `${sample.name} · representative sample`, componentType: "material-sample", packagingLevel: "product", geometry: { kind: "irregular", widthMm: 90, heightMm: 32, depthMm: 70, label: "Representative fibre sample" }, material: materialFor(sample.name, sample.id), roles: ["product"], isProduct: true, evidenceOrigin: "demonstration-fixture", evidenceStatus: "unknown", evidenceNote: "Representative visualization only. Material suitability is not established by geometric fit." }));
    snapshot.findings.push({ id: `${project.id}:finding:discover-gap`, layer: "materials", componentIds: [sample.id], title: "Material characterization is incomplete", description: sample.limitations || "Material performance properties remain unknown.", severity: "medium", status: "unknown", origin: "unknown", sourceRevisionId: snapshot.revisionId, recommendedAction: "Characterize the sample before selecting a packaging application." });
    return;
  }
  if (!products.length) {
    snapshot.components.push(component({ id: project.product.id, name: project.product.name, componentType: "product", packagingLevel: "product", geometry: { kind: "irregular", widthMm: 100, heightMm: 100, depthMm: 100, label: project.product.name }, material: materialFor("Unspecified product material", `${project.id}:material:unknown-product`), roles: ["product"], isProduct: true, evidenceOrigin: "unknown", evidenceStatus: "unknown", evidenceNote: "Product dimensions and geometry have not been supplied." }));
    return;
  }
  for (const product of products) {
    const quantity = Math.max(1, product.quantity || 1);
    const geometry = geometryFromProduct(product);
    const size = geometrySize(geometry);
    const name = product.name || project.product.name;
    for (let index = 0; index < quantity; index += 1) {
      const id = quantity === 1 ? product.id : `${project.id}:component:${product.id.split(":").at(-1) ?? "product"}-${String(index + 1).padStart(2, "0")}`;
      const x = quantity > 1 ? centeredPositions(Math.min(3, quantity), Math.max(size[0] + 12, 76))[index % Math.min(3, quantity)] : 0;
      const z = quantity > 1 ? centeredPositions(Math.ceil(quantity / 3), Math.max(size[2] + 12, 76))[Math.floor(index / 3)] : 0;
      snapshot.components.push(component({
        id,
        name: quantity > 1 ? `${name} ${String(index + 1).padStart(2, "0")}` : name,
        componentType: product.geometry,
        packagingLevel: "product",
        geometry,
        material: materialFor(product.material || "Product material not specified", `${project.id}:material:product-${product.id}`),
        roles: ["product"],
        quantity: 1,
        isProduct: true,
        productId: product.id,
        localTransform: transform([x, 0, z]),
        simplified: product.geometry === "irregular" || product.geometry === "flexible" || !product.dimensions.length || !product.dimensions.width || !product.dimensions.height,
        evidenceOrigin: product.dimensions.length && product.dimensions.width && product.dimensions.height ? "user-provided" : "unknown",
        evidenceStatus: product.dimensions.length && product.dimensions.width && product.dimensions.height ? "assumed" : "unknown",
        evidenceNote: product.dimensions.length && product.dimensions.width && product.dimensions.height ? "Product dimensions are available in the project record; model remains simplified." : "Dimensions are unknown; geometry shown is a clearly labeled representative envelope.",
      }));
    }
  }
}

function addExistingProjectComponents(snapshot: TwinSnapshot, project: Project): void {
  const existingIds = new Set(snapshot.components.map((item) => item.id));
  for (const record of project.components) {
    if (existingIds.has(record.id)) continue;
    const inferred = knownComponentGeometry(record, project);
    const assignment = project.materialAssignments.find((item) => item.componentId === record.id);
    snapshot.components.push(component({
      id: record.id,
      parentId: record.parentId,
      sourceComponentId: record.id,
      name: record.name,
      componentType: inferred.geometry.kind,
      packagingLevel: inferred.level,
      geometry: inferred.geometry,
      material: materialFor(inferred.materialName, `${project.id}:material:${record.id.split(":").at(-1)}`, assignment),
      roles: inferred.roles,
      isProduct: inferred.level === "product",
      localTransform: transform(inferred.position),
      evidenceOrigin: record.source === "project" ? "user-provided" : "demonstration-fixture",
      evidenceStatus: mapEvidenceStatus(record.status),
      evidenceNote: record.note,
      simplified: true,
    }));
  }
}

function addSecondaryProjectFixture(snapshot: TwinSnapshot, project: Project): void {
  if (project.id === "glass-transport") {
    addFlagshipAssembly(snapshot, project);
    return;
  }
  addExistingProjectComponents(snapshot, project);
  const laptopProject = project.id === "device-protect"
    || project.products.some((item) => /laptop|notebook|computer/i.test(`${item.name} ${item.category}`))
    || /laptop|notebook/i.test(project.name);
  if (laptopProject) {
    const productRecord = project.products.find((item) => /laptop|notebook|computer/i.test(item.name) || item.geometry === "flat");
    let notebook = snapshot.components.find((item) => item.isProduct || /laptop|notebook/i.test(item.name));
    if (!notebook) {
      addProductComponents(snapshot, project);
      notebook = snapshot.components.find((item) => item.isProduct);
    }
    if (notebook) {
      notebook.componentType = "laptop";
      notebook.isProduct = true;
      const hasProductDimensions = !!productRecord?.dimensions.length && !!productRecord.dimensions.width && !!productRecord.dimensions.height;
      notebook.geometry = productRecord && hasProductDimensions
        ? geometryFromProduct(productRecord)
        : { kind: "rounded-box", widthMm: 320, heightMm: 15, depthMm: 225, radiusMm: 6 };
      notebook.localTransform = transform([-32, 0, 0]);
      notebook.assembledTransform = structuredClone(notebook.localTransform);
      notebook.evidenceNote = hasProductDimensions
        ? "Simplified laptop geometry uses dimensions from the project record. Confirm the physical profile before production design."
        : "Representative 14-inch laptop envelope; measured product dimensions were not supplied.";
    }
    const adapterId = `${project.id}:component:adapter`;
    const adapter: TwinComponent = component({ id: adapterId, name: "Power adapter", componentType: "electronics", packagingLevel: "product", geometry: { kind: "rounded-box", widthMm: 58, heightMm: 35, depthMm: 58, radiusMm: 8 }, material: materialFor("Polycarbonate and copper", `${project.id}:material:adapter`), roles: ["product"], isProduct: true, localTransform: transform([183, 0, 0]), evidenceNote: "Representative adapter envelope; dimensions were not supplied." });
    snapshot.components.push(adapter);

    const cartonId = `${project.id}:component:outer-carton`;
    let carton = snapshot.components.find((item) => item.geometry.kind === "carton");
    if (carton) {
      carton.geometry = { kind: "carton", widthMm: 450, heightMm: 110, depthMm: 300, wallMm: 5, flapMm: 55, open: true };
    } else {
      carton = component({ id: cartonId, name: "Laptop transit carton", componentType: "carton", packagingLevel: "secondary", geometry: { kind: "carton", widthMm: 450, heightMm: 110, depthMm: 300, wallMm: 5, flapMm: 55, open: true }, material: materialFor("Kraft corrugated board", `${project.id}:material:laptop-carton`), roles: ["containment", "transport"], isProduct: false, evidenceNote: "Illustrative laptop shipper envelope with an open top; verify against the measured device and accessories." });
      snapshot.components.push(carton);
    }

    const endSupport = snapshot.components.find((item) => !item.isProduct && (item.componentType.includes("insert") || item.componentType.includes("cushion")));
    if (endSupport) {
      endSupport.name = "Molded-pulp end support · left";
      endSupport.componentType = "corner-protector";
      endSupport.geometry = { kind: "corner-protector", widthMm: 24, heightMm: 55, depthMm: 285, wallMm: 4 };
      endSupport.localTransform = transform([-204, 0, 0]);
      endSupport.assembledTransform = structuredClone(endSupport.localTransform);
      endSupport.evidenceNote = "Representative end support in molded fibre; placement and performance are unvalidated.";
    } else {
      snapshot.components.push(component({ id: `${project.id}:component:pulp-end-left`, name: "Molded-pulp end support · left", componentType: "corner-protector", packagingLevel: "secondary", geometry: { kind: "corner-protector", widthMm: 24, heightMm: 55, depthMm: 285, wallMm: 4 }, material: materialFor("Recycled molded pulp", `${project.id}:material:pulp-ends`), roles: ["impact-absorption", "load-distribution"], isProduct: false, localTransform: transform([-204, 0, 0]), evidenceNote: "Representative end support in molded fibre; placement and performance are unvalidated." }));
    }
    snapshot.components.push(component({ id: `${project.id}:component:pulp-end-right`, name: "Molded-pulp end support · right", componentType: "corner-protector", packagingLevel: "secondary", geometry: { kind: "corner-protector", widthMm: 24, heightMm: 55, depthMm: 285, wallMm: 4 }, material: materialFor("Recycled molded pulp", `${project.id}:material:pulp-ends`), roles: ["impact-absorption", "load-distribution"], isProduct: false, localTransform: transform([140, 0, 0]), evidenceNote: "Representative end support in molded fibre; placement and performance are unvalidated." }));
    if (notebook) snapshot.relationships.push(relation(carton.id, notebook.id, "contains", "Transit carton encloses the representative laptop envelope.", `${project.id}:relationship:carton-laptop`));
    snapshot.relationships.push(relation(carton.id, adapterId, "contains", "Transit carton encloses the representative power adapter.", `${project.id}:relationship:carton-adapter`));
  } else if (project.mode === "discover" && project.discoveredMaterial) {
    addProductComponents(snapshot, project);
    const material = project.discoveredMaterial;
    const materialTwin = materialFor(material.name, material.id);
    snapshot.components.push(
      component({ id: `${project.id}:component:experimental-corner`, name: "Experimental corner-cushion concept", componentType: "corner-protector", packagingLevel: "primary", geometry: { kind: "corner-protector", widthMm: 90, heightMm: 70, depthMm: 90, wallMm: 6 }, material: { ...materialTwin, status: "unknown", note: "Feedstock and formed-part properties are not characterized." }, roles: ["impact-absorption"], isProduct: false, localTransform: transform([110, 0, 0]), evidenceOrigin: "unknown", evidenceStatus: "unknown", evidenceNote: "Unvalidated application concept only; no protective performance is implied." }),
      component({ id: `${project.id}:component:experimental-divider`, name: "Experimental fibre divider concept", componentType: "divider-grid", packagingLevel: "secondary", geometry: { kind: "divider-grid", widthMm: 160, heightMm: 100, depthMm: 120, thicknessMm: 4, rows: 2, columns: 2, fingerCutoutMm: 0 }, material: { ...materialTwin, status: "unknown", note: "Feedstock and formed-part properties are not characterized." }, roles: ["separation"], isProduct: false, localTransform: transform([0, 0, 150]), evidenceOrigin: "unknown", evidenceStatus: "unknown", evidenceNote: "Unvalidated divider concept; strength, moisture response and manufacturability are unknown." }),
    );
  } else {
    addProductComponents(snapshot, project);
  }

  const kind = laptopProject ? "laptop" : project.id === "cold-chain-specimen" ? "cold-chain" : project.id === "produce-punnet" ? "produce" : project.id === "botanical-care-set" ? "botanical" : "generic";
  const hasCarton = snapshot.components.some((item) => item.geometry.kind === "carton" || item.geometry.kind === "crate");
  const baseId = snapshot.components.find((item) => item.geometry.kind === "carton")?.id;
  if ((kind === "cold-chain" || kind === "produce" || kind === "botanical") && !hasCarton) {
    const geometry: GeometryDefinition = kind === "produce"
      ? { kind: "carton", widthMm: 220, heightMm: 72, depthMm: 150, wallMm: 3, flapMm: 0, open: true }
      : { kind: "carton", widthMm: 260, heightMm: 230, depthMm: 210, wallMm: 5, flapMm: 62, open: true };
    const id = `${project.id}:component:${kind === "produce" ? "vented-punnet" : "outer-carton"}`;
    snapshot.components.push(component({ id, name: kind === "produce" ? "Vented produce punnet" : kind === "cold-chain" ? "Insulated cold-chain shipper" : "Gift carton", componentType: kind === "produce" ? "punnet" : "carton", packagingLevel: "secondary", geometry, material: materialFor(kind === "produce" ? "Molded fibre" : "Kraft corrugated board", `${project.id}:material:outer`), roles: ["containment", "transport"], isProduct: false, localTransform: transform([0, 0, 0]), evidenceNote: "Illustrative project starter geometry; dimensions and fit are provisional." }));
  }
  if (kind === "cold-chain") {
    snapshot.components.push(component({ id: `${project.id}:component:thermal-liner`, name: "Thermal liner", componentType: "liner", packagingLevel: "secondary", geometry: { kind: "sleeve", widthMm: 240, heightMm: 210, depthMm: 190, wallMm: 12 }, material: materialFor("Insulation foam · unspecified", `${project.id}:material:liner`), roles: ["thermal-protection", "moisture-protection"], isProduct: false, parentId: baseId, localTransform: transform([0, 0, 0]), evidenceNote: "Thermal performance data are unknown." }));
    snapshot.components.push(component({ id: `${project.id}:component:coolant-pack`, name: "Reusable coolant pack", componentType: "coolant-pack", packagingLevel: "shared", geometry: { kind: "rounded-box", widthMm: 180, heightMm: 25, depthMm: 100, radiusMm: 8 }, material: materialFor("Phase-change material · unspecified", `${project.id}:material:pcm`), roles: ["thermal-protection"], isProduct: false, localTransform: transform([0, 86, 0]), evidenceNote: "No thermal properties or qualification data are supplied." }));
  }
  if (kind === "produce") {
    snapshot.components.push(component({ id: `${project.id}:component:punnet-cushion`, name: "Soft fibre cushion", componentType: "cushion", packagingLevel: "primary", geometry: { kind: "sheet", widthMm: 208, heightMm: 5, depthMm: 138 }, material: materialFor("Molded fibre", `${project.id}:material:cushion`), roles: ["impact-absorption"], isProduct: false, localTransform: transform([0, -25, 0]), evidenceNote: "Illustrative support layer; suitability is unvalidated." }));
    snapshot.findings.push({ id: `${project.id}:finding:geometry-gap`, layer: "structure", componentIds: snapshot.components.filter((item) => item.isProduct).map((item) => item.id), title: "Produce is shown as a representative envelope", description: "Individual produce shapes and dimensions are unknown. The model is for assembly inspection only.", severity: "info", status: "unknown", origin: "unknown", sourceRevisionId: snapshot.revisionId, recommendedAction: "Record measured product dimensions before designing cavities." });
  }
  if (kind === "botanical") {
    snapshot.components.push(component({ id: `${project.id}:component:gift-tray`, name: "Protective presentation tray", componentType: "pulp-tray", packagingLevel: "secondary", geometry: { kind: "pulp-tray", widthMm: 248, heightMm: 30, depthMm: 198, wallMm: 4, cavityDiameterMm: 58, cavityCount: 3, rows: 1, columns: 3 }, material: materialFor("Molded fibre", `${project.id}:material:gift-tray`), roles: ["separation", "presentation", "impact-absorption"], isProduct: false, localTransform: transform([0, -86, 0]), evidenceNote: "Illustrative insert geometry for the existing care set." }));
  }
  if (kind !== "generic") {
    snapshot.components.push(component({ id: `${project.id}:component:sensor-motion`, name: "Proposed motion sensor", componentType: "sensor", packagingLevel: "shared", geometry: { kind: "sensor", widthMm: 28, heightMm: 12, depthMm: 32, module: "motion" }, material: materialFor("Industrial plastic", `${project.id}:material:sensor`), roles: ["instrumentation"], isProduct: false, localTransform: transform([100, 75, 92]), evidenceNote: "Proposed sensor placeholder; no live hardware is connected." }));
  }
}

function projectRecordFindings(snapshot: TwinSnapshot, project: Project): void {
  for (const record of project.experience) {
    snapshot.findings.push({ id: record.id, layer: "experience", componentIds: record.componentId ? [record.componentId] : [], title: record.name, description: record.note, severity: "info", status: mapEvidenceStatus(record.status), origin: record.source === "project" ? "customer-feedback" : "demonstration-fixture", sourceRecordId: record.id, sourceRevisionId: snapshot.revisionId, recommendedAction: "Review the associated component and record the next investigation." });
  }
  for (const record of project.risks) {
    if (snapshot.findings.some((finding) => finding.sourceRecordId === record.id)) continue;
    snapshot.findings.push({ id: record.id, layer: "risk", componentIds: record.componentId ? [record.componentId] : [], title: record.name, description: record.note, severity: record.severity, status: mapEvidenceStatus(record.status), origin: record.source === "project" ? "user-provided" : "demonstration-fixture", sourceRecordId: record.id, sourceRevisionId: snapshot.revisionId, recommendedAction: "Review in Risk Analysis and define a verification activity." });
  }
}

export function createInitialTwinSnapshot(project: Project, revision: Revision): TwinSnapshot {
  const snapshot = emptySnapshot(project, revision);
  if (project.id === "glass-transport") {
    addFlagshipAssembly(snapshot, project);
  } else {
    addSecondaryProjectFixture(snapshot, project);
  }
  projectRecordFindings(snapshot, project);
  snapshot.components = recomputeAssembledTransforms(snapshot.components);
  return snapshot;
}

export function ensureTwinProjectData(project: Project): Project {
  const snapshots = { ...(project.digitalTwin?.snapshots ?? {}) };
  for (const revision of project.revisions) {
    if (!snapshots[revision.id]) snapshots[revision.id] = createInitialTwinSnapshot(project, revision);
    else if (snapshots[revision.id].projectId !== project.id && snapshots[revision.id].revisionId === revision.id) {
      // Repair copies created before snapshot ownership was rebased.
      snapshots[revision.id] = { ...snapshots[revision.id], projectId: project.id };
    }
  }
  return { ...project, digitalTwin: { version: 1, snapshots } };
}

export function resolveTwinSnapshot(project: Project, revisionId?: string): TwinSnapshot {
  const revision = project.revisions.find((item) => item.id === revisionId) ?? project.revisions.at(-1) ?? project.revisions[0];
  return project.digitalTwin?.snapshots[revision.id] ?? createInitialTwinSnapshot(project, revision);
}

export function forkTwinSnapshot(source: TwinSnapshot, revision: Revision): TwinSnapshot {
  const fork = structuredClone(source);
  return { ...fork, revisionId: revision.id, revisionKind: "draft", basedOnRevisionId: source.revisionId, createdAt: revision.createdAt, updatedAt: revision.createdAt, history: [] };
}

function recordRole(componentSnapshot: TwinComponent): ProjectComponent["role"] {
  if (componentSnapshot.roles.includes("containment")) return "container";
  if (componentSnapshot.roles.includes("impact-absorption") || componentSnapshot.roles.includes("vibration-damping")) return "cushion";
  if (componentSnapshot.roles.includes("closure")) return "closure";
  if (componentSnapshot.componentType.includes("insert") || componentSnapshot.componentType.includes("divider") || componentSnapshot.componentType === "pulp-tray") return "insert";
  return "liner";
}

export function resolveProjectAtTwinRevision(project: Project, revisionId?: string): Project {
  const snapshot = resolveTwinSnapshot(project, revisionId);
  const components: ProjectComponent[] = snapshot.components.filter((item) => item.geometry.kind !== "group" || project.components.some((record) => record.id === item.id)).map((item) => {
    const existing = project.components.find((record) => record.id === item.id);
    const size = geometrySize(item.geometry);
    return {
      id: item.id as ProjectComponent["id"],
      name: item.name,
      role: existing?.role ?? recordRole(item),
      parentId: item.parentId as ProjectComponent["id"] | undefined,
      category: existing?.category,
      material: item.material.name,
      quantity: item.quantity,
      dimensions: { length: mm(size[0]), width: mm(size[2]), height: mm(size[1]), unit: "mm", weightGrams: null },
      thicknessMm: item.geometry.kind === "carton" ? item.geometry.wallMm : item.geometry.kind === "divider-grid" ? item.geometry.thicknessMm : item.geometry.kind === "pulp-tray" ? item.geometry.wallMm : null,
      estimatedWeightGrams: existing?.estimatedWeightGrams ?? null,
      estimatedCost: existing?.estimatedCost ?? null,
      protectionFunction: item.roles.join(", "),
      source: existing?.source ?? (item.evidenceOrigin === "user-provided" ? "project" : "demonstration"),
      status: existing?.status ?? (item.evidenceStatus === "validated" ? "validated" : item.evidenceStatus === "measured" ? "recorded" : "planned"),
      note: item.evidenceNote,
    };
  });
  const sourceAssignments = new Map<string, MaterialAssignment>(project.materialAssignments.map((assignment) => [assignment.id, assignment]));
  const materialAssignments: MaterialAssignment[] = [];
  const seenMaterialIds = new Set<string>();
  for (const item of snapshot.components) {
    const material = item.material;
    if (!material.name || material.name === "Material not assigned" || seenMaterialIds.has(material.id)) continue;
    seenMaterialIds.add(material.id);
    const existing = sourceAssignments.get(material.id);
    materialAssignments.push({
      id: material.id as MaterialAssignment["id"],
      name: material.name,
      componentId: item.id as ProjectComponent["id"],
      family: material.family,
      specification: existing?.specification ?? material.name,
      source: existing?.source ?? (material.origin === "user-provided" ? "project" : "demonstration"),
      status: existing?.status ?? (material.status === "validated" ? "validated" : material.status === "measured" ? "recorded" : "planned"),
      note: existing?.note ?? material.note,
    });
  }
  return { ...project, components, materialAssignments };
}

export function componentDimensions(geometry: GeometryDefinition): { widthMm: number; heightMm: number; depthMm: number } {
  if (geometry.kind === "bottle" || geometry.kind === "cylinder") return { widthMm: geometry.diameterMm, heightMm: geometry.heightMm, depthMm: geometry.diameterMm };
  if (geometry.kind === "group") return { widthMm: 0, heightMm: 0, depthMm: 0 };
  return { widthMm: geometry.widthMm, heightMm: geometry.heightMm, depthMm: geometry.depthMm };
}

export function updateGeometryDimension(geometry: GeometryDefinition, field: "widthMm" | "heightMm" | "depthMm", value: number): GeometryDefinition {
  if (!Number.isFinite(value) || value <= 0) return geometry;
  if (geometry.kind === "group") return geometry;
  if (geometry.kind === "bottle" || geometry.kind === "cylinder") {
    if (field === "heightMm") return { ...geometry, heightMm: value };
    return { ...geometry, diameterMm: value };
  }
  return { ...geometry, [field]: value } as GeometryDefinition;
}

/** Cutout centers along a divider panel, in millimetres in the panel's local coordinates. */
export function dividerCutoutCenters(geometry: Extract<GeometryDefinition, { kind: "divider-grid" }>, axis: "width" | "depth", panelIndex: number): number[] {
  if (geometry.fingerCutoutMm <= 0) return [];
  if (geometry.fingerCutoutPattern === "single") {
    const chosenAxis = geometry.rows > 1 ? "width" : "depth";
    return axis === chosenAxis && panelIndex === 1 ? [0] : [];
  }
  const length = axis === "width" ? geometry.widthMm : geometry.depthMm;
  const count = Math.max(1, axis === "width" ? geometry.columns : geometry.rows);
  return Array.from({ length: count }, (_, index) => -length / 2 + length * (index + 0.5) / count);
}

export function validateGeometryDefinition(geometry: GeometryDefinition): string | null {
  if (geometry.kind === "group") return null;
  const size = componentDimensions(geometry);
  if (![size.widthMm, size.heightMm, size.depthMm].every((value) => Number.isFinite(value) && value > 0)) return "All physical dimensions must be greater than zero.";
  switch (geometry.kind) {
    case "bottle":
      if (geometry.neckDiameterMm <= 0 || geometry.neckDiameterMm >= geometry.diameterMm) return "Neck diameter must be greater than zero and smaller than the body diameter.";
      if (geometry.neckHeightMm <= 0 || geometry.shoulderHeightMm <= 0 || geometry.neckHeightMm + geometry.shoulderHeightMm >= geometry.heightMm) return "Neck and shoulder heights must fit within the bottle height.";
      return null;
    case "carton":
      if (geometry.wallMm <= 0 || geometry.wallMm * 2 >= Math.min(geometry.widthMm, geometry.depthMm)) return "Carton walls must leave a usable interior.";
      if (geometry.flapMm < 0) return "Flap length cannot be negative.";
      return null;
    case "divider-grid":
      if (!Number.isInteger(geometry.rows) || !Number.isInteger(geometry.columns) || geometry.rows < 1 || geometry.columns < 1) return "Divider rows and columns must be positive whole numbers.";
      if (geometry.fingerCutoutMm > 0 && geometry.rows === 1 && geometry.columns === 1) return "A cutout requires at least one divider panel.";
      if (geometry.thicknessMm <= 0 || geometry.thicknessMm >= Math.min(geometry.widthMm, geometry.depthMm)) return "Divider thickness must be positive and smaller than its footprint.";
      if (!Number.isFinite(geometry.fingerCutoutMm) || geometry.fingerCutoutMm < 0 || geometry.fingerCutoutMm > Math.min(geometry.heightMm * 0.45, Math.min(geometry.widthMm / geometry.columns, geometry.depthMm / geometry.rows) * 0.8)) return "Finger cutouts must fit within the divider height and each cell.";
      return null;
    case "pulp-tray":
      if (!Number.isInteger(geometry.rows) || !Number.isInteger(geometry.columns) || geometry.rows < 1 || geometry.columns < 1) return "Tray rows and columns must be positive whole numbers.";
      if (!Number.isInteger(geometry.cavityCount) || geometry.cavityCount < 0 || geometry.cavityCount > geometry.rows * geometry.columns) return "Cavity count must fit the configured row and column grid.";
      if (geometry.wallMm <= 0 || geometry.wallMm * 2 >= Math.min(geometry.widthMm, geometry.depthMm)) return "Tray walls must leave usable space inside the tray.";
      if (geometry.cavityDiameterMm < 0 || geometry.cavityDiameterMm > Math.min(geometry.widthMm / geometry.columns, geometry.depthMm / geometry.rows)) return "Cavity diameter must fit within each tray cell.";
      return null;
    case "rounded-box":
      if (geometry.radiusMm < 0 || geometry.radiusMm * 2 > Math.min(geometry.widthMm, geometry.heightMm, geometry.depthMm)) return "Edge radius must be less than half the smallest dimension.";
      return null;
    case "cylinder":
      if (geometry.wallMm <= 0 || geometry.wallMm * 2 >= geometry.diameterMm) return "Cylinder wall must leave an interior cavity.";
      return null;
    case "sleeve":
      if (geometry.wallMm <= 0 || geometry.wallMm * 2 >= Math.min(geometry.widthMm, geometry.depthMm)) return "Sleeve walls must leave a usable interior.";
      return null;
    case "stretch-wrap":
      if (geometry.thicknessMm <= 0 || geometry.thicknessMm > 5) return "Stretch-wrap thickness must be greater than zero and no more than 5 mm.";
      return null;
    case "corner-protector":
      if (geometry.wallMm <= 0 || geometry.wallMm >= Math.min(geometry.widthMm, geometry.depthMm)) return "Corner protector thickness must fit within both legs.";
      return null;
    case "crate":
      if (geometry.railMm <= 0 || geometry.railMm * 2 >= Math.min(geometry.widthMm, geometry.depthMm)) return "Crate rail thickness must leave a usable interior.";
      return null;
    case "pallet":
      if (!Number.isInteger(geometry.slats) || geometry.slats < 3) return "Pallet must have at least three whole deck slats.";
      if (geometry.boardMm <= 0 || geometry.boardMm >= geometry.heightMm) return "Pallet board thickness must fit within the pallet height.";
      return null;
    case "sensor":
    case "sheet":
    case "flexible":
    case "irregular":
      return null;
    case "cushion":
      if (geometry.bevelMm < 0 || geometry.bevelMm * 2 > Math.min(geometry.widthMm, geometry.heightMm, geometry.depthMm)) return "Edge radius must be less than half the smallest dimension.";
      return null;
  }
}

export function snapshotGeometricChecks(snapshot: TwinSnapshot): { id: string; level: "warning" | "info"; componentIds: string[]; message: string }[] {
  const checks: { id: string; level: "warning" | "info"; componentIds: string[]; message: string }[] = [];
  const components = snapshot.components.filter((item) => item.geometry.kind !== "group");
  for (const item of components) {
    const invalidGeometry = validateGeometryDefinition(item.geometry);
    if (invalidGeometry) checks.push({ id: `invalid-geometry:${item.id}`, level: "warning", componentIds: [item.id], message: `${item.name}: ${invalidGeometry}` });
    if (item.material.name === "Material not assigned" || item.material.name.includes("not specified")) checks.push({ id: `material:${item.id}`, level: "info", componentIds: [item.id], message: `${item.name} has no verified material assignment.` });
    if (item.simplified) checks.push({ id: `simplified:${item.id}`, level: "info", componentIds: [item.id], message: `${item.name} uses a simplified or representative geometry.` });
  }
  const carton = components.find((item) => item.geometry.kind === "carton");
  if (carton?.geometry.kind === "carton") {
    const cartonGeometry = carton.geometry;
    const innerWidth = cartonGeometry.widthMm - 2 * cartonGeometry.wallMm;
    const innerHeight = cartonGeometry.heightMm - 2 * cartonGeometry.wallMm;
    const innerDepth = cartonGeometry.depthMm - 2 * cartonGeometry.wallMm;
    const cartonPosition = carton.assembledTransform.positionMm;
    const inFootprint = (item: TwinComponent, size = componentDimensions(item.geometry)) => {
      const position = item.assembledTransform.positionMm;
      return Math.abs(position[0] - cartonPosition[0]) - size.widthMm / 2 < cartonGeometry.widthMm / 2
        && Math.abs(position[2] - cartonPosition[2]) - size.depthMm / 2 < cartonGeometry.depthMm / 2;
    };
    const fitsInterior = (item: TwinComponent, size = componentDimensions(item.geometry)) => {
      const position = item.assembledTransform.positionMm;
      return Math.abs(position[0] - cartonPosition[0]) + size.widthMm / 2 <= innerWidth / 2
        && Math.abs(position[1] - cartonPosition[1]) + size.heightMm / 2 <= innerHeight / 2
        && Math.abs(position[2] - cartonPosition[2]) + size.depthMm / 2 <= innerDepth / 2;
    };
    const bottles = components.filter((item) => item.geometry.kind === "bottle" && inFootprint(item));
    for (const product of components.filter((item) => item.isProduct && item.geometry.kind !== "irregular" && inFootprint(item))) {
      if (!fitsInterior(product)) checks.push({ id: `fit:${product.id}`, level: "warning", componentIds: [carton.id, product.id], message: `${product.name} exceeds the approximate internal carton dimensions or is positioned outside the usable interior.` });
    }
    for (const part of components.filter((item) => item.id !== carton.id && (item.geometry.kind === "divider-grid" || item.geometry.kind === "pulp-tray") && inFootprint(item))) {
      if (!fitsInterior(part)) checks.push({ id: `insert-fit:${part.id}`, level: "warning", componentIds: [carton.id, part.id], message: `${part.name} exceeds the approximate internal carton dimensions.` });
    }
    const divider = components.find((item) => item.geometry.kind === "divider-grid" && inFootprint(item));
    if (divider?.geometry.kind === "divider-grid" && bottles.length) {
      const capacity = divider.geometry.rows * divider.geometry.columns;
      if (capacity < bottles.length) checks.push({ id: `divider-count:${divider.id}`, level: "warning", componentIds: [divider.id, ...bottles.map((item) => item.id)], message: `${divider.name} has ${capacity} cells for ${bottles.length} bottles.` });
      const cellWidth = divider.geometry.widthMm / divider.geometry.columns;
      const cellDepth = divider.geometry.depthMm / divider.geometry.rows;
      for (const bottle of bottles) {
        if (bottle.geometry.kind === "bottle" && (cellWidth < bottle.geometry.diameterMm || cellDepth < bottle.geometry.diameterMm)) checks.push({ id: `divider-clearance:${divider.id}:${bottle.id}`, level: "warning", componentIds: [divider.id, bottle.id], message: `${bottle.name} is wider than an approximate divider cell.` });
      }
    }
    const trays = components.filter((item): item is TwinComponent & { geometry: Extract<GeometryDefinition, { kind: "pulp-tray" }> } => item.geometry.kind === "pulp-tray" && item.geometry.cavityCount > 0 && inFootprint(item));
    for (const tray of trays) {
      if (tray.geometry.cavityCount < bottles.length) checks.push({ id: `cavity-count:${tray.id}`, level: "warning", componentIds: [tray.id, ...bottles.map((item) => item.id)], message: `${tray.name} has fewer cavities than bottles in the carton.` });
      if (bottles.some((bottle) => bottle.geometry.kind === "bottle" && tray.geometry.cavityDiameterMm > 0 && tray.geometry.cavityDiameterMm < bottle.geometry.diameterMm)) checks.push({ id: `cavity-clearance:${tray.id}`, level: "warning", componentIds: [tray.id, ...bottles.map((item) => item.id)], message: `${tray.name} cavity diameter is smaller than a bottle body.` });
    }
    const flapClearance = cartonPosition[1] + carton.geometry.heightMm / 2 - carton.geometry.wallMm;
    for (const part of components.filter((item) => item.id !== carton.id && inFootprint(item))) {
      const size = componentDimensions(part.geometry);
      if (part.assembledTransform.positionMm[1] + size.heightMm / 2 > flapClearance) checks.push({ id: `flap-clearance:${part.id}`, level: "warning", componentIds: [carton.id, part.id], message: `${part.name} rises into the closed-flap clearance envelope.` });
    }
  }
  const bottles = components.filter((item) => item.geometry.kind === "bottle");
  for (let left = 0; left < bottles.length; left += 1) {
    for (let right = left + 1; right < bottles.length; right += 1) {
      const a = bottles[left];
      const b = bottles[right];
      const ar = a.geometry.kind === "bottle" ? a.geometry.diameterMm / 2 : 0;
      const br = b.geometry.kind === "bottle" ? b.geometry.diameterMm / 2 : 0;
      const dx = a.assembledTransform.positionMm[0] - b.assembledTransform.positionMm[0];
      const dz = a.assembledTransform.positionMm[2] - b.assembledTransform.positionMm[2];
      const distance = Math.sqrt(dx * dx + dz * dz);
      if (distance < ar + br) checks.push({ id: `bottle-overlap:${a.id}:${b.id}`, level: "warning", componentIds: [a.id, b.id], message: `${a.name} overlaps ${b.name} in the assembled model.` });
    }
  }
  return checks;
}

export function geometryVolumeMm3(geometry: GeometryDefinition): number | null {
  switch (geometry.kind) {
    case "group": return 0;
    case "bottle": return Math.PI * (geometry.diameterMm / 2) ** 2 * (geometry.heightMm - geometry.neckHeightMm) * 0.72;
    case "cylinder": return Math.PI * (geometry.diameterMm / 2) ** 2 * geometry.heightMm;
    case "carton": return geometry.widthMm * geometry.heightMm * geometry.depthMm;
    case "divider-grid": return (geometry.columns + geometry.rows) * geometry.thicknessMm * geometry.heightMm * Math.max(geometry.widthMm, geometry.depthMm);
    case "pulp-tray": return geometry.widthMm * geometry.depthMm * geometry.wallMm + geometry.cavityCount * Math.PI * (geometry.cavityDiameterMm / 2) ** 2 * geometry.heightMm * 0.12;
    case "pallet": return geometry.widthMm * geometry.depthMm * geometry.boardMm * geometry.slats;
    default: return geometry.widthMm * geometry.heightMm * geometry.depthMm;
  }
}

export const componentVolumeMm3 = geometryVolumeMm3;

/** Serialize only the design inputs a physical check depends on, excluding view state. */
export function validationInputs(snapshot: TwinSnapshot, project: Project, requirementIds: string[], componentId?: string): string {
  const included = new Set<string>();
  if (componentId) {
    included.add(componentId);
    let previousSize = 0;
    while (included.size !== previousSize) {
      previousSize = included.size;
      for (const item of snapshot.components) {
        if (item.parentId && included.has(item.parentId)) included.add(item.id);
      }
    }
  }
  const components = snapshot.components
    .filter((item) => !componentId || included.has(item.id))
    .map((item) => ({ id: item.id, parentId: item.parentId, geometry: item.geometry, localTransform: item.localTransform, assembledTransform: item.assembledTransform, material: { id: item.material.id, name: item.material.name, family: item.material.family, color: item.material.color, roughness: item.material.roughness, metalness: item.material.metalness, transparency: item.material.transparency, densityKgM3: item.material.densityKgM3, recycledContentPercent: item.material.recycledContentPercent, recyclability: item.material.recyclability }, quantity: item.quantity }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const sensors = snapshot.sensorPlacements
    .filter((sensor) => !componentId || included.has(sensor.attachmentComponentId))
    .map((sensor) => ({ id: sensor.id, attachmentComponentId: sensor.attachmentComponentId, positionLocalMm: sensor.positionLocalMm, orientationDeg: sensor.orientationDeg, mountingMethod: sensor.mountingMethod }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const requirements = project.requirements.filter((requirement) => requirementIds.includes(requirement.id))
    .slice().sort((a, b) => a.id.localeCompare(b.id));
  return JSON.stringify({ components, sensors, requirements });
}

export function validationNeedsRetest(testedInputs: string, snapshot: TwinSnapshot, project: Project, requirementIds: string[], componentId?: string): boolean {
  return testedInputs !== validationInputs(snapshot, project, requirementIds, componentId);
}

export type RevisionDifference = {
  componentId: string;
  componentName: string;
  kind: "added" | "removed" | "changed";
  field: string;
  before: unknown;
  after: unknown;
};

/** Compare persisted design properties by stable component ID, excluding inspection state. */
export function compareTwinSnapshots(before: TwinSnapshot, after: TwinSnapshot): RevisionDifference[] {
  const oldItems = new Map(before.components.map((item) => [item.id, item]));
  const newItems = new Map(after.components.map((item) => [item.id, item]));
  const differences: RevisionDifference[] = [];
  for (const id of new Set([...oldItems.keys(), ...newItems.keys()])) {
    const oldItem = oldItems.get(id);
    const newItem = newItems.get(id);
    const componentName = newItem?.name ?? oldItem!.name;
    if (!oldItem || !newItem) {
      differences.push({ componentId: id, componentName, kind: oldItem ? "removed" : "added", field: "component", before: oldItem?.name, after: newItem?.name });
      continue;
    }
    const compareFields = (prefix: string, left: object, right: object) => {
      const a = left as Record<string, unknown>;
      const b = right as Record<string, unknown>;
      for (const field of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (JSON.stringify(a[field]) !== JSON.stringify(b[field])) differences.push({ componentId: id, componentName, kind: "changed", field: `${prefix}.${field}`, before: a[field], after: b[field] });
      }
    };
    compareFields("geometry", oldItem.geometry, newItem.geometry);
    compareFields("transform", oldItem.localTransform, newItem.localTransform);
    compareFields("material", oldItem.material, newItem.material);
    compareFields("component", { name: oldItem.name, parentId: oldItem.parentId, quantity: oldItem.quantity }, { name: newItem.name, parentId: newItem.parentId, quantity: newItem.quantity });
    const sensorInputs = (snapshot: TwinSnapshot) => Object.fromEntries(snapshot.sensorPlacements.filter((sensor) => sensor.attachmentComponentId === id).map((sensor) => [sensor.id, sensor]));
    const oldSensors = sensorInputs(before);
    const newSensors = sensorInputs(after);
    for (const sensorId of new Set([...Object.keys(oldSensors), ...Object.keys(newSensors)])) {
      if (oldSensors[sensorId] && newSensors[sensorId]) compareFields(`sensor.${sensorId}`, oldSensors[sensorId], newSensors[sensorId]);
      else compareFields("sensor", { [sensorId]: oldSensors[sensorId] }, { [sensorId]: newSensors[sensorId] });
    }
    compareFields("sensor.component", oldItem.sensor ?? {}, newItem.sensor ?? {});
  }
  return differences;
}

export function snapshotChangedComponentIds(before: TwinSnapshot, after: TwinSnapshot): string[] {
  const beforeById = new Map(before.components.map((item) => [item.id, item]));
  const afterById = new Map(after.components.map((item) => [item.id, item]));
  const ids = new Set([...beforeById.keys(), ...afterById.keys()]);
  return [...ids].filter((id) => JSON.stringify(beforeById.get(id)) !== JSON.stringify(afterById.get(id)));
}

export function markAffectedEvidenceStale(snapshot: TwinSnapshot, changedIds: string[]): TwinSnapshot {
  if (!changedIds.length) return snapshot;
  const changed = new Set(changedIds);
  return {
    ...snapshot,
    findings: snapshot.findings.map((finding) => finding.componentIds.some((id) => changed.has(id))
      ? { ...finding, status: "requires-reassessment" }
      : finding),
    relationships: snapshot.relationships.map((relationship) => changed.has(relationship.sourceComponentId) || changed.has(relationship.targetComponentId)
      ? { ...relationship, evidenceStatus: "requires-reassessment" }
      : relationship),
    components: snapshot.components.map((item) => changed.has(item.id) && item.evidenceStatus !== "unknown"
      ? { ...item, evidenceStatus: "requires-reassessment" }
      : item),
  };
}

export function makeTwinChange(componentId: string, type: TwinChange["type"], field: string, previousValue: unknown, nextValue: unknown): TwinChange {
  return { id: `${componentId}:change:${crypto.randomUUID()}`, componentId, type, field, previousValue: JSON.stringify(previousValue), nextValue: JSON.stringify(nextValue), at: new Date().toISOString() };
}

export function buildPalletStarter(snapshot: TwinSnapshot): TwinSnapshot {
  const next = structuredClone(snapshot);
  const prefix = `${snapshot.projectId}:component:pallet-starter`;
  const palletId = `${prefix}:pallet`;
  const cartonsId = `${prefix}:cartons`;
  const wrapId = `${prefix}:stretch-wrap`;
  if (next.components.some((item) => item.id === palletId)) return next;
  const wrapMaterial = materialFor("Polyethylene film", `${snapshot.projectId}:material:stretch-wrap`);
  next.components.push(
    component({ id: palletId, name: "Reusable wood pallet", componentType: "pallet", packagingLevel: "tertiary", geometry: { kind: "pallet", widthMm: 1200, heightMm: 144, depthMm: 1000, boardMm: 22, slats: 5 }, material: materialFor("Solid wood", `${snapshot.projectId}:material:pallet`), roles: ["transport", "load-distribution"], isProduct: false, localTransform: transform([0, -330, 0]), evidenceNote: "Illustrative pallet footprint and deck; verify rated load and handling." }),
    component({ id: cartonsId, name: "Stacked transit cartons · 3 × 2 × 2", componentType: "carton-group", packagingLevel: "tertiary", geometry: { kind: "group" }, material: materialFor("Kraft corrugated board", `${snapshot.projectId}:material:stacked-carton`), roles: ["containment", "transport"], isProduct: false, localTransform: transform([0, -108, 0]), quantity: 12, evidenceNote: "Twelve 390 × 150 × 450 mm representative cartons in a 3 × 2 × 2 stack." }),
    component({ id: wrapId, name: "Stretch-wrap restraint", componentType: "stretch-wrap", packagingLevel: "tertiary", geometry: { kind: "stretch-wrap", widthMm: 1200, heightMm: 300, depthMm: 1000, thicknessMm: 1 }, material: { ...wrapMaterial, color: "#b5cec1", transparency: 0.68, status: "assumed", note: "Illustrative film appearance; material, gauge and restraint performance are not verified." }, roles: ["transport", "containment"], isProduct: false, localTransform: transform([0, -108, 0]), evidenceNote: "Illustrative stretch-wrap envelope; restraint and pallet stability have not been tested." }),
  );
  next.relationships.push(relation(palletId, cartonsId, "supports", "Pallet deck supports the stacked carton group.", `${prefix}:supports`));
  next.relationships.push(relation(wrapId, cartonsId, "restricts-movement", "Illustrative film envelope is placed around the carton stack.", `${prefix}:restrains`));
  next.history.push(makeTwinChange(palletId, "added", "component", null, "Reusable wood pallet"), makeTwinChange(cartonsId, "added", "component", null, "Stacked transit cartons"), makeTwinChange(wrapId, "added", "component", null, "Stretch-wrap restraint"));
  next.updatedAt = new Date().toISOString();
  return next;
}
