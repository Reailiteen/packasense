import { expect, test, type Page } from "@playwright/test";
import { compareTwinSnapshots, ensureTwinProjectData, resolveTwinSnapshot } from "../src/lib/digital-twin";
import { seededProjects } from "../src/lib/seed";

async function imageDifference(page: Page, left: Buffer, right: Buffer, region?: { x: number; y: number; width: number; height: number }) {
  return page.evaluate(async ({ a, b, crop }) => {
    const load = async (data: string) => { const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); return image; };
    const [one, two] = await Promise.all([load(a), load(b)]);
    const x = crop ? Math.floor(one.width * crop.x) : 0; const y = crop ? Math.floor(one.height * crop.y) : 0;
    const width = crop ? Math.floor(one.width * crop.width) : one.width; const height = crop ? Math.floor(one.height * crop.height) : one.height;
    const surface = document.createElement("canvas"); surface.width = width; surface.height = height;
    const context = surface.getContext("2d")!;
    context.drawImage(one, -x, -y); const pixels = context.getImageData(0, 0, width, height).data;
    context.clearRect(0, 0, width, height); context.drawImage(two, -x, -y); const other = context.getImageData(0, 0, width, height).data;
    let total = 0; for (let index = 0; index < pixels.length; index += 4) for (let channel = 0; channel < 3; channel++) total += Math.abs(pixels[index + channel] - other[index + channel]);
    return total / (width * height * 3);
  }, { a: left.toString("base64"), b: right.toString("base64"), crop: region ?? null });
}

test("compares geometry, materials, additions and removals by component ID", () => {
  const project = seededProjects.find((item) => item.id === "glass-transport")!;
  const original = resolveTwinSnapshot(project);
  const candidate = structuredClone(original);
  const bottle = candidate.components.find((item) => item.geometry.kind === "bottle")!;
  if (bottle.geometry.kind !== "bottle") throw new Error("Bottle not found");
  bottle.geometry.diameterMm += 5;
  bottle.material.color = "#abcdef";
  const removed = candidate.components.pop()!;
  candidate.components.push({ ...structuredClone(bottle), id: "new-component", name: "New bottle" });
  const changes = compareTwinSnapshots(original, candidate);
  expect(changes).toEqual(expect.arrayContaining([
    expect.objectContaining({ componentId: bottle.id, field: "geometry.diameterMm" }),
    expect.objectContaining({ componentId: bottle.id, field: "material.color" }),
    expect.objectContaining({ componentId: removed.id, kind: "removed" }),
    expect.objectContaining({ componentId: "new-component", kind: "added" }),
  ]));
});

test("renders a bottle with its own geometry and material when it differs from its neighbors", async ({ page }) => {
  const project = ensureTwinProjectData(structuredClone(seededProjects.find((item) => item.id === "glass-transport")!));
  const [originalRevision, candidateRevision] = project.revisions;
  const candidate = structuredClone(resolveTwinSnapshot(project, originalRevision.id));
  candidate.revisionId = candidateRevision.id;
  candidate.basedOnRevisionId = originalRevision.id;
  const bottles = candidate.components.filter((item) => item.geometry.kind === "bottle");
  expect(bottles).toHaveLength(6);
  const variant = bottles[1];
  if (variant.geometry.kind !== "bottle") throw new Error("Bottle not found");
  variant.geometry.diameterMm += 35;
  variant.material.color = "#48b7d2";
  project.digitalTwin!.snapshots[candidateRevision.id] = candidate;

  await page.addInitScript((savedProject) => {
    localStorage.setItem("packasense:projects", JSON.stringify({
      version: 3,
      state: {
        projects: [savedProject],
        activity: [],
        creationDrafts: [],
        preferences: { revisionSelections: { [savedProject.id]: savedProject.revisions.at(-1)!.id } },
      },
    }));
  }, project);
  await page.goto("/projects/glass-transport/alternatives");
  const canvases = page.locator(".comparison-canvas canvas");
  await expect(canvases).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Amber bottle 02 · Diameter 66 mm → 101 mm" })).toBeVisible();
  await page.waitForTimeout(1000);
  const original = await canvases.nth(0).screenshot();
  const changed = await canvases.nth(1).screenshot();
  expect(await imageDifference(page, original, changed, { x: 0.43, y: 0.27, width: 0.18, height: 0.34 })).toBeGreaterThan(2);
});

test("compares saved revisions and remains usable after an invalid link", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/projects/glass-transport/alternatives?revision=outside&base=outside&component=outside");
  await expect(page.getByRole("heading", { name: "Compare saved revisions" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Original" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Candidate" })).toBeVisible();
  await expect(page.locator(".comparison-canvas canvas")).toHaveCount(2);
  const canvas = page.locator(".comparison-canvas canvas").first();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down(); await page.mouse.move(box!.x + box!.width / 2 + 50, box!.y + box!.height / 2 + 20, { steps: 5 }); await page.mouse.up();
  await expect(page.getByRole("heading", { name: "Design changes" })).toBeVisible();
  await page.getByRole("combobox", { name: "Original" }).selectOption({ label: "v1.1" });
  await expect(page.getByRole("combobox", { name: "Candidate" })).toHaveValue("glass-transport:revision:v1-0");
  expect(errors).toEqual([]);
});

test("keeps the desktop project inspector readable instead of clipping it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/projects/glass-transport/alternatives");
  const inspector = page.locator(".engineering-sidepane").last();
  await expect(inspector).toBeVisible();
  await expect.poll(async () => (await inspector.boundingBox())?.width ?? 0).toBeGreaterThan(200);
  const reviewLink = inspector.getByRole("link", { name: "Review project overview" });
  await expect(reviewLink).toBeVisible();
  const panelBox = (await inspector.boundingBox())!;
  const linkBox = (await reviewLink.boundingBox())!;
  expect(linkBox.x + linkBox.width).toBeLessThanOrEqual(panelBox.x + panelBox.width);
});

test("offers one switchable comparison view on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects/glass-transport/alternatives");
  await expect(page.getByRole("group", { name: "Comparison view" })).toBeVisible();
  await expect(page.locator(".comparison-canvas canvas")).toHaveCount(1);
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect(page.locator(".comparison-view-title strong")).toContainText("Original");
});

test("comparison remains usable without WebGL", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/projects/glass-transport/alternatives");
  await expect(page.getByText(/3D comparison needs WebGL 2/)).toHaveCount(2);
  await expect(page.locator(".comparison-canvas canvas")).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Original" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Design changes" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the active project sidebar does not clip its heading on a short desktop viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/projects/glass-transport/overview");
  const projectSection = page.locator(".rail-project");
  await expect(projectSection).toBeVisible();
  const dimensions = await projectSection.evaluate((element) => ({
    client: element.clientHeight,
    content: element.scrollHeight,
  }));
  expect(dimensions.client).toBeGreaterThanOrEqual(dimensions.content);
  await expect(page.getByText("Current project", { exact: true })).toBeVisible();
  await expect(page.getByText("Design workspaces", { exact: true })).toBeVisible();
});

test("keeps the camera aligned when switching revisions on a phone", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects/glass-transport/alternatives");
  const canvas = page.locator(".comparison-canvas canvas");
  await expect(canvas).toBeVisible();
  const before = await canvas.screenshot();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 45, box.y + box.height / 2 + 20, { steps: 5 });
  await page.mouse.up();
  let rotated = await canvas.screenshot();
  await expect.poll(async () => { rotated = await canvas.screenshot(); return imageDifference(page, before, rotated); }).toBeGreaterThan(2);
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect(page.locator(".comparison-view-title strong")).toContainText("Original");
  await expect.poll(async () => imageDifference(page, rotated, await canvas.screenshot()), { timeout: 15_000 }).toBeLessThan(2);
});

test("desktop views stay aligned while orbiting and zooming", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("/projects/glass-transport/alternatives");
  const canvases = page.locator(".comparison-canvas canvas");
  await expect(canvases).toHaveCount(2);
  const first = canvases.nth(0); const second = canvases.nth(1);
  const before = await first.screenshot();
  const box = (await first.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 20, { steps: 5 }); await page.mouse.up();
  await expect.poll(async () => imageDifference(page, before, await first.screenshot())).toBeGreaterThan(2);
  await expect.poll(async () => imageDifference(page, await first.screenshot(), await second.screenshot()), { timeout: 15_000 }).toBeLessThan(2);
  const beforeZoom = await first.screenshot();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -250);
  await expect.poll(async () => imageDifference(page, beforeZoom, await first.screenshot())).toBeGreaterThan(1);
  await expect.poll(async () => imageDifference(page, await first.screenshot(), await second.screenshot()), { timeout: 15_000 }).toBeLessThan(2);
});
