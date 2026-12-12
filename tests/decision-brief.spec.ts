import { expect, test } from "@playwright/test";
import { buildDecisionBrief } from "../src/lib/decision-brief";
import { ensureTwinProjectData, forkTwinSnapshot, validationInputs } from "../src/lib/digital-twin";
import { entityId } from "../src/lib/project";
import { seededProjects } from "../src/lib/seed";
import { isOpenValidation, validationDisplayStatus } from "../src/lib/validation-status";

test("prioritizes failed checks over saved changes and planned checks", () => {
  const project = ensureTwinProjectData(structuredClone(seededProjects[0]));
  const parent = project.revisions.at(-1)!;
  const revision = { id: entityId(project.id, "revision", "test"), label: "Test", createdAt: parent.createdAt, note: "" };
  const snapshot = forkTwinSnapshot(project.digitalTwin!.snapshots[parent.id], revision);
  const divider = snapshot.components.find((item) => item.geometry.kind === "divider-grid")!;
  if (divider.geometry.kind !== "divider-grid") throw new Error("Missing divider");
  divider.geometry.fingerCutoutMm = 24;
  project.revisions.push(revision);
  project.digitalTwin!.snapshots[revision.id] = snapshot;
  project.validation.push({ id: entityId(project.id, "validation", "trial"), name: "Removal trial", source: "project", status: "recorded", note: "", revisionId: revision.id, requirementIds: [], simulationIds: [], check: { componentId: divider.id, method: "Trial", successCriterion: "Complete", results: [{ id: "r", revisionId: revision.id, testedAt: "2026-12-01", outcome: "did-not-meet", observation: "Incomplete", sourceReference: "Notes", testedInputs: validationInputs(snapshot, project, [], divider.id) }] } });
  const failed = buildDecisionBrief(project, revision.id);
  expect(failed.action).toBe("Review Removal trial");
  expect(failed.href).toContain("validation?");
  project.validation[0].check!.results[0].outcome = "met";
  expect(buildDecisionBrief(project, revision.id).action).toContain("Review changes");
});

test("falls back to the previous saved revision and excludes current passing checks from open tests", () => {
  const project = ensureTwinProjectData(structuredClone(seededProjects[0]));
  const revision = project.revisions[1];
  const snapshot = project.digitalTwin!.snapshots[revision.id];
  const divider = snapshot.components.find((item) => item.geometry.kind === "divider-grid")!;
  if (divider.geometry.kind !== "divider-grid") throw new Error("Missing divider");
  divider.geometry.fingerCutoutMm = 24;
  project.validation.push({ id: entityId(project.id, "validation", "passing"), name: "Passing test", source: "project", status: "recorded", note: "", revisionId: revision.id, requirementIds: [], simulationIds: [], check: { componentId: divider.id, method: "Trial", successCriterion: "Complete", results: [{ id: "r", revisionId: revision.id, testedAt: "2026-12-01", outcome: "met", observation: "Complete", sourceReference: "Notes", testedInputs: validationInputs(snapshot, project, [], divider.id) }] } });
  expect(buildDecisionBrief(project, revision.id).action).toContain("Review changes from v1.0");
  expect(isOpenValidation(validationDisplayStatus(project, project.validation[0]))).toBe(false);
  divider.geometry.fingerCutoutMm = 32;
  expect(validationDisplayStatus(project, project.validation[0])).toBe("retest-required");
  expect(isOpenValidation(validationDisplayStatus(project, project.validation[0]))).toBe(true);
  expect(buildDecisionBrief(project, revision.id).href).toContain(`#${encodeURIComponent(project.validation[0].id)}`);
  project.validation[0].revisionId = entityId(project.id, "revision", "missing");
  expect(validationDisplayStatus(project, project.validation[0])).toBe("revision-unavailable");
});

test("shows the decision brief on Overview", async ({ page }) => {
  await page.goto("/projects/glass-transport/overview");
  const brief = page.getByRole("region", { name: "Decision brief" });
  await expect(brief.getByText("Goal", { exact: true })).toBeVisible();
  await expect(brief.getByText("Open decision", { exact: true })).toBeVisible();
  await expect(brief.getByText("Next action", { exact: true })).toBeVisible();
  await expect(brief.getByText(/Evidence:/)).toBeVisible();
});
