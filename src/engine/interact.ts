import { tideShut, tideRefusal, tideReport } from "./tides";
import { yourOwn } from "./item-names";
/**
 * Doing things to the world: tools by capability (a pipe pries, badly; a crowbar pries well),
 * scenery with stateful, multi-step actions (oil the levers, then pull them), and exits that open
 * when a puzzle is solved. All of it is data on the area (types.ts: Scenery, SceneryAction).
 */
import { salvageMods } from "./gear-mods";
import { CAPABILITIES, allWith, can, isCapability, qualityOf, templatesWith, type Capability } from "./capabilities";
import { TEMPLATES } from "./content";
import { lightNow } from "./light";
import { practice, skillBonus } from "./progression";
import { hasFlag } from "./dialog";
import { floodShut, floodText } from "./ground";
import { t as mk } from "./markup";
import { jot } from "./journal";
import { showMenu, type MenuOption } from "./menus";
import { offerLoot } from "./loot";
import { mod } from "./rng";
import { AreaState, Out, capitalize } from "./state";
import { shiftAll } from "./factions";
import { aid } from "./story";
import { bringAlong, learn } from "./escorts";
import { questLog } from "./quests";
import { traceLooks } from "./traces";
import type { Entity, Exit, Scenery, SceneryAction, Skill } from "./types";
import { describedCooking, dryWater, waterReachable, waterScenery } from "./place-features";

// ---------- Tools ----------

function carried(s: AreaState, me: Entity): Entity[] {
  return s.held(me.id).filter((e) => e.kind === "item");
}

/** "a length of steel pipe" → "steel pipe", for "your steel pipe". */
export function shortName(e: Entity): string {
  return e.name.replace(/^(a|an|the|some)\s+/i, "").replace(/^(length|coil|roll|handful|stick|sheet|box|can|lump|bunch) of /, "");
}

/**
 * Who can do this need: carried items that have the capability (best first), or that are the
 * named template. `prefer` (from "use X on Y") wins if it qualifies.
 */
export function toolsFor(s: AreaState, me: Entity, need: string): Entity[] {
  const items = carried(s, me);
  if (isCapability(need)) {
    const list = allWith(items, need);
    // A fire burning here lights things too.
    return list;
  }
  return items.filter((i) => i.template === need);
}

export function toolQuality(e: Entity, need: string): number {
  return isCapability(need) ? qualityOf(e, need) : 3;
}

/** A fire here (campfire, burning area, or a lit torch someone holds) can light things. */
export function cookingAt(s: AreaState, sc: Scenery): boolean {
  if (sc.cookingWhen) return sc.cooking !== false && holds(s, undefined, sc.cookingWhen);
  return sc.cooking ?? describedCooking(sc, sceneDesc(s, sc));
}
export const sceneryCookingHere = (s: AreaState): boolean => (s.area.scenery ?? []).some(sc => cookingAt(s, sc));

/** The same source and shared repair state for filling, drinking and washing. */
export function sceneryWater(s: AreaState, sc: Scenery, raining = false): "clean" | "raw" | undefined {
  if (sc.talk?.length || !waterScenery(sc) || !waterReachable(sc, sceneDesc(s, sc))) return;
  if (sc.waterSource) return holds(s, undefined, sc.waterSource.when) ? sc.waterSource.quality : undefined;
  const fountain = /fountain/i.test(`${sc.name} ${sc.keywords.join(" ")}`);
  if ((dryWater(sc, sceneDesc(s, sc)) || fountain && /fountain[^.]*\bdry\b/i.test(s.area.desc)) && !(fountain && raining)) return;
  return /rain barrel|cistern|water tank/i.test(sc.name) || fountain && raining ? "clean" : "raw";
}

/** Controlled cooking heat; a burning building is not a kitchen. */
export const cookingFireHere = (s: AreaState): boolean => sceneryCookingHere(s) || !!s.area.tags?.includes("fire") || s.here().some(e => !!e.attrs?.fire);

export function fireHere(s: AreaState): boolean {
  return sceneryCookingHere(s) || !!s.area.tags?.includes("fire") || !!s.fire || s.here().some((e) => e.attrs?.fire);
}

/** Can people see here, by daylight, moonlight, a fire or somebody's lamp? light.ts says how well, and by what. */
export function lightHere(s: AreaState, now = s.now): boolean {
  return lightNow(s, now).level !== "dark";
}

/**
 * "You need a prying tool to get into the boxcar." Then: what nearby would do, and the best
 * things that would do in general, so the player knows what to look for.
 */
export function needText(s: AreaState, me: Entity, need: string, toDo: string): string {
  if (!isCapability(need)) return `You need ${TEMPLATES[need]?.name ?? need} to ${toDo}.`;
  const lying = s.here().filter((e) => e.kind === "item" && !e.fixed && can(e, need));
  const ideas = templatesWith(need).sort((a, b) => (qualityOf({ template: b } as Entity, need) - qualityOf({ template: a } as Entity, need))).slice(0, 4).map((id) => TEMPLATES[id]!.name);
  const list = ideas.length > 1 ? `${ideas.slice(0, -1).join(", ")} or ${ideas[ideas.length - 1]}` : ideas[0];
  let msg = `You need ${CAPABILITIES[need].label} to ${toDo}.`;
  if (lying.length) msg += ` There's ${lying[0]!.name} right here that would do.`;
  else if (list) msg += ` Something like ${list} would do.`;
  return msg;
}

/** Uses (or hits) before an item gives out. Weapons and armor wear in a fight even without a set durability. */
export function maxDurability(item: Entity): number | undefined {
  const max = plainDurability(item);
  return max && max + Number(item.attrs?.extraUses ?? 0);
}
function plainDurability(item: Entity): number | undefined {
  const set = item.durability ?? TEMPLATES[item.template ?? ""]?.durability;
  const weapon = !!(item.weapon || TEMPLATES[item.template ?? ""]?.weapon);
  if (set) return weapon ? set * DURABILITY.weaponLife : set;
  if (item.attrs?.improvised) return DURABILITY.improvised * (weapon ? 2 : 1);
  if (weapon) return DURABILITY.weapon;
  if (item.armor || TEMPLATES[item.template ?? ""]?.armor) return DURABILITY.armor;
  return undefined;
}

/**
 * Defaults for weapons and armor that don't set their own durability (hits dealt, hits soaked).
 * Weapons that do set one last weaponLife times that: a knife's 8 uses as a tool are 24 as a weapon.
 */
export const DURABILITY = { weapon: 360, armor: 150, improvised: 12, weaponLife: 3 };

/** Use up a bit of an item. Returns true if it broke. */
export function wear(s: AreaState, me: Entity, item: Entity, out: Out, uses = 1): boolean {
  const max = maxDurability(item);
  if (!max) return false;
  const attrs = (item.attrs ??= {});
  const worn = ((attrs.worn as number | undefined) ?? 0) + uses;
  attrs.worn = worn;
  s.touch(item);
  if (worn < max) {
    const warnAt = Math.max(1, Math.round(max * 0.1));
    if (max - worn === warnAt) out.to(me.id, mk("warn", `${capitalize(shortName(item))} won't last much longer.`));
    return false;
  }
  if (attrs.refillWith) {
    attrs.worn = max;
    out.to(me.id, mk("warn", `${capitalize(yourOwn(item))} is empty. 'refill ${item.keywords[0]}' to use it again.`));
    return true;
  }
  salvageMods(s, me, item, out);
  if (me.equipment?.weapon === item.id) delete me.equipment.weapon;
  if (me.equipment?.armor === item.id) delete me.equipment.armor;
  if ((item.item?.qty ?? 1) > 1) {
    item.item!.qty! -= 1;
    attrs.worn = 0;
  } else s.remove(item.id);
  const broke = item.weapon || item.armor ? (/s$/.test(shortName(item)) ? "break" : "breaks") : (/s$/.test(shortName(item)) ? "are used up" : "is used up");
  out.to(me.id, mk("bad", `${capitalize(yourOwn(item))} ${broke}${item.weapon || item.armor ? "!" : "."}`));
  return true;
}

/** "3/8 uses left" for look and inventory. */
export function wearText(item: Entity): string {
  const max = maxDurability(item);
  if (!max) return "";
  const left = max - ((item.attrs?.worn as number | undefined) ?? 0);
  return `${left}/${max} uses left`;
}

/** Bonus a tool gives to a roll: poor +0, decent +3, the right tool +6. */
export function toolBonus(q: number): number {
  return q >= 3 ? 6 : q === 2 ? 3 : 0;
}

// ---------- Conditions and state ----------

export function sceneKey(sc: Scenery): string {
  return sc.keywords[0]!;
}

/**
 * Conditions, joined by ",": "levers=oiled", "!trailer=open", "flag:ferry_pass" (the player's
 * flag or a world flag), "!flag:x", "lit" (there's light to see by).
 */
export function holds(s: AreaState, me: Entity | undefined, cond: string | undefined): boolean {
  if (!cond) return true;
  return cond.split(",").map((c) => c.trim()).filter(Boolean).every((c) => {
    const neg = c.startsWith("!");
    const body = neg ? c.slice(1) : c;
    let ok: boolean;
    if (body === "tide:exposed") ok = s.area.exits.some(x => !!x.tide && !tideShut(s, x));
    else if (body === "lit") ok = lightHere(s);
    else if (body.startsWith("flag:")) {
      const [f, value] = body.slice(5).split("=") as [string, string?];
      ok = value !== undefined ? s.worldFlags[f] === value : !!s.worldFlags[f] || (!!me && hasFlag(me, f));
    } else if (body.startsWith("job:")) {
      const prog = me && questLog(me)[body.slice(4)];
      ok = !!prog && !prog.done;
    } else {
      const [k, v] = body.split("=");
      ok = v === undefined ? !!s.scene[k!] : (s.scene[k!] ?? "") === v;
    }
    return neg ? !ok : ok;
  });
}

export function exitOpen(s: AreaState, x: Exit, me?: Entity): boolean {
  return !tideShut(s, x) && !floodShut(s, x) && holds(s, me, x.opensWhen);
}

/** The scenery's description for its current state. */
export function sceneDesc(s: AreaState, sc: Scenery): string {
  if (sc.tideBoard && s.area.tide) return tideReport(s);
  return sc.states?.find((st) => holds(s, undefined, st.when))?.desc ?? sc.desc;
}

/** All persistent results still hold: a completed step can explain what to do next. */
export function actionComplete(s: AreaState, a: SceneryAction): boolean {
  const sets = Object.entries(a.set ?? {});
  return (sets.length > 0 || !!a.worldFlag)
    && sets.every(([key, value]) => s.scene[key] === value)
    && (!a.worldFlag || !!s.worldFlags[a.worldFlag]);
}

/** A declared entrance, without revealing an undiscovered hidden exit. */
export function sceneEntrance(s: AreaState, me: Entity, sc: Scenery): Exit | undefined {
  const found = (me.attrs?.foundExits as string[] | undefined) ?? [];
  return s.area.exits.find((x) => x.dir === sc.entrance && (!x.hidden || found.includes(`${s.area.id}:${x.dir}`)));
}

/** Available actions; an explicit verb also finds blocked or completed steps for useful feedback. */
export function actionsOf(s: AreaState, me: Entity, sc: Scenery, verb?: string): { a: SceneryAction; i: number }[] {
  return (sc.actions ?? []).map((a, i) => ({ a, i }))
    .filter(({ a }) => !verb || a.verbs.some((v) => v === verb || sceneVerb(v) === verb))
    .filter(({ a }) => holds(s, me, a.when) || (!!verb && (!!a.notYet || actionComplete(s, a))));
}

function doneKey(sc: Scenery, i: number): string {
  return `${sc.instance ?? sceneKey(sc)}:${i}`;
}

/** Pure prerequisites shared by command execution and recent-action shortcuts. */
export function sceneAttemptBlocked(s: AreaState, me: Entity, sc: Scenery, a: SceneryAction, now: number): string | undefined {
  if (sc.instance?.startsWith("local:") && (s.localOpportunities.active?.id !== sc.instance || s.localOpportunities.active.expires <= now)) return "That opportunity is no longer here.";
  if (a.light && !lightHere(s, now)) return "It's too dark for that work. Bring a working light or wait for daylight.";
  const retry = (me.attrs?.sceneRetries as Record<string, number> | undefined)?.[`${s.area.id}:${sc.instance ?? sceneKey(sc)}`];
  if (a.check && retry !== undefined && retry > now) return `You need to recover and reassess before trying that again (${Math.ceil((retry - now) / 60_000)} minutes).`;
  if (a.energy && (me.needs?.energy ?? 100) < a.energy) return `You need ${a.energy} energy for that. Rest first.`;
  const missing = a.materials?.filter(m => s.countOf(me.id, m.template) < m.qty);
  if (missing?.length) return `You need to carry ${missing.map(m => `${m.qty} × ${TEMPLATES[m.template]?.name ?? m.template}`).join(", ")}. Components are used only when the work succeeds.`;
  return undefined;
}

export function sceneActionLabel(a: SceneryAction): string {
  const costs = [
    ...(a.energy ? [`${a.energy} energy per attempt`] : []),
    ...(a.materials?.map(m => `${m.qty} × ${TEMPLATES[m.template]?.name ?? m.template}`) ?? []),
    ...(a.check?.damage ? [`risk: up to ${a.check.damage} HP on failure`] : []),
  ];
  return `${a.label}${costs.length ? ` (${costs.join("; ")})` : ""}`;
}

/** Menu options for what you can do to a piece of scenery here and now. */
export function sceneMenuOptions(s: AreaState, me: Entity, sc: Scenery): MenuOption[] {
  const opts: MenuOption[] = [];
  const entrance = sceneEntrance(s, me, sc);
  if (entrance && exitOpen(s, entrance, me)) {
    const place = s.neighbourNames[entrance.to];
    opts.push({ label: `Go ${entrance.dir}${place ? ` (${place})` : ` through ${sc.name}`}`, cmd: entrance.dir });
  }
  if (sc.read) opts.push({ label: `Read ${sc.name.replace(/^(a|an) /, "the ")}`, cmd: `read ${sceneKey(sc)}` });
  if (sc.talk?.length) opts.push({ label: `Talk to ${sc.name.replace(/^(a|an) /, "the ")}`, cmd: `talk to ${sceneKey(sc)}` });
  for (const { a } of actionsOf(s, me, sc)) {
    if (!holds(s, me, a.when)) continue;
    const tool = a.needs ? toolsFor(s, me, a.needs.item)[0] : undefined;
    opts.push({ label: `${sceneActionLabel(a)}${tool ? ` (with ${yourOwn(tool)})` : ""}`, cmd: `${a.verbs[0]} ${sceneKey(sc)}` });
  }
  return opts;
}

/** Look at scenery: its current description, and what you could do. */
export function lookScenery(s: AreaState, me: Entity, sc: Scenery): Out {
  const out = new Out();
  const water = sceneryWater(s, sc);
  const tips = [water ? `You can fill containers here or wash. ${water === "raw" ? "Boil or purify the water before drinking." : "The water is clean."}` : "",
    cookingAt(s, sc) ? "The cooking heat is available. 'cook recipes' shows what you can prepare here." : ""].filter(Boolean);
  const head = `${mk(sc.talk?.length ? "npc" : "item", capitalize(sc.name))}\n${[sceneDesc(s, sc), ...traceLooks(s, sceneKey(sc)), ...tips].join(" ")}`;
  const opts = sceneMenuOptions(s, me, sc);
  if (!opts.length) return out.to(me.id, head);
  return out.to(me.id, `${head}\n${showMenu(me, { title: mk("sys", "You could:"), options: opts })}`);
}

/** Read a piece of scenery (logbooks, a sign, a list). */
export function readScenery(s: AreaState, me: Entity, sc: Scenery, now: number): Out {
  const out = new Out();
  if (sc.tideBoard && s.area.tide) return out.to(me.id, tideReport(s));
  if (!sc.read) return out.to(me.id, `There's nothing to read on ${sc.name.replace(/^(a|an) /, "the ")}.`);
  if (!lightHere(s)) return out.to(me.id, "It's too dark to read. You need a light: a torch, a fire, a flashlight.");
  out.to(me.id, `${mk("item", capitalize(sc.name))}\n${sc.read}`);
  out.room(`${me.name} reads ${sc.name.replace(/^(a|an) /, "the ")}.`, me.id);
  if (jot(me, { at: now, kind: "read", text: `Read ${sc.name}`, more: sc.read, area: s.area.id, ref: `${s.area.id}:${sceneKey(sc)}` })) s.touch(me);
  // Reading can be an action too (a clue that sets a flag): run any 'read' action that applies.
  const act = actionsOf(s, me, sc, "read").find(({ a }) => holds(s, me, a.when));
  if (act) out.merge(doAction(s, me, sc, act.a, act.i, now, undefined, true));
  return out;
}

/**
 * Do one scenery action. `withItem` is what the player said to use ("use pipe on levers").
 * `quiet` skips the main text (when reading already printed it).
 */
export function doAction(s: AreaState, me: Entity, sc: Scenery, a: SceneryAction, i: number, now: number, withItem?: Entity, quiet = false): Out {
  const out = new Out();
  const the = sc.name.replace(/^(a|an) /, "the ");
  if (!holds(s, me, a.when)) {
    if (!actionComplete(s, a)) return out.to(me.id, a.notYet ?? `You can't do that to ${the} right now.`);
    out.to(me.id, a.repeatText ?? `That's already done. ${sceneDesc(s, sc)}`);
    const options = sceneMenuOptions(s, me, sc);
    if (options.length) { out.to(me.id, showMenu(me, { title: "Next:", options })); s.touch(me); }
    return out;
  }
  // Done already?
  const key = doneKey(sc, i);
  if (a.once) {
    const book = a.once === "area" ? s.sceneDone : (((me.attrs ??= {}).sceneDone as Record<string, number> | undefined) ?? ((me.attrs.sceneDone = {}) as Record<string, number>));
    const last = book[`${s.area.id}:${key}`] ?? book[key];
    if (last !== undefined && (!a.every || now - last < a.every * 3_600_000)) {
      return out.to(me.id, a.repeatText ?? (a.once === "area" ? `There's nothing more to get from ${the}${a.every ? " for now" : ""}.` : `You've already done that.`));
    }
  }
  // The tool.
  const blocked = sceneAttemptBlocked(s, me, sc, a, now);
  if (blocked) return out.to(me.id, blocked);
  let tool: Entity | undefined;
  let q = 3;
  if (a.needs) {
    const need = a.needs.item;
    const ok = toolsFor(s, me, need);
    if (withItem) {
      if (!ok.includes(withItem)) {
        const what = isCapability(need) ? CAPABILITIES[need].label : TEMPLATES[need]?.name ?? need;
        return out.to(me.id, `${capitalize(yourOwn(withItem))} won't do for that: you need ${what}.${ok[0] ? ` ${capitalize(yourOwn(ok[0]))} would.` : ""}`);
      }
      tool = withItem;
    } else tool = ok[0];
    if (!tool) return out.to(me.id, needText(s, me, need, a.label.toLowerCase().replace(/^(\w)/, (m) => m)));
    q = toolQuality(tool, need);
  }
  // The roll: an explicit check, or an implied one when the tool is a poor fit.
  if (a.energy && me.needs) {
    me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - a.energy);
    s.touch(me);
    out.to(me.id, `Energy -${a.energy}.`);
  }
  const check: SceneryAction["check"] = a.check ?? (q < 3 && a.needs && isCapability(a.needs.item) ? { stat: "str" as const, dc: q === 1 ? 12 : 8, fail: `You work at ${the} with your ${tool ? shortName(tool) : "hands"}, but it won't give.` } : undefined);
  if (check) {
    const help = s.groupmatesHere(me).length;
    const skill: Skill = check.skill ?? (tool?.template === "lockpick" ? "lockpicking" : check.stat === "str" ? "crafting" : check.stat === "agi" ? "athletics" : "survival");
    const roll = s.rng.die(20) + mod(me.stats?.[check.stat] ?? 10) + skillBonus(s, me, skill) + help + (a.needs ? toolBonus(q) : 0);
    practice(s, me, skill, now, out, roll >= check.dc);
    if (roll < check.dc) {
      if (check.damage && me.stats) {
        const injury = Math.min(check.damage, Math.max(0, me.stats.hp - 1));
        me.stats.hp -= injury;
        s.touch(me);
        out.to(me.id, `HP -${injury}.`);
      }
      if (check.retryMinutes) {
        const attrs = me.attrs ??= {};
        const retries = Object.fromEntries(Object.entries((attrs.sceneRetries as Record<string, number> | undefined) ?? {}).filter(([, until]) => until > now));
        retries[`${s.area.id}:${sc.instance ?? sceneKey(sc)}`] = now + check.retryMinutes * 60_000;
        attrs.sceneRetries = retries;
        s.touch(me);
        out.to(me.id, `Reassess for ${check.retryMinutes} minutes before another risky attempt here.`);
      }
      if (tool && !a.needs?.consume) wear(s, me, tool, out);
      out.room(`${me.name} struggles with ${the}.`, me.id);
      const better = tool && q < 3 && a.needs && isCapability(a.needs.item) ? ` Try again, get help, or find something better than ${yourOwn(tool)}.` : help ? "" : " Another pair of hands would help.";
      return out.to(me.id, `${check.fail}${better}`);
    }
  }
  const beforeOptions = new Set(sceneMenuOptions(s, me, sc).map((option) => option.cmd));
  for (const material of a.materials ?? []) s.consume(me.id, material.template, material.qty);
  if (tool) {
    if (a.needs?.consume) {
      if ((tool.item?.qty ?? 1) > 1) { tool.item!.qty! -= 1; s.touch(tool); }
      else {
        s.unequipIfNeeded(me.id, tool.id);
        s.remove(tool.id);
      }
    } else wear(s, me, tool, out);
  }
  // Results.
  const name = me.name;
  if (!quiet) out.to(me.id, a.text.replace(/\{tool\}/g, tool ? shortName(tool) : "your hands"));
  if (a.room) out.room(a.room.replace(/\{name\}/g, name).replace(/\{tool\}/g, tool ? shortName(tool) : "bare hands"), me.id);
  if (a.set) Object.assign(s.scene, a.set);
  if (a.worldFlag) {
    s.worldFlags[a.worldFlag] = true;
    out.host.push({ type: "flag", key: a.worldFlag, value: true, areas: s.area.exits.map((x) => x.to) });
  }
  if (a.aid) aid(s, me, a.aid.track, a.aid.points, out, now, true);
  if (a.standing) shiftAll(s, me, a.standing, now);
  if (a.flag) learn(s, me, a.flag);
  if (a.joins) out.merge(bringAlong(s, me, a.joins, now));
  if (a.brings) {
    out.room(a.brings.text);
    for (let n = 0; n < a.brings.count; n++) s.spawn(a.brings.template, { area: s.area.id }, now);
  }
  if (a.give) {
    const found: Entity[] = [];
    for (const gift of Array.isArray(a.give) ? a.give : [a.give]) {
      const stack = TEMPLATES[gift.template]?.item?.qty !== undefined;
      for (let n = 0; n < (stack ? 1 : gift.qty ?? 1); n++) {
        const got = s.spawn(gift.template, { area: s.area.id }, now);
        if (stack) got.item!.qty = gift.qty ?? 1;
        found.push(got);
      }
    }
    offerLoot(s, me, found, out, `From ${sc.name}`);
  }
  if (a.thirst && me.needs) {
    me.needs.thirst = Math.max(0, me.needs.thirst - a.thirst);
    s.touch(me);
  }
  if (a.shout) out.host.push({ type: "shout", from: name, text: a.shout, areas: s.area.exits.map((x) => x.to) });
  if (a.once) {
    if (a.once === "area") s.sceneDone[key] = now;
    else (me.attrs!.sceneDone as Record<string, number>)[`${s.area.id}:${key}`] = now;
    s.touch(me);
  }
  out.event({ type: "take", at: now, actor: me.id, text: `${name}: ${a.label.toLowerCase()} (${sceneKey(sc)})`, data: { scenery: sceneKey(sc), instance: sc.instance, action: a.verbs[0], actionIndex: i, set: a.set } });
  // Offer only newly unlocked steps; selecting one still runs its ordinary command and checks.
  if (a.set || a.worldFlag) {
    const options = sceneMenuOptions(s, me, sc).filter((option) => !beforeOptions.has(option.cmd));
    if (options.length) { out.to(me.id, showMenu(me, { title: "Next:", options })); s.touch(me); }
  }
  return out;
}

/**
 * Exits closed until a puzzle is solved: say why, and offer the actions here that would open it
 * (those whose result satisfies the exit's condition).
 */
export function closedExit(s: AreaState, me: Entity, x: Exit): Out {
  const out = new Out();
  if (tideShut(s, x)) return out.to(me.id, tideRefusal(s));
  if (floodShut(s, x)) return out.to(me.id, floodText(s, x));
  const msg = x.closedMsg ?? `The way ${x.dir} is shut.`;
  const want = (x.opensWhen ?? "").split(",").map((c) => c.trim()).filter((c) => c && !c.startsWith("!"));
  const openers: MenuOption[] = [];
  const hints: string[] = [];
  for (const sc of s.area.scenery ?? []) {
    for (const { a } of actionsOf(s, me, sc)) {
      if (!holds(s, me, a.when)) continue;
      const sets = Object.entries(a.set ?? {}).map(([k, v]) => `${k}=${v}`);
      if (a.worldFlag) sets.push(`flag:${a.worldFlag}`);
      if (!sets.some((st) => want.includes(st))) continue;
      const tool = a.needs ? toolsFor(s, me, a.needs.item)[0] : undefined;
      if (a.needs && !tool) {
        hints.push(needText(s, me, a.needs.item, a.label.toLowerCase()));
        continue;
      }
      openers.push({ label: `${sceneActionLabel(a)}${tool ? ` (with ${yourOwn(tool)})` : ""}`, cmd: `${a.verbs[0]} ${sceneKey(sc)}` });
    }
  }
  const explanation = [msg, ...hints].join("\n");
  if (!openers.length) return out.to(me.id, explanation);
  return out.to(me.id, `${explanation}\n${showMenu(me, { title: mk("sys", "You could:"), options: openers })}`);
}

// ---------- Finding scenery and verbs ----------

/** Verbs that act on scenery, and the words that mean them. */
export const SCENE_VERBS: Record<string, string[]> = {
  read: ["read", "peruse", "study", "browse", "skim"],
  pull: ["pull", "yank", "heave", "tug"],
  push: ["push", "shove", "press"],
  turn: ["turn", "twist", "crank", "rotate", "spin"],
  oil: ["oil", "grease", "lubricate"],
  pry: ["pry", "prise", "prize", "jimmy", "force", "lever", "crack"],
  repair: ["repair", "fix", "mend", "patch"],
  ring: ["ring", "toll"],
  open: ["open", "unseal"],
  unlock: ["unlock"],
  search: ["search", "rummage", "check", "inspect"],
  drink: ["drink", "sip", "fill"],
  light: ["light", "ignite", "kindle"],
  dig: ["dig", "excavate"],
  climb: ["climb", "scale"],
  use: ["use", "operate", "activate"],
  wind: ["wind", "crank"],
  take: ["take", "collect", "gather", "harvest"],
};

/** The scenery verb a typed word stands for ("yank" → "pull"). */
export function sceneVerb(word: string): string | undefined {
  for (const [v, words] of Object.entries(SCENE_VERBS)) if (words.includes(word)) return v;
  return undefined;
}

/** Every verb some scenery here (or anywhere in the world list) answers to, for completion. */
export function sceneryVerbsHere(s: AreaState): string[] {
  const out = new Set<string>();
  for (const sc of s.area.scenery ?? []) {
    if (sc.read) out.add("read");
    for (const a of sc.actions ?? []) for (const v of a.verbs) out.add(v);
  }
  return [...out];
}

export { can, qualityOf, type Capability };
