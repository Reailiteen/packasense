import {
  defaultJourney, emptyProjectBudget, emptyProduct, entityId, emptyRecords, type Project, type ProjectActivity, type ProjectId, type Revision
} from "@/lib/project";
import { templates, type ProjectTemplate } from "@/lib/templates";

function createSeedProject(
  template: ProjectTemplate,
  key: string,
  status: Project["status"],
  day: number,
  enriched: boolean,
): Project {
  const id: ProjectId = key;
  const updatedAt = `2026-12-${String(day).padStart(2, "0")}T10:30:00.000Z`;
  const createdAt = `2026-11-${String(Math.max(1, day - 18)).padStart(2, "0")}T09:00:00.000Z`;
  const initialRevision: Revision = {
    id: entityId(id, "revision", "v1-0"),
    label: "v1.0",
    createdAt,
    note: "Initial design brief",
  };
  let revision: Revision = initialRevision;
  let revisions: [Revision, ...Revision[]] = [initialRevision];
  const records = emptyRecords();
  let productId = entityId(id, "product", "primary");
  if (enriched && template.id === "glass-transit") {
    const cartonId = entityId(id, "component", "outer-carton");
    const dividerId = entityId(id, "component", "divider-grid");
    const bottlesId = entityId(id, "component", "glass-bottle-set");
    const shieldId = entityId(id, "component", "paper-wrap");
    const topInsertId = entityId(id, "component", "top-pulp-insert");
    const bottomInsertId = entityId(id, "component", "bottom-pulp-insert");

    records.components = [
      { id: cartonId, name: "Outer transit carton", role: "container", source: "demonstration", status: "validated", note: "ECT-32 corrugated shipper" },
      { id: dividerId, name: "3 × 2 bottle divider", role: "insert", parentId: cartonId, source: "demonstration", status: "recorded", note: "Six linked cells with interlocking centre slots" },
      { id: topInsertId, name: "Molded pulp top insert", role: "insert", parentId: cartonId, source: "demonstration", status: "planned", note: "Illustrative upper restraint; dimensions and performance are not verified." },
      { id: bottomInsertId, name: "Molded pulp base insert", role: "insert", parentId: cartonId, source: "demonstration", status: "planned", note: "Illustrative lower support; dimensions and performance are not verified." },
      { id: bottlesId, name: "Amber glass bottles", role: "closure", source: "demonstration", status: "validated", note: "Six 500 ml bottles with brushed gold caps" },
      { id: shieldId, name: "Bottle shoulder wraps", role: "cushion", parentId: dividerId, source: "demonstration", status: "planned", note: "Optional kraft tissue wrap" },
    ];
    records.materialAssignments = [
      { id: entityId(id, "material", "outer-kraft"), name: "ECT-32 kraft corrugated board", componentId: cartonId, family: "Corrugated fibreboard", specification: "Recycled liner, single wall, 32 ECT", source: "demonstration", status: "recorded", note: "Tear strength suitable for parcel shipping." },
      { id: entityId(id, "material", "divider-kraft"), name: "B-flute interlocking divider", componentId: dividerId, family: "Corrugated fibreboard", specification: "Natural kraft, B-flute, six-cell grid", source: "demonstration", status: "recorded", note: "Each cell separates a single bottle." },
      { id: entityId(id, "material", "top-pulp"), name: "Recycled molded pulp", componentId: topInsertId, family: "Molded fibre", specification: "Illustrative upper insert; characterization required", source: "demonstration", status: "planned", note: "Demonstration concept only; no performance result supplied." },
      { id: entityId(id, "material", "bottom-pulp"), name: "Recycled molded pulp", componentId: bottomInsertId, family: "Molded fibre", specification: "Illustrative base insert; characterization required", source: "demonstration", status: "planned", note: "Demonstration concept only; no performance result supplied." },
    ];
    revision = {
      id: entityId(id, "revision", "v1-1"),
      label: "v1.1",
      createdAt: "2026-12-04T09:00:00.000Z",
      note: "Refined the centre slot and outer carton height.",
    };
    revisions = [initialRevision, revision];
    records.requirements = [
      { id: entityId(id, "requirement", "six-cells"), name: "Separate six bottles", componentId: dividerId, source: "demonstration", status: "validated", note: "One bottle in each of the six divider cells." },
      { id: entityId(id, "requirement", "recycle"), name: "Recycle through fibre stream", componentId: cartonId, source: "demonstration", status: "recorded", note: "Primary structural materials are uncoated fibreboard." },
      { id: entityId(id, "requirement", "shipping"), name: "Withstand parcel handling", componentId: cartonId, source: "demonstration", status: "planned", note: "Future validation in one metre drop conditions." },
    ];
    records.objectives = [
      { id: entityId(id, "objective", "protection"), name: "Protect fragile bottles", kind: "protection", source: "demonstration", status: "recorded", note: "Limit bottle-to-bottle contact during transit." },
      { id: entityId(id, "objective", "circularity"), name: "Prioritise recyclable fibre", kind: "recyclability", source: "demonstration", status: "recorded", note: "Use an accessible corrugated fibre stream." },
      { id: entityId(id, "objective", "presentation"), name: "Keep the pack easy to open", kind: "presentation", source: "demonstration", status: "planned", note: "Display all six bottles when the carton opens." },
    ];
    records.constraints = [
      { id: entityId(id, "constraint", "bottle-orientation"), name: "Keep bottles upright", componentId: dividerId, source: "demonstration", status: "recorded", note: "Do not change the bottle neck orientation in transit." },
    ];
    records.lifecycle = [
      { id: entityId(id, "lifecycle", "material-sourcing"), name: "Recycled kraft furnish", componentId: cartonId, stage: "sourcing", source: "demonstration", status: "recorded", note: "Supplier documentation pending." },
      { id: entityId(id, "lifecycle", "end-of-life"), name: "Household fibre recycling", componentId: cartonId, stage: "end-of-life", source: "demonstration", status: "planned", note: "Separate the empty package for recycling." },
    ];
    records.risks = [
      { id: entityId(id, "risk", "bottle-impact"), name: "Impact during parcel handling", componentId: dividerId, severity: "medium", source: "demonstration", status: "recorded", note: "Validate headspace and cell clearance under drop." },
    ];
    productId = entityId(id, "product", "six-amber-bottles");
  } else if (enriched && template.id === "electronics-shipper") {
    const laptopId = entityId(id, "component", "notebook");
    const insertId = entityId(id, "component", "molded-pulp-ends");
    records.components = [
      { id: laptopId, name: "14-inch notebook", role: "closure", source: "demonstration", status: "recorded", note: "Graphite aluminium notebook computer" },
      { id: insertId, name: "End-support inserts", role: "insert", source: "demonstration", status: "recorded", note: "Molded recycled pulp, one cushion at each end." },
    ];
    const revision2: Revision = { id: entityId(id, "revision", "v1-1"), label: "v1.1", createdAt: "2026-11-29T09:00:00.000Z", note: "Revised molded-pulp shoulder depth." };
    revision = revision2;
    revisions = [initialRevision, revision2];
    const simulationId = entityId(id, "simulation", "drop-test-v1");
    records.simulations = [
      { id: simulationId, name: "Parcel drop sequence · demonstration", revisionId: revision.id, componentIds: [insertId], method: "drop", source: "demonstration", status: "recorded", note: "Demonstration sequence for development review. Results are illustrative and are not a product certification." },
    ];
    records.materialAssignments = [
      { id: entityId(id, "material", "pulp-end-caps"), name: "Recycled molded pulp", componentId: insertId, family: "Molded fibre", specification: "Formed fibre end cushion", source: "demonstration", status: "recorded", note: "Illustrative material assignment for the prototype." },
    ];
  }

  const project: Project = {
    id,
    name: template.name,
    product: { id: productId, name: template.productLabel },
    mode: "improve",
    products: [{
      ...emptyProduct(id, template.id === "glass-transit" ? "six-amber-bottles" : "primary", template.id === "glass-transit" ? "500 mL amber glass bottle" : template.productLabel),
      id: productId,
      category: template.category,
      image: template.id === "glass-transit" ? "/images/product-glass.webp"
        : template.id === "electronics-shipper" ? "/images/product-laptop.webp" : template.image.src,
      geometry: template.id === "glass-transit" ? "bottle" : template.id === "electronics-shipper" ? "flat" : "rectangular",
      quantity: template.id === "glass-transit" ? 6 : template.id === "care-gift-box" ? 3 : 1,
      material: template.id === "glass-transit" ? "Amber glass" : template.id === "electronics-shipper" ? "Aluminum and glass electronics" : "",
      fragility: template.id === "glass-transit" || template.id === "electronics-shipper" ? "high" : "unknown",
      orientation: template.id === "glass-transit" ? "keep-upright" : "unknown",
    }],
    compatibilityRules: [],
    discoveredMaterial: null,
      journey: defaultJourney(id).map((stage) => {
        if (template.id !== "glass-transit") return stage;
        if (stage.name === "Storage") return { ...stage, duration: "1–3 days", stacking: "Stacked up to 5 cartons; confirm load limit.", storageConditions: "Dry warehouse; palletized." };
        if (stage.name === "Transportation") return { ...stage, duration: "1–2 days", transportation: "road-freight" as const, handling: "Parcel sorting and last-mile delivery", shockExposure: "expected", vibrationExposure: "expected" };
        return stage;
      }),
    budget: emptyProjectBudget(),
    assumptions: [],
    evidenceGaps: [],
    category: template.category,
    classification: template.classification,
    description: template.description,
    tags: template.tags,
    status,
    preview: template.image,
    createdAt,
    updatedAt,
    revisions,
    ...records,
    activity: [],
  };

  const activity: ProjectActivity = {
    id: entityId(id, "activity", "project-updated"),
    projectId: id,
    projectName: project.name,
    type: "updated",
    at: updatedAt,
  };
  project.activity = [activity];
  return project;
}

export const seededProjects: Project[] = [
  createSeedProject(templates[0], "glass-transport", "in-progress", 5, true),
  createSeedProject(templates[1], "device-protect", "in-review", 4, true),
  createSeedProject(templates[2], "botanical-care-set", "completed", 3, false),
  createSeedProject(templates[3], "cold-chain-specimen", "in-progress", 2, false),
  createSeedProject(templates[4], "produce-punnet", "in-review", 1, false),
];

export const seededActivity = seededProjects.flatMap((project) => project.activity).sort((a, b) => b.at.localeCompare(a.at));
