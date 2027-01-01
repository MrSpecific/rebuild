import { prosePick } from "./surfaces";
import { weatherChange } from "./weather-details";
/**
 * What the weather leaves behind: snow lying, puddles, ice, dry spells, and water in the creeks
 * and rivers.
 *
 * Nothing is stored. Given the hours of weather that led up to now (src/data/weather.ts works them
 * out, or fetches them), `groundFrom` plays them through once, so every room under the same sky
 * agrees, and a place nobody has visited for a week has a week's snow on it.
 *
 * The hours are real ones, like the weather itself, so a storm that lasts an evening floods the
 * creek for the rest of the night.
 *
 * Ways that cross water (Exit.water, set in src/world/crossings.ts) close while it's in flood.
 * Nobody is ever trapped by it: a crossing that's the only way back (`lastWay`) stays passable,
 * at a price.
 */
import { t as mk } from "./markup";
import { placeOf, roofed } from "./shelter";
import { AreaState, Out } from "./state";
import { traceKey } from "./traces";
import { HOUR, type GameConfig } from "./config";
import type { Exit, WeatherReport } from "./types";

/** One hour of weather that has been and gone. Precipitation is in millimetres of water. */
export interface SkyHour { tempC: number; mm: number; snow: boolean }

export interface Ground {
  /** Depth of lying snow. */
  snowCm: number;
  /** Water lying about on the surface, in millimetres: puddles and mud. */
  wetMm: number;
  /** What's lying about has frozen. */
  ice: boolean;
  /** How full the water is running, as a share of what floods it (1 and up: in flood). */
  stream: number;
  river: number;
  /** Change in snow depth over the last few hours. */
  snowChange: number;
  /** Days since any rain or snow to speak of. */
  dryDays: number;
}

export type WaterKind = "stream" | "river";

export function groundFrom(hours: SkyHour[], cfg: GameConfig["ground"]): Ground {
  const keep = (halfLife: number) => 0.5 ** (1 / halfLife);
  const [ks, kr, kw] = [keep(cfg.streamHalfLifeHours), keep(cfg.riverHalfLifeHours), keep(cfg.puddleHalfLifeHours)];
  let snow = 0, wet = 0, stream = 0, river = 0, dry = 0, ice = false;
  const depths: number[] = [];
  for (const h of hours) {
    let melt = 0;
    if (h.snow) snow += h.mm * cfg.snowCmPerMm;
    if (snow > 0) {
      const thaw = Math.max(0, h.tempC) * cfg.meltCmPerDegreeHour + (h.snow ? 0 : h.mm * cfg.rainMeltCmPerMm);
      melt = Math.min(snow, thaw);
      // Lying snow packs down under its own weight as well; that makes no water.
      snow = Math.max(0, (snow - melt) * (1 - Math.min(0.1, cfg.settlePerHour * (1 + snow / 10))));
    }
    const water = (h.snow ? 0 : h.mm) + melt / cfg.snowCmPerMm;
    stream = stream * ks + water;
    river = river * kr + water;
    wet = Math.min(cfg.puddleMaxMm, wet * (h.tempC <= 0 ? 1 : kw) + water);
    ice = h.tempC <= -1 ? wet >= cfg.puddleMm : h.tempC <= 1 && ice;
    dry = h.mm >= 0.2 ? 0 : dry + 1;
    depths.push(snow);
  }
  return {
    snowCm: snow, wetMm: wet, ice, stream: stream / cfg.streamFloodMm, river: river / cfg.riverFloodMm,
    snowChange: snow - (depths[depths.length - 1 - cfg.trendHours] ?? 0), dryDays: dry / 24,
  };
}

/** Weather an admin has asked for, as if it had been at it for a while (@weather). */
export interface PretendSky { kind: "clear" | "rain" | "storm" | "snow"; hours: number }

export const PRETEND: Record<PretendSky["kind"], { report: WeatherReport; hour: SkyHour }> = {
  clear: { report: { condition: "clear", tempC: 16, windKph: 8, mm: 0, source: "admin" }, hour: { tempC: 16, mm: 0, snow: false } },
  rain: { report: { condition: "rain", tempC: 9, windKph: 18, mm: 4, source: "admin" }, hour: { tempC: 9, mm: 4, snow: false } },
  storm: { report: { condition: "storm", tempC: 10, windKph: 55, mm: 9, source: "admin" }, hour: { tempC: 10, mm: 9, snow: false } },
  snow: { report: { condition: "snow", tempC: -3, windKph: 12, mm: 2, source: "admin" }, hour: { tempC: -3, mm: 2, snow: true } },
};

export const skyFlag = (region: string) => `sky:${region}`;

/** The admin's weather for this region, if they've set any. */
export function pretendSky(flags: AreaState["worldFlags"], region: string): PretendSky | undefined {
  const [kind, hours] = String(flags[skyFlag(region)] ?? "").split(" ");
  if (!kind || !(kind in PRETEND)) return undefined;
  return { kind: kind as PretendSky["kind"], hours: Math.max(1, Math.min(240, Number(hours) || 12)) };
}

// ---------- Water across the way ----------

/** Is this way under water just now? */
export function flooded(s: AreaState, x: Exit): boolean {
  return !!x.water && !!s.ground && s.ground[x.water.kind] >= 1;
}

/** Under water, and there's another way round: nobody's crossing till it drops. */
export function floodShut(s: AreaState, x: Exit): boolean {
  return flooded(s, x) && !x.water!.lastWay;
}

export function floodText(s: AreaState, x: Exit): string {
  const over = (s.ground?.[x.water!.kind] ?? 1) - 1;
  const how = over > 0.5 ? "It isn't coming down any time soon." : over > 0.15 ? "It'll be a good while going down." : "It's only just too high.";
  return `${x.water!.kind === "river" ? `${cap(x.water!.name)} is in flood, brown and fast, with whole trees going by in it. Nobody's crossing that.` : `${cap(x.water!.name)} is in flood. Where the way ${x.dir} crosses there's just brown water, going very fast.`} ${how}`;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Which water runs through here, from what the place says about itself. */
export function waterHere(s: AreaState): WaterKind | undefined {
  const a = s.area;
  if (!a.outdoor) return undefined;
  const crossing = a.exits.find((x) => x.water)?.water?.kind;
  if (crossing) return crossing;
  if (!a.tags?.includes("water") || a.exits.some((x) => x.dir === "down" && x.kind === "climb")) return undefined; // up on a roof or a bridge deck
  if (/\b(creek|stream|slough|canal|weir|marsh|reeds|millpond)\b/i.test(`${a.name} ${a.desc}`)) return "stream";
  return undefined;
}

// ---------- How it looks ----------

/** How the ground is, in a few words, for the game master and the radio. */
export function groundWords(g: Ground | undefined): string[] {
  if (!g) return [];
  const out: string[] = [];
  if (g.snowCm >= 1) out.push(`${Math.max(1, Math.round(g.snowCm / 2.54))} inch${g.snowCm < 3.8 ? "" : "es"} of snow lying`);
  if (g.ice) out.push("ice");
  else if (g.wetMm >= 4) out.push("sodden ground");
  if (g.stream >= 1) out.push("creeks in flood");
  if (g.river >= 1) out.push("rivers in flood");
  if (g.dryDays >= 5) out.push("very dry");
  return out;
}

/** What the weather has left on the ground here. At most two sentences. */
export function groundLine(s: AreaState): string | undefined {
  const g = s.ground, a = s.area;
  if (!g || !a.outdoor) return undefined;
  const under = roofed(s);
  const cfg = s.config.ground;
  const soft = !!a.tags?.includes("wild");
  const lines: string[] = [], pick = (what: string, ...xs: string[]) => prosePick(`${a.id}:${what}`, xs);
  const thawing = g.snowChange < -0.5 && (s.weather?.tempC ?? 0) > 0;
  if (under) { if (g.snowCm >= 3) lines.push("Snow has blown in along the edges, and stops where the roof starts."); }
  else if (g.snowCm >= cfg.deepSnowCm * 2.5) lines.push(thawing ? "The drifts are sinking and dripping, still higher than your knees." : soft ? "Snow lies thigh-deep, and nothing has crossed it but birds." : "Snow lies thigh-deep, and the cars are only shapes under it.");
  else if (g.snowCm >= cfg.deepSnowCm) lines.push(thawing ? "Deep snow is going to slush, and everything drips." : "Snow lies deep over everything. Walking is work.");
  else if (g.snowCm >= 3) lines.push(thawing ? "The snow has gone grey and wet, with the ground coming through." : pick("snow", "Snow covers the ground and squeaks underfoot.", "There's snow on the ground, enough to leave tracks in.", "There's snow down, and it creaks when you walk."));
  else if (g.snowCm >= 1) lines.push(thawing ? "The last of the snow hangs on in the shade." : pick("dusting", "A thin skin of snow lies over everything.", "There's a dusting of snow."));
  else if (g.ice) lines.push(soft ? "The mud has frozen into ridges." : "The puddles have frozen, and the ground shines.");
  else if (g.wetMm >= 4) lines.push(soft ? pick("mud", "The ground is sodden, and sucks at your boots.", "The ground's gone soft, and your boots come up heavy.")
    : pick("wet", "There are puddles everywhere.", "Water stands in every low place.", "You have to walk round the puddles."));
  else if (g.dryDays >= 5 && soft && (s.weather?.tempC ?? 0) >= 15) lines.push("It hasn't rained in days. The grass is like paper.");
  const w = waterHere(s), flood = floodLine(s);
  if (flood) lines.push(flood);
  else if (w && g[w] >= cfg.high) lines.push("The water is running high.");
  return lines.length ? lines.join(" ") : undefined;
}

/** The water's over its banks. Said every time: it's no place to be. */
export function floodLine(s: AreaState): string | undefined {
  const w = waterHere(s);
  if (!w || !s.ground || s.ground[w] < 1) return undefined;
  return w === "river" ? "The river is in flood, up over its edges and full of timber." : "The water is in flood, brown and loud and far wider than it should be.";
}

/** The sky has moved on. Tell people out in it about anything they'd notice. */
export function takeSky(s: AreaState, weather: WeatherReport, ground: Ground | undefined): Out {
  const out = new Out();
  const before = s.ground;
  const change = weatherChange(s.weather, weather);
  if (change && s.area.outdoor && !roofed(s)) {
    for (const player of s.onlinePlayers()) if (placeOf(s, player).cover === "open") out.to(player.id, change);
  }
  s.weather = weather;
  s.ground = ground;
  // A snowman stands as long as there's snow for it to stand in, and no longer.
  const man = s.traces[traceKey("snow", "man")];
  if (man && ground) {
    if (ground.snowCm >= 1) man.until = Math.max(man.until, s.now + 48 * HOUR);
    else if (before && before.snowCm >= 1) Object.assign(man, { until: s.now + 24 * HOUR, note: "Two bottle caps and a stick lie in a wet patch, where somebody had a friend." });
  }
  if (!before || !ground || !s.area.outdoor) return out;
  const w = waterHere(s);
  if (w && before[w] < 1 && ground[w] >= 1) out.room(mk("warn", w === "river" ? "The river has come up over its edges. It's in flood." : "The water has come up fast. It's over its banks."));
  else if (w && before[w] >= 1 && ground[w] < 1) out.room("The flood has gone down, and left a tidemark of sticks and plastic.");
  if (roofed(s)) return out;
  const deep = s.config.ground.deepSnowCm;
  if (before.snowCm < 1 && ground.snowCm >= 1) out.room("The snow has started to lie.");
  else if (before.snowCm < deep && ground.snowCm >= deep) out.room("The snow is getting deep.");
  else if (before.snowCm >= 1 && ground.snowCm < 1) out.room("The last of the snow has gone.");
  return out;
}

/** How much harder walking is out here: 1 on clear ground, up to 2 in deep snow. */
export function footing(s: AreaState): number {
  if (roofed(s) || !s.ground) return 1;
  const cfg = s.config.ground;
  const snow = s.ground.snowCm < cfg.deepSnowCm / 2 ? 0 : Math.min(1, s.ground.snowCm / (cfg.deepSnowCm * 3));
  const mud = s.area.tags?.includes("wild") && !s.ground.ice && s.ground.wetMm >= 4 ? 0.25 : 0;
  const ice = s.ground.ice ? 0.3 : 0;
  return 1 + Math.max(snow, mud, ice);
}

/** Too soaked or snowed under for the place itself to burn. */
export function tooWetToBurn(s: AreaState): boolean {
  return !roofed(s) && !!s.ground && (s.ground.snowCm >= 2 || s.ground.wetMm >= 4);
}
