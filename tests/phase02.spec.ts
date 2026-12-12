import { expect, test } from "@playwright/test";

test("creates an unpackaged product project with guided requirements and a draft evidence record", async ({ page }) => {
  await page.goto("/projects/new");
  await expect(page.getByRole("heading", { name: "Start a Packaging Project" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Create I have a product/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Project name" }).fill("Unpackaged bottle brief");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByRole("textbox", { name: "Product name" }).fill("500 mL glass bottle");
  await page.getByRole("textbox", { name: "Product material" }).fill("Amber glass");
  await page.getByRole("button", { name: "Bottle", exact: true }).click();
  await expect(page.getByRole("button", { name: "Product", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("navigation", { name: "Project setup stages" }).getByRole("button", { name: /Understand/ }).click();
  await expect(page.getByText("Suggested investigations")).toBeVisible();
  await expect(page.getByText("Drop impact", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Accept", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Accept", exact: true })).toHaveCount(4);

  await page.getByRole("navigation", { name: "Project setup stages" }).getByRole("button", { name: /Objectives/ }).click();
  await page.getByRole("button", { name: /Reduce material consumption/ }).click();
  await page.getByRole("spinbutton", { name: "Simulation budget" }).fill("500");
  await page.getByRole("spinbutton", { name: "Physical testing budget" }).fill("1200");
  await page.getByRole("navigation", { name: "Project setup stages" }).getByRole("button", { name: /Review/ }).click();
  await expect(page.getByText("No existing packaging assembly is included.")).toBeVisible();
  await expect(page.getByText("Readiness measures information completeness.")).toBeVisible();
  await page.getByRole("button", { name: "Create project", exact: true }).click();

  await expect(page).toHaveURL(/\/projects\/[^/]+\/structure$/);
  await expect(page.locator(".workspace-crumb")).toContainText("Unpackaged bottle brief");
  const projectId = new URL(page.url()).pathname.split("/")[2];
  const project = await page.evaluate((id) => {
    const raw = localStorage.getItem("packasense:projects");
    if (!raw) return null;
    const persisted = JSON.parse(raw);
    return persisted.state.projects.find((entry: { id: string }) => entry.id === id) ?? null;
  }, projectId);
  expect(project).toMatchObject({ status: "draft", mode: "create" });
  expect(project.products).toHaveLength(1);
  expect(project.products[0].id).toMatch(new RegExp("^" + projectId + ":product:"));
  expect(project.components).toHaveLength(0);
  expect(project.requirements.some((item: { name: string; status: string; priority: string }) => item.name === "Drop impact" && item.status === "planned" && item.priority === "mandatory")).toBe(true);
  expect(project.objectives.some((item: { kind: string }) => item.kind === "reduce-material")).toBe(true);
  expect(project.risks).toHaveLength(0);
  expect(project.simulations).toHaveLength(0);
  expect(project.validation).toHaveLength(0);
  expect(project.revisions[0].label).toBe("v1.0");
  expect(project.evidenceGaps.some((item: { name: string }) => item.name === "Physical validation")).toBe(true);

  await page.goto("/projects");
  await expect(page.getByRole("link", { name: "Unpackaged bottle brief", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Unpackaged bottle brief", exact: true })).toBeVisible();
});

test("loads and edits all three engineering presets with correct readiness language", async ({ page }) => {
  await page.goto("/projects/new?preset=glass-improve");
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Improve glass beverage packaging");
  await expect(page.getByText("4 components · selected IDs remain project-scoped")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open assembly", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Component view", exact: true }).click();
  await expect(page.getByRole("button", { name: "Component view", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/projects/new?preset=laptop-create");
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Create laptop packaging");
  await expect(page.getByRole("textbox", { name: "Product name" })).toHaveValue("14-inch laptop");
  await expect(page.getByText("No existing packaging assembly is included.")).toHaveCount(0);
  await expect(page.getByText("No existing package is assumed.")).toBeVisible();

  await page.goto("/projects/new?preset=date-palm-discover");
  await expect(page.getByRole("textbox", { name: "Material name" })).toHaveValue("Date-palm agricultural fiber");
  await expect(page.getByText("EXPERIMENTAL SAMPLE · NOT CHARACTERIZED")).toBeVisible();
  await expect(page.getByText("Potential applications · unvalidated concepts")).toBeVisible();
  await page.getByRole("navigation", { name: "Project setup stages" }).getByRole("button", { name: /Review/ }).click();
  await expect(page.getByText("Physical characterization required").first()).toBeVisible();
  await expect(page.getByText(/no application is treated as validated/i)).toBeVisible();
});

test("saves and restores a partially completed brief across reload", async ({ page }) => {
  await page.goto("/projects/new?preset=laptop-create");
  await page.getByRole("navigation", { name: "Project setup stages" }).getByRole("button", { name: /Journey/ }).click();
  await page.locator(".journey-stage").first().getByRole("textbox", { name: "Duration" }).fill("3 days");
  await page.getByRole("button", { name: "Save Draft" }).click();
  await expect(page).toHaveURL(/\/projects\/new\?draft=/);
  await expect(page.getByText("Draft saved locally.")).toBeVisible();
  await page.reload();
  await expect(page.locator(".journey-stage").first().getByRole("textbox", { name: "Duration" })).toHaveValue("3 days");
  await page.getByRole("navigation", { name: "Project setup stages" }).getByRole("button", { name: "Define" }).click();
  await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Create laptop packaging");
  await expect(page.getByRole("button", { name: "Save Draft" })).toBeVisible();
});

test("keeps the creation workspace usable across desktop, tablet, and phone widths", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 820, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/projects/new?preset=glass-improve");
    await expect(page.getByRole("heading", { name: "Start a Packaging Project" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Persistent physical product preview" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (size.width === 1920 || size.width === 1440) {
      await page.screenshot({ path: `test-results/packasense-new-project-${size.width}x${size.height}.png`, fullPage: false });
    }
  }
  expect(errors).toEqual([]);
});

test("plays the PackaSense product pitch on the video route", async ({ page }) => {
  await page.goto("/video");
  await expect(page.getByRole("heading", { name: "Video", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Video" })).toHaveAttribute("aria-current", "page");
  const player = page.getByRole("region", { name: "PackaSense product pitch" }).locator("video");
  await expect(player).toHaveAccessibleName("PackaSense product pitch");
  await expect(player).toHaveAttribute("controls", "");
  await expect(player.locator("source")).toHaveAttribute("src", "/videos/PackaSense_2_Minute_Pitch.mp4");
  await expect.poll(() => player.evaluate((element) => (element as HTMLVideoElement).readyState)).toBeGreaterThan(0);
  expect(await player.evaluate((element: HTMLVideoElement) => ({
    duration: element.duration,
    width: element.videoWidth,
    height: element.videoHeight,
  }))).toEqual({ duration: 118, width: 1920, height: 1080 });
  await player.evaluate(async (element: HTMLVideoElement) => {
    element.muted = true;
    element.currentTime = 80;
    await element.play();
  });
  await expect.poll(() => player.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(80);
  await page.setViewportSize({ width: 390, height: 844 });
  const playerBox = await player.boundingBox();
  expect(playerBox!.width / playerBox!.height).toBeCloseTo(16 / 9);
});
