import { expect, test, type Page } from "@playwright/test";

const seed = {
  id: "glass-transport",
  name: "Six-bottle transit carton",
};

async function openFreshProjects(page: Page) {
  await page.goto("/projects");
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible();
  await expect(page.locator(".project-card")).toHaveCount(5);
}

test.beforeEach(async ({ page }) => {
  await openFreshProjects(page);
});

test("combines project search and status filters while keeping collection counts", async ({ page }) => {
  await page.getByRole("tab", { name: /In Review/ }).click();
  await page.getByRole("searchbox", { name: /Search projects/ }).fill("fresh produce");
  await expect(page.locator(".card-title-link")).toHaveCount(1);
  await expect(page.locator(".card-title-link")).toContainText("Fresh produce punnet");
  await page.getByRole("button", { name: "Clear project search" }).click();
  await expect(page.locator(".project-card")).toHaveCount(2);
  await expect(page.getByRole("tab", { name: /In Review/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: /^All Projects/ }).click();
  await page.getByRole("searchbox", { name: /Search projects/ }).fill("corrugated amber");
  const names = await page.locator(".card-title-link").allTextContents();
  expect(names).toContain(seed.name);
});

test("supports all five sort options and grid and list views", async ({ page }) => {
  const sort = page.getByRole("combobox", { name: "Sort projects" });
  await sort.selectOption("name-asc");
  const sorted = await page.locator(".card-title-link").allTextContents();
  expect(sorted).toEqual([...sorted].sort((first, second) => first.localeCompare(second)));
  await sort.selectOption("oldest");
  const oldestFirst = await page.locator(".card-title-link").allTextContents();
  expect(oldestFirst[0]).toContain("Fresh produce");
  await sort.selectOption("status");
  await sort.selectOption("name-desc");
  await page.getByRole("button", { name: "List view" }).click();
  await expect(page.getByRole("region", { name: "Projects list" })).toBeVisible();
  await expect(page.locator(".list-project-title", { hasText: "Six-bottle transit carton" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Grid view" }).click();
  await expect(page.locator(".project-card")).toHaveCount(5);
});

test("creates a project from a template with an independent versioned draft", async ({ page }) => {
  await page.getByRole("link", { name: "Templates" }).first().click();
  await expect(page.getByRole("heading", { name: "Templates", exact: true })).toBeVisible();
  await expect(page.locator(".template-browser-card")).toHaveCount(6);
  await page.getByRole("link", { name: /Use template/ }).first().click();
  await expect(page.getByRole("textbox", { name: /Project name/ })).toHaveValue(/Six-bottle transit carton/);
  await page.getByRole("textbox", { name: /Project name/ }).fill("Playwright cartoned glass");
  await page.getByRole("button", { name: /Create project/ }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/structure$/);
  await expect(page.locator('.status-chip[data-status="draft"]').first()).toBeVisible();
  await expect(page.locator(".workspace-crumb")).toContainText("Playwright cartoned glass");
  await page.reload();
  await expect(page.locator(".workspace-crumb")).toContainText("Playwright cartoned glass");
});

test("validates complete imports and creates a draft only after submission", async ({ page }) => {
  await page.getByRole("link", { name: "New project" }).click();
  await expect(page.getByRole("heading", { name: "Start a Packaging Project" })).toBeVisible();
  await page.getByRole("button", { name: /Import brief/ }).click();
  const upload = page.getByLabel("Choose a version 1 PackaSense JSON file");

  await upload.setInputFiles({
    name: "invalid-packasense.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      version: 2,
      project: { name: "", product: "", category: "", classification: "", description: "", tags: [] },
    })),
  });
  await expect(page.getByRole("alert")).toContainText("version 1");
  await expect(page.getByRole("dialog", { name: "Import project brief" })).toBeVisible();

  await upload.setInputFiles({
    name: "project-v1.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      project: {
        name: "Verified data import",
        product: "Glass set",
        category: "Beverage",
        classification: "Secondary packaging",
        description: "Imported and reviewed project setup.",
        tags: ["glass", "corrugated"],
      },
    })),
  });
  await expect(page.getByRole("textbox", { name: /Project name/ })).toHaveValue("Verified data import");
  await expect(page.getByRole("dialog", { name: "Import project brief" })).toHaveCount(0);
  await page.getByRole("button", { name: /Create project/ }).click();
  await expect(page.locator(".workspace-crumb")).toContainText("Verified data import");
  await expect(page.getByRole("combobox", { name: "Select revision" })).toContainText("v1.0");
});

test("renames, duplicates, archives, restores, deletes, and persists project operations", async ({ page }) => {
  await page.getByRole("button", { name: /Actions for Six-bottle transit carton/ }).click();
  page.once("dialog", (dialog) => dialog.accept("Renamed glass transit pack"));
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await expect(page.getByText("Renamed glass transit pack", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Actions for Renamed glass transit pack", exact: true }).click();
  await page.getByRole("menuitem", { name: "Make a copy" }).click();
  await expect(page.locator(".workspace-crumb")).toContainText("Renamed glass transit pack copy");
  await page.reload();
  await expect(page.locator(".workspace-crumb")).toContainText("Renamed glass transit pack copy");

  await page.goto("/projects");
  await page.getByRole("button", { name: "Actions for Renamed glass transit pack", exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("menuitem", { name: "Archive" }).click();
  await page.getByRole("tab", { name: /^Archive/ }).click();
  await expect(page.getByRole("heading", { name: "Six-bottle transit carton" })).toHaveCount(0);
  await expect(page.locator(".gallery-list, .project-card")).toBeVisible();
  const archived = page.getByRole("button", { name: /Actions for Renamed glass transit pack/ });
  await archived.click();
  await page.getByRole("menuitem", { name: "Restore" }).click();
  await page.getByRole("tab", { name: /^All Projects/ }).click();
  await expect(page.getByRole("link", { name: "Renamed glass transit pack", exact: true })).toBeVisible();

  await page.getByRole("button", { name: /Actions for Renamed glass transit pack copy/ }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("menuitem", { name: "Delete permanently" }).click();
  await page.reload();
  await expect(page.getByText("Renamed glass transit pack copy", { exact: false })).toHaveCount(0);
});

test("creates and selects project revisions and navigates all eleven workspaces", async ({ page }) => {
  await page.goto("/projects/" + seed.id + "/overview");
  await expect(page.locator(".workspace-crumb")).toContainText(seed.name);
  await page.getByRole("button", { name: /New revision/ }).click();
  await page.getByRole("menuitem", { name: /Create revision/ }).click();
  await expect(page.getByRole("combobox", { name: "Select revision" })).toContainText("v1.2");
  await page.getByRole("combobox", { name: "Select revision" }).selectOption({ label: "v1.0" });
  await expect(page.getByText("Revision v1.0")).toBeVisible();

  const workspaceIds = ["overview", "structure", "materials", "requirements", "lifecycle", "risk-analysis", "simulation", "sensors", "experience", "alternatives", "validation"];
  for (const id of workspaceIds) {
    await page.goto("/projects/" + seed.id + "/" + id);
    const expected = id.replaceAll("-", " ");
    await expect(page.locator("h1.page-title")).toBeVisible();
    await expect(page.locator("h1.page-title")).toContainText(new RegExp(expected, "i"));
    await expect(page.locator(".project-crumb-name")).toContainText("Six-bottle transit carton");
    await expect(page.getByText("Revision v", { exact: false }).first()).toBeVisible();
  }

  await page.goto("/projects/" + seed.id + "/materials");
  await page.getByRole("combobox", { name: "Switch project" }).selectOption("device-protect");
  await expect(page).toHaveURL(/\/projects\/device-protect\/materials$/);
  await expect(page.locator("h1.page-title")).toHaveText("Materials");

  await page.goto("/projects/new");
  await page.getByRole("textbox", { name: /Project name/ }).fill("Route validation draft");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByRole("textbox", { name: "Product name" }).fill("Route validation product");
  await page.getByRole("button", { name: /Create project/ }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/structure$/);
  const created = new URL(page.url()).pathname.split("/")[2];
  expect(created).toMatch(/^route-validation-draft-/);
  for (const id of workspaceIds) {
    await page.goto("/projects/" + created + "/" + id);
    await expect(page.locator("h1.page-title")).toBeVisible();
    await expect(page.locator(".project-crumb-name")).toContainText("Route validation draft");
  }
});

test("inspects desktop, laptop, tablet, and phone views and reduced motion", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "See what a packaging change affects before you approve it." })).toBeVisible();
  await page.goto("/projects");
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe("none");

  await page.getByRole("button", { name: "Search projects" }).click();
  await expect(page.getByRole("dialog", { name: "Search PackaSense" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: /Actions for Six-bottle transit carton/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect.poll(() => page.locator(".project-grid").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length)).toBe(3);
  await page.screenshot({ path: "test-results/packasense-1920x1080.png", fullPage: false });

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(() => page.locator(".project-grid").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length)).toBe(3);
  await page.screenshot({ path: "test-results/packasense-1440x900.png", fullPage: false });

  for (const size of [{ width: 1280, height: 800 }, { width: 820, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 800 }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(120);
    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflows, "horizontal overflow at " + size.width + "px").toBe(false);
    await expect(page.locator("#main-content")).toBeVisible();
    if (size.width >= 390) {
      await page.screenshot({ path: "test-results/packasense-" + size.width + "x" + size.height + ".png", fullPage: false });
    }
  }

  await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).last()).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).last().click();
  await expect(page).toHaveURL("/settings");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projects");
  const duration = await page.locator(".project-card").first().evaluate((node) => getComputedStyle(node).transitionDuration);
  expect(duration.split(",")[0]?.trim()).toMatch(/0\.01ms|0s|1e-05s/);
  expect(browserErrors).toEqual([]);
});
