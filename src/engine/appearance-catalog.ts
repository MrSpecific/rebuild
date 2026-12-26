import type { Template } from "./content";

export const PAINT_COLORS = ["black", "white", "red", "blue", "green", "yellow", "orange"] as const;
export const DYE_COLORS = ["black", "blue", "red", "green", "brown", "purple"] as const;
export const paintMaterial = (color: string) => color === "orange" ? "spray_paint" : `${color}_paint`;
export const dyeMaterial = (color: string) => `${color}_fabric_dye`;

/** Prepared colors: each can or bottle covers one carried item. */
export const COLOR_MATERIALS: Record<string, Template> = Object.fromEntries([
  ...PAINT_COLORS.filter(color => color !== "orange").map(color => [paintMaterial(color), {
    kind: "item", name: `a can of ${color} paint`, keywords: [`${color} paint`, `${color} spray paint`, "paint"],
    desc: `Ready-to-use ${color} paint. Enough to recolor one piece of equipment. 'paint <item> ${color}'. The finish is cosmetic; another color can be painted over it.`,
    item: { weight: 0.25, value: 6 }, attrs: { tags: ["material"] },
  } satisfies Template] as const),
  ...DYE_COLORS.map(color => [dyeMaterial(color), {
    kind: "item", name: `a bottle of ${color} fabric dye`, keywords: [`${color} fabric dye`, `${color} dye`, "fabric dye", "dye"],
    desc: `Prepared ${color} fabric dye in a stoppered bottle. Enough to recolor one cloth garment or fabric bag. 'dye <item> ${color}'. The color stays until dyed again.`,
    item: { weight: 0.15, value: 5 }, attrs: { tags: ["material"] },
  } satisfies Template] as const),
]);
