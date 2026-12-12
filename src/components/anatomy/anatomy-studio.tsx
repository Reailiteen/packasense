"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  Boxes,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Copy,
  Eye,
  EyeOff,
  FileClock,
  Focus,
  Grid2X2,
  Hand,
  Layers3,
  Leaf,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  Move,
  Package,
  PanelLeft,
  PanelRight,
  Plus,
  Radio,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  ScanLine,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProjectStore } from "@/lib/store";
import { latestRevision, resolveRevision } from "@/lib/project";
import {
  buildPalletStarter,
  componentDimensions,
  componentVolumeMm3,
  geometryRegistry,
  makeTwinChange,
  recomputeAssembledTransforms,
  resolveTwinSnapshot,
  snapshotGeometricChecks,
  twinLayers,
  updateGeometryDimension,
  validateGeometryDefinition,
  worldPointToLocal,
  type ComponentRelationship,
  type EngineeringEvidenceStatus,
  type FunctionalRole,
  type GeometryDefinition,
  type SensorPlacement,
  type TwinChange,
  type TwinComponent,
  type TwinFinding,
  type TwinLayerId,
  type TwinMaterial,
  type TwinMeasurement,
  type TwinSnapshot,
  type TwinTransform,
  type Vec3,
} from "@/lib/digital-twin";
import { projectPath } from "@/lib/workspaces";
import type { CameraCommand, ExplosionKind, MeasurementSnap, SectionState, ViewMode } from "@/components/anatomy/digital-twin-canvas";

const DigitalTwinCanvas = dynamic(
  () => import("@/components/anatomy/digital-twin-canvas").then((module) => module.DigitalTwinCanvas),
  { ssr: false, loading: () => <div className="anatomy-canvas-loading"><span className="anatomy-loading-dot" /> Preparing the digital twin…</div> },
);

type BottomTab = "findings" | "measurements" | "relationships" | "history" | "evidence";
type AnatomyViewPreferences = {
  mode: ViewMode;
  explosion: number;
  explosionKind: ExplosionKind;
  section: SectionState;
  projection: "perspective" | "orthographic";
  layers: TwinLayerId[];
  primaryLayer: TwinLayerId;
  analysisOpacity: number;
  xrayOpacity: { shell: number; product: number; protection: number };
  showLabels: boolean;
  showDimensions: boolean;
  showGrid: boolean;
  wireframe: boolean;
  flapsOpen: boolean;
  snapToGrid: boolean;
  measurementSnap: MeasurementSnap;
  isolatedId: string | null;
  visibilityOverrides: Record<string, boolean>;
  bottomOpen: boolean;
  bottomTab: BottomTab;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  panelLayout: [number, number, number];
};

const initialViewPreferences: AnatomyViewPreferences = {
  mode: "assembly",
  explosion: 0,
  explosionKind: "assembly",
  section: { axis: "x", positionMm: 0, reverse: false },
  projection: "perspective",
  layers: ["structure", "materials"],
  primaryLayer: "materials",
  analysisOpacity: 0.82,
  xrayOpacity: { shell: 0.18, product: 0.95, protection: 0.62 },
  showLabels: false,
  showDimensions: true,
  showGrid: true,
  wireframe: false,
  flapsOpen: true,
  snapToGrid: true,
  measurementSnap: "surface",
  isolatedId: null,
  visibilityOverrides: {},
  bottomOpen: false,
  bottomTab: "findings",
  leftCollapsed: false,
  rightCollapsed: false,
  panelLayout: [23, 53, 24],
};

const materialChoices = [
  { name: "Kraft corrugated board", family: "Corrugated fibreboard", color: "#bd8954", roughness: 0.9, metalness: 0.02 },
  { name: "Molded fibre", family: "Molded fibre", color: "#b9ad91", roughness: 0.96, metalness: 0.01 },
  { name: "Amber glass", family: "Glass", color: "#9a7447", roughness: 0.18, metalness: 0.02 },
  { name: "Brushed metal", family: "Metal", color: "#aaa084", roughness: 0.36, metalness: 0.72 },
  { name: "Industrial polymer", family: "Polymer", color: "#535c5a", roughness: 0.55, metalness: 0.08 },
  { name: "Polyethylene film", family: "Polymer film", color: "#b5cec1", roughness: 0.62, metalness: 0 },
  { name: "Material not assigned", family: "Unspecified", color: "#777d78", roughness: 0.9, metalness: 0 },
];

const functionalRoles: { id: FunctionalRole; label: string }[] = [
  { id: "containment", label: "Containment" },
  { id: "separation", label: "Product separation" },
  { id: "impact-absorption", label: "Impact absorption" },
  { id: "vibration-damping", label: "Vibration damping" },
  { id: "load-distribution", label: "Load distribution" },
  { id: "compression-resistance", label: "Compression resistance" },
  { id: "moisture-protection", label: "Moisture protection" },
  { id: "thermal-protection", label: "Thermal protection" },
  { id: "closure", label: "Closure" },
  { id: "identification", label: "Identification" },
  { id: "handling", label: "Handling" },
  { id: "accessibility", label: "Product accessibility" },
  { id: "presentation", label: "Presentation" },
  { id: "instrumentation", label: "Instrumentation" },
  { id: "transport", label: "Transport" },
];

const layerDestinations: Partial<Record<TwinLayerId, string>> = {
  materials: "materials",
  physics: "simulation",
  sensory: "sensors",
  risk: "risk-analysis",
  circularity: "lifecycle",
  economics: "alternatives",
  experience: "experience",
};

function safeViewPreferences(value: unknown): AnatomyViewPreferences {
  if (!value || typeof value !== "object") return initialViewPreferences;
  const stored = value as Partial<AnatomyViewPreferences>;
  return {
    ...initialViewPreferences,
    ...stored,
    section: { ...initialViewPreferences.section, ...(stored.section ?? {}) },
    xrayOpacity: { ...initialViewPreferences.xrayOpacity, ...(stored.xrayOpacity ?? {}) },
    snapToGrid: typeof stored.snapToGrid === "boolean" ? stored.snapToGrid : initialViewPreferences.snapToGrid,
    measurementSnap: stored.measurementSnap === "surface" || stored.measurementSnap === "center" || stored.measurementSnap === "corner" ? stored.measurementSnap : initialViewPreferences.measurementSnap,
    visibilityOverrides: stored.visibilityOverrides && typeof stored.visibilityOverrides === "object"
      ? Object.fromEntries(Object.entries(stored.visibilityOverrides).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"))
      : initialViewPreferences.visibilityOverrides,
    layers: Array.isArray(stored.layers) ? stored.layers.filter((id): id is TwinLayerId => twinLayers.some((layer) => layer.id === id)) : initialViewPreferences.layers,
    panelLayout: Array.isArray(stored.panelLayout) && stored.panelLayout.length === 3
      ? stored.panelLayout.map((size) => Math.min(70, Math.max(15, Number(size)))) as [number, number, number]
      : initialViewPreferences.panelLayout,
  };
}

function applyMaterialChoice(previous: TwinMaterial, name: string, projectId: string): TwinMaterial {
  const selected = materialChoices.find((item) => item.name === name) ?? materialChoices[0];
  const unknown = selected.name === "Material not assigned";
  return {
    ...previous,
    id: `${projectId}:material:${selected.family.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`,
    name: selected.name,
    family: selected.family,
    color: selected.color,
    roughness: selected.roughness,
    metalness: selected.metalness,
    transparency: selected.family === "Glass" ? 0.34 : selected.name === "Polyethylene film" ? 0.68 : 0,
    origin: unknown ? "unknown" : "user-provided",
    status: unknown ? "unknown" : "requires-reassessment",
    note: unknown ? "Material has not been assigned." : "Reassigned in this draft; supplier properties and performance evidence have not been attached.",
    densityKgM3: null,
    recycledContentPercent: null,
    recyclability: null,
  };
}

function defaultGeometry(kind: GeometryDefinition["kind"]): GeometryDefinition {
  switch (kind) {
    case "group": return { kind: "group" };
    case "carton": return { kind, widthMm: 248, heightMm: 244, depthMm: 170, wallMm: 4, flapMm: 62, open: true };
    case "bottle": return { kind, diameterMm: 66, heightMm: 210, neckDiameterMm: 28, neckHeightMm: 32, shoulderHeightMm: 35, capHeightMm: 14 };
    case "divider-grid": return { kind, widthMm: 240, heightMm: 204, depthMm: 162, thicknessMm: 3, rows: 2, columns: 3, fingerCutoutMm: 0 };
    case "pulp-tray": return { kind, widthMm: 240, heightMm: 16, depthMm: 162, wallMm: 3, cavityDiameterMm: 72, cavityCount: 6, rows: 2, columns: 3 };
    case "rounded-box": return { kind, widthMm: 100, heightMm: 80, depthMm: 80, radiusMm: 6 };
    case "cylinder": return { kind, diameterMm: 90, heightMm: 100, wallMm: 3 };
    case "sheet": return { kind, widthMm: 200, heightMm: 2, depthMm: 150 };
    case "sleeve": return { kind, widthMm: 200, heightMm: 180, depthMm: 150, wallMm: 4 };
    case "stretch-wrap": return { kind, widthMm: 300, heightMm: 300, depthMm: 300, thicknessMm: 1 };
    case "cushion": return { kind, widthMm: 80, heightMm: 60, depthMm: 80, bevelMm: 8 };
    case "corner-protector": return { kind, widthMm: 80, heightMm: 180, depthMm: 80, wallMm: 4 };
    case "crate": return { kind, widthMm: 400, heightMm: 300, depthMm: 300, railMm: 12 };
    case "pallet": return { kind, widthMm: 1200, heightMm: 144, depthMm: 1000, boardMm: 22, slats: 5 };
    case "sensor": return { kind, widthMm: 28, heightMm: 12, depthMm: 32, module: "motion" };
    case "flexible": return { kind, widthMm: 140, heightMm: 90, depthMm: 110 };
    case "irregular": return { kind, widthMm: 100, heightMm: 100, depthMm: 100, label: "Representative envelope" };
  }
}

function defaultMaterial(projectId: string, geometry: GeometryDefinition): TwinMaterial {
  const name = geometry.kind === "bottle" ? "Amber glass"
    : geometry.kind === "sensor" ? "Industrial polymer"
      : geometry.kind === "stretch-wrap" ? "Polyethylene film"
      : geometry.kind === "pallet" || geometry.kind === "crate" ? "Solid wood"
        : geometry.kind === "pulp-tray" || geometry.kind === "cushion" || geometry.kind === "corner-protector" ? "Molded fibre"
          : geometry.kind === "carton" || geometry.kind === "divider-grid" || geometry.kind === "sheet" ? "Kraft corrugated board"
            : "Material not assigned";
  const choice = materialChoices.find((item) => item.name === name) ?? materialChoices.find((item) => item.name === "Material not assigned")!;
  return {
    id: `${projectId}:material:${geometry.kind}`,
    name,
    family: choice.family,
    color: choice.color,
    roughness: choice.roughness,
    metalness: choice.metalness,
    transparency: choice.family === "Glass" ? 0.34 : choice.name === "Polyethylene film" ? 0.68 : 0,
    origin: "demonstration-fixture",
    status: "assumed",
    note: "Provisional material appearance only; properties are not supplied.",
    densityKgM3: null,
    recycledContentPercent: null,
    recyclability: null,
  };
}

function defaultRoles(kind: GeometryDefinition["kind"]): FunctionalRole[] {
  if (kind === "carton" || kind === "crate") return ["containment", "transport"];
  if (kind === "divider-grid") return ["separation", "load-distribution"];
  if (kind === "pulp-tray" || kind === "cushion" || kind === "corner-protector") return ["impact-absorption", "load-distribution"];
  if (kind === "sensor") return ["instrumentation"];
  if (kind === "pallet") return ["transport", "load-distribution"];
  if (kind === "bottle" || kind === "rounded-box" || kind === "irregular" || kind === "flexible") return ["product"];
  return ["containment"];
}

function componentLabel(component: TwinComponent) {
  if (component.componentType === "bottle") return "Bottle";
  if (component.componentType === "carton") return "Carton";
  if (component.componentType === "divider-grid") return "Divider";
  if (component.componentType === "pulp-tray") return "Molded-pulp insert";
  if (component.componentType === "corner-protector") return "Corner protector";
  if (component.componentType === "stretch-wrap") return "Stretch-wrap restraint";
  if (component.componentType === "sensor") return "Sensor module";
  if (component.componentType === "carton-group") return "Stacked cartons";
  return component.componentType.replaceAll("-", " ");
}

function GeometryFields({ component, canEdit, onChange }: { component: TwinComponent; canEdit: boolean; onChange: (field: string, value: number) => void }) {
  const geometry = component.geometry;
  if (geometry.kind === "group") return <p className="anatomy-muted">This hierarchy node has no editable physical geometry.</p>;
  const fields: { name: string; field: string; value: number; unit?: string; minimum?: number; maximum?: number; step?: number }[] = [];
  if (geometry.kind === "bottle") fields.push(
    { name: "Diameter", field: "diameterMm", value: geometry.diameterMm, unit: "mm", minimum: geometry.neckDiameterMm + 0.1 },
    { name: "Height", field: "heightMm", value: geometry.heightMm, unit: "mm", minimum: geometry.neckHeightMm + geometry.shoulderHeightMm + 1 },
    { name: "Neck diameter", field: "neckDiameterMm", value: geometry.neckDiameterMm, unit: "mm", minimum: 1, maximum: geometry.diameterMm - 0.1 },
    { name: "Neck height", field: "neckHeightMm", value: geometry.neckHeightMm, unit: "mm", minimum: 1, maximum: geometry.heightMm - geometry.shoulderHeightMm - 0.1 },
  );
  else if (geometry.kind === "cylinder") fields.push(
    { name: "Diameter", field: "diameterMm", value: geometry.diameterMm, unit: "mm", minimum: 1 },
    { name: "Height", field: "heightMm", value: geometry.heightMm, unit: "mm", minimum: 1 },
    { name: "Wall", field: "wallMm", value: geometry.wallMm, unit: "mm", minimum: 0.5, maximum: geometry.diameterMm / 2 - 0.1, step: 0.5 },
  );
  else {
    const dimensions = componentDimensions(geometry);
    fields.push(
      { name: "Width", field: "widthMm", value: dimensions.widthMm, unit: "mm", minimum: 1 },
      { name: "Height", field: "heightMm", value: dimensions.heightMm, unit: "mm", minimum: 1 },
      { name: "Depth", field: "depthMm", value: dimensions.depthMm, unit: "mm", minimum: 1 },
    );
    if (geometry.kind === "carton") fields.push(
      { name: "Wall thickness", field: "wallMm", value: geometry.wallMm, unit: "mm", minimum: 0.5, maximum: Math.min(geometry.widthMm, geometry.depthMm) / 2 - 0.1, step: 0.5 },
      { name: "Flap length", field: "flapMm", value: geometry.flapMm, unit: "mm", minimum: 0 },
    );
    if (geometry.kind === "divider-grid") fields.push(
      { name: "Thickness", field: "thicknessMm", value: geometry.thicknessMm, unit: "mm", minimum: 0.5, maximum: Math.min(geometry.widthMm, geometry.depthMm) - 0.1, step: 0.5 },
      { name: "Rows", field: "rows", value: geometry.rows, minimum: 1, maximum: 12, step: 1 },
      { name: "Columns", field: "columns", value: geometry.columns, minimum: 1, maximum: 12, step: 1 },
      { name: "Finger cutout", field: "fingerCutoutMm", value: geometry.fingerCutoutMm, unit: "mm", minimum: 0, maximum: Math.min(geometry.heightMm * 0.45, Math.min(geometry.widthMm / geometry.columns, geometry.depthMm / geometry.rows) * 0.8) },
    );
    if (geometry.kind === "pulp-tray") fields.push(
      { name: "Wall thickness", field: "wallMm", value: geometry.wallMm, unit: "mm", minimum: 0.5, maximum: Math.min(geometry.widthMm, geometry.depthMm) / 2 - 0.1, step: 0.5 },
      { name: "Cavity diameter", field: "cavityDiameterMm", value: geometry.cavityDiameterMm, unit: "mm", minimum: 0, maximum: Math.min(geometry.widthMm / geometry.columns, geometry.depthMm / geometry.rows) },
      { name: "Cavity count", field: "cavityCount", value: geometry.cavityCount, minimum: 0, maximum: geometry.rows * geometry.columns, step: 1 },
      { name: "Rows", field: "rows", value: geometry.rows, minimum: 1, maximum: 12, step: 1 },
      { name: "Columns", field: "columns", value: geometry.columns, minimum: 1, maximum: 12, step: 1 },
    );
    if (geometry.kind === "pallet") fields.push(
      { name: "Deck board", field: "boardMm", value: geometry.boardMm, unit: "mm", minimum: 1, maximum: geometry.heightMm - 1 },
      { name: "Slats", field: "slats", value: geometry.slats, minimum: 3, maximum: 20, step: 1 },
    );
    if (geometry.kind === "crate") fields.push({ name: "Rail thickness", field: "railMm", value: geometry.railMm, unit: "mm", minimum: 1, maximum: Math.min(geometry.widthMm, geometry.depthMm) / 2 - 0.1 });
    if (geometry.kind === "sleeve") fields.push({ name: "Wall thickness", field: "wallMm", value: geometry.wallMm, unit: "mm", minimum: 0.5, maximum: Math.min(geometry.widthMm, geometry.depthMm) / 2 - 0.1, step: 0.5 });
    if (geometry.kind === "corner-protector") fields.push({ name: "Wall thickness", field: "wallMm", value: geometry.wallMm, unit: "mm", minimum: 0.5, maximum: Math.min(geometry.widthMm, geometry.depthMm) - 0.1, step: 0.5 });
    if (geometry.kind === "stretch-wrap") fields.push({ name: "Film thickness", field: "thicknessMm", value: geometry.thicknessMm, unit: "mm", minimum: 0.1, maximum: 5, step: 0.1 });
    if (geometry.kind === "cushion") fields.push({ name: "Edge radius", field: "bevelMm", value: geometry.bevelMm, unit: "mm", minimum: 0 });
  }
  return <div className="anatomy-form-grid">
    {fields.map((field) => <label className="anatomy-field" key={field.field}>
      <span>{field.name}{field.unit && <small>{field.unit}</small>}</span>
      <input aria-label={field.name} type="number" min={field.minimum ?? 0} max={field.maximum} step={field.step ?? 1} value={field.value} disabled={!canEdit || component.locked} onChange={(event) => {
        const next = Number(event.currentTarget.value);
        if (event.currentTarget.value.trim() && Number.isFinite(next) && next >= (field.minimum ?? 0) && (field.maximum === undefined || next <= field.maximum)) onChange(field.field, next);
      }} />
    </label>)}
  </div>;
}

function PositionFields({ component, canEdit, onChange }: { component: TwinComponent; canEdit: boolean; onChange: (axis: 0 | 1 | 2, value: number) => void }) {
  return <div className="anatomy-form-grid anatomy-transform-grid">
    {(["X", "Y", "Z"] as const).map((axis, index) => <label className="anatomy-field" key={axis}>
      <span>Position {axis}<small>mm</small></span>
      <input aria-label={`Position ${axis}`} type="number" step="1" value={Number(component.localTransform.positionMm[index].toFixed(1))} disabled={!canEdit || component.locked} onChange={(event) => {
        const value = Number(event.currentTarget.value);
        if (event.currentTarget.value.trim() && Number.isFinite(value)) onChange(index as 0 | 1 | 2, value);
      }} />
    </label>)}
  </div>;
}

function EvidenceStatusLabel({ status }: { status: EngineeringEvidenceStatus }) {
  const label: Record<EngineeringEvidenceStatus, string> = {
    unknown: "Unknown",
    assumed: "Assumed",
    estimated: "Estimated",
    simulated: "Simulated",
    measured: "Measured",
    validated: "Validated",
    "requires-reassessment": "Requires reassessment",
  };
  return <span className={`anatomy-evidence anatomy-evidence-${status}`}>{label[status]}</span>;
}

function LayerIcon({ id }: { id: TwinLayerId }) {
  const Icon = id === "structure" ? Box
    : id === "materials" ? Layers3
      : id === "physics" ? Activity
        : id === "sensory" ? Radio
          : id === "risk" ? ShieldAlert
            : id === "circularity" ? Leaf
              : id === "economics" ? ArrowDownUp
                : Hand;
  return <Icon size={13} />;
}

function layerAvailability(layer: TwinLayerId, snapshot: TwinSnapshot): { label: string; tone: "available" | "demo" | "gap" } {
  if (layer === "structure") return { label: `${snapshot.components.filter((item) => item.geometry.kind !== "group").length} components`, tone: "available" };
  if (layer === "materials") return { label: `${new Set(snapshot.components.map((item) => item.material.name).filter((name) => name !== "Material not assigned")).size} assignments`, tone: "available" };
  if (layer === "sensory") return { label: snapshot.sensorPlacements.length ? `${snapshot.sensorPlacements.length} proposed modules` : "No modules", tone: snapshot.sensorPlacements.length ? "demo" : "gap" };
  if (layer === "economics") return { label: "No pricing supplied", tone: "gap" };
  const count = snapshot.findings.filter((finding) => finding.layer === layer).length;
  if (count) return { label: `${count} illustrative record${count === 1 ? "" : "s"}`, tone: "demo" };
  return { label: "No evidence linked", tone: "gap" };
}

function ComponentTree({
  snapshot,
  selectedId,
  setSelectedId,
  onFocus,
  onVisibility,
  onLock,
  onIsolate,
  canEdit,
}: {
  snapshot: TwinSnapshot;
  selectedId: string | null;
  setSelectedId: (id: string) => void;
  onFocus: (id: string) => void;
  onVisibility: (id: string) => void;
  onLock: (id: string) => void;
  onIsolate: (id: string) => void;
  canEdit: boolean;
}) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(snapshot.components.filter((item) => item.geometry.kind === "group").map((item) => item.id)));
  const children = useMemo(() => {
    const map = new Map<string, TwinComponent[]>();
    for (const item of snapshot.components) {
      if (!item.parentId) continue;
      map.set(item.parentId, [...(map.get(item.parentId) ?? []), item]);
    }
    return map;
  }, [snapshot.components]);
  const roots = snapshot.components.filter((item) => !item.parentId || !snapshot.components.some((parent) => parent.id === item.parentId));
  const normalizedQuery = query.trim().toLowerCase();
  const visibleIds = useMemo(() => {
    if (!normalizedQuery && typeFilter === "all") return null;
    const matches = new Set<string>();
    for (const item of snapshot.components) {
      const matchesText = !normalizedQuery || `${item.name} ${item.componentType} ${item.material.name}`.toLowerCase().includes(normalizedQuery);
      const matchesType = typeFilter === "all"
        || typeFilter === "products" && item.isProduct
        || typeFilter === "sensors" && item.componentType === "sensor"
        || typeFilter === "packaging" && !item.isProduct && item.componentType !== "sensor";
      if (!matchesText || !matchesType) continue;
      let current: TwinComponent | undefined = item;
      while (current) {
        matches.add(current.id);
        current = current.parentId ? snapshot.components.find((parent) => parent.id === current?.parentId) : undefined;
      }
    }
    return matches;
  }, [normalizedQuery, typeFilter, snapshot.components]);

  const renderRow = (item: TwinComponent, depth: number): React.ReactNode => {
    if (visibleIds && !visibleIds.has(item.id)) return null;
    const nested = children.get(item.id) ?? [];
    const hasChildren = nested.length > 0;
    const open = visibleIds ? true : expanded.has(item.id);
    return <div className="anatomy-tree-branch" key={item.id}>
      <div className={`anatomy-tree-row ${selectedId === item.id ? "is-selected" : ""} ${item.visible ? "" : "is-hidden"}`} style={{ paddingInlineStart: 7 + depth * 15 }}>
        <button className="anatomy-tree-disclosure" type="button" aria-label={`${open ? "Collapse" : "Expand"} ${item.name}`} aria-expanded={open} onClick={() => setExpanded((current) => {
          const next = new Set(current);
          if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
          return next;
        })} disabled={!hasChildren}>{hasChildren ? (open ? <ChevronDown size={12} /> : <ChevronRight size={12} />) : <span className="anatomy-tree-leaf" />}</button>
        <button className="anatomy-tree-select" type="button" aria-current={selectedId === item.id ? "true" : undefined} onClick={() => setSelectedId(item.id)} onDoubleClick={() => onFocus(item.id)}>
          <span className="anatomy-tree-type"><Box size={12} /></span>
          <span className="anatomy-tree-name">{item.name}</span>
          {item.investigativelyExcluded && <span className="anatomy-excluded-mark" title="Temporarily excluded from candidate investigation">EX</span>}
          {item.evidenceOrigin === "demonstration-fixture" && <span className="anatomy-tree-demo" title="Demonstration geometry">D</span>}
        </button>
        <button className="anatomy-tree-action" type="button" aria-label={`${item.visible ? "Hide" : "Show"} ${item.name}`} aria-pressed={!item.visible} onClick={() => onVisibility(item.id)}>
          {item.visible ? <Eye size={12} /> : <EyeOff size={12} />}
        </button>
        {canEdit && <button className="anatomy-tree-action anatomy-lock-action" type="button" aria-label={`${item.locked ? "Unlock" : "Lock"} ${item.name}`} aria-pressed={item.locked} onClick={() => onLock(item.id)}>{item.locked ? <Lock size={11} /> : <LockOpen size={11} />}</button>}
        <button className="anatomy-tree-action" type="button" aria-label={`Isolate ${item.name}`} onClick={() => onIsolate(item.id)}><Focus size={12} /></button>
      </div>
      {hasChildren && open && <div className="anatomy-tree-children">{nested.map((child) => renderRow(child, depth + 1))}</div>}
    </div>;
  };

  return <section className="anatomy-panel anatomy-outliner" aria-label="Assembly outliner">
    <div className="anatomy-panel-head"><div><p className="anatomy-panel-kicker">Assembly</p><h2>Components <span>{snapshot.components.length}</span></h2></div><button className="anatomy-icon-button" type="button" aria-label="Expand or collapse all component groups" onClick={() => setExpanded((current) => current.size ? new Set() : new Set(snapshot.components.filter((item) => children.has(item.id)).map((item) => item.id)))}><ArrowDownUp size={13} /></button></div>
    <label className="anatomy-search"><Search size={13} /><input aria-label="Search components" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Find a component" /><kbd>/</kbd></label>
    <select className="anatomy-select anatomy-tree-filter" aria-label="Filter components by type" value={typeFilter} onChange={(event) => setTypeFilter(event.currentTarget.value)}>
      <option value="all">All component types</option><option value="products">Products</option><option value="packaging">Packaging</option><option value="sensors">Sensors</option>
    </select>
    <div className="anatomy-tree-scroll">
      {roots.map((root) => renderRow(root, 0))}
      {!snapshot.components.length && <div className="anatomy-empty-state"><Boxes size={17} /><strong>Assembly is empty</strong><span>Add a supported product or packaging component to begin.</span></div>}
    </div>
    <div className="anatomy-outliner-footer"><span><i className="anatomy-legend-dot" /> Selected component</span><span><b>D</b> Demonstration</span></div>
  </section>;
}

function propertyMaterialProperties(material: TwinMaterial) {
  return [
    ["Density", material.densityKgM3 === null ? "Unknown" : `${material.densityKgM3} kg/m³`],
    ["Recycled content", material.recycledContentPercent === null ? "Unknown" : `${material.recycledContentPercent}%`],
    ["Recyclability", material.recyclability ?? "Unknown"],
  ] as const;
}

function inspectorTabContent(tab: string, component: TwinComponent, findings: TwinFinding[], relationships: ComponentRelationship[]) {
  if (tab === "performance") {
    const related = findings.filter((finding) => finding.componentIds.includes(component.id));
    return <>
      <div className="anatomy-inspector-summary"><span>Protective function</span><strong>{component.roles.join(" · ") || "Not assigned"}</strong></div>
      {related.length ? related.map((finding) => <article className="anatomy-small-record" key={finding.id}><span className={`anatomy-severity-dot severity-${finding.severity}`} /><div><strong>{finding.title}</strong><p>{finding.description}</p><EvidenceStatusLabel status={finding.status} /></div></article>) : <p className="anatomy-muted">No performance findings are linked to this component.</p>}
      {relationships.filter((item) => item.sourceComponentId === component.id || item.targetComponentId === component.id).map((item) => <div className="anatomy-relation-inline" key={item.id}>{item.type.replaceAll("-", " ")} · {item.description}</div>)}
      <p className="anatomy-provenance-note">Demonstration fields are illustrative; no solver or safety certification is connected.</p>
    </>;
  }
  if (tab === "circularity") return <>
    <div className="anatomy-inspector-summary"><span>Material use</span><strong>{component.material.name}</strong></div>
    <div className="anatomy-property-grid">{[["Mass", "Unknown"], ["Recycled content", component.material.recycledContentPercent === null ? "Unknown" : `${component.material.recycledContentPercent}%`], ["Recovery pathway", component.material.recyclability ?? "Not verified"], ["Separation", "Review attachments"]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <p className="anatomy-provenance-note">Technical recyclability does not confirm local collection or actual recovery.</p>
  </>;
  if (tab === "economics") return <>
    <div className="anatomy-empty-state anatomy-empty-compact"><ArrowDownUp size={17} /><strong>Cost data unavailable</strong><span>No supplier price or manufacturing assumption is linked to this component.</span></div>
  </>;
  if (tab === "experience") {
    const related = findings.filter((finding) => finding.layer === "experience" && finding.componentIds.includes(component.id));
    return related.length ? related.map((finding) => <article className="anatomy-small-record" key={finding.id}><Hand size={13} /><div><strong>{finding.title}</strong><p>{finding.description}</p><EvidenceStatusLabel status={finding.status} /></div></article>) : <p className="anatomy-muted">No experience evidence is linked to this component.</p>;
  }
  return <>
    <div className="anatomy-material-card"><span className="anatomy-material-swatch" style={{ background: component.material.color }} /><div><strong>{component.material.name}</strong><span>{component.material.family}</span></div><EvidenceStatusLabel status={component.material.status} /></div>
    <p className="anatomy-provenance-note">{component.material.note}</p>
    <div className="anatomy-property-grid">{propertyMaterialProperties(component.material).map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <p className="anatomy-provenance-note">The visualization uses a material appearance reference. Unknown physical properties remain unknown.</p>
  </>;
}

function SensorSummary({ sensor }: { sensor: SensorPlacement }) {
  return <div className="anatomy-sensor-summary">
    <div><span>Module</span><strong>{sensor.module}</strong></div>
    <div><span>Capabilities</span><strong>{sensor.capabilities.join(", ")}</strong></div>
    <div><span>Mounting</span><strong>{sensor.mountingMethod}</strong></div>
    <div><span>Sampling</span><strong>{sensor.samplingConfiguration}</strong></div>
    <div><span>Connection</span><strong>{sensor.connectionStatus}</strong></div>
    <div><span>Calibration</span><strong>{sensor.calibrationStatus}</strong></div>
    <p>{sensor.lastObservation}</p>
  </div>;
}

function AnatomyInspector({
  component,
  selectedTab,
  setSelectedTab,
  canEdit,
  onRename,
  onGeometry,
  onPosition,
  onResetTransform,
  onMaterial,
  onRole,
  onLock,
  onDuplicate,
  onRemove,
  onExclude,
  onIsolate,
  findings,
  relationships,
  projectId,
}: {
  component?: TwinComponent;
  selectedTab: string;
  setSelectedTab: (tab: string) => void;
  canEdit: boolean;
  onRename: (value: string) => void;
  onGeometry: (field: string, value: number) => void;
  onPosition: (axis: 0 | 1 | 2, value: number) => void;
  onResetTransform: () => void;
  onMaterial: (value: string) => void;
  onRole: (role: FunctionalRole) => void;
  onLock: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onExclude: () => void;
  onIsolate: () => void;
  findings: TwinFinding[];
  relationships: ComponentRelationship[];
  projectId: string;
}) {
  if (!component) return <section className="anatomy-panel anatomy-inspector"><div className="anatomy-panel-head"><div><p className="anatomy-panel-kicker">Properties</p><h2>Inspector</h2></div></div><div className="anatomy-inspector-empty"><Focus size={20} /><strong>Select a component</strong><span>Choose a part in the scene or assembly tree to inspect its geometry, material and linked evidence.</span></div></section>;
  const size = componentDimensions(component.geometry);
  const volume = componentVolumeMm3(component.geometry);
  const tabs = ["general", "material", "performance", "circularity", "economics", "experience"];
  const canEditSelected = canEdit && !component.locked;
  return <section className="anatomy-panel anatomy-inspector" aria-label="Selected component properties">
    <div className="anatomy-panel-head"><div><p className="anatomy-panel-kicker">Properties</p><h2>Inspector</h2></div><span className="anatomy-inspector-type">{componentLabel(component)}</span></div>
    <div className="anatomy-selected-card">
      <div className="anatomy-selected-glyph"><Box size={19} /></div>
      <div className="anatomy-selected-title"><input aria-label="Component name" value={component.name} disabled={!canEditSelected} onChange={(event) => onRename(event.currentTarget.value)} /><span>{component.componentType} · {component.packagingLevel} packaging</span></div>
      <button className="anatomy-icon-button" type="button" aria-label={component.locked ? "Unlock component" : "Lock component"} aria-pressed={component.locked} disabled={!canEdit} onClick={onLock}>{component.locked ? <Lock size={13} /> : <LockOpen size={13} />}</button>
    </div>
    <div className="anatomy-component-status"><EvidenceStatusLabel status={component.evidenceStatus} /><span className="anatomy-status-origin">{component.evidenceOrigin.replaceAll("-", " ")}</span>{component.simplified && <span className="anatomy-status-simplified">Simplified model</span>}</div>
    {component.sensor && <SensorSummary sensor={component.sensor} />}
    <div className="anatomy-inspector-actions">
      <button className="anatomy-small-button" type="button" onClick={onIsolate}><Focus size={12} /> Isolate</button>
      <button className={`anatomy-small-button ${component.investigativelyExcluded ? "is-active" : ""}`} type="button" disabled={!canEdit} aria-pressed={!!component.investigativelyExcluded} onClick={onExclude}><EyeOff size={12} /> {component.investigativelyExcluded ? "Restore candidate" : "Exclude for investigation"}</button>
      <button className="anatomy-small-button" type="button" disabled={!canEdit} onClick={onDuplicate}><Copy size={12} /> Duplicate</button>
      <button className="anatomy-small-button anatomy-danger-button" type="button" disabled={!canEdit} onClick={onRemove}><Trash2 size={12} /> Remove from draft</button>
    </div>
    <div className="anatomy-inspector-tabs" role="tablist" aria-label="Component detail categories">
      {tabs.map((tab) => <button key={tab} className={selectedTab === tab ? "is-active" : ""} type="button" role="tab" aria-selected={selectedTab === tab} onClick={() => setSelectedTab(tab)}>{tab}</button>)}
    </div>
    <div className="anatomy-inspector-scroll" role="tabpanel">
      {selectedTab === "general" ? <>
        <div className="anatomy-inspector-section"><h3>Physical geometry</h3><GeometryFields component={component} canEdit={canEditSelected} onChange={onGeometry} />
          {size.widthMm > 0 && size.heightMm > 0 && size.depthMm > 0 && <div className="anatomy-calculated-row"><span>Bounding volume</span><strong>{(size.widthMm * size.heightMm * size.depthMm / 1_000_000).toFixed(2)} L</strong></div>}
          {volume !== null && <div className="anatomy-calculated-row"><span>Approx. geometry volume</span><strong>{(volume / 1_000_000).toFixed(2)} L</strong></div>}
        </div>
        <div className="anatomy-inspector-section"><div className="anatomy-section-heading"><h3>Assembled transform <small>mm · degrees</small></h3><button className="anatomy-text-action" type="button" disabled={!canEditSelected} onClick={onResetTransform}>Reset</button></div><PositionFields component={component} canEdit={canEditSelected} onChange={onPosition} />
          <div className="anatomy-transform-rotation"><span>Rotation</span>{component.localTransform.rotationDeg.map((value, index) => <label key={index}><small>{["X", "Y", "Z"][index]}°</small><input type="number" value={Number(value.toFixed(1))} disabled={!canEditSelected} onChange={(event) => {
            const next = Number(event.currentTarget.value);
            if (event.currentTarget.value.trim() && Number.isFinite(next)) onGeometry(`rotation-${index}`, next);
          }} /></label>)}</div>
        </div>
        <div className="anatomy-inspector-section"><h3>Functional roles</h3><div className="anatomy-role-list">{functionalRoles.filter((role) => role.id !== "product").map((role) => <label key={role.id}><input type="checkbox" checked={component.roles.includes(role.id)} disabled={!canEditSelected} onChange={() => onRole(role.id)} /><span>{role.label}</span></label>)}</div></div>
        <div className="anatomy-inspector-section"><h3>Source record</h3><p className="anatomy-muted">{component.evidenceNote}</p>{component.sourceComponentId && <p className="anatomy-source-id">Existing component ID preserved</p>}</div>
      </> : selectedTab === "material" ? <>
        <div className="anatomy-inspector-section"><h3>Assigned material</h3><select aria-label="Assigned material" className="anatomy-select" value={component.material.name} disabled={!canEditSelected} onChange={(event) => onMaterial(event.currentTarget.value)}>{materialChoices.map((choice) => <option key={choice.name} value={choice.name}>{choice.name}</option>)}</select>
          <div className="anatomy-material-card anatomy-material-card-large"><span className="anatomy-material-swatch" style={{ background: component.material.color }} /><div><strong>{component.material.name}</strong><span>{component.material.family}</span></div><EvidenceStatusLabel status={component.material.status} /></div>
          <p className="anatomy-provenance-note">{component.material.note}</p>
        </div>
        <div className="anatomy-inspector-section"><h3>Material data</h3><div className="anatomy-property-grid">{propertyMaterialProperties(component.material).map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></div>
      </> : inspectorTabContent(selectedTab, component, findings, relationships)}
      <div className="anatomy-inspector-footer"><span>Project</span><strong>{projectId}</strong></div>
    </div>
  </section>;
}

function AnatomyLayerManager({
  snapshot,
  layers,
  primaryLayer,
  opacity,
  onToggle,
  onPrimary,
  onOpacity,
  onSolo,
  onPreset,
  projectId,
}: {
  snapshot: TwinSnapshot;
  layers: TwinLayerId[];
  primaryLayer: TwinLayerId;
  opacity: number;
  onToggle: (id: TwinLayerId) => void;
  onPrimary: (id: TwinLayerId) => void;
  onOpacity: (value: number) => void;
  onSolo: (id: TwinLayerId) => void;
  onPreset: (preset: string) => void;
  projectId: string;
}) {
  const active = new Set(layers);
  return <section className="anatomy-panel anatomy-layer-manager" aria-label="Analytical layers">
    <div className="anatomy-panel-head"><div><p className="anatomy-panel-kicker">Analysis</p><h2>Layers <span>{layers.length}/8</span></h2></div><div className="anatomy-layer-head-actions"><button className="anatomy-text-action" type="button" onClick={() => onPreset("hide")}>Hide overlays</button><button className="anatomy-text-action" type="button" onClick={() => onPreset("reset")}>Reset</button></div></div>
    <div className="anatomy-layer-presets">
      <button type="button" onClick={() => onPreset("physical")}>Physical</button>
      <button type="button" onClick={() => onPreset("engineering")}>Engineering</button>
      <button type="button" onClick={() => onPreset("sensing")}>Sensor</button>
      <button type="button" onClick={() => onPreset("sustainability")}>Circularity</button>
      <button type="button" onClick={() => onPreset("experience")}>Experience</button>
    </div>
    <div className="anatomy-layer-list">
      {twinLayers.map((layer) => {
        const availability = layerAvailability(layer.id, snapshot);
        const enabled = active.has(layer.id);
        const destination = layerDestinations[layer.id];
        return <div className={`anatomy-layer-row ${enabled ? "is-enabled" : ""}`} key={layer.id}>
          <button className="anatomy-layer-toggle" type="button" aria-pressed={enabled} aria-label={`${enabled ? "Hide" : "Show"} ${layer.label} layer`} onClick={() => onToggle(layer.id)}>
            <span className={`anatomy-layer-icon layer-${layer.id}`}><LayerIcon id={layer.id} /></span>
            <span className="anatomy-layer-copy"><strong>{layer.label}</strong><small className={`availability-${availability.tone}`}>{availability.label}</small></span>
            <span className={`anatomy-toggle ${enabled ? "is-on" : ""}`} aria-hidden="true"><i /></span>
          </button>
          <button className="anatomy-layer-solo" type="button" aria-label={`Show only ${layer.label} layer`} title={`Show only ${layer.label}`} onClick={() => onSolo(layer.id)}><Eye size={11} /></button>
          {enabled && <div className="anatomy-layer-options">
            {layer.id !== "structure" && <label><input type="radio" name="primary-anatomy-layer" checked={primaryLayer === layer.id} onChange={() => onPrimary(layer.id)} /><span>Surface field</span></label>}
            {destination && <Link href={projectPath(projectId, destination as Parameters<typeof projectPath>[1])} className="anatomy-layer-open">Open {layer.label} <ArrowUpRight size={11} /></Link>}
          </div>}
        </div>;
      })}
    </div>
    <div className="anatomy-layer-opacity"><label htmlFor="anatomy-analysis-opacity">Primary surface intensity <span>{Math.round(opacity * 100)}%</span></label><input id="anatomy-analysis-opacity" type="range" min="0.25" max="1" step="0.05" value={opacity} onChange={(event) => onOpacity(Number(event.currentTarget.value))} /></div>
    <p className="anatomy-layer-note">Material appearance forms the base. Risk and experience stay as localized markers; sensors remain physical objects.</p>
  </section>;
}

function AnatomyStudioToolbar({
  view,
  setView,
  onCamera,
  measureMode,
  setMeasureMode,
  setSelected,
  onFocus,
  isFullscreen,
  toggleFullscreen,
  onOpenLeft,
  onOpenRight,
  hasCarton,
  mobile,
}: {
  view: AnatomyViewPreferences;
  setView: <K extends keyof AnatomyViewPreferences>(key: K, value: AnatomyViewPreferences[K]) => void;
  onCamera: (kind: CameraCommand["kind"]) => void;
  measureMode: boolean;
  setMeasureMode: (value: boolean) => void;
  setSelected: (value: string | null) => void;
  onFocus: () => void;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  onOpenLeft: () => void;
  onOpenRight: () => void;
  hasCarton: boolean;
  mobile: boolean;
}) {
  const modes: { id: ViewMode; label: string }[] = [
    { id: "assembly", label: "Assembly" },
    { id: "exploded", label: "Exploded" },
    { id: "section", label: "Section" },
    { id: "xray", label: "X-Ray" },
    { id: "layers", label: "Layers" },
    { id: "isolate", label: "Isolate" },
  ];
  return <div className="anatomy-viewport-tools">
    <div className="anatomy-tool-row anatomy-tool-modes" role="tablist" aria-label="Viewport mode">
      {modes.map((mode) => <button className={view.mode === mode.id ? "is-active" : ""} key={mode.id} type="button" role="tab" aria-selected={view.mode === mode.id} onClick={() => {
        setView("mode", mode.id);
        if (mode.id === "assembly") setView("explosion", 0);
        if (mode.id === "isolate") setView("isolatedId", view.isolatedId);
      }}>{mode.label}</button>)}
    </div>
    <div className="anatomy-tool-row anatomy-tool-actions">
      {mobile && <>
        <button className="anatomy-icon-button" type="button" onClick={onOpenLeft} aria-label="Open component outliner"><PanelLeft size={13} /></button>
        <button className="anatomy-icon-button" type="button" onClick={onOpenRight} aria-label="Open layer and properties panels"><PanelRight size={13} /></button>
      </>}
      <label className={`anatomy-tool-toggle ${measureMode ? "is-active" : ""}`}><input type="checkbox" checked={measureMode} onChange={(event) => setMeasureMode(event.currentTarget.checked)} /><Ruler size={13} /><span>Measure</span></label>
      <button className={`anatomy-icon-button ${view.snapToGrid ? "is-active" : ""}`} type="button" aria-label={`${view.snapToGrid ? "Disable" : "Enable"} 10 mm move snapping`} aria-pressed={view.snapToGrid} title="Snap component moves to 10 mm" onClick={() => setView("snapToGrid", !view.snapToGrid)}><Move size={13} /></button>
      {measureMode && <select className="anatomy-select anatomy-measure-snap" aria-label="Measurement snap" value={view.measurementSnap} onChange={(event) => setView("measurementSnap", event.currentTarget.value as MeasurementSnap)}><option value="surface">Surface snap</option><option value="center">Component center</option><option value="corner">Bounding-box corner</option></select>}
      {hasCarton && <button className={`anatomy-tool-toggle anatomy-flap-toggle ${view.flapsOpen ? "is-active" : ""}`} type="button" aria-pressed={view.flapsOpen} onClick={() => setView("flapsOpen", !view.flapsOpen)}><Package size={13} /><span>{view.flapsOpen ? "Close flaps" : "Open flaps"}</span></button>}
      <button className={`anatomy-icon-button ${view.showGrid ? "is-active" : ""}`} type="button" aria-label={`${view.showGrid ? "Hide" : "Show"} engineering grid`} aria-pressed={view.showGrid} onClick={() => setView("showGrid", !view.showGrid)}><Grid2X2 size={13} /></button>
      <button className={`anatomy-icon-button ${view.showLabels ? "is-active" : ""}`} type="button" aria-label={`${view.showLabels ? "Hide" : "Show"} component labels`} aria-pressed={view.showLabels} onClick={() => setView("showLabels", !view.showLabels)}><Layers3 size={13} /></button>
      <button className={`anatomy-icon-button ${view.showDimensions ? "is-active" : ""}`} type="button" aria-label={`${view.showDimensions ? "Hide" : "Show"} dimensions`} aria-pressed={view.showDimensions} onClick={() => setView("showDimensions", !view.showDimensions)}><ArrowDownUp size={13} /></button>
      <button className={`anatomy-icon-button ${view.wireframe ? "is-active" : ""}`} type="button" aria-label="Toggle wireframe display" aria-pressed={view.wireframe} onClick={() => setView("wireframe", !view.wireframe)}><ScanLine size={13} /></button>
      <span className="anatomy-tool-divider" />
      <select className="anatomy-select anatomy-camera-select" aria-label="Camera view" onChange={(event) => onCamera(event.currentTarget.value as CameraCommand["kind"])} defaultValue="isometric">
        <option value="isometric">Isometric view</option><option value="front">Front view</option><option value="back">Back view</option><option value="left">Left view</option><option value="right">Right view</option><option value="top">Top view</option><option value="bottom">Bottom view</option>
      </select>
      <button className="anatomy-icon-button" type="button" aria-label="Focus selected component" onClick={onFocus}><Focus size={13} /></button>
      <button className="anatomy-icon-button" type="button" aria-label="Fit assembly in viewport" onClick={() => onCamera("fit")}><RotateCcw size={13} /></button>
      <button className="anatomy-icon-button" type="button" aria-label={`Switch to ${view.projection === "perspective" ? "orthographic" : "perspective"} camera`} onClick={() => setView("projection", view.projection === "perspective" ? "orthographic" : "perspective")}>{view.projection === "perspective" ? <Box size={13} /> : <Move size={13} />}</button>
      <button className="anatomy-icon-button" type="button" aria-label={isFullscreen ? "Exit fullscreen viewport" : "Expand viewport"} onClick={toggleFullscreen}>{isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}</button>
      <button className="anatomy-icon-button" type="button" aria-label="Clear selection" onClick={() => setSelected(null)}><X size={13} /></button>
    </div>
    {view.mode === "exploded" && <div className="anatomy-mode-control"><label htmlFor="anatomy-explosion">Explode <span>{view.explosion}%</span></label><input id="anatomy-explosion" type="range" min="0" max="100" step="1" value={view.explosion} onChange={(event) => setView("explosion", Number(event.currentTarget.value))} /><select className="anatomy-select" aria-label="Explosion configuration" value={view.explosionKind} onChange={(event) => setView("explosionKind", event.currentTarget.value as ExplosionKind)}><option value="assembly">Assembly groups</option><option value="component">Component detail</option></select></div>}
    {view.mode === "section" && <div className="anatomy-mode-control anatomy-section-controls"><div className="anatomy-axis-segment" aria-label="Section axis">{(["x", "y", "z"] as const).map((axis) => <button key={axis} className={view.section.axis === axis ? "is-active" : ""} type="button" aria-pressed={view.section.axis === axis} onClick={() => setView("section", { ...view.section, axis })}>{axis.toUpperCase()}</button>)}</div><label htmlFor="anatomy-section">Cut position <span>{Math.round(view.section.positionMm)} mm</span></label><input id="anatomy-section" type="range" min="-160" max="160" step="1" value={view.section.positionMm} onChange={(event) => setView("section", { ...view.section, positionMm: Number(event.currentTarget.value) })} /><button className="anatomy-small-button" type="button" aria-pressed={view.section.reverse} onClick={() => setView("section", { ...view.section, reverse: !view.section.reverse })}><ArrowLeft size={12} /> Reverse</button><button className="anatomy-small-button" type="button" onClick={() => setView("section", { ...view.section, positionMm: 0 })}>Center cut</button></div>}
    {view.mode === "xray" && <div className="anatomy-mode-control anatomy-xray-controls">{([["shell", "Outer shell"], ["product", "Products"], ["protection", "Protective parts"]] as const).map(([key, label]) => <label key={key} htmlFor={`xray-${key}`}>{label}<input id={`xray-${key}`} type="range" min="0.08" max="1" step="0.04" value={view.xrayOpacity[key]} onChange={(event) => setView("xrayOpacity", { ...view.xrayOpacity, [key]: Number(event.currentTarget.value) })} /></label>)}</div>}
    {view.mode === "isolate" && <div className="anatomy-mode-control anatomy-isolate-note"><Focus size={13} /> {view.isolatedId ? <><span>Isolating <strong>{view.isolatedId.split(":").at(-1)}</strong></span><button className="anatomy-small-button" type="button" onClick={() => setView("isolatedId", null)}>Restore assembly</button></> : <span>Select a component and use Isolate in its properties.</span>}</div>}
  </div>;
}

function ancestryChildren(snapshot: TwinSnapshot, rootId: string): Set<string> {
  const output = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const component of snapshot.components) {
      if (component.parentId && output.has(component.parentId) && !output.has(component.id)) {
        output.add(component.id);
        changed = true;
      }
    }
  }
  return output;
}

function rotateAnchor(local: Vec3, transform: TwinTransform): Vec3 {
  const [x, y, z] = transform.rotationDeg.map((value) => value * Math.PI / 180);
  const x1 = local[0];
  const y1 = local[1] * Math.cos(x) - local[2] * Math.sin(x);
  const z1 = local[1] * Math.sin(x) + local[2] * Math.cos(x);
  const x2 = x1 * Math.cos(y) + z1 * Math.sin(y);
  const y2 = y1;
  const z2 = -x1 * Math.sin(y) + z1 * Math.cos(y);
  return [x2 * Math.cos(z) - y2 * Math.sin(z), x2 * Math.sin(z) + y2 * Math.cos(z), z2];
}

function componentWorldAnchor(snapshot: TwinSnapshot, anchor: TwinMeasurement["start"]): Vec3 {
  const component = snapshot.components.find((item) => item.id === anchor.componentId);
  if (!component) return anchor.localPointMm;
  const rotated = rotateAnchor(anchor.localPointMm, component.assembledTransform);
  return [0, 1, 2].map((index) => component.assembledTransform.positionMm[index] + rotated[index]) as Vec3;
}

function AnatomyBottomTray({
  snapshot,
  activeTab,
  setActiveTab,
  open,
  setOpen,
  onFinding,
  onSelectComponent,
}: {
  snapshot: TwinSnapshot;
  activeTab: BottomTab;
  setActiveTab: (tab: BottomTab) => void;
  open: boolean;
  setOpen: (value: boolean) => void;
  onFinding: (finding: TwinFinding) => void;
  onSelectComponent: (id: string) => void;
}) {
  const tabs: { id: BottomTab; label: string }[] = [
    { id: "findings", label: "Findings" },
    { id: "measurements", label: "Measurements" },
    { id: "relationships", label: "Relationships" },
    { id: "history", label: "History" },
    { id: "evidence", label: "Evidence" },
  ];
  const checks = snapshotGeometricChecks(snapshot);
  const findings = snapshot.findings;
  return <section className={`anatomy-bottom-tray ${open ? "is-open" : ""}`} aria-label="Engineering context">
    <div className="anatomy-bottom-head">
      <button className="anatomy-bottom-toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}><ChevronDown size={13} /><strong>Engineering context</strong><span>{findings.length} findings</span><span>{checks.length} geometric checks</span></button>
      <div className="anatomy-bottom-tabs">{tabs.map((tab) => <button key={tab.id} type="button" className={activeTab === tab.id ? "is-active" : ""} onClick={() => { setActiveTab(tab.id); setOpen(true); }}>{tab.label}</button>)}</div>
    </div>
    {open && <div className="anatomy-bottom-content">
      {activeTab === "findings" && <div className="anatomy-context-list">
        {checks.map((check) => <button className="anatomy-context-row geometry-check" key={check.id} type="button" onClick={() => onSelectComponent(check.componentIds[0])}><CircleAlert size={13} /><span className={`check-${check.level}`}><strong>{check.level === "warning" ? "Geometry warning" : "Geometry note"}</strong><small>{check.message}</small></span></button>)}
        {findings.length ? findings.map((finding) => <button className="anatomy-context-row" type="button" key={finding.id} onClick={() => onFinding(finding)}><span className={`anatomy-layer-icon layer-${finding.layer}`}><LayerIcon id={finding.layer} /></span><span><strong>{finding.title}</strong><small>{finding.description}</small></span><EvidenceStatusLabel status={finding.status} /></button>) : <p className="anatomy-muted">No findings are linked to this revision.</p>}
      </div>}
      {activeTab === "measurements" && <div className="anatomy-context-list">
        {snapshot.measurements.map((measurement) => <div className="anatomy-context-row" key={measurement.id}><Ruler size={13} /><span><strong>{measurement.name}</strong><small>{measurement.start.componentId.split(":").at(-1)} ↔ {measurement.end.componentId.split(":").at(-1)}</small></span><b>{measurement.valueMm.toFixed(1)} mm</b><EvidenceStatusLabel status={measurement.status} /></div>)}
        {!snapshot.measurements.length && <p className="anatomy-muted">Use Measure in the viewport, then select two points. Save measurements to a draft revision.</p>}
      </div>}
      {activeTab === "relationships" && <div className="anatomy-context-list">
        {snapshot.relationships.map((relationship) => <button className="anatomy-context-row" type="button" key={relationship.id} onClick={() => onSelectComponent(relationship.sourceComponentId)}><ArrowRight size={13} /><span><strong>{relationship.type.replaceAll("-", " ")}</strong><small>{relationship.description}</small></span><EvidenceStatusLabel status={relationship.evidenceStatus} /></button>)}
        {!snapshot.relationships.length && <p className="anatomy-muted">No component relationships have been recorded.</p>}
      </div>}
      {activeTab === "history" && <div className="anatomy-context-list">
        {snapshot.history.slice().reverse().map((change) => <div className="anatomy-context-row" key={change.id}><FileClock size={13} /><span><strong>{change.field} · {change.type.replaceAll("-", " ")}</strong><small>{change.componentId.split(":").at(-1)} · {change.previousValue} → {change.nextValue}</small></span><time>{new Date(change.at).toLocaleString()}</time></div>)}
        {!snapshot.history.length && <p className="anatomy-muted">No saved engineering changes on this revision.</p>}
      </div>}
      {activeTab === "evidence" && <div className="anatomy-context-list">
        {snapshot.findings.map((finding) => <div className="anatomy-context-row" key={finding.id}><span className={`anatomy-layer-icon layer-${finding.layer}`}><LayerIcon id={finding.layer} /></span><span><strong>{finding.title}</strong><small>{finding.origin.replaceAll("-", " ")} · revision {finding.sourceRevisionId.split(":").at(-1)}</small></span><EvidenceStatusLabel status={finding.status} /></div>)}
        {!snapshot.findings.length && <p className="anatomy-muted">No analytical evidence is attached.</p>}
      </div>}
    </div>}
  </section>;
}

export function AnatomyStudio({ projectId, initialComponentId }: { projectId: string; initialComponentId?: string }) {
  const project = useProjectStore((state) => state.projects.find((item) => item.id === projectId));
  const revisionSelection = useProjectStore((state) => state.preferences.revisionSelections[projectId]);
  const revision = project ? resolveRevision(project, revisionSelection) : undefined;
  const revisionId = revision?.id ?? "";
  const draftKey = `${projectId}@${revisionId}`;
  const pendingSnapshot = useProjectStore((state) => state.anatomyDrafts[draftKey]);
  const storedSnapshot = useMemo(() => project && revision ? resolveTwinSnapshot(project, revision.id) : undefined, [project, revision]);
  const snapshot = pendingSnapshot ?? storedSnapshot;
  const canEdit = !!project && !!snapshot && snapshot.revisionKind === "draft" && project.status !== "archived";
  const [view, setViewState] = useState<AnatomyViewPreferences>(initialViewPreferences);
  const [viewReady, setViewReady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialComponentId ?? null);
  const [inspectorTab, setInspectorTab] = useState("general");
  const [measureMode, setMeasureMode] = useState(false);
  const [pendingMeasurePoint, setPendingMeasurePoint] = useState<{ componentId: string; pointMm: Vec3 } | null>(null);
  const [readOnlyMeasurements, setReadOnlyMeasurements] = useState<TwinMeasurement[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand>({ serial: 0, kind: "isometric" });
  const [undoStack, setUndoStack] = useState<TwinSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<TwinSnapshot[]>([]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const activeSelectedId = snapshot?.components.some((item) => item.id === selectedId) ? selectedId : null;
  const activePendingMeasurePoint = pendingMeasurePoint && snapshot?.components.some((item) => item.id === pendingMeasurePoint.componentId) ? pendingMeasurePoint : null;
  const selectedComponent = snapshot?.components.find((item) => item.id === activeSelectedId);
  const storageKey = `packasense:anatomy-view:${projectId}`;

  const setView = useCallback(<K extends keyof AnatomyViewPreferences>(key: K, value: AnatomyViewPreferences[K]) => {
    setViewState((current) => ({ ...current, [key]: value }));
  }, []);

  useEffect(() => {
    const breakpoint = window.matchMedia("(max-width: 1040px)");
    const update = () => setMobile(breakpoint.matches);
    update();
    breakpoint.addEventListener("change", update);
    return () => breakpoint?.removeEventListener("change", update);
  }, []);

  // Loading persisted view settings after hydration keeps the first server render deterministic.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      setViewState(saved ? safeViewPreferences(JSON.parse(saved)) : initialViewPreferences);
    } catch {
      setViewState(initialViewPreferences);
    }
    setViewReady(true);
  }, [storageKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!viewReady) return;
    try { window.localStorage.setItem(storageKey, JSON.stringify(view)); } catch { /* Browser storage may be unavailable. */ }
  }, [view, viewReady, storageKey]);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === viewportRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const readCurrentSnapshot = useCallback((): TwinSnapshot | undefined => {
    const current = useProjectStore.getState();
    const activeProject = current.projects.find((item) => item.id === projectId);
    const activeRevisionId = current.preferences.revisionSelections[projectId] ?? (activeProject ? latestRevision(activeProject).id : undefined);
    if (!activeProject || !activeRevisionId) return undefined;
    return current.anatomyDrafts[`${projectId}@${activeRevisionId}`] ?? resolveTwinSnapshot(activeProject, activeRevisionId);
  }, [projectId]);

  const commitSnapshot = useCallback((nextSnapshot: TwinSnapshot, componentId: string, type: TwinChange["type"], field: string, previousValue: unknown, nextValue: unknown) => {
    if (!canEdit || !snapshot) return;
    const current = readCurrentSnapshot() ?? snapshot;
    const updated = {
      ...nextSnapshot,
      components: recomputeAssembledTransforms(nextSnapshot.components),
      updatedAt: new Date().toISOString(),
      history: [...current.history, makeTwinChange(componentId, type, field, previousValue, nextValue)],
    };
    setUndoStack((stack) => [...stack.slice(-49), current]);
    setRedoStack([]);
    useProjectStore.getState().setDigitalTwinDraft(projectId, revisionId, updated);
    setEditorError(null);
  }, [canEdit, snapshot, readCurrentSnapshot, projectId, revisionId]);

  const save = useCallback(() => {
    if (!project || !snapshot || !canEdit) return;
    const ok = useProjectStore.getState().saveDigitalTwinSnapshot(project.id, snapshot);
    if (ok) {
      setUndoStack([]);
      setRedoStack([]);
      toast.success(`Saved ${revision?.label ?? "draft"} anatomy changes.`);
    } else toast.error("This revision is read-only. Create a draft before saving changes.");
  }, [project, snapshot, canEdit, revision?.label]);

  const undo = useCallback(() => {
    if (!canEdit || !snapshot) return;
    setUndoStack((stack) => {
      if (!stack.length) return stack;
      const previous = stack[stack.length - 1];
      setRedoStack((redo) => [...redo, snapshot]);
      useProjectStore.getState().setDigitalTwinDraft(projectId, revisionId, previous);
      return stack.slice(0, -1);
    });
  }, [canEdit, snapshot, projectId, revisionId]);

  const redo = useCallback(() => {
    if (!canEdit || !snapshot) return;
    setRedoStack((stack) => {
      if (!stack.length) return stack;
      const next = stack[stack.length - 1];
      setUndoStack((undo) => [...undo, snapshot]);
      useProjectStore.getState().setDigitalTwinDraft(projectId, revisionId, next);
      return stack.slice(0, -1);
    });
  }, [canEdit, snapshot, projectId, revisionId]);

  const createDraft = () => {
    if (!project || !revision || project.status === "archived") return;
    const created = useProjectStore.getState().createRevision(project.id, revision.id);
    if (created) toast.success(`Created draft ${created.label} from ${revision.label}.`);
  };

  const discardDraftEdits = () => {
    if (!project || !revision) return;
    useProjectStore.getState().discardDigitalTwinDraft(project.id, revision.id);
    setUndoStack([]);
    setRedoStack([]);
    toast.message("Unsaved anatomy edits discarded.");
  };

  const focusComponent = useCallback((id: string) => {
    setSelectedId(id);
    setCameraCommand((current) => ({ serial: current.serial + 1, kind: "focus", focus: id }));
  }, []);

  const chooseFinding = (finding: TwinFinding) => {
    const first = finding.componentIds[0];
    if (first) setSelectedId(first);
    setView("mode", "layers");
    setView("primaryLayer", finding.layer);
    if (!view.layers.includes(finding.layer)) setView("layers", [...view.layers, finding.layer]);
    setView("bottomTab", "findings");
    setView("bottomOpen", true);
    setCameraCommand((current) => ({ serial: current.serial + 1, kind: "focus", focus: first }));
  };

  const selectedLayerPreset = (preset: string) => {
    const presets: Record<string, TwinLayerId[]> = {
      physical: ["structure", "materials"],
      engineering: ["structure", "physics", "risk"],
      sensing: ["structure", "sensory", "physics"],
      sustainability: ["materials", "circularity", "economics"],
      experience: ["structure", "experience", "risk"],
      reset: initialViewPreferences.layers,
      hide: [],
    };
    setView("layers", presets[preset] ?? initialViewPreferences.layers);
    setView("primaryLayer", preset === "engineering" ? "physics" : preset === "experience" ? "experience" : preset === "sustainability" ? "circularity" : "materials");
    setView("mode", preset === "physical" || preset === "reset" || preset === "hide" ? "assembly" : "layers");
  };

  const editComponent = (id: string, transform: (component: TwinComponent) => TwinComponent, type: TwinChange["type"], field: string, previousValue: unknown, nextValue: unknown) => {
    const current = readCurrentSnapshot();
    const item = current?.components.find((component) => component.id === id);
    if (!current || !item || !canEdit || item.locked) return;
    let nextItem = transform(item);
    if (JSON.stringify(nextItem) === JSON.stringify(item)) return;
    let sensorPlacements = current.sensorPlacements;
    if (item.sensor && (type === "sensor-placement" || type === "transform")) {
      const sensor = { ...item.sensor, positionLocalMm: [...nextItem.localTransform.positionMm] as Vec3, orientationDeg: [...nextItem.localTransform.rotationDeg] as [number, number, number] };
      nextItem = { ...nextItem, sensor };
      sensorPlacements = sensorPlacements.map((placement) => placement.id === sensor.id ? sensor : placement);
    }
    commitSnapshot({ ...current, sensorPlacements, components: current.components.map((component) => component.id === id ? nextItem : component) }, id, type, field, previousValue, nextValue);
  };

  const editGeometry = (id: string, field: string, value: number) => {
    const current = readCurrentSnapshot();
    const item = current?.components.find((component) => component.id === id);
    if (!current || !item || !canEdit || item.locked) return;
    if (field.startsWith("rotation-")) {
      const axis = Number(field.at(-1)) as 0 | 1 | 2;
      const old = item.localTransform.rotationDeg[axis];
      const rotationDeg = [...item.localTransform.rotationDeg] as [number, number, number];
      rotationDeg[axis] = value;
      editComponent(id, (component) => ({ ...component, localTransform: { ...component.localTransform, rotationDeg } }), item.sensor ? "sensor-placement" : "transform", `Rotation ${["X", "Y", "Z"][axis]}`, old, value);
      return;
    }
    const oldValue = (item.geometry as unknown as Record<string, number>)[field];
    let geometry = item.geometry;
    if (field === "widthMm" || field === "heightMm" || field === "depthMm") geometry = updateGeometryDimension(geometry, field, value);
    else if (geometry.kind !== "group") geometry = { ...geometry, [field]: value } as GeometryDefinition;
    const geometryError = validateGeometryDefinition(geometry);
    if (geometryError) {
      setEditorError(geometryError);
      return;
    }
    editComponent(id, (component) => ({ ...component, geometry }), "geometry", field, oldValue, value);
  };

  const editPosition = (id: string, axis: 0 | 1 | 2, value: number) => {
    const current = readCurrentSnapshot();
    const item = current?.components.find((component) => component.id === id);
    if (!current || !item || !canEdit || item.locked) return;
    const positionMm = [...item.localTransform.positionMm] as [number, number, number];
    const previousValue = positionMm[axis];
    const nextValue = view.snapToGrid ? Math.round(value / 10) * 10 : value;
    positionMm[axis] = nextValue;
    editComponent(id, (component) => ({ ...component, localTransform: { ...component.localTransform, positionMm } }), item.sensor ? "sensor-placement" : "transform", `Position ${["X", "Y", "Z"][axis]}`, previousValue, nextValue);
  };

  const moveComponent = (id: string, worldPositionMm: Vec3) => {
    const current = readCurrentSnapshot();
    const item = current?.components.find((component) => component.id === id);
    const parentId = item?.sensor?.attachmentComponentId ?? item?.parentId;
    const parent = parentId ? current?.components.find((component) => component.id === parentId) : undefined;
    const snappedWorldPosition = view.snapToGrid ? worldPositionMm.map((value) => Math.round(value / 10) * 10) as Vec3 : worldPositionMm;
    const localPosition = parent
      ? worldPointToLocal(snappedWorldPosition, parent.assembledTransform)
      : snappedWorldPosition;
    if (!item) return;
    editComponent(id, (component) => ({ ...component, localTransform: { ...component.localTransform, positionMm: localPosition } }), item.sensor ? "sensor-placement" : "transform", "Position", item.localTransform.positionMm, localPosition);
  };

  const resetTransform = (id: string) => {
    const current = readCurrentSnapshot();
    const item = current?.components.find((component) => component.id === id);
    if (!current || !item || !canEdit || item.locked) return;
    const nextTransform: TwinTransform = { positionMm: [0, 0, 0], rotationDeg: [0, 0, 0] };
    editComponent(id, (component) => ({ ...component, localTransform: nextTransform }), "transform", "Reset transform", item.localTransform, nextTransform);
  };

  const reassignMaterial = (id: string, name: string) => editComponent(id, (component) => ({ ...component, material: applyMaterialChoice(component.material, name, projectId) }), "material", "Material", selectedComponent?.material.name, name);
  const toggleRole = (id: string, role: FunctionalRole) => editComponent(id, (component) => ({ ...component, roles: component.roles.includes(role) ? component.roles.filter((item) => item !== role) : [...component.roles, role] }), "geometry", "Functional roles", selectedComponent?.roles, role);
  const toggleLock = (id: string) => {
    const current = readCurrentSnapshot();
    const item = current?.components.find((component) => component.id === id);
    if (!current || !item || !canEdit) return;
    const locked = !item.locked;
    commitSnapshot({ ...current, components: current.components.map((component) => component.id === id ? { ...component, locked } : component) }, id, "transform", "Editing lock", item.locked, locked);
  };
  const renameComponent = (id: string, name: string) => editComponent(id, (component) => ({ ...component, name }), "renamed", "Name", selectedComponent?.name, name);

  const toggleVisibility = (id: string) => {
    const source = snapshot?.components.find((item) => item.id === id);
    if (!snapshot || !source) return;
    const targets = ancestryChildren(snapshot, id);
    const currentlyVisible = view.visibilityOverrides[id] ?? source.visible;
    const nextVisible = !currentlyVisible;
    const visibilityOverrides = { ...view.visibilityOverrides };
    for (const targetId of targets) visibilityOverrides[targetId] = nextVisible;
    setView("visibilityOverrides", visibilityOverrides);
  };

  const toggleCandidateExclusion = (id: string) => {
    editComponent(id, (component) => ({ ...component, investigativelyExcluded: !component.investigativelyExcluded }), "transform", "Investigation exclusion", selectedComponent?.investigativelyExcluded, !selectedComponent?.investigativelyExcluded);
  };

  const isolateComponent = (id: string) => {
    setView("isolatedId", view.isolatedId === id ? null : id);
    setView("mode", "isolate");
    setSelectedId(id);
  };

  const duplicateComponent = (id: string) => {
    const current = readCurrentSnapshot();
    const root = current?.components.find((item) => item.id === id);
    if (!current || !root || !canEdit) return;
    const targets = ancestryChildren(current, id);
    const idMap = new Map([...targets].map((oldId) => [oldId, `${projectId}:component:copy-${crypto.randomUUID().slice(0, 7)}`]));
    const clones = current.components.filter((item) => targets.has(item.id)).map((item) => {
      const newId = idMap.get(item.id)!;
      const parentId = item.id === id ? item.parentId : item.parentId ? idMap.get(item.parentId) : undefined;
      const isRoot = item.id === id;
      const localPosition = [...item.localTransform.positionMm] as Vec3;
      if (isRoot) localPosition[0] += Math.max(40, componentDimensions(item.geometry).widthMm + 12);
      const sensor = item.sensor ? { ...item.sensor, id: newId, attachmentComponentId: idMap.get(item.sensor.attachmentComponentId) ?? item.sensor.attachmentComponentId } : undefined;
      return { ...item, id: newId, parentId, name: isRoot ? `${item.name} copy` : item.name, localTransform: { ...item.localTransform, positionMm: localPosition }, visible: true, sensor };
    });
    const cloneIds = new Set(clones.map((item) => item.id));
    const next: TwinSnapshot = {
      ...current,
      components: [...current.components, ...clones],
      relationships: [...current.relationships, ...current.relationships.filter((item) => idMap.has(item.sourceComponentId) && idMap.has(item.targetComponentId)).map((item) => ({ ...item, id: `${item.id}:copy:${crypto.randomUUID().slice(0, 5)}`, sourceComponentId: idMap.get(item.sourceComponentId)!, targetComponentId: idMap.get(item.targetComponentId)! }))],
      sensorPlacements: [...current.sensorPlacements, ...current.sensorPlacements.filter((item) => idMap.has(item.attachmentComponentId)).map((item) => ({ ...item, id: idMap.get(item.id) ?? `${item.id}:copy`, attachmentComponentId: idMap.get(item.attachmentComponentId)! }))],
      history: current.history,
    };
    if (!cloneIds.size) return;
    commitSnapshot(next, idMap.get(id)!, "duplicated", "Component", null, clones[0].name);
    setSelectedId(idMap.get(id)!);
  };

  const removeComponent = () => {
    const current = readCurrentSnapshot();
    if (!current || !selectedComponent || !canEdit) return;
    const targets = ancestryChildren(current, selectedComponent.id);
    const next: TwinSnapshot = {
      ...current,
      components: current.components.filter((item) => !targets.has(item.id)),
      relationships: current.relationships.filter((item) => !targets.has(item.sourceComponentId) && !targets.has(item.targetComponentId)),
      sensorPlacements: current.sensorPlacements.filter((item) => !targets.has(item.id) && !targets.has(item.attachmentComponentId)),
      measurements: current.measurements.filter((item) => !targets.has(item.start.componentId) && !targets.has(item.end.componentId)),
      findings: current.findings.map((finding) => finding.componentIds.some((componentId) => targets.has(componentId)) ? { ...finding, status: "requires-reassessment" } : finding),
    };
    commitSnapshot(next, selectedComponent.id, "removed", "Component", selectedComponent.name, null);
    setSelectedId(null);
    setConfirmRemove(false);
  };

  const addGeometry = (kind: GeometryDefinition["kind"]) => {
    const current = readCurrentSnapshot();
    if (!current || !canEdit || !project) return;
    const geometry = defaultGeometry(kind);
    const id = `${project.id}:component:anatomy-${crypto.randomUUID().slice(0, 8)}`;
    const selected = current.components.find((item) => item.id === selectedId);
    const size = selected ? componentDimensions(selected.geometry) : { widthMm: 0, heightMm: 0, depthMm: 0 };
    const positionMm: Vec3 = selected
      ? [selected.assembledTransform.positionMm[0] + size.widthMm / 2 + 45, selected.assembledTransform.positionMm[1], selected.assembledTransform.positionMm[2]]
      : [0, 0, 0];
    const isProduct = ["bottle", "rounded-box", "flexible", "irregular"].includes(kind);
    const material = defaultMaterial(project.id, geometry);
    const created: TwinComponent = {
      id,
      parentId: undefined,
      name: geometryRegistry.find((item) => item.kind === kind)?.label ?? "New component",
      componentType: kind,
      packagingLevel: isProduct ? "product" : kind === "pallet" ? "tertiary" : kind === "sensor" ? "shared" : "secondary",
      geometry,
      localTransform: { positionMm, rotationDeg: [0, 0, 0] },
      assembledTransform: { positionMm, rotationDeg: [0, 0, 0] },
      material,
      roles: defaultRoles(kind),
      quantity: 1,
      visible: true,
      locked: false,
      simplified: ["flexible", "irregular"].includes(kind),
      isProduct,
      evidenceOrigin: "demonstration-fixture",
      evidenceStatus: "assumed",
      evidenceNote: "Provisional component awaiting placement and engineering review.",
    };
    commitSnapshot({ ...current, components: [...current.components, created] }, id, "added", "Component", null, created.name);
    setSelectedId(id);
    setAddOpen(false);
    toast.message(`${created.name} added to the draft as provisional geometry.`);
  };

  const addPalletStarter = () => {
    const current = readCurrentSnapshot();
    if (!current || !canEdit) return;
    const next = buildPalletStarter(current);
    if (next.components.length === current.components.length) {
      toast.message("A pallet transport starter is already in this assembly.");
      return;
    }
    setUndoStack((stack) => [...stack.slice(-49), current]);
    setRedoStack([]);
    useProjectStore.getState().setDigitalTwinDraft(projectId, revisionId, { ...next, components: recomputeAssembledTransforms(next.components) });
    setSelectedId(`${projectId}:component:pallet-starter:pallet`);
    setAddOpen(false);
    toast.success("Pallet transport starter added to the draft.");
  };

  const handleMeasurePoint = (componentId: string, localPointMm: Vec3) => {
    if (!snapshot) return;
    if (!activePendingMeasurePoint) {
      setPendingMeasurePoint({ componentId, pointMm: localPointMm });
      return;
    }
    const start: TwinMeasurement["start"] = { componentId: activePendingMeasurePoint.componentId, localPointMm: activePendingMeasurePoint.pointMm };
    const end: TwinMeasurement["end"] = { componentId, localPointMm };
    const startWorld = componentWorldAnchor(snapshot, start);
    const endWorld = componentWorldAnchor(snapshot, end);
    const valueMm = Math.sqrt((startWorld[0] - endWorld[0]) ** 2 + (startWorld[1] - endWorld[1]) ** 2 + (startWorld[2] - endWorld[2]) ** 2);
    const measurement: TwinMeasurement = {
      id: `${projectId}:measurement:${crypto.randomUUID()}`,
      name: `Distance ${snapshot.measurements.length + readOnlyMeasurements.length + 1}`,
      start,
      end,
      valueMm,
      method: "two-point",
      revisionId,
      origin: "engineering-calculation",
      status: "assumed",
      createdAt: new Date().toISOString(),
    };
    if (canEdit) {
      const current = readCurrentSnapshot() ?? snapshot;
      const next = { ...current, measurements: [...current.measurements, measurement] };
      commitSnapshot(next, componentId, "measurement", measurement.name, null, `${valueMm.toFixed(1)} mm`);
      toast.success(`${measurement.name} saved to the draft.`);
    } else {
      setReadOnlyMeasurements((items) => [...items, measurement]);
      toast.message(`${measurement.name}: ${valueMm.toFixed(1)} mm · temporary measure`);
    }
    setPendingMeasurePoint(null);
    setMeasureMode(false);
    setView("bottomTab", "measurements");
    setView("bottomOpen", true);
  };

  const currentMeasurements = snapshot && readOnlyMeasurements.length ? [...snapshot.measurements, ...readOnlyMeasurements] : snapshot?.measurements ?? readOnlyMeasurements;

  const toggleFullscreen = async () => {
    if (!viewportRef.current) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await viewportRef.current.requestFullscreen();
    } catch { toast.error("Fullscreen is not available in this browser."); }
  };

  const changeCamera = useCallback((kind: CameraCommand["kind"]) => setCameraCommand((current) => ({ serial: current.serial + 1, kind, focus: activeSelectedId ?? undefined })), [activeSelectedId]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const isTyping = !!target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (isTyping) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") { event.preventDefault(); save(); }
      else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && event.shiftKey) { event.preventDefault(); redo(); }
      else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undo(); }
      else if (event.key === "Home") { event.preventDefault(); changeCamera("fit"); }
      else if (event.key.toLowerCase() === "f" && activeSelectedId) { event.preventDefault(); focusComponent(activeSelectedId); }
      else if (event.key === "Escape") {
        if (view.isolatedId) setView("isolatedId", null);
        else setSelectedId(null);
        setMeasureMode(false);
        setPendingMeasurePoint(null);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [save, undo, redo, activeSelectedId, view.isolatedId, focusComponent, changeCamera, setView]);

  if (!project || !revision || !snapshot) return <div className="page-not-found"><p className="subtle-copy">Opening this project revision…</p></div>;
  const dirty = !!pendingSnapshot && JSON.stringify(pendingSnapshot) !== JSON.stringify(storedSnapshot);
  const displayedTwinSnapshot = {
    ...snapshot,
    components: snapshot.components.map((item) => ({ ...item, visible: view.visibilityOverrides[item.id] ?? item.visible })),
  };
  const selectedRelationships = snapshot.relationships.filter((item) => !selectedComponent || item.sourceComponentId === selectedComponent.id || item.targetComponentId === selectedComponent.id);
  const analysisOpacity = view.analysisOpacity;
  const displayedSnapshot = readOnlyMeasurements.length ? { ...snapshot, measurements: currentMeasurements } : snapshot;
  const layout: Record<string, number> = view.leftCollapsed && view.rightCollapsed ? { "anatomy-center": 100 }
    : view.leftCollapsed ? { "anatomy-center": 76, "anatomy-right": 24 }
      : view.rightCollapsed ? { "anatomy-left": 24, "anatomy-center": 76 }
        : { "anatomy-left": view.panelLayout[0], "anatomy-center": view.panelLayout[1], "anatomy-right": view.panelLayout[2] };

  const outlinerPanel = <>
    <ComponentTree snapshot={displayedTwinSnapshot} selectedId={activeSelectedId} setSelectedId={setSelectedId} onFocus={focusComponent} onVisibility={toggleVisibility} onLock={toggleLock} onIsolate={isolateComponent} canEdit={canEdit} />
    <section className="anatomy-panel anatomy-editor-summary"><div className="anatomy-panel-head"><div><p className="anatomy-panel-kicker">Selected part</p><h2>Component editor</h2></div><button className="anatomy-icon-button" aria-label="Add a component" type="button" disabled={!canEdit} onClick={() => setAddOpen(true)}><Plus size={13} /></button></div>
      {selectedComponent ? <div className="anatomy-editor-summary-body"><strong>{selectedComponent.name}</strong><span>{selectedComponent.evidenceNote}</span><div className="anatomy-inline-dims">{Object.entries(componentDimensions(selectedComponent.geometry)).map(([key, value]) => value > 0 && <span key={key}>{Math.round(value)} <small>{key.replace("Mm", "").slice(0, 1).toUpperCase()}</small></span>)}</div><button className="anatomy-inline-link" type="button" onClick={() => setInspectorTab("general")}>Edit geometry in inspector <ArrowRight size={11} /></button></div> : <p className="anatomy-muted anatomy-editor-empty">Select a component in the tree or viewport.</p>}
    </section>
    <div className="anatomy-left-actions"><button className="anatomy-secondary-button" type="button" disabled={!canEdit} onClick={() => setAddOpen(true)}><Plus size={13} /> Add component</button><button className="anatomy-secondary-button" type="button" disabled={!canEdit} onClick={addPalletStarter}><Package size={13} /> Pallet starter</button></div>
  </>;

  const rightPanel = <>
    <AnatomyLayerManager snapshot={snapshot} layers={view.layers} primaryLayer={view.primaryLayer} opacity={analysisOpacity} onToggle={(id) => setView("layers", view.layers.includes(id) ? view.layers.filter((layer) => layer !== id) : [...view.layers, id])} onPrimary={(id) => setView("primaryLayer", id)} onOpacity={(value) => setView("analysisOpacity", value)} onSolo={(id) => { setView("layers", [id]); setView("primaryLayer", id); setView("mode", "layers"); }} onPreset={selectedLayerPreset} projectId={projectId} />
    <AnatomyInspector component={selectedComponent} selectedTab={inspectorTab} setSelectedTab={setInspectorTab} canEdit={canEdit} onRename={(value) => selectedComponent && renameComponent(selectedComponent.id, value)} onGeometry={(field, value) => selectedComponent && editGeometry(selectedComponent.id, field, value)} onPosition={(axis, value) => selectedComponent && editPosition(selectedComponent.id, axis, value)} onResetTransform={() => selectedComponent && resetTransform(selectedComponent.id)} onMaterial={(value) => selectedComponent && reassignMaterial(selectedComponent.id, value)} onRole={(role) => selectedComponent && toggleRole(selectedComponent.id, role)} onLock={() => selectedComponent && toggleLock(selectedComponent.id)} onDuplicate={() => selectedComponent && duplicateComponent(selectedComponent.id)} onRemove={() => setConfirmRemove(true)} onExclude={() => selectedComponent && toggleCandidateExclusion(selectedComponent.id)} onIsolate={() => selectedComponent && isolateComponent(selectedComponent.id)} findings={snapshot.findings} relationships={selectedRelationships} projectId={projectId} />
  </>;

  const workspaceContent = <>
    <div className="anatomy-heading">
      <div className="anatomy-title-copy"><div className="anatomy-crumb"><Link href={projectPath(projectId, "overview")}><ArrowLeft size={11} /> {project.name}</Link><span>/</span><strong>Anatomy</strong></div><div className="anatomy-title-line"><div><p className="anatomy-eyebrow">Physical system · engineering workspace</p><h1>Anatomy</h1><p>{project.product.name} <span>·</span> {revision.label} <span>·</span> {snapshot.components.filter((item) => item.geometry.kind !== "group").length} modeled parts</p></div><span className="anatomy-demo-badge"><i /> Demonstration data</span></div></div>
      <div className="anatomy-heading-actions">
        {mobile && <button className="anatomy-tool-button" type="button" onClick={() => setAddOpen(true)} disabled={!canEdit}><Plus size={13} /> Add</button>}
        <button className="anatomy-tool-button" type="button" disabled={!canEdit || !undoStack.length} onClick={undo} title="Undo · Ctrl/Cmd+Z"><Undo2 size={13} /> Undo</button>
        <button className="anatomy-icon-button" type="button" disabled={!canEdit || !redoStack.length} onClick={redo} aria-label="Redo" title="Redo · Ctrl/Cmd+Shift+Z"><Redo2 size={13} /></button>
        {dirty && <button className="anatomy-text-action" type="button" onClick={discardDraftEdits}>Discard</button>}
        {canEdit ? <button className="anatomy-save-button" type="button" disabled={!dirty} onClick={save}><Save size={13} /> {dirty ? "Save draft" : "Saved"}</button> : <button className="anatomy-create-draft" type="button" disabled={project.status === "archived"} onClick={createDraft}><Plus size={13} /> Create draft</button>}
        <div className="anatomy-context-links"><Link href={projectPath(projectId, "simulation")}><Activity size={12} /> Simulate</Link><Link href={projectPath(projectId, "sensors")}><Radio size={12} /> Sense</Link><Link href={projectPath(projectId, "alternatives")}><Layers3 size={12} /> Compare / Adapt</Link></div>
      </div>
    </div>
    <div className="anatomy-revision-status">
      <span className={`anatomy-revision-state ${canEdit ? "is-draft" : "is-readonly"}`}><i /> {canEdit ? "Editable draft" : snapshot.revisionKind === "archived" ? "Archived · read-only" : "Baseline · read-only"}</span>
      <span>{snapshot.migrationNote ? "Geometry initialized from existing project records; prior geometry history was unavailable." : `Draft from ${snapshot.basedOnRevisionId ? project.revisions.find((item) => item.id === snapshot.basedOnRevisionId)?.label ?? "selected revision" : "project baseline"}.`}</span>
      {dirty && <strong className="anatomy-unsaved-indicator">Unsaved changes</strong>}
      {!canEdit && <span className="anatomy-readonly-explanation">Create a draft to change geometry, materials, sensors or measurements.</span>}
    </div>
    <div className="anatomy-studio-body">
      {!mobile && <button className="anatomy-panel-restore left" type="button" aria-label={view.leftCollapsed ? "Show component panel" : "Collapse component panel"} title={view.leftCollapsed ? "Show components" : "Collapse components"} onClick={() => setView("leftCollapsed", !view.leftCollapsed)}>{view.leftCollapsed ? <PanelLeft size={13} /> : <ChevronDown size={13} />}</button>}
      {!mobile && <button className="anatomy-panel-restore right" type="button" aria-label={view.rightCollapsed ? "Show analysis and inspector" : "Collapse analysis and inspector"} title={view.rightCollapsed ? "Show analysis and inspector" : "Collapse analysis and inspector"} onClick={() => setView("rightCollapsed", !view.rightCollapsed)}>{view.rightCollapsed ? <PanelRight size={13} /> : <ChevronDown size={13} />}</button>}
      {mobile ? <div className="anatomy-mobile-canvas" ref={viewportRef}>
        <AnatomyStudioToolbar view={view} setView={setView} onCamera={changeCamera} measureMode={measureMode} setMeasureMode={setMeasureMode} setSelected={setSelectedId} onFocus={() => activeSelectedId && focusComponent(activeSelectedId)} isFullscreen={fullscreen} toggleFullscreen={toggleFullscreen} onOpenLeft={() => setLeftDrawerOpen(true)} onOpenRight={() => setRightDrawerOpen(true)} hasCarton={snapshot.components.some((item) => item.geometry.kind === "carton")} mobile />
        {view.isolatedId && <div className="anatomy-isolation-banner"><Focus size={12} /> Isolated · {snapshot.components.find((item) => item.id === view.isolatedId)?.name ?? "component"}<button type="button" onClick={() => setView("isolatedId", null)}>Restore assembly</button></div>}
        <div className="anatomy-canvas-wrap"><DigitalTwinCanvas snapshot={displayedTwinSnapshot} selectedId={activeSelectedId} setSelectedId={setSelectedId} viewMode={view.mode} explosion={view.explosion} explosionKind={view.explosionKind} section={view.section} projection={view.projection} cameraCommand={cameraCommand} layers={view.layers} primaryLayer={view.primaryLayer} analysisOpacity={analysisOpacity} xrayOpacity={view.xrayOpacity} showLabels={view.showLabels} showDimensions={view.showDimensions} showGrid={view.showGrid} wireframe={view.wireframe} flapsOpen={view.flapsOpen} isolatedId={view.isolatedId} measureMode={measureMode} measurementSnap={view.measurementSnap} snapToGrid={view.snapToGrid} pendingMeasurePoint={activePendingMeasurePoint} measurements={currentMeasurements} canEdit={canEdit} onMeasurePoint={handleMeasurePoint} onMoveComponent={moveComponent} onSelectFinding={chooseFinding} fullscreen={fullscreen} /></div>
        <div className="anatomy-mobile-bottom"><AnatomyBottomTray snapshot={displayedSnapshot} activeTab={view.bottomTab} setActiveTab={(tab) => setView("bottomTab", tab)} open={view.bottomOpen} setOpen={(open) => setView("bottomOpen", open)} onFinding={chooseFinding} onSelectComponent={focusComponent} /></div>
      </div> : <ResizablePanelGroup key={`anatomy-panels-${projectId}-${view.leftCollapsed}-${view.rightCollapsed}-${viewReady ? "ready" : "default"}`} orientation="horizontal" className="anatomy-panel-group" defaultLayout={layout} onLayoutChanged={(nextLayout, meta) => {
        if (!meta.isUserInteraction) return;
        const next: [number, number, number] = [nextLayout["anatomy-left"] ?? view.panelLayout[0], nextLayout["anatomy-center"] ?? view.panelLayout[1], nextLayout["anatomy-right"] ?? view.panelLayout[2]];
        setView("panelLayout", next);
      }}>
        {!view.leftCollapsed && <><ResizablePanel id="anatomy-left" defaultSize="23%" minSize="220px" maxSize="360px" className="anatomy-side-panel"><div className="anatomy-side-stack">{outlinerPanel}</div></ResizablePanel><ResizableHandle withHandle aria-label="Resize component panel" className="anatomy-resize-handle" /></>}
        <ResizablePanel id="anatomy-center" defaultSize="53%" minSize="400px" className="anatomy-center-panel"><div className="anatomy-center-stack" ref={viewportRef}>
          <AnatomyStudioToolbar view={view} setView={setView} onCamera={changeCamera} measureMode={measureMode} setMeasureMode={setMeasureMode} setSelected={setSelectedId} onFocus={() => activeSelectedId && focusComponent(activeSelectedId)} isFullscreen={fullscreen} toggleFullscreen={toggleFullscreen} onOpenLeft={() => setLeftDrawerOpen(true)} onOpenRight={() => setRightDrawerOpen(true)} hasCarton={snapshot.components.some((item) => item.geometry.kind === "carton")} mobile={false} />
          {view.isolatedId && <div className="anatomy-isolation-banner"><Focus size={12} /> Isolated · {snapshot.components.find((item) => item.id === view.isolatedId)?.name ?? "component"}<button type="button" onClick={() => setView("isolatedId", null)}>Restore assembly</button></div>}
          <div className="anatomy-canvas-wrap"><DigitalTwinCanvas snapshot={displayedTwinSnapshot} selectedId={activeSelectedId} setSelectedId={setSelectedId} viewMode={view.mode} explosion={view.explosion} explosionKind={view.explosionKind} section={view.section} projection={view.projection} cameraCommand={cameraCommand} layers={view.layers} primaryLayer={view.primaryLayer} analysisOpacity={analysisOpacity} xrayOpacity={view.xrayOpacity} showLabels={view.showLabels} showDimensions={view.showDimensions} showGrid={view.showGrid} wireframe={view.wireframe} flapsOpen={view.flapsOpen} isolatedId={view.isolatedId} measureMode={measureMode} measurementSnap={view.measurementSnap} snapToGrid={view.snapToGrid} pendingMeasurePoint={activePendingMeasurePoint} measurements={currentMeasurements} canEdit={canEdit} onMeasurePoint={handleMeasurePoint} onMoveComponent={moveComponent} onSelectFinding={chooseFinding} fullscreen={fullscreen} /></div>
          <div className="anatomy-canvas-foot"><span>{measureMode ? activePendingMeasurePoint ? "Select the second point" : "Select the first point" : "Drag to orbit · Shift-drag to pan · Scroll to zoom"}</span><span>mm <i /> X width <i /> Y height <i /> Z depth</span></div>
        </div></ResizablePanel>
        {!view.rightCollapsed && <><ResizableHandle withHandle aria-label="Resize analysis panel" className="anatomy-resize-handle" /><ResizablePanel id="anatomy-right" defaultSize="24%" minSize="280px" maxSize="420px" className="anatomy-side-panel"><div className="anatomy-side-stack">{rightPanel}</div></ResizablePanel></>}
      </ResizablePanelGroup>}
      {mobile && <>
        <Sheet open={leftDrawerOpen} onOpenChange={setLeftDrawerOpen}><SheetContent side="left" className="anatomy-mobile-drawer"><SheetHeader><SheetTitle>Assembly components</SheetTitle><SheetDescription>Select, show or isolate model parts.</SheetDescription></SheetHeader>{outlinerPanel}</SheetContent></Sheet>
        <Sheet open={rightDrawerOpen} onOpenChange={setRightDrawerOpen}><SheetContent side="right" className="anatomy-mobile-drawer"><SheetHeader><SheetTitle>Analysis and properties</SheetTitle><SheetDescription>Inspect active layers and the selected component.</SheetDescription></SheetHeader>{rightPanel}</SheetContent></Sheet>
      </>}
    </div>
    {!mobile && <AnatomyBottomTray snapshot={displayedSnapshot} activeTab={view.bottomTab} setActiveTab={(tab) => setView("bottomTab", tab)} open={view.bottomOpen} setOpen={(open) => setView("bottomOpen", open)} onFinding={chooseFinding} onSelectComponent={focusComponent} />}
    <div className="anatomy-footer-line"><span>{displayedTwinSnapshot.components.filter((item) => item.visible && item.geometry.kind !== "group").length} visible parts · {snapshot.relationships.length} relationships</span><span><EvidenceStatusLabel status="assumed" /> Geometric checks are approximate; no structural solver or live sensor is connected.</span></div>
  </>;

  return <div className="page-content anatomy-page">
    {workspaceContent}
    <Dialog open={addOpen} onOpenChange={setAddOpen}>
      <DialogContent className="anatomy-library-dialog">
        <DialogHeader><DialogTitle>Component library</DialogTitle><DialogDescription>Add supported parametric geometry to the current draft. New parts are provisional and need placement and engineering review.</DialogDescription></DialogHeader>
        <div className="anatomy-library-actions"><button className="anatomy-library-feature" type="button" onClick={addPalletStarter} disabled={!canEdit}><Package size={16} /><span><strong>Pallet transport starter</strong><small>Reusable pallet with 12 instanced cartons</small></span><Plus size={13} /></button></div>
        <div className="anatomy-library-grid">{["Containers", "Dividers", "Cushioning", "Inserts", "Barriers", "Products", "Pallets", "Sensors"].map((category) => <section key={category}><h3>{category}</h3>{geometryRegistry.filter((item) => item.category === category).map((item) => <button className="anatomy-library-item" key={item.kind} type="button" disabled={!canEdit} onClick={() => addGeometry(item.kind)}><span className="anatomy-library-preview"><Box size={14} /></span><span><strong>{item.label}</strong><small>Parametric · mm</small></span><Plus size={12} /></button>)}</section>)}</div>
      </DialogContent>
    </Dialog>
    <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
      <DialogContent className="anatomy-confirm-dialog"><DialogHeader><DialogTitle>Remove from this draft?</DialogTitle><DialogDescription>{selectedComponent?.name} and its child components will be removed from this draft. Linked evidence remains marked for reassessment. This does not confirm that the design is safe without this component.</DialogDescription></DialogHeader><div className="anatomy-dialog-actions"><button className="anatomy-secondary-button" type="button" onClick={() => setConfirmRemove(false)}>Cancel</button><button className="anatomy-danger-primary" type="button" onClick={removeComponent}><Trash2 size={13} /> Remove from draft</button></div></DialogContent>
    </Dialog>
    {editorError && <div className="anatomy-editor-error" role="alert"><CircleAlert size={13} /> {editorError}</div>}
  </div>;
}
