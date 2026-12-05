import type { LucideIcon } from "lucide-react";
import { Box, Coffee, Leaf, LaptopMinimal, Package, Sparkles } from "lucide-react";
import { type ProjectSetup, projectSetupSchema, type Preview } from "@/lib/project";

export type TemplateId = "glass-transit" | "electronics-shipper" | "care-gift-box" | "cold-chain" | "produce-punnet" | "blank-kraft";

export type ProjectTemplate = {
  id: TemplateId;
  name: string;
  productLabel: string;
  category: string;
  classification: string;
  description: string;
  shortDescription: string;
  tags: string[];
  image: Preview;
  icon: LucideIcon;
  objective: string;
  color: string;
};

export const templates: ProjectTemplate[] = [
  {
    id: "glass-transit",
    name: "Six-bottle transit carton",
    productLabel: "Six amber glass bottles",
    category: "Beverage",
    classification: "Secondary packaging",
    description: "A protective corrugated shipping carton for transporting six amber glass bottles in a three-by-two cell divider.",
    shortDescription: "Six glass bottles in a 3 × 2 corrugated divider.",
    tags: ["corrugated", "glass", "divided", "shipping"],
    image: { src: "/images/bottle-carton.webp", alt: "Corrugated carton with six amber bottles protected by a three by two kraft divider", position: "50% 53%" },
    icon: Box,
    objective: "Protect all six bottles with recyclable fibre packaging.",
    color: "var(--sand)",
  },
  {
    id: "electronics-shipper",
    name: "Laptop shipping kit",
    productLabel: "14-inch notebook computer",
    category: "Electronics",
    classification: "Protective packaging",
    description: "A reusable design brief for an electronics mailer with fitted molded-pulp end cushions.",
    shortDescription: "Molded-fiber cushions protect a 14-inch laptop.",
    tags: ["electronics", "molded fiber", "protective"],
    image: { src: "/images/laptop-shipper.webp", alt: "Graphite laptop cushioned in a corrugated shipper with molded-pulp ends", position: "50% 48%" },
    icon: LaptopMinimal,
    objective: "Replace plastic cushions while protecting the notebook at each corner.",
    color: "#9fc4d2",
  },
  {
    id: "care-gift-box",
    name: "Botanical care set",
    productLabel: "Three botanical skincare products",
    category: "Beauty & personal care",
    classification: "Presentation packaging",
    description: "A considered presentation box with fibre inserts for three assorted glass and ceramic care products.",
    shortDescription: "Three care vessels presented in a fibre tray.",
    tags: ["beauty", "glass", "molded fiber"],
    image: { src: "/images/cosmetics-kit.webp", alt: "Three botanical care bottles arranged in a warm kraft-fiber tray", position: "51% 53%" },
    icon: Sparkles,
    objective: "Present three formats together without separate plastic wraps.",
    color: "#c7b2cc",
  },
  {
    id: "cold-chain",
    name: "Temperature-sensitive shipper",
    productLabel: "Temperature-sensitive specimen",
    category: "Healthcare",
    classification: "Thermal shipping packaging",
    description: "A temperature-conscious packaging brief with insulated liners and reusable gel packs.",
    shortDescription: "A padded shipper with gel packs and a protected vial.",
    tags: ["thermal", "healthcare", "insulated"],
    image: { src: "/images/cold-chain.webp", alt: "Insulated shipping carton with protective foam, gel packs, and a specimen vial", position: "50% 53%" },
    icon: Package,
    objective: "Protect the specimen and maintain a stable shipping temperature.",
    color: "#b2c6dc",
  },
  {
    id: "produce-punnet",
    name: "Fresh produce punnet",
    productLabel: "Fresh strawberries",
    category: "Fresh food",
    classification: "Primary packaging",
    description: "A breathable molded-fiber produce punnet designed for fresh fruit distribution.",
    shortDescription: "A recycled-pulp punnet for delicate fresh produce.",
    tags: ["produce", "molded fiber", "food"],
    image: { src: "/images/produce-punnet.webp", alt: "Fresh strawberries in a molded recycled-paper produce punnet", position: "50% 51%" },
    icon: Leaf,
    objective: "Support delicate fruit with a recyclable, stackable tray.",
    color: "#c4ca98",
  },
  {
    id: "blank-kraft",
    name: "Custom kraft shipper",
    productLabel: "Custom retail product",
    category: "Retail",
    classification: "Uncoated corrugated packaging",
    description: "An adaptable starting point for a blank corrugated product shipper.",
    shortDescription: "An adaptable starting point for a kraft package design.",
    tags: ["kraft", "corrugated", "custom"],
    image: { src: "/images/blank-kraft.webp", alt: "Plain uncoated kraft carton with its four flaps open", position: "50% 49%" },
    icon: Coffee,
    objective: "Find a simple fibre package suited to the selected product.",
    color: "var(--sand)",
  },
];

export function findTemplate(id?: string) {
  return templates.find((template) => template.id === id);
}

export function templateSetup(template: ProjectTemplate): ProjectSetup {
  return projectSetupSchema.parse({
    name: template.name,
    product: template.productLabel,
    category: template.category,
    classification: template.classification,
    description: template.description,
    tags: template.tags,
  });
}
