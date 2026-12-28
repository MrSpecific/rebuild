/** Shared, finite discoveries assembled from observed local conditions, without a GM call. */
import { HOUR } from "./config";
import { lightNow } from "./light";
import { coverOf } from "./shelter";
import { baseSurface, prosePick } from "./surfaces";
import type { AreaState } from "./state";
import type { AreaDef, Scenery, SceneryAction } from "./types";

export type LocalOpportunityKind = "windfall" | "rain_pool" | "river_drift" | "loose_sheet";
export interface LocalOpportunity {
  id: string; key: string; kind: LocalOpportunityKind; created: number; expires: number;
  source: { weather?: string; windKph: number; wetMm: number; river: number; surface: string };
  scenery: Scenery;
  advice: string;
  surveyed: string;
  finished: string;
}
export interface LocalOpportunityBook {
  checkedWindow?: number;
  nextAt?: number;
  lastKind?: LocalOpportunityKind;
  active?: LocalOpportunity;
}

/** Rules only use the current area's evidence; an urban tag alone does not imply a metal roof. */
export function eligibleLocalOpportunities(s: AreaState): LocalOpportunityKind[] {
  if (coverOf(s.area) !== "open" || s.fire || (s.ground?.snowCm ?? 0) >= 1 || s.ground?.ice) return [];
  const text = `${s.area.name} ${s.area.desc} ${(s.area.scenery ?? []).filter(x => !x.instance).map(x => x.desc).join(" ")}`;
  const kinds: LocalOpportunityKind[] = [], wind = s.weather?.windKph ?? 0;
  const wooded = s.area.tags?.includes("forest") || (s.area.environment?.treeCover ?? 0) >= 0.5 || /\b(trees|forest|woods|grove)\b/i.test(text);
  if (wind >= 30 && wooded) kinds.push("windfall");
  const rain = ["rain", "storm", "drizzle"].includes(s.weather?.condition ?? "");
  if ((s.weather?.tempC ?? -1) > 0 && (rain || (s.ground?.wetMm ?? 0) >= 3)
    && ["grass", "dirt", "leaves"].includes(baseSurface(s.area))) kinds.push("rain_pool");
  if ((s.ground?.river ?? 0) >= 0.65 && s.area.tags?.includes("water")
    && /\b(river|riverbank|Willamette|Columbia)\b/i.test(text)
    && /\b(riverbank|river bank|shore|beach|towpath)\b/i.test(text)
    && !/\b(bridge|roof|balcony)\b/i.test(s.area.name)) kinds.push("river_drift");
  if (wind >= 35 && /\b(sheet metal|corrugated[- ](?:metal|steel|iron)|tin roof|metal roofing)\b/i.test(text)) kinds.push("loose_sheet");
  return kinds;
}

/** Each instance stores its generated wording and rewards, so later visitors never reroll it. */
export function makeLocalOpportunity(s: AreaState, kind: LocalOpportunityKind, now: number): LocalOpportunity | undefined {
  if (!eligibleLocalOpportunities(s).includes(kind)) return;
  const window = Math.floor(now / (Math.max(1, s.config.localOpportunities.checkHours) * HOUR));
  const id = `local:${kind}:${window}`, key = `local_${kind}_${window}`;
  const pick = <T>(xs: readonly T[]) => prosePick(`${s.area.id}:${id}`, xs);
  const source = { weather: s.weather?.condition, windKph: s.weather?.windKph ?? 0,
    wetMm: s.ground?.wetMm ?? 0, river: s.ground?.river ?? 0, surface: baseSurface(s.area) };
  const available = `!${key}=done`, surveyed = `${available},${key}=surveyed`;
  const finish = (a: SceneryAction): SceneryAction => ({ ...a, set: { [key]: "done" }, once: "area", light: true });
  let scenery: Scenery, advice: string, inspected: string, finished: string;
  if (kind === "windfall") {
    const wood = pick([2, 3]);
    advice = "There are fallen boughs here. An axe will recover the thicker wood; you can gather the small sticks by hand. Taking either uses up the useful part of the pile.";
    inspected = advice;
    finished = "The fallen boughs have been stripped of useful wood. Only leaves and splinters remain.";
    scenery = {
      name: "the fallen boughs", keywords: ["fallen boughs", "windfall", "boughs"],
      desc: pick(["A forked bough lies beneath the trees, its fresh break pale against the bark.", "Several boughs have come down in the wind. Thick wood is tangled with smaller branches."]),
      actions: [
        finish({ verbs: ["chop", "cut"], label: "Cut the thicker boughs into firewood with an axe", when: available, needs: { item: "chop" }, energy: 5,
          give: { template: "firewood", qty: wood }, text: `You cut free ${wood} armfuls of firewood. The useful wood is gone; the rest is scattered splinters and leaves.` }),
        finish({ verbs: ["gather", "search"], label: "Gather the small wood by hand", when: available, energy: 3,
          give: { template: "firewood" }, text: "You gather an armful of small wood. The larger pieces split and crumble as you pull them apart; nothing else is worth carrying." }),
      ],
    };
  } else if (kind === "rain_pool") {
    advice = "Water has collected in a shallow hollow here. Two empty plastic bottles would hold what you can collect. It's untreated water; boil or purify it before drinking.";
    inspected = advice;
    finished = "The shallow rain pool has been scooped down to muddy dregs. There is no more to bottle from it.";
    scenery = {
      name: "the rainwater hollow", keywords: ["rainwater hollow", "rain pool", "rainwater pool"],
      desc: "Rainwater has collected in a shallow hollow. A few leaves float on the surface, with sediment beneath. It is not clean drinking water.",
      actions: [finish({ verbs: ["fill", "collect", "scoop"], label: "Bottle the untreated water", when: available, energy: 2,
        materials: [{ template: "empty_plastic_bottle", qty: 2 }], give: { template: "murky_water", qty: 2 },
        text: "You fill both bottles from the hollow, leaving only muddy dregs. The water needs boiling or purification before drinking." })],
    };
  } else if (kind === "river_drift") {
    advice = "High river water has left a tangled drift here. Survey it before cutting anything loose, or try hauling it free. Hauling risks a fall and recovers less usable wood.";
    inspected = "The drift's bindings have been checked. A blade can cut the snagged cord from firm ground; you don't need to step into the river.";
    finished = "The useful part of the river drift has been recovered. Only silt and small scraps remain.";
    scenery = {
      name: "the tangled river drift", keywords: ["tangled river drift", "river drift", "driftwood"],
      desc: "High water has pressed short lengths of wood and tangled cord against the bank. Some outer pieces are trapped beneath the weight of the pile.",
      actions: [
        { verbs: ["survey", "study"], label: "Check the snag from firm ground", when: `${available},!${key}=surveyed`, energy: 2, light: true,
          set: { [key]: "surveyed" }, text: "You trace the tangled cord from the bank. Cutting the upper loop will free the usable wood without stepping into the water." },
        finish({ verbs: ["cut"], label: "Cut the checked snag loose", when: surveyed, notYet: "Survey the river drift first, from firm ground.", needs: { item: "blade" }, energy: 3,
          give: [{ template: "firewood", qty: 2 }, { template: "paracord" }], text: "You cut the upper loop and recover two armfuls of wood and a usable length of cord. Only silt and small scraps remain." }),
        finish({ verbs: ["pull", "haul"], label: "Haul the drift free without cutting it", when: available, energy: 7,
          check: { stat: "str", skill: "athletics", dc: 13, damage: 3, retryMinutes: 10, fail: "The drift shifts and you slip against the bank. You retreat onto firm ground with a bruised knee; the useful wood is still caught." },
          give: { template: "firewood" }, text: "You haul an armful of wood onto firm ground. The tangled cord parts, and the remaining rotten pieces break apart." }),
      ],
    };
  } else {
    advice = "There's a loose metal sheet here. Survey the fixings, then use a prying tool to recover it. Pulling it down unchecked is possible, but the sharp edge can catch you.";
    inspected = "The sheet's fixings have been checked. The lower edge can be pried free without standing beneath it.";
    finished = "The loose sheet has been taken down. Bare fixings are all that remain.";
    scenery = {
      name: "the wind-torn sheet", keywords: ["wind-torn sheet", "loose sheet", "torn sheet"],
      desc: "A loose sheet of metal hangs from bent fixings. One edge is folded sharply; useful material, if you can get it down without catching that edge.",
      actions: [
        { verbs: ["survey", "study"], label: "Check where the sheet is still attached", when: `${available},!${key}=surveyed`, energy: 2, light: true,
          set: { [key]: "surveyed" }, text: "You check the fixings from the side. The lower edge can be levered free while you stay out from underneath." },
        finish({ verbs: ["pry", "salvage"], label: "Lever the checked sheet free", when: surveyed, notYet: "Survey the loose sheet before trying to lever it free.", needs: { item: "pry" }, energy: 4,
          give: { template: "scrap", qty: pick([3, 4]) }, text: "You work the lower fixings loose and lower the sheet to the ground. You fold the usable metal into pieces for carrying." }),
        finish({ verbs: ["pull"], label: "Pull the sheet free without checking it", when: available, energy: 7,
          check: { stat: "agi", skill: "crafting", dc: 14, damage: 4, retryMinutes: 10, fail: "The sheet twists and catches your arm. You step clear, leaving it hanging from the remaining fixings." },
          give: { template: "scrap", qty: 2 }, text: "You pull the sheet down, tearing it at the fixings. Two pieces of usable scrap survive the rough handling." }),
      ],
    };
  }
  scenery.instance = id;
  scenery.states = [
    { when: `${key}=done`, desc: finished, note: finished },
    { when: `${key}=surveyed`, desc: inspected, note: `${inspected} Inspect ${scenery.keywords[0]} for options.` },
    { when: available, desc: scenery.desc, note: `${scenery.desc} Inspect ${scenery.keywords[0]} for options.` },
  ];
  return { id, key, kind, created: now, expires: now + Math.max(1, s.config.localOpportunities.lifetimeHours) * HOUR,
    source, scenery, advice, surveyed: inspected, finished };
}

/** Reattach after loading metadata or replacing a world definition; never mutate the authored area. */
export function withLocalOpportunities(s: AreaState, area: AreaDef = s.area): AreaDef {
  const base = (area.scenery ?? []).filter(sc => !sc.instance?.startsWith("local:"));
  const active = s.localOpportunities.active;
  if (!active && base.length === (area.scenery ?? []).length) return area;
  return { ...area, scenery: [...base, ...(active ? [active.scenery] : [])] };
}

export function advanceLocalOpportunities(s: AreaState, now: number): void {
  const book = s.localOpportunities, cfg = s.config.localOpportunities;
  const poolGone = book.active?.kind === "rain_pool" && (s.ground?.ice || (s.weather?.tempC ?? 1) <= 0
    || s.weather?.condition === "heatwave" && (s.ground?.wetMm ?? 0) < 1);
  if (book.active && (now >= book.active.expires || poolGone)) {
    const old = book.active;
    delete s.scene[old.key];
    // These keys belong only to this generated instance. Player-owned loot is never removed.
    old.scenery.actions?.forEach((_, i) => delete s.sceneDone[`${old.id}:${i}`]);
    for (const e of s.entities.values()) {
      const retries = e.attrs?.sceneRetries as Record<string, number> | undefined;
      if (retries?.[`${s.area.id}:${old.id}`] !== undefined) { delete retries[`${s.area.id}:${old.id}`]; s.touch(e); }
    }
    delete book.active;
  }
  s.area = withLocalOpportunities(s);
  if (!cfg.enabled || book.active || now < (book.nextAt ?? 0) || !s.onlinePlayers().some(p => !p.attrs?.afar)) return;
  const window = Math.floor(now / (Math.max(1, cfg.checkHours) * HOUR));
  if (book.checkedWindow !== undefined && window <= book.checkedWindow) return;
  book.checkedWindow = window; // Repeated look/search requests and reloads cannot reroll a quiet window.
  const seed = `${s.area.id}:local:${window}`;
  if (prosePick(`${seed}:chance`, Array.from({ length: 100 }, (_, i) => i)) >= Math.max(0, Math.min(1, cfg.chance)) * 100) return;
  const candidates = eligibleLocalOpportunities(s).filter(kind => {
    const sc = makeLocalOpportunity(s, kind, now)!.scenery;
    return !(s.area.scenery ?? []).some(existing => existing.keywords.some(word => sc.keywords.includes(word)));
  });
  if (!candidates.length) return;
  const different = candidates.filter(kind => kind !== book.lastKind);
  const kind = prosePick(`${seed}:kind`, different.length ? different : candidates);
  book.active = makeLocalOpportunity(s, kind, now)!;
  book.lastKind = kind;
  book.nextAt = Math.max(book.active.expires, now + Math.max(1, cfg.renewHours) * HOUR);
  s.area = withLocalOpportunities(s);
}

/** Current, visible evidence only; no invented witnesses, distant rumors, or claims of untouched loot. */
export function localOpportunityPoint(s: AreaState, now: number) {
  const active = s.localOpportunities.active;
  if (!active || active.expires <= now || lightNow(s, now).level === "dark") return;
  const stage = s.scene[active.key];
  return { intent: `pt:now:${active.id}:${stage ?? "new"}`, text: `What do you make of ${active.scenery.name}?`,
    says: [stage === "done" ? active.finished : stage === "surveyed" ? active.surveyed : active.advice], now: true, weight: 96 };
}
