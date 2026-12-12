import { cloneProject, entityId, type Project, type Revision } from "@/lib/project";
import { createInitialTwinSnapshot, forkTwinSnapshot, makeTwinChange, markAffectedEvidenceStale, validateGeometryDefinition, type TwinSnapshot } from "@/lib/digital-twin";
import { seededProjects } from "@/lib/seed";

/** A fresh canonical fixture, independent of the visitor's persisted projects. */
export function cartonCase(cutoutMm: number): { project: Project; original: TwinSnapshot; candidate: TwinSnapshot } {
  const project = structuredClone(seededProjects.find((item) => item.id === "glass-transport")!);
  const initial = project.revisions[0];
  const original = { ...createInitialTwinSnapshot(project, initial), migrationNote: undefined };
  const revision: Revision = { id: entityId(project.id, "revision", "case-candidate"), label: "Candidate", createdAt: initial.createdAt, note: "Finger cutout concept" };
  const candidate = forkTwinSnapshot(original, revision);
  const divider = candidate.components.find((item) => item.geometry.kind === "divider-grid");
  if (!divider || divider.geometry.kind !== "divider-grid") throw new Error("The carton case divider is unavailable.");
  const geometry = { ...divider.geometry, fingerCutoutMm: cutoutMm };
  const error = validateGeometryDefinition(geometry);
  if (error) throw new Error(error);
  const before = divider.geometry.fingerCutoutMm;
  divider.geometry = geometry;
  candidate.history.push(makeTwinChange(divider.id, "geometry", "fingerCutoutMm", before, cutoutMm));
  const revised = markAffectedEvidenceStale(candidate, [divider.id]);
  project.revisions = [initial, revision];
  project.digitalTwin = { version: 1, snapshots: { [initial.id]: original, [revision.id]: revised } };
  project.validation = [
    { id: entityId(project.id, "validation", "bottle-removal"), name: "Bottle removal", revisionId: revision.id, source: "demonstration", status: "planned", note: "Determine whether people can remove a bottle more easily.", requirementIds: [], simulationIds: [], check: { method: "With flaps open and upper insert removed, ask participants to remove the front-middle bottle.", successCriterion: "Compare time, completion and neighboring bottle movement against the original.", results: [] } },
    { id: entityId(project.id, "validation", "transit-restraint"), name: "Transit restraint", revisionId: revision.id, source: "demonstration", status: "planned", note: "Determine whether the changed divider retains bottles for the intended shipment.", requirementIds: [entityId(project.id, "requirement", "six-cells"), entityId(project.id, "requirement", "shipping")], simulationIds: [], check: { method: "Develop a transit procedure for the intended shipment before testing.", successCriterion: "Confirm bottle separation and restraint against the agreed shipment requirements.", results: [] } },
  ];
  return { project, original, candidate: revised };
}

export function copyCartonCase(cutoutMm: number, id: string): Project {
  const { project } = cartonCase(cutoutMm);
  const copy = cloneProject(project, id);
  return { ...copy, name: "Six-bottle carton case", status: "draft" };
}
