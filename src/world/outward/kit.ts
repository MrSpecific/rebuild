// Shared helpers for the regions further out (valley, hood, olympic, cascades): rooms, ways,
// people. Ways are joined by joinWay (north/ways.ts): compass by bearing, hours by distance.

import type { Template } from "../../engine/content";
import type { AreaDef, Scenery } from "../../engine/types";
import type { QuestLines } from "../portland/characters";
import type { NorthWay } from "../north/ways";

export const sc = (name: string, keywords: string[], desc: string, more: Partial<Scenery> = {}): Scenery => ({ name, keywords, desc, ...more });
export const water = (name: string, keywords: string[], desc: string, text: string): Scenery =>
  ({ name, keywords, desc, actions: [{ verbs: ["drink"], label: `Drink from ${name}`, text, thirst: 30 }] });

export const WILD = { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["pale_mushrooms"] };
export const TOWN = { easy: ["rag", "paper", "scrap"], medium: ["canned_food", "matches", "rope"], hard: ["bandage"] };
export const FARM = { easy: ["wild_greens", "potato"], medium: ["grain", "egg"], hard: ["pdx_seed_packet"] };
export const SHORE = { easy: ["firewood", "feather"], medium: ["fish", "fish_hook"], hard: ["fishing_line"] };
export const GARAGE = { easy: ["scrap", "rag"], medium: ["fuel_can", "wire"], hard: ["car_battery"] };
export const MOUNTAIN = { easy: ["firewood"], medium: ["medicinal_herbs", "feather"], hard: ["pale_mushrooms"] };
export const TOWN_ENV = { buildingDensity: 0.35, treeCover: 0.3 };
export const CITY_ENV = { buildingDensity: 0.65, treeCover: 0.15 };
export const OPEN_ENV = { buildingDensity: 0.03, treeCover: 0.2 };
export const FOREST_ENV = { buildingDensity: 0.01, treeCover: 0.85 };

export type Room = Omit<AreaDef, "zone" | "region" | "coords" | "source" | "exits">;
export const roomsFor = (region: string, source: string) =>
  (zone: string, lat: number, lon: number, a: Room): AreaDef => ({ ...a, zone, region, coords: { lat, lon }, source, exits: [] });
export const indoor = (kind: "commercial" | "public" | "industrial" | "residential" | "vehicle", material: "wood" | "masonry" | "concrete" | "metal", floors = 1) =>
  ({ treeCover: 0, building: { kind, material, condition: "damaged" as const, floors } });

export const w = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}): NorthWay => ({ a, b, there, back, ...more });
export const road = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}) => w(a, b, there, back, { kind: "road", ...more });
export const trail = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}) => w(a, b, there, back, { kind: "trail", ...more });
export const boat = (a: string, b: string, there: string, back: string, more: Partial<NorthWay> = {}) => w(a, b, there, back, { kind: "boat", ...more });
export const door = (a: string, b: string, there: string, back: string, dir: NorthWay["dir"] = "in") => w(a, b, there, back, { kind: "door", dir });
export const stair = (a: string, b: string, there: string, back: string) => w(a, b, there, back, { kind: "climb", dir: "up" });

export const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });
type Npc = NonNullable<Template["npc"]>;
export const body = (name: string, keywords: string[], desc: string, st: ReturnType<typeof stats>, npc: Npc, more: Partial<Template> = {}): Template =>
  ({ kind: "npc", name, keywords, desc, stats: st, npc, ...more });
export const lines = (ask: string, pitch: string, status: string, ready: string, handIn: string): QuestLines => ({ ask, pitch, status, ready, handIn });
