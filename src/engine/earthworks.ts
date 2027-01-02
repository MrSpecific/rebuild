import { cacheHiddenFrom } from "./bases";
import { isWorn } from "./carry";
import { qualityOf } from "./capabilities";
import { HOUR } from "./config";
import { fishingWater } from "./fishing-habitat";
import { changeHygiene } from "./hygiene";
import { toolsFor, wear } from "./interact";
import { lootItems, offerLoot } from "./loot";
import { commandLink } from "./markup";
import { showMenu } from "./menus";
import { strenuousNeedProblem } from "./need-pressure";
import { practice } from "./progression";
import { AreaState, Out, isAwake, isBody, newId } from "./state";
import { canSee } from "./stealth";
import { baseSurface } from "./surfaces";
import type { Entity } from "./types";
import { WORK_INTERVAL_MS } from "./work-cooldowns";

export const DIGGING = { energy: 4, intervalMs: WORK_INTERVAL_MS.digging, maxSites: 16, findInterval: HOUR, findChance: 0.35, cacheChance: 0.025 };

export function diggingGround(s: AreaState): { name: string; effort: number; hard: boolean } | undefined {
  const surface = baseSurface(s.area);
  if (!s.area.outdoor || ["boards", "floor"].includes(surface)) return;
  const hard = ["stone", "pavement"].includes(surface);
  return { name: surface === "sand" ? "sand" : surface === "stone" ? "rocky ground" : hard ? "broken paving and rubble" : surface === "gravel" ? "gravel" : "soil",
    effort: (surface === "sand" ? 6 : hard ? 24 : surface === "gravel" ? 18 : 12) * (s.ground?.ice ? 1.5 : 1), hard };
}

export function diggingProblem(s: AreaState, me: Entity): string | undefined {
  const ground = diggingGround(s);
  if (!ground) return "There is no accessible ground to dig here. Find an outdoor patch of earth.";
  const tool = toolsFor(s, me, "dig")[0];
  if (!tool) return "You need a digging tool, such as a shovel or hand trowel.";
  if (ground.hard && !toolsFor(s, me, "dig").some(e => qualityOf(e, "dig") >= 4 || qualityOf(e, "pry") >= 3)) return "This hard surface needs a pickaxe or crowbar to break through.";
  return strenuousNeedProblem(s, me) ?? ((me.needs?.energy ?? 100) < DIGGING.energy ? "You're too tired to dig. Rest, eat, or drink before continuing; the work will wait." : undefined);
}

export const earthSites = (s: AreaState, me: Entity) => s.here().filter(e => e.excavation && canSee(s, me, e, s.now) && !cacheHiddenFrom(s, me, e));
const ready = (e: Entity) => !!e.excavation && !e.excavation.sealed && e.excavation.work >= e.excavation.required;
const label = (e: Entity) => e.excavation!.size === "grave" ? "grave" : "hole";

function describe(s: AreaState, site: Entity): void {
  const x = site.excavation!;
  site.container!.closed = x.sealed || x.work < x.required;
  if (x.sealed) {
    const who = x.dedication;
    site.name = x.marker === "marked" ? `a marked ${label(site)}${typeof who === "string" ? ` for ${who}` : ""}` : x.marker === "hidden" ? "a concealed burial site" : "a mound of freshly turned earth";
    site.desc = x.marker === "marked" ? "A wooden marker stands at the head of the filled grave." : x.marker === "hidden" ? "The loose earth has been tamped down and scattered with material from the surrounding ground." : "Loose earth has been heaped back into a freshly dug hole. There is no marker.";
    site.desc += " You would need to dig it up to reach anything beneath it.";
  } else {
    site.name = `a ${ready(site) ? "dug" : "partly dug"} ${label(site)}`;
    site.desc = ready(site) ? `An open ${label(site)}, with the spoil piled alongside. You can bury things here or fill it back in.` : `Someone has started a ${label(site)} here. It is ${Math.floor(x.work / x.required * 100)}% dug; more work is needed.`;
  }
  site.keywords = [label(site), "hole", "digging site", ...(x.sealed ? ["burial", "mound", "grave"] : [])];
  s.touch(site);
}

function work(s: AreaState, me: Entity, site: Entity, now: number, realNow: number, uncover: boolean): Out {
  const out = new Out(), problem = diggingProblem(s, me);
  if (problem) return out.to(me.id, problem);
  const last = me.attrs?.dugAt as number | undefined;
  if (last !== undefined && realNow - last < DIGGING.intervalMs) return out.to(me.id, "You're still shifting the last load of earth. Give it a few seconds.");
  const ground = diggingGround(s)!;
  const tool = toolsFor(s, me, "dig").find(e => !ground.hard || qualityOf(e, "dig") >= 4 || qualityOf(e, "pry") >= 3)!;
  (me.attrs ??= {}).dugAt = realNow;
  (me.needs ??= { hunger: 0, thirst: 0 }).energy = (me.needs?.energy ?? 100) - DIGGING.energy;
  if (me.conditions) delete me.conditions.resting;
  changeHygiene(s, me, 2);
  s.touch(me);
  const x = site.excavation!, effort = qualityOf(tool, "dig");
  if (site.attrs?.cache) x.knownBy = [...new Set([...(x.knownBy ?? []), ...witnesses(s, me)])];
  if (uncover) x.uncover = Math.min(x.required / 2, (x.uncover ?? 0) + effort);
  else x.work = Math.min(x.required, x.work + effort);
  wear(s, me, tool, out);
  const done = uncover ? x.uncover! >= x.required / 2 : x.work >= x.required;
  out.to(me.id, `You work through the ${ground.name} with ${tool.name}.${s.ground?.ice ? " The frozen ground makes each stroke harder." : ""}`);
  out.room(`${me.name} works at ${site.name}.`, me.id);
  if (done) {
    if (uncover) {
      x.sealed = false; delete x.uncover; delete x.marker;
      delete site.attrs!.cache;
    }
    describe(s, site);
    out.to(me.id, `The ${label(site)} is ${uncover ? "uncovered" : "ready"}.`);
    if (uncover) {
      const contents = s.contents(site.id);
      for (const item of contents) { item.loc = { area: s.area.id }; s.touch(item); }
      if (contents.length) out.to(me.id, "You bring the buried contents clear of the hole and set them beside it.");
      // Protect a recovered body's gear, not just the body itself, from immediate NPC looting.
      const finds = contents.flatMap(item => {
        const gear = isBody(item) ? lootItems(s, item) : [];
        return gear.length ? gear : [item];
      });
      offerLoot(s, me, finds, out, "Unearthed belongings");
    }
    else discover(s, me, site, now, out);
    practice(s, me, "survival", now, out);
  } else {
    describe(s, site);
    const percent = Math.floor((uncover ? x.uncover! / (x.required / 2) : x.work / x.required) * 100);
    out.to(me.id, `${percent}% ${uncover ? "uncovered" : "dug"}. ${commandLink(`dig ${uncover ? "up " : ""}#${site.id}`, "Keep digging")}.`);
  }
  return out.event({ type: "craft", at: now, actor: me.id, target: site.id, text: `${me.name} ${uncover ? "uncovered" : "dug at"} ${site.name}`, data: { activity: "digging" } });
}

function discover(s: AreaState, me: Entity, site: Entity, now: number, out: Out): void {
  const x = site.excavation!;
  if (x.searched) return;
  x.searched = true; s.touch(site);
  // One shared chance per hour, not one chance per player or per shovel stroke.
  if (now - (s.interactionClock.digFind ?? -Infinity) < DIGGING.findInterval) return;
  s.interactionClock.digFind = now;
  const roll = s.rng.next();
  if (roll >= DIGGING.findChance) return;
  const ground = diggingGround(s)!;
  const coast = fishingWater(s.area) === "coast";
  const salvage = baseSurface(s.area) === "pavement" || (s.area.environment?.buildingDensity ?? 0) >= 0.4
    || s.area.tags?.some(tag => ["loot:scrap", "ruins", "industrial"].includes(tag));
  const templates = roll < DIGGING.cacheChance ? ["canned_food", "bandage", "dollars"]
    : [s.rng.pick(ground.name === "sand" ? coast ? ["razor_clams", "razor_clams", "fish_hook"] : ["flint", "scrap"] : salvage ? ["pipe", "scrap", "nails"] : ["flint", "bone", "scrap", "worms", "worms"])!];
  const finds = templates.map(id => s.spawn(id, { area: s.area.id }, now));
  out.to(me.id, roll < DIGGING.cacheChance ? "Your tool catches a buried, rusted tin. Inside, someone wrapped a few supplies against the damp." : `As you clear the hole, you uncover ${finds[0]!.name}.`);
  offerLoot(s, me, finds, out, roll < DIGGING.cacheChance ? "Buried cache" : "Digging finds");
}

export function dig(s: AreaState, me: Entity, args: string, now: number, realNow: number): Out {
  const out = new Out();
  let q = args.trim().replace(/^(?:a|the)\s+/i, "");
  const uncover = /^up\s+/i.test(q); if (uncover) q = q.replace(/^up\s+/i, "");
  const sites = earthSites(s, me);
  const named = q && s.find(q, sites);
  if (!named && !uncover && !/^(?:new )?(?:hole|grave|sand|ground|earth|soil)?$/i.test(q)) return out.to(me.id, `You're not sure what "${args}" would involve. Try 'dig hole', 'dig grave', or 'dig up <grave>'.`);
  const problem = diggingProblem(s, me); if (problem) return out.to(me.id, problem);
  if (named && (uncover || !/^(?:hole|grave)$/i.test(q))) {
    if (named.excavation!.sealed && !uncover) return out.to(me.id, `It is filled in. ${commandLink(`dig up #${named.id}`, "Dig it up")}.`);
    if (!named.excavation!.sealed && ready(named)) return out.to(me.id, "That hole is already open and ready. Bury something, fill it in, or 'dig new hole'.");
    return work(s, me, named, now, realNow, named.excavation!.sealed);
  }
  if (uncover) return out.to(me.id, "You don't see that burial site here.");
  if (!/^(?:new )?(?:hole|grave|sand|ground|earth|soil)?$/i.test(q)) return out.to(me.id, "Try 'dig hole', 'dig grave', or 'dig up <grave>'.");
  const size = /grave/i.test(q) ? "grave" : "hole";
  let site = !/^new /i.test(q) ? sites.find(e => e.excavation!.size === size && !e.excavation!.sealed && !ready(e)) : undefined;
  if (!site) {
    if (s.here().filter(e => e.excavation).length >= DIGGING.maxSites) return out.to(me.id, "There are too many excavations here. Reuse one, or fill an empty hole first.");
    if (realNow - Number(me.attrs?.dugAt ?? -Infinity) < DIGGING.intervalMs) return out.to(me.id, "Finish shifting the last load of earth before starting another hole.");
    site = s.add({ id: newId("hole"), kind: "item", name: `a partly dug ${size}`, keywords: [size, "hole"], desc: "Freshly disturbed ground.",
      loc: { area: s.area.id }, updatedAt: now, fixed: true, item: { weight: 0, value: 0 }, container: { capacity: size === "grave" ? 600 : 40, closed: true },
      excavation: { size, work: 0, required: diggingGround(s)!.effort * (size === "grave" ? 3 : 1), sealed: false, searched: false }, attrs: { by: me.name } });
  }
  return work(s, me, site, now, realNow, false);
}

type Marker = "marked" | "unmarked" | "hidden";
export function bury(s: AreaState, me: Entity, args: string, now: number, visible: Entity[]): Out {
  const out = new Out(), problem = diggingProblem(s, me);
  if (problem) return out.to(me.id, problem);
  const mode = /\s+(marked|unmarked|hidden)$/i.exec(args)?.[1]?.toLowerCase() as Marker | undefined;
  const target = args.replace(/\s+(marked|unmarked|hidden)$/i, "").trim();
  const [what, where] = target.split(/\s+in\s+/i);
  const item = s.find(what ?? "", [...s.held(me.id), ...visible].filter(e => e.kind === "item" && !e.fixed && !e.disposal));
  if (!item) return out.to(me.id, "Bury which item or corpse? Living people and animals cannot be buried.");
  if (isWorn(me, item) || [me.equipment?.weapon, me.equipment?.offhand, me.equipment?.armor].includes(item.id)) return out.to(me.id, "Unequip it before burying it.");
  const body = isBody(item), sites = earthSites(s, me).filter(ready);
  const site = where ? s.find(where, sites) : sites.find(e => !s.contents(e.id).length && (!body || e.excavation!.size === "grave"));
  if (!site || body && site.excavation!.size !== "grave") return out.to(me.id, `You need a finished ${body ? "grave" : "hole"} first. ${commandLink(body ? "dig grave" : "dig hole", body ? "Dig a grave" : "Dig a hole")}.`);
  const projectiles = body ? lootItems(s, item).filter(e => e.loc.area) : [];
  const projectileWeight = projectiles.reduce((n, e) => n + (e.item?.weight ?? 0) * (e.item?.qty ?? 1), 0);
  if ((item.item?.weight ?? 0) * (item.item?.qty ?? 1) + s.carried(item.id) + s.carried(site.id) + projectileWeight > site.container!.capacity) return out.to(me.id, `It will not fit in that excavation. ${site.excavation!.size === "hole" ? "Dig a grave for a larger load, or bury fewer items." : "Lighten the load or use another disposal method."}`);
  if (body && !mode) {
    s.touch(me);
    return out.to(me.id, showMenu(me, { title: `How will you bury ${item.name}?`, options: [
      { label: "Mark the grave (one plank or armful of firewood)", cmd: `bury #${item.id} in #${site.id} marked` },
      { label: "Leave an unmarked mound", cmd: `bury #${item.id} in #${site.id} unmarked` },
      { label: "Conceal the disturbed ground", cmd: `bury #${item.id} in #${site.id} hidden` },
    ] }));
  }
  const marker = mode ?? "unmarked";
  const wood = marker === "marked" ? [...s.held(me.id), ...visible].find(e => ["plank", "firewood"].includes(e.template ?? "") && !e.fixed && e !== item
    && !isWorn(me, e) && ![me.equipment?.weapon, me.equipment?.offhand, me.equipment?.armor].includes(e.id)) : undefined;
  if (marker === "marked" && !wood) return out.to(me.id, "You need a plank or an armful of firewood for a grave marker. You can also leave it unmarked or hidden.");
  if (wood) { if ((wood.item?.qty ?? 1) > 1) { wood.item!.qty!--; s.touch(wood); } else s.remove(wood.id); }
  // Recoverable projectiles belong with the body; do not leave them floating beside a sealed grave.
  for (const p of projectiles) { p.loc = { in: item.id }; s.touch(p); }
  item.loc = { in: site.id }; s.touch(item);
  (me.needs ??= { hunger: 0, thirst: 0 }).energy = (me.needs?.energy ?? 100) - DIGGING.energy; s.touch(me);
  seal(s, me, site, marker);
  return out.to(me.id, `You lower ${item.name} into the ${label(site)} and replace the earth. ${marker === "marked" ? "You set a wooden marker at its head." : marker === "hidden" ? "You smooth the ground and disguise the disturbed patch. Anyone watching still knows where it is." : "You leave the mound unmarked."}`)
    .room(`${me.name} buries ${item.name}.`, me.id)
    .event({ type: "put", at: now, actor: me.id, target: item.id, text: `${me.name} buried ${item.name}`, data: { activity: "burial", marker } });
}

function seal(s: AreaState, me: Entity, site: Entity, marker: Marker): void {
  site.excavation!.sealed = true; site.excavation!.marker = marker;
  const name = s.contents(site.id).find(isBody)?.attrs?.wasName;
  site.excavation!.dedication = typeof name === "string" ? name : undefined;
  site.excavation!.knownBy = [...new Set([me.id, ...witnesses(s, me)])];
  Object.assign(site.attrs!, { by: me.name, cache: marker === "hidden" });
  describe(s, site);
}

const witnesses = (s: AreaState, me: Entity) => s.here().filter(p => p.player?.online && isAwake(p, s.now) && canSee(s, p, me, s.now)).map(p => p.id);

export function fillHole(s: AreaState, me: Entity, query: string): Out {
  const out = new Out(), site = s.find(query.replace(/^in\s+/i, ""), earthSites(s, me));
  if (!site) return out.to(me.id, "You don't see that hole here.");
  const problem = diggingProblem(s, me); if (problem) return out.to(me.id, problem);
  if (site.excavation!.sealed) return out.to(me.id, "It is already filled in.");
  (me.needs ??= { hunger: 0, thirst: 0 }).energy = (me.needs?.energy ?? 100) - DIGGING.energy; s.touch(me);
  if (s.contents(site.id).length) seal(s, me, site, "unmarked");
  else s.remove(site.id);
  return out.to(me.id, "You shovel the spoil back in and tamp the ground down.").room(`${me.name} fills in a hole.`, me.id);
}
