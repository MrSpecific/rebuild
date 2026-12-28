import { burdenOf } from "./carry";
import { HYGIENE, changeHygiene, hygieneOf, hairWords } from "./hygiene";
import { addStatus, hasStatus, removeStatus } from "./statuses";
import { isAlive, isAwake, Out, type AreaState } from "./state";
import { reveal } from "./stealth";
import { cancelCompression } from "./bleeding";
import { sceneryWater, sceneDesc } from "./interact";
import { waterScenery, waterReachable } from "./place-features";
import { wetHere } from "./fire";
import { tripOf } from "./trips";
import type { Entity } from "./types";

export interface WashingWater { name: string; bath: boolean; swim: boolean; clean: boolean; cold: boolean; dry?: boolean; unavailable?: string }
/** Facilities are authored. Ordinary accessible water scenery supports a quick wash only. */
export function washingWater(s: AreaState, query = ""): WashingWater | undefined {
  const q = query.toLowerCase().replace(/^(?:in|at|with|from|using)\s+(?:the\s+)?/, "").replace(/^the\s+/, "").trim();
  const site = s.area.bathing;
  if (site && (!q || q === "water" || site.keywords.some(k => k === q) || site.name.toLowerCase() === q)) return { name: site.name, bath: true, swim: !!site.swim, clean: !!site.clean, cold: !!site.cold };
  const sources = (s.area.scenery ?? []).filter(waterScenery);
  const matching = sources.filter(sc => !q || q === "water" || sc.keywords.some(k => k.toLowerCase() === q) || sc.name.toLowerCase().replace(/^the /, "") === q);
  const sc = matching.find(sc => sceneryWater(s, sc, wetHere(s))) ?? matching[0];
  if (!sc) return;
  const water = sceneryWater(s, sc, wetHere(s));
  return { name: sc.name, bath: false, swim: false, clean: water === "clean", cold: false, dry: !water,
    ...(!water && !waterReachable(sc, sceneDesc(s, sc)) ? { unavailable: "You can see the water, but cannot safely reach it from here." }
      : !water && sc.waterSource ? { unavailable: "That water source is not available yet. Check what needs repairing first." } : {}) };
}

function blocked(s: AreaState, me: Entity, now: number, realNow: number, fighting: boolean): string | undefined {
  if (!isAlive(me) || !isAwake(me, now) || me.conditions?.resting === "sleep") return "You need to be awake for that.";
  if (me.conditions?.bound) return "You need your hands free first.";
  if (fighting) return "Find a quiet moment away from the fight first.";
  if (tripOf(s, me) || me.attrs?.transitAt !== undefined || me.attrs?.searching) return "Finish travelling or searching first.";
  if ((hygieneOf(me).readyAt ?? 0) > realNow) return "Give yourself a moment before washing or grooming again.";
}
function done(s: AreaState, me: Entity, now: number, realNow: number, out: Out, action: string): Out {
  changeHygiene(s, me);
  me.hygiene!.readyAt = realNow + HYGIENE.actionCooldownMs;
  cancelCompression(s, me, out, now);
  delete me.conditions?.resting;
  reveal(s, me);
  out.event({ type: "use", at: now, actor: me.id, text: `${me.name}: ${action}`, data: { interaction: "hygiene", action } });
  return out;
}
export function washAt(s: AreaState, me: Entity, mode: "wash" | "bathe" | "swim", source: WashingWater, now: number, realNow: number, fighting = false): Out {
  const out = new Out(), why = blocked(s, me, now, realNow, fighting);
  if (why) return out.to(me.id, why);
  if (source.dry) return out.to(me.id, source.unavailable ?? "There's no water here to wash with; the basin is dry.");
  if (mode === "bathe" && !source.bath) return out.to(me.id, "You can wash here, but there's no suitable place for a full bath. Try the wash tubs at the Pump House Yard.");
  if (mode === "swim") {
    if (!source.swim) return out.to(me.id, "This isn't a suitable swimming spot. The sheltered bathing steps at River Landing have a marked swimming area.");
    if (s.weather?.condition === "storm" || s.ground?.ice) return out.to(me.id, "The conditions are unsafe for swimming. Stay out of the water for now.");
    if (burdenOf(s, me).tier || (me.needs?.energy ?? 0) < 25) return out.to(me.id, "Put down some weight and rest before swimming; you need spare carrying capacity and at least 25 energy.");
    if ((me.conditions?.bleeding?.until ?? 0) > now) return out.to(me.id, "Tend your bleeding before going for a swim.");
  }
  const cost = mode === "swim" ? 12 : mode === "bathe" ? 4 : 1;
  if (!me.needs || (me.needs.energy ?? 100) < cost) return out.to(me.id, "You're too exhausted. Rest first.");
  const soap = mode !== "swim" && s.countOf(me.id, "washing_soap") > 0;
  const full = mode !== "wash", clean = source.clean;
  changeHygiene(s, me, -(soap ? 100 : full ? 70 : 35), -(soap || full ? 100 : 55));
  if (!clean) me.hygiene!.dirt = Math.max(10, me.hygiene!.dirt);
  if (soap) s.consume(me.id, "washing_soap", 1);
  me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - cost);
  removeStatus(s, me, "smoke", out);
  if (full) {
    addStatus(s, me, "wet", now, out);
    if (source.cold || (s.weather?.tempC ?? 18) < 12) { removeStatus(s, me, "warm", out); addStatus(s, me, "chilled", now, out); }
  }
  if (me.hygiene!.dirt < 25) addStatus(s, me, "refreshed", now, out);
  const verb = mode === "swim" ? "swim a short circuit and climb back out at" : mode === "bathe" ? "bathe at" : "wash at";
  out.to(me.id, `You ${verb} ${source.name}${soap ? ", working soap through the grime" : ""}. ${clean ? "The dirt and blood rinse away." : "The worst comes off, though the water leaves a little silt."}${me.conditions?.bleeding ? " Your wound is still bleeding; washing hasn't treated it." : ""}`);
  out.room(`${me.name} ${mode === "swim" ? "swims a short circuit and climbs out" : mode === "bathe" ? "takes a bath" : "washes up"} at ${source.name}.`, me.id);
  return done(s, me, now, realNow, out, mode);
}

/** Self-care grammar deliberately leaves washing dishes and cutting scenery to authored actions. */
export function hygieneAction(s: AreaState, me: Entity, line: string, now: number, realNow: number, fighting: boolean): Out | undefined {
  const q = line.trim().toLowerCase().replace(/[.!?]+$/, "");
  const hair = /^(?:cut|trim) (?:my |your )?hair(?: (short|cropped|shaved))?$/.exec(q) ?? /^haircut(?: (short|cropped|shaved))?$/.exec(q);
  const shave = /^(?:shave (?:my |your )?head|shave hair)$/.test(q);
  const dry = /^(?:dry(?: (?:off|myself|me))?|towel off)$/.test(q);
  if (hair || shave || dry) {
    const out = new Out(), why = blocked(s, me, now, realNow, fighting);
    if (why) return out.to(me.id, why);
    if (dry) {
      if (!hasStatus(me, "wet", now)) return out.to(me.id, "You're already dry.");
      if (!s.held(me.id).some(e => e.template === "bath_towel" || e.template === "rag")) return out.to(me.id, "You need a towel or rag at hand to dry off. Otherwise, let yourself air-dry.");
      removeStatus(s, me, "wet", out);
      return done(s, me, now, realNow, out.to(me.id, "You dry your skin and wring out your clothing. If you're chilled, warm up by a fire."), "dry off");
    }
    const mm = shave || hair?.[1] === "shaved" ? 0 : hair?.[1] === "cropped" ? 8 : 30;
    if (hygieneOf(me).hairMm <= mm) return out.to(me.id, "Your hair is already that short. It needs time to grow before another trim.");
    const tool = s.held(me.id).find(e => mm === 0 ? e.template === "grooming_razor" : ["grooming_shears", "utility_shears", "grooming_razor"].includes(e.template ?? ""));
    if (!tool) return out.to(me.id, mm === 0 ? "You need a grooming razor at hand to shave your head." : "You need grooming scissors, utility shears, or a grooming razor at hand to cut your hair.");
    changeHygiene(s, me); me.hygiene!.hairMm = mm;
    out.to(me.id, `You carefully ${mm === 0 ? "shave your head" : "cut your hair"} with ${tool.name}. You now have ${hairWords(me)}.`);
    out.room(`${me.name} tidies their hair with ${tool.name}.`, me.id);
    return done(s, me, now, realNow, out, "haircut");
  }
  const match = /^(wash|rinse|bathe|bath|swim)(?:\s+(.*))?$/.exec(q);
  const natural = /^(?:go swimming|go for a swim|have a swim|take a bath|have a bath|have a wash)$/.test(q);
  if (!match && !natural) return;
  const mode = /swim/.test(match?.[1] ?? q) ? "swim" : /bath/.test(match?.[1] ?? q) ? "bathe" : "wash";
  const target = (match?.[2] ?? "").replace(/^(?:(?:my|your)\s+)?(?:self|myself|me|face|hands|body|hair|clothes|up)(?:\s+|$)/, "");
  const water = washingWater(s, target);
  if (water) return washAt(s, me, mode, water, now, realNow, fighting);
  if (target && mode === "wash") return; // e.g. wash dishes, a quest interaction
  return new Out().to(me.id, "There's no accessible washing water here. Try the wash tubs at the Pump House Yard or the bathing steps at River Landing.");
}
