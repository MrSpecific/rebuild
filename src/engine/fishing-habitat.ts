/** Pacific Northwest habitat pools. Sources and deliberate simplifications: docs/fishing.md. */
import type { AreaDef } from "./types";
import { dryWater, waterReachable, waterScenery } from "./place-features";

export type FishingHabitat = "stream" | "river" | "lake" | "pond" | "estuary" | "surf" | "rocky";
export type FishingWater = "river" | "still" | "coast" | "water";
export interface FishSpecies {
  id: string; name: string; min: number; max: number; marks: string;
}
const fish = (id: string, name: string, min: number, max: number, marks: string): FishSpecies => ({ id, name, min, max, marks });
export const FISH_SPECIES: Record<string, FishSpecies> = Object.fromEntries([
  fish("rainbow_trout", "rainbow trout", 18, 52, "A pink stripe follows its speckled, silver-green flank."),
  fish("cutthroat_trout", "cutthroat trout", 15, 45, "Red-orange slashes mark the underside of its jaw."),
  fish("redband_trout", "redband trout", 18, 50, "A vivid red band crosses its spotted sides."),
  fish("brook_trout", "brook trout", 15, 40, "Pale winding marks cover its back; the lower fins have bright leading edges."),
  fish("mountain_whitefish", "mountain whitefish", 20, 48, "Large silver scales catch the light above a small, downturned mouth."),
  fish("smallmouth_bass", "smallmouth bass", 18, 48, "Dark bars break up its bronze-green sides."),
  fish("largemouth_bass", "largemouth bass", 18, 55, "A dark stripe runs along its green flank beneath a broad jaw."),
  fish("northern_pikeminnow", "northern pikeminnow", 20, 60, "A long olive back tapers into a forked tail."),
  fish("channel_catfish", "channel catfish", 25, 70, "Long barbels frame its mouth; its smooth body ends in a deeply forked tail."),
  fish("walleye", "walleye", 25, 65, "Its glassy eyes sit above a mouth lined with small, sharp teeth."),
  fish("yellow_perch", "yellow perch", 12, 32, "Dark vertical bars cross its yellow-green sides."),
  fish("black_crappie", "black crappie", 12, 34, "Black mottling covers a thin, deep-bodied silver flank."),
  fish("bluegill", "bluegill", 10, 26, "A dark ear flap and a blue sheen mark the gill cover."),
  fish("brown_bullhead", "brown bullhead", 15, 38, "A square tail and a whiskered mouth frame its mottled brown body."),
  fish("redtail_surfperch", "redtail surfperch", 18, 38, "Coppery bars and reddish fins stand out against its pale sides."),
  fish("striped_surfperch", "striped surfperch", 15, 36, "Fine blue and orange stripes run along its deep body."),
  fish("sand_sole", "sand sole", 18, 42, "Both eyes sit on one side of a flattened, sand-colored body."),
  fish("starry_flounder", "starry flounder", 20, 55, "Dark bands stripe its fins around a rough, flattened body."),
  fish("pacific_herring", "Pacific herring", 15, 32, "A blue-green back meets bright silver sides and a sharply forked tail."),
  fish("black_rockfish", "black rockfish", 20, 50, "A dusky, mottled body carries a row of stiff dorsal spines."),
  fish("copper_rockfish", "copper rockfish", 18, 48, "Coppery blotches cover its sturdy body and spiny back."),
  fish("kelp_greenling", "kelp greenling", 18, 45, "Spots scatter over its long body beneath a low, continuous dorsal fin."),
  fish("lingcod", "lingcod", 30, 75, "A wide, toothy mouth opens beneath mottled green-brown cheeks."),
  fish("cabezon", "cabezon", 25, 60, "Its broad, knobbly head dwarfs the tapering body behind it."),
].map(species => [species.id, species]));

export function fishingHabitat(area: AreaDef): FishingHabitat | undefined {
  if (area.fishing) return area.fishing.habitat === "none" ? undefined : area.fishing.habitat;
  const naturalWater = (area.scenery ?? []).some(sc => waterScenery(sc) && waterReachable(sc) && !dryWater(sc)
    && /\b(river|creek|stream|lake|pond|reservoir|slough|marsh|waterfall|falls|estuary|ocean|sea|surf)\b/i.test(`${sc.name} ${sc.keywords.join(" ")}`));
  if (!area.tags?.includes("water") && !naturalWater) return;
  // Inspect the water itself, not distant destinations on signs or incidental regional names.
  const text = `${area.name} ${area.desc} ${(area.scenery ?? []).map(sc => sc.name).join(" ")}`;
  const natural = /\b(river|creek|stream|lake|pond|reservoir|slough|marsh|ocean|sea|surf|estuary|bay|waterfall|falls)\b/i.test(text);
  if (!natural && /\b(barrels?|cistern|fountain|wash tubs?|tap|pump house|rainwater hollow|well|water tank)\b/i.test(text)) return;
  // A freshwater lake or creek can sit right beside the sea.
  if (/\b(lake|reservoir|pond|slough|marsh)\b/i.test(area.name)) return /\b(pond|slough|marsh)\b/i.test(area.name) ? "pond" : "lake";
  if (/\b(estuary|brackish|tidal bay|tidal inlet)\b/i.test(text)) return "estuary";
  if (/\b(creek|stream|waterfall|falls)\b/i.test(area.name)) return "stream";
  const coast = area.environment?.terrain === "coast" || /\b(ocean|sea|surf|saltwater|coastal|Puget Sound|Salish Sea)\b/i.test(text);
  if (coast) {
    if (/\b(bay|estuary|marina)\b|\bharbou?r\b(?!\s+seals?\b)/i.test(text)) return "estuary";
    return /\b(jett(?:y|ies)|reef|rocky|outcrop|sea stack|breakwater|cobble|lava)\b/i.test(text) ? "rocky" : "surf";
  }
  if (/\b(lake|reservoir)\b/i.test(text)) return "lake";
  if (/\b(pond|slough|marsh)\b/i.test(text)) return "pond";
  if (/\b(creek|stream|waterfall|falls)\b/i.test(text)) return "stream";
  return "river"; // Legacy unnamed natural water stays usable.
}
export function fishingWater(area: AreaDef): FishingWater | undefined {
  const habitat = fishingHabitat(area);
  return !habitat ? undefined : ["rocky", "surf", "estuary"].includes(habitat) ? "coast" : ["lake", "pond"].includes(habitat) ? "still" : "river";
}
export const HABITAT_NAMES: Record<FishingHabitat, string> = {
  stream: "Creek pools and moving water", river: "River channels and banks", lake: "Lake water", pond: "Quiet shallows",
  estuary: "Brackish tidal water", surf: "Sandy surf", rocky: "Rocky saltwater shore",
};

/** Pools, not guaranteed sightings: no fish or bite is revealed before it actually happens. */
export function speciesFor(area: AreaDef): FishSpecies[] {
  const habitat = fishingHabitat(area);
  if (!habitat) return [];
  if (area.fishing?.species) return area.fishing.species.map(id => FISH_SPECIES[id]).filter((f): f is FishSpecies => !!f);
  const region = `${area.region} ${area.zone ?? ""} ${area.name} ${area.desc}`;
  const cold = (area.environment?.elevationM ?? 0) >= 700 || /\b(alpine|glacial|mountain lake|snowmelt)\b/i.test(region);
  const east = area.coords ? area.coords.lon > -121 : /\b(eastern|deschutes|john day|umatilla|yakima|spokane|snake|idaho)\b/i.test(region);
  const redband = /\b(deschutes|john day|klamath|metolius|crooked river)\b/i.test(region);
  const trout = redband ? "redband_trout" : "rainbow_trout";
  let ids: string[];
  if (habitat === "rocky") ids = ["black_rockfish", "copper_rockfish", "kelp_greenling", "lingcod", "cabezon", "striped_surfperch"];
  else if (habitat === "surf") ids = ["redtail_surfperch", "sand_sole"];
  else if (habitat === "estuary") ids = ["starry_flounder", "pacific_herring", "striped_surfperch", "redtail_surfperch"];
  else if (habitat === "stream" || habitat === "river" && (cold || redband)) ids = [trout, "mountain_whitefish", ...(!east ? ["cutthroat_trout"] : [])];
  else if (cold) ids = [trout, "brook_trout", ...(!east ? ["cutthroat_trout"] : [])];
  else if (habitat === "pond" || habitat === "lake") ids = ["yellow_perch", "black_crappie", "bluegill", "largemouth_bass", "brown_bullhead", ...(habitat === "lake" ? [trout] : [])];
  else ids = [trout, "smallmouth_bass", "northern_pikeminnow", ...(/\b(columbia|willamette|snake)\b/i.test(region) ? ["channel_catfish", "walleye"] : [])];
  return ids.map(id => FISH_SPECIES[id]!);
}
