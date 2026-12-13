"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { DigitalTwinCanvas, type SharedCamera } from "@/components/anatomy/digital-twin-canvas";
import { AlternativesRecords } from "@/components/workspaces/engineering-records";
import { compareTwinSnapshots, componentDimensions, resolveTwinSnapshot, snapshotGeometricChecks, type TwinSnapshot } from "@/lib/digital-twin";
import type { Project } from "@/lib/project";
import { useProjectStore } from "@/lib/store";
import { projectPath } from "@/lib/workspaces";
import { isOpenValidation, validationDisplayStatus } from "@/lib/validation-status";
import { subscribeWebGLSupport, supportsWebGL2 } from "@/lib/webgl";

const showValue = (value: unknown) => value === undefined ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);
const fieldLabels: Record<string, string> = { "geometry.fingerCutoutMm": "Finger cutout" };

function changeFieldLabel(field: string) {
  if (fieldLabels[field]) return { label: fieldLabels[field], unit: "mm" };
  const key = field.split(".").at(-1) ?? field;
  const millimeters = /Mm$/i.test(key);
  const words = key.replace(/Mm$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2");
  return {
    label: words.charAt(0).toUpperCase() + words.slice(1),
    unit: millimeters ? "mm" : "",
  };
}

function showChangeValue(value: unknown, unit: string) {
  const displayed = showValue(value);
  return unit && displayed !== "—" ? displayed + " " + unit : displayed;
}

function commonExtent(...snapshots: TwinSnapshot[]) {
  return Math.max(0.32, ...snapshots.flatMap((snapshot) => snapshot.components.filter((item) => item.visible && item.geometry.kind !== "group").map((item) => {
    const size = componentDimensions(item.geometry);
    const radius = Math.hypot(size.widthMm, size.heightMm, size.depthMm) / 2;
    return 2 * Math.max(...item.assembledTransform.positionMm.map((n) => Math.abs(n) + radius)) / 1000;
  })));
}

export function RevisionComparison({ project, revisionId, baseId, componentId }: { project: Project; revisionId?: string; baseId?: string; componentId?: string }) {
  const selected = project.revisions.find((revision) => revision.id === revisionId) ?? project.revisions.at(-1)!;
  const initialSnapshot = resolveTwinSnapshot(project, selected.id);
  const selectedIndex = project.revisions.findIndex((revision) => revision.id === selected.id);
  const parent = project.revisions.find((revision) => revision.id === initialSnapshot.basedOnRevisionId) ?? project.revisions[selectedIndex - 1] ?? project.revisions.find((revision) => revision.id !== selected.id);
  const initialBase = project.revisions.find((revision) => revision.id === baseId && revision.id !== selected.id) ?? parent;
  const [candidateId, setCandidateId] = useState<string>(selected.id);
  const [originalId, setOriginalId] = useState<string>(initialBase?.id ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(componentId ?? null);
  const [mobile, setMobile] = useState(false);
  const [side, setSide] = useState<"original" | "candidate">("candidate");
  const [pose, setPose] = useState<SharedCamera | null>(null);
  const webgl2 = useSyncExternalStore(subscribeWebGLSupport, supportsWebGL2, () => false);
  const setCamera = useCallback((next: SharedCamera) => setPose(next), []);
  const drafts = useProjectStore((state) => state.anatomyDrafts);
  const original = originalId ? resolveTwinSnapshot(project, originalId) : undefined;
  const candidate = resolveTwinSnapshot(project, candidateId);
  const changes = useMemo(() => original ? compareTwinSnapshots(original, candidate) : [], [original, candidate]);
  const extent = original ? commonExtent(original, candidate) : commonExtent(candidate);
  const changedIds = new Set(changes.map((change) => change.componentId));
  const openChecks = project.validation.filter((check) => [originalId, candidateId].includes(check.revisionId) && isOpenValidation(validationDisplayStatus(project, check)));
  const validSelectedId = [original, candidate].some((snapshot) => snapshot?.components.some((item) => item.id === selectedId)) ? selectedId : null;

  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setMobile(query.matches);
    update(); query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const view = (snapshot: TwinSnapshot, id: "original" | "candidate") => <div className="comparison-view" key={id}>
    <div className="comparison-view-title"><strong>{id === "original" ? "Original" : "Candidate"} · {project.revisions.find((item) => item.id === snapshot.revisionId)?.label}</strong>{snapshot.migrationNote && <span>{snapshot.migrationNote}</span>}</div>
    <div className="comparison-canvas">{webgl2
      ? <DigitalTwinCanvas snapshot={snapshot} selectedId={validSelectedId} setSelectedId={setSelectedId} viewMode="assembly" explosion={0} explosionKind="assembly" section={{ axis: "x", positionMm: 0, reverse: false }} projection="perspective" cameraCommand={{ serial: 0, kind: "isometric" }} layers={["structure"]} primaryLayer="structure" analysisOpacity={1} xrayOpacity={{ shell: 0.3, product: 0.6, protection: 0.5 }} showLabels={false} showDimensions={false} flapsOpen showGrid={false} wireframe={false} isolatedId={null} measureMode={false} measurementSnap="surface" snapToGrid={false} pendingMeasurePoint={null} measurements={[]} canEdit={false} onMeasurePoint={() => {}} onMoveComponent={() => {}} onSelectFinding={() => {}} fullscreen={false} commonExtent={extent} cameraSync={{ id, pose, onChange: setCamera }} />
      : <div className="comparison-no-webgl" role="status"><Image src="/images/bottle-carton.webp" alt="Six-bottle carton preview" fill sizes="(max-width: 760px) 100vw, 50vw" /><p>3D comparison needs WebGL 2. Revision selectors, design changes, and findings remain available.</p></div>}
    </div>
  </div>;

  return <div className="workspace-content-column">
    <section className="panel"><div className="panel-header"><div><h2 className="panel-heading">Compare saved revisions</h2><span className="panel-subheading">Choose two revisions from this project. Rotate or zoom either view to inspect both.</span></div></div>
      <div className="panel-body validation-form">
        {project.revisions.length < 2 ? <p>Create another revision in Overview to compare designs.</p> : <>
          <div className="comparison-selects"><label>Original<select className="form-select" value={originalId} onChange={(event) => { const next = event.target.value; if (next === candidateId) setCandidateId(originalId); setOriginalId(next); setPose(null); }}>{project.revisions.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
          <label>Candidate<select className="form-select" value={candidateId} onChange={(event) => { const next = event.target.value; if (next === originalId) setOriginalId(candidateId); setCandidateId(next); setPose(null); }}>{project.revisions.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label></div>
          {(drafts[`${project.id}@${originalId}`] || drafts[`${project.id}@${candidateId}`]) && <p role="status"><strong>Save edits to include them.</strong> This comparison uses saved snapshots.</p>}
          {mobile && <div className="comparison-toggle" role="group" aria-label="Comparison view"><button type="button" className="tool-btn" aria-pressed={side === "original"} onClick={() => setSide("original")}>Original</button><button type="button" className="tool-btn" aria-pressed={side === "candidate"} onClick={() => setSide("candidate")}>Candidate</button></div>}
          <div className="comparison-views">{original && (!mobile || side === "original") && view(original, "original")}{(!mobile || side === "candidate") && view(candidate, "candidate")}</div>
          <h3>Design changes</h3>{changes.length ? <div className="comparison-changes">{changes.map((change, index) => { const field = changeFieldLabel(change.field); return <button type="button" className="comparison-change" aria-pressed={validSelectedId === change.componentId} key={`${change.componentId}-${change.field}-${index}`} onClick={() => setSelectedId(change.componentId)}><strong>{change.componentName} · {change.kind === "changed" ? field.label : change.kind}</strong><span>{showChangeValue(change.before, field.unit)} → {showChangeValue(change.after, field.unit)}</span></button>; })}</div> : <p>No design differences found.</p>}
          <h3>Affected findings</h3>{[original, candidate].filter((item): item is TwinSnapshot => !!item).flatMap((snapshot) => snapshot.findings.filter((finding) => finding.componentIds.some((id) => changedIds.has(id))).map((finding) => <p key={`${snapshot.revisionId}-${finding.id}`}><strong>{finding.title}</strong> · {project.revisions.find((item) => item.id === snapshot.revisionId)?.label} · {finding.origin.replaceAll("-", " ")} · {finding.status.replaceAll("-", " ")}</p>))}
          <h3>Approximate model checks</h3>{[original, candidate].filter((item): item is TwinSnapshot => !!item).flatMap((snapshot) => snapshotGeometricChecks(snapshot).map((check) => <p key={`${snapshot.revisionId}-${check.id}`}>{project.revisions.find((item) => item.id === snapshot.revisionId)?.label} · {check.message}</p>))}
          <h3>Open tests</h3>{openChecks.length ? openChecks.map((check) => <p key={check.id}><Link href={`${projectPath(project.id, "validation")}?revision=${encodeURIComponent(check.revisionId)}${check.check?.componentId ? `&component=${encodeURIComponent(check.check.componentId)}` : ""}#${encodeURIComponent(check.id)}`}>{check.name}</Link> · {project.revisions.find((item) => item.id === check.revisionId)?.label} · {check.source} · {validationDisplayStatus(project, check).replaceAll("-", " ")}</p>) : <p>No open tests for these revisions.</p>}
        </>}
      </div>
    </section>
    <AlternativesRecords project={project} />
  </div>;
}
