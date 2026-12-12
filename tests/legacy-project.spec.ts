import { expect, test } from "@playwright/test";
import { seededProjects } from "../src/lib/seed";

test("older one-revision projects retain their records and disclose reconstructed geometry", async ({ page }) => {
  const legacy = structuredClone(seededProjects[0]) as unknown as Record<string, unknown>;
  const revisions = legacy.revisions as { id: string }[];
  legacy.revisions = [revisions[0]];
  delete legacy.digitalTwin;
  delete legacy.products;
  delete legacy.compatibilityRules;
  delete legacy.journey;
  delete legacy.budget;
  legacy.validation = [{ id: "glass-transport:validation:legacy", name: "Earlier record", source: "demonstration", status: "recorded", note: "Legacy evidence note", revisionId: revisions[0].id, requirementIds: [], simulationIds: [] }];
  await page.addInitScript((project) => {
    if (!localStorage.getItem("packasense:projects")) localStorage.setItem("packasense:projects", JSON.stringify({ version: 2, state: { projects: [project], activity: [], preferences: {} } }));
  }, legacy);
  await page.goto("/projects/glass-transport/alternatives");
  await expect(page.getByText("Create another revision in Overview to compare designs.")).toBeVisible();
  await page.goto("/projects/glass-transport/validation");
  await expect(page.getByRole("heading", { name: "Earlier record" })).toBeVisible();
  await expect(page.getByText("Legacy evidence note")).toBeVisible();
  await page.goto("/projects/glass-transport/anatomy");
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.locator(".anatomy-tree-select").filter({ hasText: "3 × 2 bottle divider" }).click();
  await page.getByRole("spinbutton", { name: "Finger cutout" }).fill("24");
  await page.getByRole("link", { name: "Alternatives", exact: true }).click();
  await expect(page.getByText("Save edits to include them.")).toBeVisible();
  await expect(page.getByText(/Historical component geometry was not available/).first()).toBeVisible();
});
