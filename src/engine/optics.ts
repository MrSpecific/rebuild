/**
 * Scopes and sights: what they are, and where they come from. What one does to a weapon once it's on
 * is `attrs.sight`, read by the "optic" and "scope" rows in gear-mods.ts; how far a weapon carries with
 * one is in longshot.ts.
 */
import type { Recipe, Template } from "./content";

export interface Sight {
  /** To hit at each distance. */
  close?: number; near?: number; far?: number;
  /** How much further you can place a shot: 0.5 is half as far again. */
  reach?: number;
  /** Small and unmagnified enough for a pistol. */
  small?: boolean;
  /** What the weapon gets called. */
  adj: string;
}

function sight(name: string, keywords: string[], desc: string, weight: number, value: number, tag: string, s: Sight): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value }, attrs: { tags: [tag], sight: s } };
}

export const OPTICS: Record<string, Template> = {
  red_dot_sight: sight("a red dot sight", ["red dot sight", "red dot", "dot sight", "sight", "optic"],
    "A stubby window in a clamp, with a red speck floating in it. The speck is where the trouble goes.", 0.15, 45, "sight", { close: 1, near: 1, small: true, adj: "red-dot" }),
  homemade_scope: sight("a homemade scope", ["homemade scope", "scope", "optic"],
    "A length of pipe with ground glass at both ends and a crosshair of copper wire. The world in it is upside down until you're used to it.", 0.7, 16, "scope:1", { close: -1, far: 2, reach: 0.25, adj: "scoped" }),
  rifle_scope: sight("a rifle scope", ["rifle scope", "hunting scope", "scope", "optic"],
    "A hunter's scope with a scratched tube and clear glass. The rings are still on it.", 0.4, 55, "scope:2", { close: -1, far: 3, reach: 0.5, adj: "scoped" }),
  long_range_scope: sight("a long-range scope", ["long-range scope", "long range scope", "sniper scope", "scope", "optic"],
    "As long as your forearm, with turrets that click and a reticle like a page of sums. Through it, a man three blocks off has a face.", 0.8, 120, "scope:3", { close: -3, near: -1, far: 5, reach: 1, adj: "scoped" }),
};

/** Complete commercial accessories; mounting them does not fabricate weapon parts. */
export const RAIL_ACCESSORIES: Record<string, Template> = {
  rail_foregrip: { kind: "item", name: "a rail-mounted foregrip", keywords: ["rail foregrip", "rail-mounted foregrip", "foregrip"], desc: "A compact forward grip with a Picatinny clamp.", item: { weight: 0.15, value: 26 }, attrs: { tags: ["attachment"] } },
  rail_bipod: { kind: "item", name: "a folding rail bipod", keywords: ["rail bipod", "folding rail bipod", "bipod"], desc: "Folding support legs with a Picatinny clamp. Easier to carry folded than deployed.", item: { weight: 0.45, value: 44 }, attrs: { tags: ["attachment"] } },
  rail_light_mount: { kind: "item", name: "a rail flashlight mount", keywords: ["rail light mount", "rail flashlight mount", "flashlight clamp"], desc: "A small flashlight clamp for a Picatinny accessory rail.", item: { weight: 0.08, value: 15 }, attrs: { tags: ["attachment"] } },
};

export const OPTIC_STOCK = ["red_dot_sight", "rifle_scope", "long_range_scope", ...Object.keys(RAIL_ACCESSORIES)];

/** People who deal in this sort of thing, besides the scavengers on the road. */
export const OPTIC_SPECIALIST_STOCK: Record<string, string[]> = {
  toolsmith: ["homemade_scope", "red_dot_sight", "rifle_scope", ...Object.keys(RAIL_ACCESSORIES)],
  river_outfitter: ["rifle_scope"],
};

export const OPTIC_RECIPES: Recipe[] = [
  { id: "homemade_scope", keywords: ["homemade scope", "rifle scope", "scope", "telescope"], makes: "homemade_scope", uses: ["pipe", "glass_shard", "glass_shard", "wire"], tools: ["sharpen"],
    desc: "Grind two pieces of glass into lenses and set them in a pipe, with a wire crosshair." },
];
