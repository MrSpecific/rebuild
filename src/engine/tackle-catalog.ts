/** Fishing gear and what goes on the hook (data). What they do is in tackle.ts. */
import type { Recipe, Template } from "./content";
import type { FishingHabitat } from "./fishing-habitat";

/** Ways to fish. Gear says which with `attrs.tackle`; anything that doesn't is worked out from its name. */
export type TackleKind = "line" | "pole" | "rod" | "fly" | "spear";
/** `keep`: it comes back after a catch, and is only lost when the line breaks. */
export interface Bait { for: TackleKind[]; best: FishingHabitat[]; keep?: boolean }

const HOOKS: TackleKind[] = ["line", "pole", "rod"];
/** A spear has no hook, so bait goes in the water round your feet. */
const NATURAL: TackleKind[] = [...HOOKS, "spear"];

const gear = (name: string, keywords: string[], desc: string, weight: number, value: number, kind: TackleKind, quality: number, more: Partial<Template> = {}): Template =>
  ({ kind: "item", name, keywords, desc, item: { weight, value }, ...more, attrs: { tags: [`fishing:${quality}`], tackle: kind, category: "outdoors", ...more.attrs } });
const bait = (name: string, keywords: string[], desc: string, value: number, b: Bait, weight = 0.02): Template =>
  ({ kind: "item", name, keywords, desc, item: { weight, value, qty: 1 }, attrs: { tags: ["bait"], category: "outdoors", bait: b } });

export const TACKLE_GEAR: Record<string, Template> = {
  cane_pole: gear("a cane pole", ["cane pole", "fishing pole", "pole"], "Ten feet of dry cane with the line tied straight to the tip. No reel, and nothing to go wrong.", 0.7, 12, "pole", 2),
  fly_rod: gear("a split-cane fly rod", ["fly rod", "rod"], "Long, light and whippy, with a heavy line that does the casting for you.", 0.4, 36, "fly", 3),
  fish_spear: gear("a three-pronged fish spear", ["fish spear", "fishing spear", "spear", "gig"], "Three barbed tines on a long shaft. You stand very still, and then you don't.", 1.4, 20, "spear", 2,
    { weapon: { damage: "1d6", accuracy: -1, styles: ["stab"], twoHanded: true }, durability: 60 }),
};

export const BAITS: Record<string, Template> = {
  worms: bait("earthworms", ["worms", "worm", "earthworms", "nightcrawlers"], "A tangle of fat pink worms in a handful of damp soil.", 1, { for: NATURAL, best: ["stream", "river", "lake", "pond"] }),
  grubs: bait("wood grubs", ["grubs", "grub", "wood grubs"], "Curled white grubs out of a rotten log, each with a brown button of a head.", 1, { for: NATURAL, best: ["stream", "pond"] }),
  cut_bait: bait("strips of cut bait", ["cut bait", "bait strips", "strips"], "Oily strips of fish with the skin left on to hold the hook. Keep them downwind.", 1, { for: NATURAL, best: ["river", "estuary", "surf", "rocky"] }),
  cured_roe: bait("cured salmon eggs", ["salmon eggs", "roe", "cured roe"], "Sticky orange eggs, cured in salt and sugar. Everything in a river wants them.", 2, { for: NATURAL, best: ["stream", "river", "estuary"] }),
  spinner_lure: bait("a spinner", ["spinner", "lure"], "A bright blade that turns on a wire ahead of the hook.", 5, { for: ["rod"], best: ["river", "lake", "rocky"], keep: true }),
  dry_fly: bait("a dry fly", ["dry fly", "fly", "flies"], "A wisp of feather and thread on a tiny hook. It sits on the water like something that fell there.", 4, { for: ["fly"], best: ["stream", "pond"], keep: true }, 0.01),
  streamer_fly: bait("a streamer fly", ["streamer fly", "streamer", "fly"], "Long feathers tied to swim like a small, worried fish.", 4, { for: ["fly"], best: ["river", "lake", "estuary"], keep: true }, 0.01),
};

export const TACKLE_ITEMS: Record<string, Template> = { ...TACKLE_GEAR, ...BAITS };

/** What a wandering trader may have; where new players land, only the simple things. */
export const TACKLE_STOCK = Object.keys(TACKLE_ITEMS);
export const TACKLE_STARTER_STOCK = ["cane_pole", "worms"];
export const TACKLE_SPECIALIST_STOCK: Record<string, string[]> = { river_outfitter: TACKLE_STOCK, reedbank_chandler: TACKLE_STOCK };

export const TACKLE_RECIPES: Recipe[] = [
  { id: "cane_pole", keywords: ["cane pole", "fishing pole"], makes: "cane_pole", uses: ["willow_rods", "fishing_line"], tools: ["blade"], desc: "Trim a long straight rod and tie a fishing line to the tip." },
  { id: "fly_rod", keywords: ["fly rod"], makes: "fly_rod", uses: ["willow_rods", "willow_rods", "fishing_line", "sewing_thread", "wire"], tools: ["blade"], skill: "crafting", desc: "Split and bind rods into one long, springy taper, with wire guides for the line." },
  { id: "fish_spear", keywords: ["fish spear", "fishing spear", "gig"], makes: "fish_spear", uses: ["firewood", "nails", "cord_length"], tools: ["blade"], desc: "Bind three sharpened nails to the end of a long shaft." },
  { id: "cut_bait", keywords: ["cut bait", "bait"], makes: "cut_bait", uses: ["fish"], tools: ["blade"], desc: "Cut a fish into strips to catch more fish." },
  { id: "spinner_lure", keywords: ["spinner", "lure"], makes: "spinner_lure", uses: ["scrap", "wire", "fish_hook"], tools: ["blade"], desc: "Hammer a scrap of metal thin and hang it on a wire ahead of a hook." },
  { id: "dry_fly", keywords: ["dry fly", "fly", "flies"], makes: "dry_fly", uses: ["feather", "sewing_thread", "fish_hook"], tools: ["blade"], desc: "Wind a feather round a hook with fine thread." },
  { id: "streamer_fly", keywords: ["streamer fly", "streamer"], makes: "streamer_fly", uses: ["feather", "feather", "sewing_thread", "fish_hook"], tools: ["blade"], desc: "Tie long feathers along a hook so they swim behind it." },
];
