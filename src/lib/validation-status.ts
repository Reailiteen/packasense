import { resolveTwinSnapshot, validationNeedsRetest } from "@/lib/digital-twin";
import type { Project, Validation } from "@/lib/project";

export type ValidationDisplayStatus = "planned" | "recorded" | "validated" | "met" | "did-not-meet" | "inconclusive" | "retest-required" | "revision-unavailable";

/** Status is derived from the saved design, never from the current viewport. */
export function validationDisplayStatus(project: Project, validation: Validation): ValidationDisplayStatus {
  if (!project.revisions.some((revision) => revision.id === validation.revisionId)) return "revision-unavailable";
  if (!validation.check) return validation.status;
  const latest = validation.check.results.at(-1);
  if (!latest) return "planned";
  const snapshot = resolveTwinSnapshot(project, validation.revisionId);
  return validationNeedsRetest(latest.testedInputs, snapshot, project, validation.requirementIds, validation.check.componentId)
    ? "retest-required" : latest.outcome;
}

export function isOpenValidation(status: ValidationDisplayStatus): boolean {
  return status === "planned" || status === "did-not-meet" || status === "inconclusive" || status === "retest-required" || status === "revision-unavailable";
}
