import {
  defaultJourney, emptyCreationDraft, emptyProduct, entityId, type Component, type ComponentCategory,
  type EngineeringRequirement, type MaterialDefinition, type ProjectCreationDraft,
} from "@/lib/project";
import { findTemplate } from "@/lib/templates";

function component(projectId: string, key: string, name: string, category: ComponentCategory, material: string, parentId?: Component["id"]): Component {
  const role: Component["role"] = category === "outer-carton" || category === "primary-container" || category === "reusable-container"
    ? "container" : category === "protective-cushioning" ? "cushion"
      : category === "closure" || category === "label" || category === "handle" ? "closure"
        : category === "environmental-barrier" || category === "stretch-film" ? "liner" : "insert";
  return {
    id: entityId(projectId, "component", key), name, role, category, material, quantity: 1,
    dimensions: { length: null, width: null, height: null, unit: "mm", weightGrams: null },
    thicknessMm: null, estimatedWeightGrams: null, estimatedCost: null, protectionFunction: "",
    source: "demonstration", status: "planned",
    note: "Demonstration baseline. Confirm dimensions and material specifications before engineering review.",
    parentId,
  };
}

function requirement(projectId: string, key: string, name: string, category: string,
  priority: EngineeringRequirement["priority"], rationale: string,
  linkedProductIds: EngineeringRequirement["linkedProductIds"] = []): EngineeringRequirement {
  return {
    id: entityId(projectId, "requirement", key), name, category, priority, linkedProductIds, rationale,
    origin: "preset", source: "demonstration", status: "planned",
    note: "Preset starting point; confirm this requirement with the customer.",
  };
}

function glassImprovePreset(): ProjectCreationDraft {
  const draft = emptyCreationDraft("improve");
  const id = draft.id;
  const bottle = {
    ...emptyProduct(id, "six-amber-bottles", "500 mL amber glass bottle"),
    category: "Beverage", image: "/images/product-glass.webp", geometry: "bottle" as const,
    quantity: 6, material: "Amber glass", fragility: "high" as const, orientation: "keep-upright" as const,
    protectionRequirements: ["Drop impact", "Product-to-product collision", "Vibration", "Compression"],
  };
  const carton = component(id, "outer-carton", "Outer transit carton", "outer-carton", "ECT-32 kraft corrugated board");
  const grid = component(id, "divider-grid", "3 × 2 bottle divider", "internal-divider", "B-flute interlocking divider", carton.id);
  const top = component(id, "top-pulp-insert", "Molded pulp top insert", "top-insert", "Recycled molded pulp", carton.id);
  const bottom = component(id, "bottom-pulp-insert", "Molded pulp base insert", "bottom-insert", "Recycled molded pulp", carton.id);
  carton.protectionFunction = "Outer transit enclosure for the six-bottle pack.";
  grid.protectionFunction = "Six separate cells with interlocking centre slots.";
  top.protectionFunction = "Upper bottle restraint; geometry and performance to be confirmed.";
  bottom.protectionFunction = "Lower bottle support; geometry and performance to be confirmed.";
  const journey = defaultJourney(id).map((stage) => {
    if (stage.name === "Storage") return { ...stage, duration: "1–3 days", stacking: "Stacked up to 5 cartons; confirm load limit.", storageConditions: "Dry warehouse; palletized." };
    if (stage.name === "Transportation") return { ...stage, duration: "1–2 days", transportation: "road-freight" as const, handling: "Parcel sorting and last-mile delivery", shockExposure: "Expected", vibrationExposure: "Expected" };
    if (stage.name === "Packing") return { ...stage, handling: "Six bottles loaded upright; customer reports difficult bottle removal." };
    return stage;
  });
  return {
    ...draft,
    name: "Improve glass beverage packaging",
    description: "Improve a six-bottle transit pack that is protective in distribution but difficult to unpack and may use more material than necessary.",
    industry: "Food & beverage", category: "Beverage", classification: "Secondary packaging",
    tags: ["glass", "road freight", "material reduction", "unboxing"], templateId: "glass-transit",
    products: [bottle], components: [carton, grid, top, bottom],
    requirements: [
      requirement(id, "drop-impact", "Withstand parcel drop impact", "mechanical", "mandatory", "Six fragile glass bottles travel through parcel handling.", [bottle.id]),
      requirement(id, "collision-separation", "Prevent bottle-to-bottle collision", "mechanical", "mandatory", "Adjacent glass bottles need consistent separation during handling.", [bottle.id]),
      requirement(id, "compression-stack", "Support warehouse stacking", "mechanical", "important", "Cartons are stored and stacked before dispatch.", [bottle.id]),
      requirement(id, "vibration-road", "Maintain protection during road vibration", "mechanical", "important", "The delivery route includes road freight and last-mile handling.", [bottle.id]),
      requirement(id, "bottle-removal", "Make individual bottles easy to remove", "customer-experience", "important", "Customer feedback identifies difficult bottle removal.", [bottle.id]),
    ],
    journey,
    objectives: [
      { id: entityId(id, "objective", "reduce-material"), name: "Reduce material consumption", kind: "reduce-material", priorityOrder: 1, weight: 5, source: "demonstration", status: "planned", note: "Optimize while retaining mandatory separation and protection." },
      { id: entityId(id, "objective", "unboxing"), name: "Improve bottle removal and opening experience", kind: "customer-experience", priorityOrder: 2, weight: 4, source: "demonstration", status: "planned", note: "Respond to the reported difficulty removing bottles." },
      { id: entityId(id, "objective", "recyclability"), name: "Keep packaging in a recyclable fibre stream", kind: "recyclability", priorityOrder: 3, weight: 3, source: "demonstration", status: "planned", note: "Preferred material direction; confirm local recovery routes." },
    ],
    constraints: [
      { id: entityId(id, "constraint", "bottle-orientation"), name: "Keep bottles upright", category: "orientation", value: "Keep upright", unit: "", hard: true, source: "demonstration", status: "planned", note: "Baseline orientation constraint; customer confirmation required." },
    ],
    assumptions: [
      { id: entityId(id, "assumption", "six-bottles"), text: "Six identical 500 mL bottles are packed per shipper; bottle dimensions and mass have not been measured in this brief.", source: "preset" },
      { id: entityId(id, "assumption", "road-route"), text: "Road freight is the primary transportation leg.", source: "preset" },
      { id: entityId(id, "assumption", "stacking"), text: "Warehouse stacking is expected; allowable compression load is not yet measured.", source: "preset" },
    ],
  };
}

function laptopCreatePreset(): ProjectCreationDraft {
  const draft = emptyCreationDraft("create");
  const id = draft.id;
  const laptop = {
    ...emptyProduct(id, "notebook", "14-inch laptop"),
    category: "Electronics", image: "/images/product-laptop.webp", geometry: "flat" as const,
    material: "Aluminum and glass electronics", fragility: "high" as const, orientation: "any" as const,
    protectionRequirements: ["Impact", "Vibration", "Accessory separation"],
  };
  const adapter = {
    ...emptyProduct(id, "power-adapter", "Power adapter and cable"),
    category: "Electronics accessory", image: "/images/product-laptop.webp", geometry: "rectangular" as const,
    material: "Polycarbonate and copper", fragility: "moderate" as const,
    protectionRequirements: ["Accessory separation", "Avoid contact with display"],
  };
  return {
    ...draft,
    name: "Create laptop packaging",
    description: "Develop a protective shipping package for a laptop and power adapter. No existing packaging is assumed.",
    industry: "Electronics", category: "Electronics", classification: "Transit packaging",
    tags: ["laptop", "electronics", "recyclable", "unboxing"], products: [laptop, adapter],
    requirements: [
      requirement(id, "laptop-impact", "Protect the laptop from impact", "mechanical", "mandatory", "The laptop must be protected during transport.", [laptop.id]),
      requirement(id, "laptop-vibration", "Limit vibration exposure", "mechanical", "important", "Repeated vibration can move the laptop within the package.", [laptop.id]),
      requirement(id, "accessory-separation", "Keep power adapter separate from the laptop", "mechanical", "mandatory", "Prevent the adapter and cable from contacting the laptop display.", [laptop.id, adapter.id]),
      requirement(id, "electronics-moisture", "Investigate moisture protection", "environmental", "important", "Electronics are sensitive to moisture exposure.", [laptop.id, adapter.id]),
      requirement(id, "unboxing-experience", "Make product removal intuitive", "customer-experience", "flexible", "Support a calm and straightforward customer unboxing experience.", [laptop.id]),
      requirement(id, "recyclable-materials", "Prefer readily recyclable fibre materials", "materials", "flexible", "Recyclable materials are preferred where protection is maintained.", [laptop.id, adapter.id]),
    ],
    compatibilityRules: [{ id: entityId(id, "product-rule", "adapter-separated"), type: "separate", productIds: [laptop.id, adapter.id] }],
    objectives: [
      { id: entityId(id, "objective", "recycled-material"), name: "Prefer recyclable protective materials", kind: "recyclability", priorityOrder: 1, weight: 4, source: "demonstration", status: "planned", note: "Preference only; mandatory impact protection remains in force." },
      { id: entityId(id, "objective", "unboxing"), name: "Improve unboxing experience", kind: "customer-experience", priorityOrder: 2, weight: 3, source: "demonstration", status: "planned", note: "Make the laptop and accessory easy to find and remove." },
    ],
    journey: defaultJourney(id).map((stage) => stage.name === "Transportation"
      ? { ...stage, transportation: "road-freight" as const, handling: "Parcel courier; route mix to be confirmed." } : stage),
    assumptions: [{ id: entityId(id, "assumption", "no-existing-pack"), text: "No existing packaging assembly has been provided.", source: "preset" }],
  };
}

function datePalmDiscoverPreset(): ProjectCreationDraft {
  const draft = emptyCreationDraft("discover");
  const id = draft.id;
  const unknown = (unit: string) => ({ value: null, unit, unknown: true });
  const material: MaterialDefinition = {
    id: entityId(id, "discovered-material", "date-palm-fiber"),
    name: "Date-palm agricultural fiber", category: "Plant fibre / molded fibre feedstock",
    source: "Date-palm processing residues; supply stream to be verified.", classification: "waste-derived",
    availableQuantityKg: null, costPerKg: null,
    properties: {
      density: unknown("kg/m³"), stiffness: unknown("MPa"), mechanicalStrength: unknown("MPa"),
      moistureResistance: unknown("% uptake"), thermalConductivity: unknown("W/m·K"),
    },
    manufacturingCompatibility: [], recycledContentPercent: null, recoveryOptions: [],
    limitations: "Feedstock variability, moisture sensitivity, and forming compatibility have not been characterized.",
    laboratoryReports: [],
    potentialApplications: [
      { name: "Molded protective inserts", detail: "An experimental concept for corner or end cushioning after forming and strength tests.", evidence: "unvalidated" },
      { name: "Fibre dividers", detail: "An experimental concept for separating products in a multi-item pack.", evidence: "unvalidated" },
      { name: "Protective trays", detail: "An experimental concept for shallow product support and local cushioning.", evidence: "unvalidated" },
    ],
    experimental: true,
  };
  return {
    ...draft,
    name: "Discover date-palm fibre applications",
    description: "Characterize a waste-derived agricultural fibre and investigate packaging uses only after its relevant properties are measured.",
    industry: "Agriculture & circular materials", category: "Material application study",
    classification: "Experimental material development",
    tags: ["date palm", "waste-derived", "material characterization", "circularity"],
    discoveredMaterial: material, previewImage: "/images/material-date-palm-fiber.webp", previewMode: "material",
    objectives: [
      { id: entityId(id, "objective", "local-material"), name: "Increase local material utilization", kind: "environmental-impact", priorityOrder: 1, weight: 4, source: "demonstration", status: "planned", note: "Investigate a local agricultural by-product as a material resource." },
      { id: entityId(id, "objective", "circularity"), name: "Support circular material recovery", kind: "recyclability", priorityOrder: 2, weight: 4, source: "demonstration", status: "planned", note: "Recovery options require characterization and local infrastructure checks." },
      { id: entityId(id, "objective", "protective-use"), name: "Explore protective insert and divider applications", kind: "protection", priorityOrder: 3, weight: 3, source: "demonstration", status: "planned", note: "Applications are concepts for investigation, not validated performance." },
    ],
    assumptions: [
      { id: entityId(id, "assumption", "fiber-source"), text: "Date-palm fibre is a variable agricultural residue; feedstock grading is not established.", source: "preset" },
      { id: entityId(id, "assumption", "no-characterization"), text: "No laboratory reports or measured mechanical properties are available yet.", source: "preset" },
    ],
  };
}

export type CreationPresetId = "glass-improve" | "laptop-create" | "date-palm-discover";
export const creationPresets = [
  { id: "glass-improve", title: "Improve glass beverage packaging", mode: "improve" as const, image: "/images/bottle-carton.webp", description: "Six bottles, a corrugated carton, road delivery, and a difficult-to-remove product." },
  { id: "laptop-create", title: "Create laptop packaging", mode: "create" as const, image: "/images/product-laptop.webp", description: "A laptop and adapter without existing packaging, with recyclable material preferences." },
  { id: "date-palm-discover", title: "Discover date-palm fibre", mode: "discover" as const, image: "/images/material-date-palm-fiber.webp", description: "A waste-derived fibre with property gaps and unvalidated application concepts." },
] as const;

export function creationPreset(id?: string): ProjectCreationDraft | undefined {
  if (id === "glass-improve") return glassImprovePreset();
  if (id === "laptop-create") return laptopCreatePreset();
  if (id === "date-palm-discover") return datePalmDiscoverPreset();
  return undefined;
}

export function templateCreationDraft(templateId?: string): ProjectCreationDraft | undefined {
  const template = findTemplate(templateId);
  if (!template) return undefined;
  if (template.id === "glass-transit") {
    const draft = glassImprovePreset();
    return { ...draft, name: template.name, category: template.category, classification: template.classification, description: template.description, tags: template.tags, templateId: template.id, previewImage: "/images/bottle-carton.webp", previewMode: "complete" };
  }
  const draft = emptyCreationDraft("create");
  const isLaptop = template.id === "electronics-shipper";
  const product = {
    ...emptyProduct(draft.id, "primary", template.productLabel),
    category: template.category,
    image: isLaptop ? "/images/product-laptop.webp" : template.image.src,
    geometry: isLaptop ? "flat" as const : "rectangular" as const,
    material: isLaptop ? "Aluminum and glass electronics" : "",
    fragility: isLaptop ? "high" as const : "unknown" as const,
  };
  return {
    ...draft,
    name: template.name, category: template.category, classification: template.classification,
    description: template.description, tags: template.tags, templateId: template.id,
    products: [product], previewImage: template.image.src,
  };
}
