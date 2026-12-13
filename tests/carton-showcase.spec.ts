import { expect, test } from "@playwright/test";
import { cartonCase, copyCartonCase } from "../src/lib/carton-case";
import { dividerCutoutCenters, ensureTwinProjectData, validationInputs, validationNeedsRetest } from "../src/lib/digital-twin";
import { seededProjects } from "../src/lib/seed";

test("case candidate preserves the original and carries planned checks", () => {
  const { original, candidate } = cartonCase(32);
  expect(original.migrationNote).toBeUndefined();
  expect(candidate.migrationNote).toBeUndefined();
  const originalDivider = original.components.find((item) => item.geometry.kind === "divider-grid")!;
  const candidateDivider = candidate.components.find((item) => item.geometry.kind === "divider-grid")!;
  expect(originalDivider.geometry).toMatchObject({ fingerCutoutMm: 0 });
  expect(candidateDivider.geometry).toMatchObject({ fingerCutoutMm: 32 });
  if (candidateDivider.geometry.kind !== "divider-grid") throw new Error("Missing divider");
  expect(dividerCutoutCenters(candidateDivider.geometry, "width", 1)).toEqual([0]);
  expect(dividerCutoutCenters(candidateDivider.geometry, "depth", 1)).toEqual([]);
  expect(dividerCutoutCenters(candidateDivider.geometry, "depth", 2)).toEqual([]);
  const legacy = { ...candidateDivider.geometry, fingerCutoutPattern: undefined };
  expect(dividerCutoutCenters(legacy, "width", 1)).toHaveLength(3);
  expect(dividerCutoutCenters(legacy, "depth", 1)).toHaveLength(2);
  const copy = copyCartonCase(32, "independent-case");
  expect(copy.validation.map((item) => item.status)).toEqual(["planned", "planned"]);
  expect(copy.validation.every((item) => !item.check?.componentId)).toBe(true);
  expect(copy.digitalTwin!.snapshots[copy.revisions[1].id].projectId).toBe(copy.id);
  expect(copy.digitalTwin!.snapshots[copy.revisions[1].id].components.find((item) => item.geometry.kind === "divider-grid")?.geometry).toMatchObject({ fingerCutoutMm: 32 });
  const saved = copy.digitalTwin!.snapshots[copy.revisions[1].id];
  const transit = copy.validation[1];
  const inputs = validationInputs(saved, copy, transit.requirementIds);
  const bottle = saved.components.find((item) => item.geometry.kind === "bottle")!;
  if (bottle.geometry.kind !== "bottle") throw new Error("Missing bottle");
  bottle.geometry.diameterMm += 1;
  expect(validationNeedsRetest(inputs, saved, copy, transit.requirementIds)).toBe(true);
  copy.digitalTwin!.snapshots[copy.revisions[1].id].projectId = "glass-transport";
  expect(ensureTwinProjectData(copy).digitalTwin!.snapshots[copy.revisions[1].id].projectId).toBe(copy.id);
});

test("a visitor can save a case and reopen it after reload", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "See what a packaging change affects before you approve it." })).toBeVisible();
  await page.getByRole("button", { name: /Try the carton case/ }).click();
  await page.getByRole("button", { name: /Try a change/ }).click();
  await page.getByLabel("32 mm").check();
  await page.getByRole("button", { name: /Compare the trade-off/ }).click();
  await expect(page.getByText("0 mm → 32 mm")).toBeVisible();
  await page.getByText(/linked findings need another look/).click();
  await expect(page.getByText("Bottle removal may be difficult", { exact: true })).toBeVisible();
  await expect(page.getByText(/demonstration fixture · reassessment needed/).first()).toBeVisible();
  await page.getByRole("button", { name: /Decide what to test/ }).click();
  await page.getByRole("button", { name: "Save as a project" }).click();
  await expect(page).toHaveURL(/\/projects\/carton-case-[^/]+\/overview/);
  await expect(page.getByRole("region", { name: "Decision brief" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Alternatives", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Compare saved revisions" })).toBeVisible();
  await expect(page.getByText(/Historical component geometry was not available/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /3 × 2 bottle divider · Finger cutout/ })).toContainText("0 mm → 32 mm");
  await page.getByRole("link", { name: "Validation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Bottle removal" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Transit restraint" })).toBeVisible();
  await page.getByRole("link", { name: "Anatomy", exact: true }).click();
  await page.locator(".anatomy-tree-select").filter({ hasText: "3 × 2 bottle divider" }).click();
  await page.getByRole("spinbutton", { name: "Finger cutout" }).fill("24");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  await page.reload();
  await page.locator(".anatomy-tree-select").filter({ hasText: "3 × 2 bottle divider" }).click();
  await expect(page.getByRole("spinbutton", { name: "Finger cutout" })).toHaveValue("24");
  expect(browserErrors).toEqual([]);
});

test("the public case is independent of the sample and saves only one copy on repeated submission", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/projects");
  await page.getByRole("button", { name: "Actions for Six-bottle transit carton" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("menuitem", { name: "Delete permanently" }).click();
  await expect(page.getByRole("link", { name: "Six-bottle transit carton", exact: true })).toHaveCount(0);
  await page.goto("/");
  await page.getByRole("button", { name: /Try the carton case/ }).click();
  await page.getByRole("button", { name: /Decide what to test/ }).click();
  await page.getByRole("button", { name: "Save as a project" }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page).toHaveURL(/\/projects\/carton-case-[^/]+\/overview/);
  const counts = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("packasense:projects")!).state;
    return { sample: state.projects.filter((item: { id: string }) => item.id === "glass-transport").length, copies: state.projects.filter((item: { id: string }) => item.id.startsWith("carton-case-")).length };
  });
  expect(counts).toEqual({ sample: 0, copies: 1 });
});

test("case controls remain available without WebGL and a failed save retains the choice", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Try the carton case/ }).click();
  await page.getByRole("button", { name: /Try a change/ }).click();
  await page.getByLabel("16 mm").check();
  await page.getByRole("button", { name: /Compare the trade-off/ }).click();
  await expect(page.getByText("0 mm → 16 mm")).toBeVisible();
  await page.getByRole("button", { name: /Decide what to test/ }).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = function () { throw new DOMException("Storage full", "QuotaExceededError"); };
  });
  await page.getByRole("button", { name: "Save as a project" }).click();
  await expect(page.getByText(/Could not save to browser storage/)).toBeVisible();
  await page.getByRole("button", { name: /Compare the trade-off/ }).click();
  await expect(page.getByText("0 mm → 16 mm")).toBeVisible();
});

test("the carton case falls back when WebGL 1 exists but WebGL 2 does not", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "webgl2") return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Try the carton case/ }).click();
  await expect(page.getByText(/3D view unavailable\. Continue using the case controls and comparison\./)).toBeVisible();
  await page.getByRole("button", { name: /Try a change/ }).click();
  await expect(page.getByLabel("24 mm")).toBeChecked();
  expect(errors).toEqual([]);
});

test("a stale projects tab merges a preference change without losing another tab's new project", async ({ context }) => {
  const olderTab = await context.newPage();
  await olderTab.goto("/projects");
  const newerTab = await context.newPage();
  await newerTab.goto("/");
  await newerTab.getByRole("button", { name: /Try the carton case/ }).click();
  await newerTab.getByRole("button", { name: /Decide what to test/ }).click();
  await newerTab.getByRole("button", { name: "Save as a project" }).click();
  await expect(newerTab).toHaveURL(/\/projects\/carton-case-[^/]+\/overview/);

  await olderTab.getByLabel("Search projects by name, category, description, or tag").fill("no match");
  await olderTab.getByRole("button", { name: "List view" }).click();
  const storedProjectIds = await olderTab.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("packasense:projects")!).state;
    return state.projects.map((project: { id: string }) => project.id);
  });
  expect(storedProjectIds.filter((id: string) => id.startsWith("carton-case-"))).toHaveLength(1);

  await olderTab.reload();
  await expect(olderTab.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
  await expect(olderTab.getByText("Six-bottle carton case", { exact: true })).toBeVisible();
});

test("a failed first storage read preserves saved projects and can be retried", async ({ page }) => {
  const existingProject = seededProjects.find((project) => project.id === "glass-transport")!;
  await page.addInitScript((project) => {
    localStorage.setItem("packasense:projects", JSON.stringify({
      version: 3,
      state: { projects: [project], activity: [], creationDrafts: [], preferences: {} },
    }));
    const getItem = Storage.prototype.getItem;
    let failOnce = true;
    Storage.prototype.getItem = function (key: string) {
      if (key === "packasense:projects" && failOnce) {
        failOnce = false;
        throw new DOMException("Temporarily unavailable", "SecurityError");
      }
      return getItem.call(this, key);
    };
  }, existingProject);
  await page.goto("/projects");
  await expect(page.locator(".storage-recovery")).toContainText("could not read your saved projects");
  const untouched = await page.evaluate(() => JSON.parse(localStorage.getItem("packasense:projects")!).state.projects[0].id);
  expect(untouched).toBe(existingProject.id);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("link", { name: "Open " + existingProject.name })).toBeVisible();
  await expect(page.locator(".storage-recovery")).toHaveCount(0);
});

test("malformed project storage is left intact and can be downloaded for recovery", async ({ page }) => {
  const malformed = "{saved project bytes";
  await page.addInitScript((value) => {
    localStorage.setItem("packasense:projects", value);
  }, malformed);
  await page.goto("/projects");
  await expect(page.locator(".storage-recovery")).toContainText("The saved data format is unreadable");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download backup" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("packasense-projects-backup.json");
  expect(await page.evaluate(() => localStorage.getItem("packasense:projects"))).toBe(malformed);
});

test("the case can be completed with a keyboard on a phone with reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Try the carton case/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".case-panel h3")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /Continue/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Try a change" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("24 mm")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByLabel("32 mm")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Back" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /Continue/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Compare the trade-off" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Back" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /Continue/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Decide what to test" })).toBeFocused();
  const bottleRemoval = page.locator(".case-check summary").nth(0);
  const transitRestraint = page.locator(".case-check summary").nth(1);
  await page.keyboard.press("Tab");
  await expect(bottleRemoval).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Compare how long removal takes/)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(transitRestraint).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Establish whether the changed divider/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Save as a project" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/carton-case-[^/]+\/overview/);
});

test("keeps the illustrative findings label separate on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Try the carton case/ }).click();
  await page.locator(".case-workspace").waitFor();
  await page.getByRole("button", { name: /Compare the trade-off/ }).click();
  const summary = page.locator(".case-check summary");
  await expect(summary).toBeVisible();
  const separation = await summary.evaluate((element) => {
    const label = element.querySelector("span:first-child")!.getBoundingClientRect();
    const status = element.querySelector("span:last-child")!.getBoundingClientRect();
    return status.left - label.right;
  });
  expect(separation).toBeGreaterThanOrEqual(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const footerLayout = await page.locator(".showcase-footer").evaluate((footer) => {
    const label = footer.querySelector("span")!.getBoundingClientRect();
    const link = footer.querySelector("a")!.getBoundingClientRect();
    return { labelBottom: label.bottom, linkTop: link.top };
  });
  expect(footerLayout.linkTop).toBeGreaterThanOrEqual(footerLayout.labelBottom);
});

test("phone controls meet touch sizing and showcase copy meets text contrast", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Try the carton case/ }).click();

  const checkTouchTargets = async (selector: string) => {
    const heights = await page.locator(selector).evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(0);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  };
  await checkTouchTargets(".case-steps button, .case-navigation button");
  await page.getByRole("button", { name: /Try a change/ }).click();
  await checkTouchTargets(".case-options label, .case-navigation button");
  await page.getByRole("button", { name: /Compare the trade-off/ }).click();
  await checkTouchTargets(".case-switch button, .case-check summary, .case-navigation button");

  const ratios = await page.evaluate(() => {
    const parse = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const luminance = (color: number[]) => {
      const channels = color.map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    const samples = Array.from(document.querySelectorAll(
      ".showcase-time, .showcase-kicker, .case-heading > p, .case-steps button:not([aria-current='step']), .case-steps button:not([aria-current='step']) span, .case-note, .showcase-footer > span, .case-check summary span:last-child",
    ));
    return samples.map((element) => {
      const foreground = parse(getComputedStyle(element).color);
      let ancestor: Element | null = element;
      let background = [255, 255, 255];
      while (ancestor) {
        const style = getComputedStyle(ancestor);
        const values = style.backgroundColor.match(/[\d.]+/g)?.map(Number);
        if (values && (values.length < 4 || values[3] >= 0.99)) {
          background = values.slice(0, 3);
          break;
        }
        ancestor = ancestor.parentElement;
      }
      const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (values[0] + 0.05) / (values[1] + 0.05);
    });
  });
  expect(ratios.length).toBeGreaterThan(0);
  expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
