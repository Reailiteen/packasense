import { expect, test } from "@playwright/test";
import { recomputeAssembledTransforms, resolveTwinSnapshot, validationInputs, validationNeedsRetest } from "../src/lib/digital-twin";
import { seededProjects } from "../src/lib/seed";
import { cloneProject, entityId } from "../src/lib/project";

test("a check follows tested design inputs rather than inspection visibility", () => {
  const project = seededProjects.find((item) => item.id === "glass-transport")!;
  const snapshot = structuredClone(resolveTwinSnapshot(project));
  const divider = snapshot.components.find((item) => item.geometry.kind === "divider-grid")!;
  const inputs = validationInputs(snapshot, project, [], divider.id);
  divider.visible = !divider.visible;
  expect(validationNeedsRetest(inputs, snapshot, project, [], divider.id)).toBe(false);
  if (divider.geometry.kind !== "divider-grid") throw new Error("Missing divider");
  divider.geometry.fingerCutoutMm += 16;
  expect(validationNeedsRetest(inputs, snapshot, project, [], divider.id)).toBe(true);
});

test("moving an ancestor requires retesting a scoped component", () => {
  const project = seededProjects.find((item) => item.id === "glass-transport")!;
  const snapshot = structuredClone(resolveTwinSnapshot(project));
  const divider = snapshot.components.find((item) => item.geometry.kind === "divider-grid")!;
  const before = validationInputs(snapshot, project, [], divider.id);
  const parent = snapshot.components.find((item) => item.id === divider.parentId)!;
  parent.localTransform.positionMm[0] += 10;
  snapshot.components = recomputeAssembledTransforms(snapshot.components);
  expect(validationNeedsRetest(before, snapshot, project, [], divider.id)).toBe(true);
});

test("copying a project keeps result evidence tied to its copied design", () => {
  const project = structuredClone(seededProjects.find((item) => item.id === "glass-transport")!);
  const snapshot = resolveTwinSnapshot(project);
  project.digitalTwin = { version: 1, snapshots: { [snapshot.revisionId]: snapshot } };
  const divider = snapshot.components.find((item) => item.geometry.kind === "divider-grid")!;
  project.validation.push({ id: entityId(project.id, "validation", "check"), name: "Trial", revisionId: snapshot.revisionId as typeof project.revisions[number]["id"], source: "project", status: "recorded", note: "", requirementIds: [], simulationIds: [], check: { componentId: divider.id, method: "Trial", successCriterion: "Complete", results: [{ id: "result", revisionId: snapshot.revisionId as typeof project.revisions[number]["id"], testedAt: "2026-12-01", outcome: "met", observation: "Complete", sourceReference: "Notes", testedInputs: validationInputs(snapshot, project, [], divider.id) }] } });
  const copy = cloneProject(project, "copy");
  const check = copy.validation.at(-1)!;
  const copySnapshot = resolveTwinSnapshot(copy, check.revisionId);
  expect(check.check!.componentId).toBe(divider.id.replace(project.id, copy.id));
  expect(validationNeedsRetest(check.check!.results[0].testedInputs, copySnapshot, copy, [], check.check!.componentId)).toBe(false);
});
