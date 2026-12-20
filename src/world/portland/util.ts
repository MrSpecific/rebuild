// Shared helpers for the hand-built Portland, Oregon regions.
//
// These areas are written by hand from real, public places: names, layout and
// what each place was. Coordinates are approximate (to roughly a city block),
// written from general public knowledge, not copied from OpenStreetMap, so this
// file is our own work and not an ODbL derivative. They give each area real
// weather (WEATHER=open-meteo) and let a geographic map place it later.
//
// Compass exits follow the real bearings between places as closely as the
// game's eight directions allow.

import type { AreaDef } from "../../engine/types";

/** All of Portland shares one weather region (one Open-Meteo cell is plenty at this size). */
export const PDX_REGION = "pdx";

/** Centre of the city, for anything that wants one point (fast travel, region weather). */
export const PDX_CENTER = { lat: 45.5189, lon: -122.6793 };

/** An area in Portland: fills in the weather region, coordinates and source. */
export function pdx(zone: string, lat: number, lon: number, a: Omit<AreaDef, "zone" | "region" | "coords" | "source">): AreaDef {
  return { ...a, zone, region: PDX_REGION, coords: { lat, lon }, source: "hand:portland" };
}
