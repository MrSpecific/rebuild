import type { Template } from "./content";

export type BuildingMaterial = "wood" | "stone" | "brick";
export type Addition = "room" | "workshop" | "storage";
export interface BuildingStage { name: string; needs: Record<string, number>; work: number; tool: string }
export const BUILDING_PLANS: Record<BuildingMaterial, { name: string; words: string[]; capacity: number; stages: BuildingStage[] }> = {
  wood: { name: "wooden cabin", words: ["wood", "wooden cabin", "wood cabin", "cabin", "wooden shelter", "wood shelter"], capacity: 120, stages: [
    { name: "stone footings", needs: { building_stone: 4, plank: 2 }, work: 4, tool: "dig" },
    { name: "timber walls", needs: { plank: 8, nails: 2 }, work: 6, tool: "hammer" },
    { name: "weatherproof roof", needs: { plank: 4, nails: 1, tarp: 1 }, work: 5, tool: "hammer" },
  ] },
  stone: { name: "stone hut", words: ["stone", "stone hut", "stone house", "stone shelter"], capacity: 160, stages: [
    { name: "stone foundation", needs: { building_stone: 6 }, work: 6, tool: "dig" },
    { name: "stone walls", needs: { building_stone: 16, mortar_mix: 2 }, work: 10, tool: "masonry_trowel" },
    { name: "timber and felt roof", needs: { plank: 6, nails: 2, roofing_felt: 1 }, work: 6, tool: "hammer" },
  ] },
  brick: { name: "brick house", words: ["brick", "bricks", "brick house", "brick hut", "brick shelter"], capacity: 200, stages: [
    { name: "rubble foundation", needs: { building_stone: 8 }, work: 6, tool: "dig" },
    { name: "brick walls", needs: { salvaged_brick: 24, mortar_mix: 3 }, work: 12, tool: "masonry_trowel" },
    { name: "timber and felt roof", needs: { plank: 6, nails: 2, roofing_felt: 1 }, work: 6, tool: "hammer" },
  ] },
};

const material = (name: string, keywords: string[], desc: string, weight: number, value: number): Template => ({
  kind: "item", name, keywords, desc, item: { weight, value, qty: 1 }, attrs: { tags: ["material"] },
});
export const CONSTRUCTION_ITEMS: Record<string, Template> = {
  building_stone: material("a building stone", ["building stone", "stone", "stones", "fieldstone"], "A sound, roughly flat stone suitable for footings or a wall. Gather stones on rocky ground or recover them from rubble.", 2.5, 1),
  salvaged_brick: material("a salvaged brick", ["salvaged brick", "brick", "bricks"], "An intact fired-clay brick with the old mortar knocked off. Look among collapsed masonry and urban rubble.", 1.5, 1),
  mortar_mix: material("a sack of mortar mix", ["mortar mix", "mortar", "masonry mortar"], "Dry masonry mortar, kept in a folded sack. Building suppliers and salvage yards are good places to look.", 3, 7),
  roofing_felt: material("a roll of roofing felt", ["roofing felt", "roof felt", "roofing"], "A tightly rolled sheet of bituminous roofing felt. Keeps rain out beneath a boarded roof.", 2, 8),
  masonry_trowel: { kind: "item", name: "a masonry trowel", keywords: ["masonry trowel", "brick trowel", "bricklayer's trowel"],
    desc: "A pointed steel blade and wooden handle for spreading mortar and bedding stone or brick. A garden trowel can substitute, but works more slowly.", item: { weight: 0.7, value: 12 }, durability: 180, attrs: { category: "tools", tags: ["masonry:3"] } },
};
export const CONSTRUCTION_STOCK = ["plank", "nails", "tarp", ...Object.keys(CONSTRUCTION_ITEMS), "shovel", "pickaxe", "claw_hammer", "bow_saw"];

