import { expect, test, type Page } from "@playwright/test";

async function selectTreeComponent(page: Page, name: string) {
  await page.locator(".anatomy-tree-select").filter({ hasText: name }).click();
}

test("renders a WebGL twin and raycasts viewport clicks into component selection", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects/glass-transport/anatomy");
  await expect(page.getByRole("heading", { name: "Anatomy", exact: true })).toBeVisible();
  const canvas = page.locator(".anatomy-canvas-wrap canvas");
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((element) => {
    const node = element as HTMLCanvasElement;
    return node.width > 0 && !!node.getContext("webgl2");
  })).toBe(true);
  await expect(page.locator(".anatomy-tree-name", { hasText: "Amber bottle 01" })).toBeVisible();

  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  const points = [
    [0.5, 0.5], [0.42, 0.48], [0.58, 0.48], [0.5, 0.37], [0.5, 0.62],
    [0.37, 0.5], [0.63, 0.5], [0.42, 0.62], [0.58, 0.62],
  ];
  for (const [x, y] of points) {
    await page.mouse.click(bounds!.x + bounds!.width * x, bounds!.y + bounds!.height * y);
    if (await page.locator(".anatomy-selected-title").count()) break;
  }
  await expect(page.locator(".anatomy-selected-title")).toBeVisible();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await page.screenshot({ path: "test-results/phase03-anatomy-desktop.png", fullPage: false });
  expect(errors).toEqual([]);
});

test("keeps view visibility separate and saves geometry and materials to a forked revision", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects/glass-transport/anatomy");
  await expect(page.getByRole("button", { name: "Create draft" })).toBeVisible();
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeDisabled();
  await expect.poll(() => page.getByRole("combobox", { name: "Select revision" }).evaluate((element) => (element as HTMLSelectElement).selectedOptions[0]?.textContent)).toBe("v1.2");
  await selectTreeComponent(page, "Amber bottle 01");

  const neckDiameter = page.getByRole("spinbutton", { name: "Neck diameter" });
  await neckDiameter.fill("80");
  await expect(neckDiameter).toHaveValue("28");
  const diameter = page.getByRole("spinbutton", { name: "Diameter", exact: true });
  await diameter.fill("70");
  await expect(diameter).toHaveValue("70");
  await page.getByRole("tab", { name: "material", exact: true }).click();
  await page.getByRole("combobox", { name: "Assigned material" }).selectOption({ label: "Industrial polymer" });
  await expect(page.getByRole("button", { name: "Save draft" })).toBeEnabled();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

  const savedDraft = await page.evaluate(() => {
    const raw = localStorage.getItem("packasense:projects");
    if (!raw) return null;
    const persisted = JSON.parse(raw);
    const project = persisted.state.projects.find((item: { id: string }) => item.id === "glass-transport");
    if (!project) return null;
    const snapshots = Object.values(project.digitalTwin.snapshots) as { revisionKind: string; components: { id: string; name: string; geometry: { diameterMm?: number }; material: { name: string }; evidenceStatus: string }[]; findings: { componentIds: string[]; status: string }[]; history: unknown[] }[];
    const draft = snapshots.find((item) => item.revisionKind === "draft");
    const bottle = draft?.components.find((item) => item.name === "Amber bottle 01");
    return draft && bottle ? { bottle, staleFinding: draft.findings.some((finding) => finding.componentIds.includes(bottle.id) && finding.status === "requires-reassessment"), history: draft.history.length } : null;
  });
  expect(savedDraft?.bottle?.geometry.diameterMm).toBe(70);
  expect(savedDraft?.bottle?.material.name).toBe("Industrial polymer");
  expect(savedDraft?.bottle?.evidenceStatus).toBe("requires-reassessment");
  expect(savedDraft?.staleFinding).toBe(true);
  expect(savedDraft?.history).toBeGreaterThan(0);

  await page.goto("/projects/glass-transport/structure");
  await expect(page.locator(".data-table")).toContainText("Amber bottle 01");
  const openAnatomy = page.getByRole("link", { name: "Open in Anatomy" });
  await expect(openAnatomy).toHaveAttribute("href", "/projects/glass-transport/anatomy");
  await openAnatomy.click();
  await expect(page).toHaveURL(/\/projects\/glass-transport\/anatomy$/);
  await page.goto("/projects/glass-transport/materials");
  await expect(page.locator(".data-table")).toContainText("Industrial polymer");
  await expect(page.locator(".data-table")).toContainText("Amber bottle 01");

  await page.goto("/projects/glass-transport/anatomy");
  await page.getByRole("combobox", { name: "Select revision" }).selectOption({ label: "v1.1" });
  await selectTreeComponent(page, "Amber bottle 01");
  await expect(page.getByRole("spinbutton", { name: "Diameter", exact: true })).toHaveValue("66");
  await expect(page.getByRole("spinbutton", { name: "Diameter", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Hide Outer transit carton" }).click();

  const viewAndBaseline = await page.evaluate(() => {
    const projectState = localStorage.getItem("packasense:projects");
    const viewState = localStorage.getItem("packasense:anatomy-view:glass-transport");
    if (!projectState || !viewState) return null;
    const persisted = JSON.parse(projectState);
    const project = persisted.state.projects.find((item: { id: string }) => item.id === "glass-transport");
    const snapshots = Object.values(project.digitalTwin.snapshots) as { revisionKind: string; components: { name: string; visible: boolean }[] }[];
    const baseline = snapshots.find((item) => item.revisionKind === "baseline" && item.components.some((component) => component.name === "Outer transit carton"));
    const view = JSON.parse(viewState);
    const carton = baseline?.components.find((item) => item.name === "Outer transit carton");
    return { sourceVisible: carton?.visible, viewHidden: view.visibilityOverrides["glass-transport:component:outer-carton"] === false };
  });
  expect(viewAndBaseline).toEqual({ sourceVisible: true, viewHidden: true });
});

test("updates the divider cutout geometry and records an undoable reassessment", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects/glass-transport/anatomy");
  await page.getByRole("button", { name: "Create draft" }).click();
  await selectTreeComponent(page, "3 × 2 bottle divider");

  const cutout = page.getByRole("spinbutton", { name: "Finger cutout" });
  await cutout.fill("24");
  await expect(cutout).toHaveValue("24");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(cutout).toHaveValue("0");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(cutout).toHaveValue("24");

  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  const result = await page.evaluate(() => {
    const raw = localStorage.getItem("packasense:projects");
    if (!raw) return null;
    const persisted = JSON.parse(raw);
    const project = persisted.state.projects.find((item: { id: string }) => item.id === "glass-transport");
    const snapshots = Object.values(project.digitalTwin.snapshots) as { revisionKind: string; components: { id: string; name: string; geometry: { fingerCutoutMm?: number } }[]; findings: { componentIds: string[]; status: string }[]; history: unknown[] }[];
    const draft = snapshots.find((item) => item.revisionKind === "draft");
    const baseline = snapshots.find((item) => item.revisionKind === "baseline");
    const divider = draft?.components.find((item) => item.name === "3 × 2 bottle divider");
    const baselineDivider = baseline?.components.find((item) => item.name === "3 × 2 bottle divider");
    return {
      cutout: divider?.geometry.fingerCutoutMm,
      baselineCutout: baselineDivider?.geometry.fingerCutoutMm,
      staleFinding: draft?.findings.some((finding) => finding.componentIds.includes(divider?.id ?? "") && finding.status === "requires-reassessment"),
      history: draft?.history.length,
    };
  });
  expect(result?.cutout).toBe(24);
  expect(result?.baselineCutout).toBe(0);
  expect(result?.staleFinding).toBe(true);
  expect(result?.history).toBeGreaterThan(0);
});

test("keeps proposed sensor placement data aligned with editable transforms", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects/glass-transport/anatomy");
  await page.getByRole("button", { name: "Create draft" }).click();
  await selectTreeComponent(page, "S-01 · Motion module");
  await page.getByRole("spinbutton", { name: "Position X" }).fill("130");
  await expect(page.getByRole("spinbutton", { name: "Position X" })).toHaveValue("130");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

  const position = await page.evaluate(() => {
    const raw = localStorage.getItem("packasense:projects");
    if (!raw) return null;
    const persisted = JSON.parse(raw);
    const project = persisted.state.projects.find((item: { id: string }) => item.id === "glass-transport");
    const snapshots = Object.values(project.digitalTwin.snapshots) as { revisionKind: string; components: { id: string; name: string; localTransform: { positionMm: number[] }; assembledTransform: { positionMm: number[] }; sensor?: { positionLocalMm: number[] } }[]; sensorPlacements: { id: string; positionLocalMm: number[] }[] }[];
    const snapshot = snapshots.find((item) => item.revisionKind === "draft");
    const sensor = snapshot?.components.find((item) => item.name === "S-01 · Motion module");
    const placement = snapshot?.sensorPlacements.find((item) => item.id === sensor?.id);
    return { local: sensor?.localTransform.positionMm[0], placement: placement?.positionLocalMm[0], world: sensor?.assembledTransform.positionMm[0], metadata: sensor?.sensor?.positionLocalMm[0] };
  });
  expect(position).toEqual({ local: 130, placement: 130, world: 130, metadata: 130 });
});

test("supports exploded, section, X-Ray and camera inspection without changing engineering state", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects/glass-transport/anatomy");
  const sourceSnapshot = await page.evaluate(() => {
    const raw = localStorage.getItem("packasense:projects");
    if (!raw) return null;
    const project = JSON.parse(raw).state.projects.find((item: { id: string }) => item.id === "glass-transport");
    return JSON.stringify(project.digitalTwin.snapshots);
  });

  await page.getByRole("tab", { name: "Exploded" }).click();
  const explosion = page.getByRole("slider", { name: /Explode/ });
  await explosion.focus();
  await page.keyboard.press("End");
  await expect(explosion).toHaveValue("100");
  await page.keyboard.press("Home");
  await expect(explosion).toHaveValue("0");

  await page.getByRole("tab", { name: "Section" }).click();
  await page.getByRole("button", { name: "Z", exact: true }).click();
  const cutPosition = page.getByRole("slider", { name: /Cut position/ });
  await cutPosition.focus();
  await page.keyboard.press("End");
  await expect(cutPosition).toHaveValue("160");
  await page.getByRole("button", { name: "Center cut" }).click();

  await page.getByRole("tab", { name: "X-Ray" }).click();
  const shellOpacity = page.getByRole("slider", { name: "Outer shell" });
  await shellOpacity.focus();
  await page.keyboard.press("Home");
  await expect(shellOpacity).toHaveValue("0.08");
  await page.getByRole("combobox", { name: "Camera view" }).selectOption("top");
  await expect(page.locator(".anatomy-canvas-wrap canvas")).toBeVisible();

  const afterSnapshot = await page.evaluate(() => {
    const raw = localStorage.getItem("packasense:projects");
    if (!raw) return null;
    const project = JSON.parse(raw).state.projects.find((item: { id: string }) => item.id === "glass-transport");
    return JSON.stringify(project.digitalTwin.snapshots);
  });
  expect(afterSnapshot).toBe(sourceSnapshot);
  expect(errors).toEqual([]);
});

test("supports analytical layer solo, measurement snaps, and the phone outliner", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects/glass-transport/anatomy");
  const layerPanel = page.getByRole("region", { name: "Analytical layers" });
  for (const layer of ["Structure", "Materials", "Physics", "Sensory", "Risk", "Circularity", "Economics", "Experience"]) {
    await expect(layerPanel.locator(".anatomy-layer-toggle", { has: page.getByText(layer, { exact: true }) })).toBeVisible();
  }
  await layerPanel.getByRole("button", { name: "Show only Risk layer" }).click();
  await expect(layerPanel.getByRole("button", { name: "Hide Risk layer" })).toHaveAttribute("aria-pressed", "true");
  await layerPanel.getByRole("button", { name: "Hide overlays" }).click();
  await expect(layerPanel.getByRole("button", { name: "Show Risk layer" })).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("checkbox", { name: "Measure" }).check();
  await page.getByRole("combobox", { name: "Measurement snap" }).selectOption("corner");
  await expect(page.getByRole("combobox", { name: "Measurement snap" })).toHaveValue("corner");
  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 820, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("heading", { name: "Anatomy", exact: true })).toBeVisible();
  }
  await page.screenshot({ path: "test-results/phase03-anatomy-phone.png", fullPage: false });
  await page.getByRole("button", { name: "Open component outliner" }).click();
  await expect(page.getByRole("dialog", { name: "Assembly components" })).toBeVisible();
  await expect(page.locator(".anatomy-mobile-drawer .anatomy-tree-name", { hasText: "Amber bottle 01" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("shows a representative laptop pack with accessory, molded corner supports, and proposed sensing", async ({ page }) => {
  await page.goto("/projects/device-protect/anatomy");
  await expect(page.getByRole("heading", { name: "Anatomy", exact: true })).toBeVisible();
  for (const name of ["Laptop transit carton", "Power adapter", "Molded-pulp end support · left", "Proposed motion sensor"]) {
    await expect(page.locator(".anatomy-tree-name", { hasText: name })).toBeVisible();
  }
  await selectTreeComponent(page, "Proposed motion sensor");
  await expect(page.locator(".anatomy-inspector").getByText(/no live hardware is connected/i)).toBeVisible();
});

test("adds a complete pallet transport starter with a 3 × 2 × 2 stack and transparent wrap", async ({ page }) => {
  await page.goto("/projects/device-protect/anatomy");
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("button", { name: "Pallet starter", exact: true }).click();
  await expect(page.locator(".anatomy-tree-name", { hasText: "Reusable wood pallet" })).toBeVisible();
  await expect(page.locator(".anatomy-tree-name", { hasText: "Stacked transit cartons · 3 × 2 × 2" })).toBeVisible();
  await expect(page.locator(".anatomy-tree-name", { hasText: "Stretch-wrap restraint" })).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();

  const starter = await page.evaluate(() => {
    const raw = localStorage.getItem("packasense:projects");
    if (!raw) return null;
    const persisted = JSON.parse(raw);
    const project = persisted.state.projects.find((item: { id: string }) => item.id === "device-protect");
    const snapshots = Object.values(project.digitalTwin.snapshots) as { revisionKind: string; components: { componentType: string; name: string; quantity: number; geometry: { kind: string; widthMm?: number; heightMm?: number; depthMm?: number; thicknessMm?: number }; material: { transparency: number } }[] }[];
    const draft = snapshots.find((item) => item.revisionKind === "draft" && item.components.some((component) => component.componentType === "stretch-wrap"));
    if (!draft) return null;
    const cartons = draft.components.find((item) => item.name.startsWith("Stacked transit cartons"));
    const wrap = draft.components.find((item) => item.name === "Stretch-wrap restraint");
    return { quantity: cartons?.quantity, wrap: wrap?.geometry, transparency: wrap?.material.transparency };
  });
  expect(starter).toEqual({ quantity: 12, wrap: { kind: "stretch-wrap", widthMm: 1200, heightMm: 300, depthMm: 1000, thicknessMm: 1 }, transparency: 0.68 });
});

test("seeds a date-palm specimen with clearly unvalidated corner and divider concepts", async ({ page }) => {
  await page.goto("/projects/new?preset=date-palm-discover");
  await page.getByRole("navigation", { name: "Project setup stages" }).getByRole("button", { name: /Review/ }).click();
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/structure$/);
  const projectId = new URL(page.url()).pathname.split("/")[2];
  await page.goto(`/projects/${projectId}/anatomy`);
  await expect(page.locator(".anatomy-tree-name", { hasText: "Date-palm agricultural fiber · representative sample" })).toBeVisible();
  await expect(page.locator(".anatomy-tree-name", { hasText: "Experimental corner-cushion concept" })).toBeVisible();
  await expect(page.locator(".anatomy-tree-name", { hasText: "Experimental fibre divider concept" })).toBeVisible();
  await selectTreeComponent(page, "Experimental corner-cushion concept");
  await expect(page.locator(".anatomy-inspector").getByText(/no protective performance is implied/i)).toBeVisible();
});
