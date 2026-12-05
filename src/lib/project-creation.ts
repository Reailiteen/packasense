import type { ProjectCreationDraft, ProductGeometryKind, RequirementPriority } from "@/lib/project";

export const geometryOptions: { id: ProductGeometryKind; label: string; image: string; size: string }[] = [
  { id: "rectangular", label: "Rectangular", image: "/images/product-laptop.webp", size: "Oblong solids and packs" },
  { id: "cylinder", label: "Cylinder", image: "/images/product-glass.webp", size: "Cylindrical products" },
  { id: "bottle", label: "Bottle", image: "/images/product-glass.webp", size: "Necked liquid containers" },
  { id: "jar", label: "Jar", image: "/images/cosmetics-kit.webp", size: "Wide-mouth containers" },
  { id: "flat", label: "Flat object", image: "/images/product-laptop.webp", size: "Electronics and panels" },
  { id: "flexible", label: "Flexible", image: "/images/mailer.webp", size: "Soft or deformable items" },
  { id: "irregular", label: "Irregular volume", image: "/images/cold-chain.webp", size: "Bounding volume estimate" },
];

export const requirementGroups = [
  { id: "mechanical", title: "Mechanical", items: ["Impact resistance", "Vibration resistance", "Compression resistance", "Puncture resistance", "Product separation", "Structural stability", "Orientation preservation"] },
  { id: "environmental", title: "Thermal & environmental", items: ["Temperature range", "Humidity tolerance", "Moisture protection", "Light exposure", "Insulation", "Ventilation"] },
  { id: "safety", title: "Safety & compatibility", items: ["Food-contact considerations", "Contamination prevention", "Material compatibility", "Chemical separation", "Hygiene requirements", "Regulatory constraints"] },
  { id: "experience", title: "Customer experience", items: ["Ease of opening", "Ease of product removal", "Carrying convenience", "Accessibility", "Resealability", "Storage convenience", "Appearance & branding", "Disposal instructions"] },
  { id: "operations", title: "Operations", items: ["Packing speed", "Assembly complexity", "Stackability", "Storage compatibility", "Manufacturing constraints", "Transportation compatibility"] },
] as const;

export type RequirementSuggestion = {
  id: string;
  name: string;
  category: string;
  rationale: string;
  priority: RequirementPriority;
};

export function requirementSuggestions(draft: ProjectCreationDraft): RequirementSuggestion[] {
  const text = [...draft.products.flatMap((product) => [product.name, product.category, product.material]), draft.category].join(" ").toLowerCase();
  const suggestions: RequirementSuggestion[] = [];
  const add = (id: string, name: string, category: string, rationale: string, priority: RequirementPriority = "important") => {
    suggestions.push({ id, name, category, rationale, priority });
  };
  if (/glass|bottle|jar|ceramic/.test(text)) {
    add("glass-impact", "Drop impact", "mechanical", "Glass and ceramic products can fracture when a package receives a drop.", "mandatory");
    add("glass-collision", "Product-to-product collision", "mechanical", "Separate glass items so their surfaces do not collide during movement.", "mandatory");
    add("glass-vibration", "Vibration exposure", "mechanical", "Repeated handling and road vibration can shift products inside a package.");
    add("glass-compression", "Compression and stacking", "mechanical", "Warehouse and transit stacking can load the package walls.");
    add("glass-separation", "Product separation", "mechanical", "A divider or other separation strategy may help avoid direct contact.", "mandatory");
  }
  if (/produce|fruit|vegetable|strawberr|fresh food/.test(text)) {
    add("produce-temperature", "Temperature range", "environmental", "Fresh produce quality can depend on the temperature it experiences.");
    add("produce-humidity", "Humidity tolerance", "environmental", "Humidity can affect moisture loss and product condition.");
    add("produce-ventilation", "Ventilation", "environmental", "Air exchange may matter during storage and distribution.");
    add("produce-compression", "Compression resistance", "mechanical", "Stacking can apply load to delicate produce.");
    add("produce-moisture", "Moisture exposure", "environmental", "Condensation and product moisture may affect the pack.");
  }
  if (/electronic|laptop|notebook|device|computer/.test(text)) {
    add("electronics-impact", "Impact resistance", "mechanical", "Electronic assemblies can be damaged by shock during shipping.", "mandatory");
    add("electronics-vibration", "Vibration resistance", "mechanical", "Transport vibration can move the device against its restraints.");
    add("electronics-moisture", "Moisture protection", "environmental", "Moisture exposure is a potential hazard for electronics.");
    add("electronics-static", "Static protection assessment", "safety", "Electrostatic sensitivity depends on the specific device and handling context.", "unknown");
    add("electronics-accessory", "Accessory separation", "mechanical", "Separate accessories to limit contact with the primary device.");
  }
  return suggestions.filter((suggestion) => !draft.dismissedSuggestionIds.includes(suggestion.id)
    && !draft.requirements.some((requirement) => requirement.id.endsWith(":" + suggestion.id)));
}

export const objectiveOptions = [
  ["reduce-material", "Reduce material consumption", "Use less material while retaining mandatory performance."],
  ["reduce-cost", "Reduce packaging cost", "Lower package and conversion cost."],
  ["reduce-volume", "Reduce transportation volume", "Use space more efficiently through distribution."],
  ["reduce-transport-weight", "Reduce transportation weight", "Reduce shipped package mass."],
  ["protection", "Improve product protection", "Protect against the selected handling and environment."],
  ["customer-experience", "Improve customer experience", "Make the package easier to open, access, and use."],
  ["recyclability", "Improve recyclability", "Support practical local material recovery routes."],
  ["recycled-content", "Increase recycled content", "Use verified recycled material where suitable."],
  ["reuse", "Increase reusability", "Support repeat use where collection and return are feasible."],
  ["environmental-impact", "Reduce environmental impact", "Compare impact when suitable evidence is available."],
  ["packing-efficiency", "Improve packing efficiency", "Reduce packing time or assembly effort."],
  ["eliminate-packaging", "Eliminate unnecessary packaging", "Remove redundant protection after review."],
  ["consolidate-protection", "Consolidate protection", "Combine functions while maintaining required protection."],
  ["redistribute-protection", "Redistribute protection across the journey", "Apply protection at the stages where hazards occur."],
] as const;

export const constraintOptions = [
  { id: "max-cost", label: "Maximum packaging cost", unit: "currency / pack" },
  { id: "max-dimensions", label: "Maximum external dimensions", unit: "mm" },
  { id: "min-protection", label: "Minimum protection requirement", unit: "" },
  { id: "max-damage", label: "Maximum acceptable damage rate", unit: "%" },
  { id: "required-material", label: "Mandatory material", unit: "" },
  { id: "prohibited-material", label: "Prohibited material", unit: "" },
  { id: "separation", label: "Required product separation", unit: "" },
  { id: "manufacturing", label: "Manufacturing limitation", unit: "" },
  { id: "regulatory", label: "Regulatory requirement", unit: "" },
  { id: "branding", label: "Branding restriction", unit: "" },
  { id: "environment", label: "Required environmental conditions", unit: "" },
] as const;

export function projectReadiness(draft: ProjectCreationDraft) {
  const missing: string[] = [];
  const critical: string[] = [];
  if (!draft.name.trim()) critical.push("Project name");
  if (draft.mode === "discover") {
    if (!draft.discoveredMaterial?.name.trim()) critical.push("Material name");
    const unknown = draft.discoveredMaterial
      ? Object.values(draft.discoveredMaterial.properties).some((property) => property.unknown || property.value === null)
      : true;
    if (unknown) missing.push("Material properties need laboratory characterization");
  } else {
    if (draft.products.length === 0) critical.push("At least one product");
    if (!draft.products.some((product) => product.name.trim())) critical.push("Product name");
    if (draft.products.some((product) => !product.name.trim())) critical.push("Name or remove every blank product");
    if (draft.products.some((product) => product.dimensions.length === null || product.dimensions.width === null || product.dimensions.height === null)) missing.push("Product dimensions");
    if (draft.products.some((product) => product.dimensions.weightGrams === null)) missing.push("Product weight");
    if (draft.mode === "improve" && draft.components.length === 0) critical.push("Existing packaging baseline");
  }
  if (!draft.requirements.length) missing.push("At least one selected engineering requirement");
  if (draft.journey.every((stage) => !stage.duration && stage.transportation === "unknown")) missing.push("Journey durations and transportation details");
  if (draft.mode === "discover" && critical.length === 0 && draft.discoveredMaterial
    && Object.values(draft.discoveredMaterial.properties).some((property) => property.unknown || property.value === null)) {
    return { label: "Physical characterization required", tone: "sand" as const, missing, critical, isReady: true };
  }
  if (critical.length) return { label: "Critical engineering information missing", tone: "warning" as const, missing: [...critical, ...missing], critical, isReady: false };
  if (missing.length) return { label: "Additional information recommended", tone: "sand" as const, missing, critical, isReady: true };
  return { label: "Sufficient information for initial modeling", tone: "mint" as const, missing, critical, isReady: true };
}
