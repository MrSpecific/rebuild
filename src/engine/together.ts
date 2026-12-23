/**
 * Things people make together: a mural anyone can add to, a pot anyone can put something in, songs
 * and stories round a fire, and weights that take more than one back. One person can start any of
 * them. Company makes them better, and it needn't be a party: whoever's here counts.
 */
import { affordanceTools, did, effort, found, noise, room, tell, trace, type Hooks } from "./affordances";
import { HOUR, MINUTE } from "./config";
import { COOKS, TEMPLATES } from "./content";
import { campfireHere } from "./fire";
import { fireHere, needText, sceneKey, toolsFor, wear } from "./interact";
import { varyLine } from "./narration";
import { consumePortions, portionCount } from "./portions";
import { grantXp, practice } from "./progression";
import { attitudeOf, moralsOf, regard } from "./relationships";
import { recordDeed } from "./reputation";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { canSee } from "./stealth";
import { addStatus, hasStatus } from "./statuses";
import { rumours } from "./story";
import { leaveTrace, traceKey, traceOf, type Part } from "./traces";
import type { Entity, Scenery } from "./types";
import { cleanText } from "./writing";

export const TOGETHER = {
  /** Game time before the same person can paint more, and how long unfinished and finished murals last. */
  paintRest: HOUR, muralDays: 60, finishedDays: 365,
  /** How much paint finishes one: less if it isn't all one person's. */
  muralDone: 10, muralAlone: 12, partLength: 60, maxParts: 24,
  bowl: { nutrition: 30, water: 15, energy: 12 }, potHours: 24, maxBowls: 30, maxPot: 40,
  storyRest: HOUR, roundHours: 2,
  /** How long a shove waits for someone else's. */
  heaveWait: 10 * MINUTE, movedDays: 10,
};

const names = (list: string[]): string => (list.length < 2 ? list[0] ?? "" : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
const makers = (parts: Part[]): string[] => [...new Set(parts.map((p) => p.by))];
const PEOPLE = ["survivor", "trader", "guard"];

/** People here with nothing against you: awake, in sight, not out for blood. */
function locals(s: AreaState, me: Entity, now: number): Entity[] {
  return s.here().filter((e) => e.kind === "npc" && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && PEOPLE.includes(e.npc?.role ?? "")
    && e.npc?.temper !== "aggressive" && !["ruthless", "feral"].includes(moralsOf(e)) && attitudeOf(e, me, now) !== "hostile" && canSee(s, e, me, now));
}
const others = (s: AreaState, me: Entity) => s.onlinePlayers().filter((p) => p.id !== me.id && isAlive(p) && isAwake(p));

export function together(s: AreaState, me: Entity, raw: string, now: number, realNow: number, hooks: Hooks): Out | undefined {
  const line = raw.trim().replace(/[.!?]+$/, "");
  const go = (f: () => Out): Out => {
    const no = hooks.blocked() ?? (hooks.fighting() ? "Not now!" : undefined);
    return no ? new Out().to(me.id, no) : f();
  };
  const mural = muralLine(s, line);
  if (mural) return go(() => paint(s, me, mural.what, mural.sc, now));
  if (/^(?:admire|study) (?:the )?(?:mural|murals|painted walls?|drawings|paintings?)$/i.test(line) && (muralHere(s) || traceOf(s, "mural", "work", now))) return go(() => admire(s, me, now));

  const food = potLine(s, me, line, now);
  if (food) return go(food);

  if (/^(?:tell|share|swap|trade)(?: (?:everyone|everybody|them|us|the others|the camp|the kids))?(?: (?:a|an|another|the|my|your|some|one))?(?: (?:good|old|long|short|true|tall|funny|scary|ghost|bad))? ?(?:story|stories|tale|tales|joke|jokes|yarn|yarns)\b/i.test(line)) return go(() => story(s, me, line, now));
  if (/^(?:ask (?:\S+ )?for|listen to|hear) (?:a|another|the|some|their)? ?(?:story|stories|tales?|yarns?)$/i.test(line)) return go(() => listen(s, me, now));
  if (/^(?:sing|sing (?:a |an |the )?(?:song|along|together|with (?:everyone|them|us)|old song)|join in(?: the song| the singing)?)$/i.test(line)) return go(() => song(s, me, now));

  const shove = /^(?:push|shove|roll|flip|tip|heave|shift|move|lift|budge|overturn|right|help push|help move|help lift)(?: over| up| aside)? (?:the |that |this |an? )?(.+?)(?: over| aside| away| up| out of the way| onto its (?:side|roof))?$/i.exec(line);
  if (shove) {
    const sc = affordanceTools.bestScenery(s, me, shove[1]!.toLowerCase());
    const weight = sc && !affordanceTools.authored(s, me, sc, line.split(" ")[0]!.toLowerCase()) ? weightOf(sc, shove[1]!.toLowerCase()) : 0;
    if (sc && weight) return go(() => heave(s, me, sc, weight, shove[1]!.toLowerCase(), now, realNow, hooks));
  }
  return undefined;
}

// ---------- Murals ----------

const MURAL = /\b(?:murals?|painted walls?|drawings)\b/i;
function muralHere(s: AreaState): Scenery | undefined {
  return (s.area.scenery ?? []).find((x) => MURAL.test(x.name) && !x.talk?.length);
}

function muralLine(s: AreaState, line: string): { what?: string; sc?: Scenery } | undefined {
  const sc = muralHere(s);
  const begun = !!traceOf(s, "mural", "work");
  const start = /^(?:start|begin|paint|make|build|spray|do) (?:a|another|our|my) (?:new |big |huge |giant )?mural(?:(?: of| about| showing|:) (.+?))?(?: (?:on|across) (?:the |a |this )?(?:wall|side|building|front|floor|ceiling).*)?(?: together)?$/i.exec(line);
  if (start) return { what: start[1], sc };
  if (!sc && !begun) return undefined;
  const on = /^(?:paint|draw|add|spray|sketch|put|daub) (.+?) (?:on|onto|to|in|into|across) (?:the |this |our )?(?:\w+ )?(?:murals?|painted walls?|drawings|paintings?|faces)$/i.exec(line);
  if (on) return /^(?:something|a bit|some|more|paint|some paint|a little|to)$/i.test(on[1]!) ? { sc } : { what: on[1], sc };
  if (/^(?:paint|draw|work|add|help|help with|help paint|help draw|contribute|keep painting|finish)(?: on| at| to)? (?:the |this |our )?(?:\w+ )?(?:murals?|painted walls?|drawings|faces)(?: some more)?$/i.test(line)) return { sc };
  if (sc && /drawings/i.test(sc.name)) {
    const face = /^(?:draw|sketch) (?:(?:a|another|my|the) )?(?:(.+?)(?:'s|’s) )?(?:own )?(?:face|portrait|picture)(?: of (.+))?$/i.exec(line) ?? /^(?:draw|sketch) (?:myself|me)$/i.exec(line);
    if (face) return { what: face[1] ?? face[2] ?? "\u0000me", sc };
  }
  return undefined;
}

const IDEAS = ["a great blue heron, one leg up", "a bridge with all its lights on", "a dog somebody used to have", "a mountain, very white", "roses, far too many roses", "a streetcar with faces in every window", "a small boat going somewhere", "a crow holding a key", "a table with room for everyone", "the river, going right off the edge"];

function paint(s: AreaState, me: Entity, asked: string | undefined, sc: Scenery | undefined, now: number): Out {
  const out = new Out();
  const faces = !!sc && /drawings/i.test(sc.name);
  if (!sc && s.area.outdoor && !/\b(?:walls?|buildings?|shop ?fronts?|storefronts?|houses|shops|stores|streets?|avenue|alley)\b/i.test(`${s.area.name} ${s.area.desc}`) && !(s.area.scenery ?? []).some((x) => /\b(wall|building|store|shop|house|door|window|bridge|pillar|column|warehouse|container|overpass|fence|tower|church|hotel|theat|market|pub|loft|brick|garage|truck|bus)/i.test(x.name))) {
    return out.to(me.id, "Grass, sky, and nothing in between to hold paint.");
  }
  const old = traceOf(s, "mural", "work", now);
  const parts = [...(old?.parts ?? [])];
  const mine = [...parts].reverse().find((p) => p.by === me.name);
  if (mine && now - mine.at < TOGETHER.paintRest) return out.to(me.id, faces ? "One at a time. You sit a while with the last one first." : varyLine(s, me, "mural:wait", ["You step back to look at your last bit. It needs to dry before it'll tell you what comes next.", "Still wet. You'd only smear it."]));
  // The drawings have a tin of charcoal by the door.
  const pen = toolsFor(s, me, "write")[0];
  if (!pen && !faces) return out.to(me.id, needText(s, me, "write", "paint"));
  let what = asked === "\u0000me" ? me.name : cleanText(asked ?? "", TOGETHER.partLength).replace(/[<>]/g, "");
  if (/^(?:me|my face|myself|my own face)$/i.test(what)) what = me.name;
  if (!what) what = faces ? me.name : s.rng.pick(IDEAS.filter((i) => !parts.some((p) => p.what === i))) ?? "a field of stars";
  // Someone at your elbow, or someone's paint still wet beside yours.
  const helped = s.groupmatesHere(me).length > 0 || parts.some((p) => p.by !== me.name && now - p.at < TOGETHER.paintRest / 2);
  const was = old?.n ?? 0;
  const n = was + (helped ? 2 : 1);
  parts.push({ what, by: me.name, at: now });
  const by = makers(parts);
  const goal = by.length > 1 ? TOGETHER.muralDone : TOGETHER.muralAlone;
  const done = was < 100 && n >= goal;
  const finished = done || was >= 100;
  const shown = parts.slice(-TOGETHER.maxParts);
  const recent = [...new Set(shown.map((p) => p.what))].slice(-5);
  leaveTrace(s, "mural", "work", {
    at: now, until: Math.max(old?.until ?? 0, now + (finished ? TOGETHER.finishedDays : TOGETHER.muralDays) * 24 * HOUR), n: finished ? Math.max(100, was) + 1 : n, by: me.name, parts: shown,
    note: faces ? `The newest faces on the wall: ${names(recent.slice(-3))}.`
      : finished ? `A mural covers the wall from end to end: ${names(recent)}. In the corner: ${names(by.slice(-6))}.`
      : sc ? `Fresh paint in the mural: ${names(recent.slice(-3))}.`
      : n < 3 ? `Someone has started painting on the wall: ${names(recent)}.` : `A mural is spreading along the wall: ${names(recent)}. There's plenty of wall left.`,
  });
  const how = pen?.template === "spray_paint" ? "spray" : pen ? "brush it in" : "a stub from the tin by the door";
  out.to(me.id, faces
    ? `You find a bare patch and draw ${what === me.name ? "yourself, more or less" : what}. You write the name underneath, so they'll be known.`
    : varyLine(s, me, "mural", [`You work until your arm aches. When you step back it's there: ${what}.`, `It's harder than it looks, and then it isn't. ${capitalize(what)}.`, `You paint ${what}. It's not bad. It's actually not bad.`]) + (how === "spray" ? " Your fingers will be that colour for a week." : ""));
  if (helped && !faces) out.to(me.id, "With two of you at it, the colours start running into each other, in a good way.");
  out.room(faces ? `${me.name} draws a face on the wall and writes ${what} under it.` : `${me.name} is painting on the wall: ${what}.`, me.id);
  if (pen) wear(s, me, pen, out);
  practice(s, me, "crafting", now, out);
  for (const e of locals(s, me, now).slice(0, 3)) regard(s, e, me, faces ? "drew a face for the wall" : "painted something for everyone to look at", 3, now);
  out.event({ type: "use", at: now, actor: me.id, text: `${me.name} painted ${what} on ${sc ? sc.name : "a mural"}`, data: { affordance: "mural" } });
  if (done && !faces) {
    out.room(by.length > 1 ? `There's no bare wall left. ${names(by)} made this.` : `There's no bare wall left. ${me.name} made this, alone.`);
    for (const p of s.onlinePlayers()) {
      if (!isAwake(p)) continue;
      addStatus(s, p, "heartened", now, out, { minutes: 180 });
      if (!by.includes(p.name)) continue;
      out.merge(grantXp(s, p, by.length > 1 ? 40 : 25, " for the mural"));
      recordDeed(s, p, "kindness", `painted the mural at ${s.area.name}`, 6, now);
    }
  }
  return out;
}

/** Take a proper look: who painted what, and some good comes of it once a day. */
function admire(s: AreaState, me: Entity, now: number): Out {
  const out = new Out();
  const parts = traceOf(s, "mural", "work", now)?.parts ?? [];
  const sc = muralHere(s);
  const lines = [sc?.desc ?? "You stand far enough back to see all of it at once."];
  if (parts.length) lines.push("Up close you can tell the hands apart.", ...makers(parts).map((by) => `  ${names(parts.filter((p) => p.by === by).map((p) => p.what))}  (${by})`));
  out.to(me.id, lines.join("\n")).room(`${me.name} stands looking at the wall for a while.`, me.id);
  const day = (me.attrs ??= {});
  if (now - Number(day.admired ?? -Infinity) > 24 * HOUR) { day.admired = now; s.touch(me); addStatus(s, me, "heartened", now, out); }
  return out;
}

export function eraseMural(s: AreaState): number {
  const n = s.traces[traceKey("mural", "work")]?.parts?.length ?? 0;
  delete s.traces[traceKey("mural", "work")];
  return n;
}

// ---------- The pot ----------

const EVERYONE = "(?:everyone|everybody|us all|all of us|them|the camp|the others|the crowd|the whole camp|people|anyone hungry)";
const POT = "(?:the |that |our |my )?(?:big |communal |shared )?(?:pot|stew|soup|cauldron)";
const potOf = (s: AreaState, now: number) => traceOf(s, "fire", "pot", now);
const kitchen = (s: AreaState) => (s.area.scenery ?? []).some((x) => /\bkitchen\b/i.test(x.name) && /stove|kitchen/i.test(x.desc) && !/cupboard/i.test(x.name));
const cookware = (s: AreaState, me: Entity) => kitchen(s) || !!s.area.tags?.includes("fire") || [...s.held(me.id), ...s.here()].some((e) => e.template === "cooking_pot");
const hot = (s: AreaState) => fireHere(s) || kitchen(s);

function potLine(s: AreaState, me: Entity, line: string, now: number): (() => Out) | undefined {
  const pot = potOf(s, now);
  const start = new RegExp(`^(?:(?:start|make|cook|put on|get on|begin) (?:a|some|the|up a) (?:(?:big|huge|communal|shared|giant) (?:pot|stew|soup|meal|dinner)|pot)(?: of (?:stew|soup|food))?(?: for ${EVERYONE})?|(?:cook|make)(?: (?:a |some )?(?:stew|soup|food|dinner|supper|a meal|meal|something))? for ${EVERYONE})$`, "i");
  if (start.test(line)) return () => startPot(s, me, now);
  const add = new RegExp(`^(?:add|put|throw|toss|chuck|drop|tip|stir|pour|chop) (.+?) (?:in|into|to|in to) ${POT}$`, "i").exec(line);
  if (add) {
    const item = s.find(add[1]!.replace(/^(?:some|my|a|an|the|one) /i, ""), s.held(me.id));
    // A real pot being used as a bag, or something that isn't food, is somebody else's business.
    if (pot || item?.food || add[1]!.match(/^(?:everything|something|some food|food)$/i)) return () => (item || !add[1]!.match(/thing|food/i) ? putIn(s, me, item, now) : startPot(s, me, now));
    return undefined;
  }
  if (!pot) return undefined;
  if (new RegExp(`^(?:stir|taste|smell|check) ${POT}$`, "i").test(line)) return () => new Out().to(me.id, `${/taste/i.test(line) ? "Hot. Good, though. It has" : "You move it round so it doesn't catch. It has"} ${names([...new Set(pot.parts!.map((p) => p.what))])} in it.`).room(`${me.name} stirs the pot.`, me.id);
  if (new RegExp(`^(?:serve|serve up|serve out|dish up|dish out|ladle out|share|share out|hand out|hand round|pass round|pass around)(?: (?:${POT}|the food|food|dinner|supper|bowls|the bowls|a bowl))?(?: (?:to|with|for|round|around) ?${EVERYONE}?)?$|^(?:serve|feed) ${EVERYONE}$|^call ${EVERYONE} (?:to eat|to dinner|over)$`, "i").test(line)) return () => serve(s, me, now);
  if (new RegExp(`^(?:eat|have|take|get|grab)(?: (?:a|some|another))? (?:bowl|bowlful|helping|share|serving)(?: (?:of|from) .+)?$|^(?:eat|drink|help myself)(?: (?:some|from|out of|to|the))* ?${POT}$`, "i").test(line)
    && !(/^eat/i.test(line) && s.find(line.replace(/^eat (?:some |the |a )?/i, ""), s.held(me.id)))) return () => bowl(s, me, now);
  return undefined;
}

const isWater = (e: Entity) => /water/.test(e.template ?? "");
const goes = (what: string) => (/[^s]s$/.test(what) ? "go" : "goes");

/** What someone would throw in without thinking: raw things, tins, whatever's growing. One of each, up to three. */
function handful(s: AreaState, me: Entity): Entity[] {
  const got = s.held(me.id).filter((e) => fits(e) === true && !(isWater(e) && (kitchen(s) || affordanceTools.waterHere(s))))
    .sort((a, b) => Number(isWater(a)) - Number(isWater(b)) || Number(!COOKS[a.template ?? ""]) - Number(!COOKS[b.template ?? ""]) || a.food!.nutrition - b.food!.nutrition);
  return got.filter((e, i) => got.findIndex((x) => x.template === e.template) === i && !e.quality).slice(0, 3);
}

function fits(e: Entity): true | string {
  if (e.kind !== "item" || !e.food || !portionCount(e)) return `${capitalize(e.name)} isn't going to improve any stew.`;
  if (isWater(e)) return true;
  if (e.food.drink) return "Save that for with the meal.";
  if (!COOKS[e.template ?? ""] && ((e.attrs?.effects as { status: string }[] | undefined) ?? []).some((f) => f.status === "sick" || f.status === "poisoned")) return `You look at ${e.name}, and at everybody who'd be eating it, and put it away.`;
  return true;
}

function noPot(s: AreaState, me: Entity): string | undefined {
  if (!hot(s)) return "You'd want a fire going first.";
  return cookware(s, me) ? undefined : "There's a fire, but nothing to cook that much in.";
}

function startPot(s: AreaState, me: Entity, now: number): Out {
  const no = noPot(s, me);
  if (no) return new Out().to(me.id, no);
  const with_ = handful(s, me);
  if (!with_.length) return new Out().to(me.id, potOf(s, now) ? "You've nothing to put in it." : "You've a fire and a pot, and nothing whatever to put in it.");
  const out = new Out();
  for (const [i, e] of with_.entries()) out.merge(putIn(s, me, e, now, i > 0));
  return out;
}

function putIn(s: AreaState, me: Entity, item: Entity | undefined, now: number, more = false): Out {
  const out = new Out();
  const no = noPot(s, me);
  if (no) return out.to(me.id, no);
  if (!item) return out.to(me.id, "You haven't got that to put in.");
  const ok = fits(item);
  if (ok !== true) return out.to(me.id, ok);
  const old = potOf(s, now);
  const parts = [...(old?.parts ?? [])];
  if (parts.length >= TOGETHER.maxPot || (old && bowlsIn(parts) >= TOGETHER.maxBowls)) return out.to(me.id, "It's full to the brim already.");
  const f = COOKS[item.template ?? ""] ? TEMPLATES[COOKS[item.template!]!]!.food! : item.food!;
  const what = COOKS[item.template ?? ""] ? item.keywords[0]! : isWater(item) ? "water" : item.name.replace(/^(?:a|an|some) (?:raw |fresh )?/i, "").replace(/^(?:\w+ )?(?:bottle|can|tin|jar|bag|handful|cup|box) of /i, "");
  parts.push({ what, by: me.name, at: now, food: { nutrition: Math.max(0, f.nutrition), water: Math.max(0, f.water), energy: f.energy ?? 0 } });
  consumePortions(s, item);
  const helper = !more ? locals(s, me, now).find((e) => !parts.some((p) => p.by === e.name)) : undefined;
  if (helper && s.rng.next() < 0.4) {
    const gift = s.rng.pick(["an onion", "a fistful of herbs", "two carrots", "a heel of bacon", "salt, twisted up in paper", "a turnip"])!;
    parts.push({ what: gift.replace(/^(?:a|an|two) /, "").replace(/, .*/, ""), by: helper.name, at: now, food: { nutrition: 18, water: 0, energy: 5 } });
    out.room(`${capitalize(helper.name)} comes over, looks in the pot, and drops in ${gift}.`);
  }
  save(s, parts, old?.n ?? 0, now, me);
  const n = bowlsIn(parts) - (old?.n ?? 0);
  const all = new Out();
  all.to(me.id, old || more ? varyLine(s, me, "pot:add", [`In ${goes(what)} the ${what}.`, `You add the ${what}, and it takes.`]) : `You get a pot going over the fire, and in ${goes(what)} the ${what}.`);
  all.room(old || more ? `${me.name} adds ${what} to the pot.` : `${me.name} puts a big pot on the fire. In ${goes(what)} ${what}.`, me.id);
  all.merge(out);
  if (!more || n > 3) all.to(me.id, n < 2 ? "There's about a bowl in it, so far." : `There's enough for about ${n}.`);
  practice(s, me, "cooking", now, all);
  return all.event({ type: "craft", at: now, actor: me.id, text: `${me.name} put ${what} in a shared pot` });
}

/** More kinds of thing, and more people putting them in, go further than the sum of them. */
export function bowlsIn(parts: Part[]): number {
  const sum = parts.reduce((n, p) => n + (p.food?.nutrition ?? 0), 0);
  const kinds = new Set(parts.filter((p) => p.food?.nutrition).map((p) => p.what)).size;
  const better = Math.min(1.8, 1 + 0.1 * Math.max(0, kinds - 1) + 0.15 * (makers(parts).length - 1));
  return Math.min(TOGETHER.maxBowls, Math.floor((sum * better) / TOGETHER.bowl.nutrition + 0.5));
}

function save(s: AreaState, parts: Part[], eaten: number, now: number, me: Entity): void {
  const left = Math.max(0, bowlsIn(parts) - eaten);
  const what = [...new Set(parts.filter((p) => p.food?.nutrition).map((p) => p.what))];
  leaveTrace(s, "fire", "pot", {
    at: now, until: now + TOGETHER.potHours * HOUR, n: eaten, by: me.name, parts,
    note: `A big pot of stew sits ${kitchen(s) && !campfireHere(s) ? "on the stove" : "at the fire"}, ${left < 1 ? "with not enough in it yet for anyone" : left === 1 ? "with about a bowl in it" : `enough for ${left}`}.${what.length ? ` It smells of ${names(what.slice(-4))}.` : ""}`,
  });
}

function feed(s: AreaState, p: Entity, wet: boolean): void {
  const n = p.needs;
  if (!n) return;
  const b = TOGETHER.bowl;
  n.hunger = Math.max(0, n.hunger - b.nutrition);
  if (wet) n.thirst = Math.max(0, n.thirst - b.water);
  n.energy = Math.min(100, (n.energy ?? 100) + b.energy);
  s.touch(p);
}
const wetPot = (s: AreaState, parts: Part[]) => kitchen(s) || !!affordanceTools.waterHere(s) || parts.some((p) => (p.food?.water ?? 0) >= 20);
const full = (s: AreaState, p: Entity) => (p.needs?.hunger ?? 0) <= s.config.statusRules.wellFedBelow;

function scraped(s: AreaState, parts: Part[], eaten: number, now: number, me: Entity, out: Out): void {
  if (eaten < bowlsIn(parts)) { save(s, parts, eaten, now, me); return; }
  delete s.traces[traceKey("fire", "pot")];
  out.room("That's the last of it. Somebody runs a finger round the pot.");
}

function bowl(s: AreaState, me: Entity, now: number): Out {
  const pot = potOf(s, now)!, parts = pot.parts!, eaten = pot.n ?? 0;
  const out = new Out();
  if (bowlsIn(parts) <= eaten) return out.to(me.id, "There's not a bowl's worth in it yet.");
  if (full(s, me)) return out.to(me.id, "You couldn't. Leave it for someone who could.");
  feed(s, me, wetPot(s, parts));
  const by = makers(parts).filter((n) => n !== me.name);
  out.to(me.id, `You ladle yourself a bowl. ${varyLine(s, me, "pot:eat", ["Hot, thick, and different in every spoonful.", "You burn your tongue and don't care.", "You find the bottom of the bowl sooner than you'd like."])}${by.length ? ` That's ${names(by)} you're tasting.` : ""}`)
    .room(`${me.name} helps themselves to a bowl from the pot.`, me.id).event({ type: "eat", at: now, actor: me.id, text: `${me.name} ate from a shared pot` });
  if (full(s, me) && !hasStatus(me, "sick", now)) addStatus(s, me, "well_fed", now, out);
  scraped(s, parts, eaten + 1, now, me, out);
  return out;
}

/** Bowls all round: whoever's here, hungriest first, and the people who live here. */
function serve(s: AreaState, me: Entity, now: number): Out {
  const pot = potOf(s, now)!, parts = pot.parts!;
  const out = new Out();
  let left = bowlsIn(parts) - (pot.n ?? 0);
  if (left < 1) return out.to(me.id, "There's not a bowl's worth in it yet.");
  const hungry = [...others(s, me), me].filter((p) => !full(s, p)).sort((a, b) => Number(a.id === me.id) - Number(b.id === me.id) || (b.needs?.hunger ?? 0) - (a.needs?.hunger ?? 0));
  const folk = locals(s, me, now).filter((e) => now - Number(e.attrs?.fedAt ?? -Infinity) > 12 * HOUR);
  const eaters = [...hungry, ...folk].slice(0, left);
  if (!eaters.length) return out.to(me.id, "Nobody here has room for it. It'll keep warm.");
  if (eaters.length === 1 && eaters[0]!.id === me.id) return bowl(s, me, now);
  const wet = wetPot(s, parts);
  left -= eaters.length;
  const cooks = [me, ...others(s, me).filter((p) => parts.some((x) => x.by === p.name))];
  const fed = names(eaters.map((e) => (e.id === me.id ? "yourself" : e.name)));
  out.to(me.id, `You fill bowls and hand them round: ${fed}.`).room(`${me.name} fills bowls from the pot and hands them round.`, me.id);
  for (const e of eaters) {
    if (e.kind === "player") {
      feed(s, e, wet);
      if (full(s, e) && !hasStatus(e, "sick", now)) addStatus(s, e, "well_fed", now, out);
    } else {
      (e.attrs ??= {}).fedAt = now;
      for (const c of cooks) regard(s, e, c, "fed me when there was food to share", 8, now);
      s.touch(e);
    }
  }
  const first = eaters.find((e) => e.kind === "npc");
  if (first) out.room(`${capitalize(first.name)} ${varyLine(s, first, "pot:thanks", ['eats without speaking until it\'s gone. "Been a while since anyone did that."', "holds the bowl in both hands for a while before starting.", 'says, "Who do I thank for this?" and looks round at all of you.'])}`);
  // It's the company as much as the food.
  for (const p of [...others(s, me), me]) if (eaters.length > 1) addStatus(s, p, "heartened", now, out, { minutes: 60 + 15 * Math.min(8, eaters.length) });
  if (eaters.filter((e) => e.id !== me.id).length > 1) for (const c of cooks) recordDeed(s, c, "kindness", `fed everyone at ${s.area.name}`, 5, now);
  out.event({ type: "eat", at: now, actor: me.id, text: `${me.name} fed ${eaters.length} from a shared pot` });
  scraped(s, parts, (pot.n ?? 0) + eaters.length, now, me, out);
  return out;
}

// ---------- Songs and stories ----------

const TALES = [
  "about a man who walked to Astoria for a tin of peaches, and what he did when he got it open.",
  "about the winter the river froze, and who went out on it, and who came back.",
  "about a dog that rode the MAX every morning for a year after the trains stopped.",
  "about two sisters who divided a house with a chalk line, and the cat who wouldn't have it.",
  "about a woman who kept a lighthouse lit with nobody to see it, until somebody did.",
  "about the last pizza ever delivered in this city. It gets sadder and funnier as it goes.",
];

/** Everyone who's told one lately, and room for the next. */
function round(s: AreaState, by: string, what: string, now: number): Part[] {
  const parts = (traceOf(s, "fire", "stories", now)?.parts ?? []).filter((p) => p.by !== by).concat({ what, by, at: now });
  leaveTrace(s, "fire", "stories", { at: now, until: now + TOGETHER.roundHours * HOUR, by, parts });
  return parts;
}

function story(s: AreaState, me: Entity, line: string, now: number): Out {
  const out = new Out();
  const folk = locals(s, me, now), players = others(s, me);
  if (!folk.length && !players.length) return out.to(me.id, varyLine(s, me, "story:alone", ["You tell it to nobody. You leave out the best part, and nobody notices.", "You get as far as \"So there I was\" and look around at who's listening."]));
  const joke = /\bjokes?\b/i.test(line);
  const mine = traceOf(s, "fire", "stories", now)?.parts?.find((p) => p.by === me.name);
  const told = /(?:story|stories|tale|tales|jokes?|yarns?)\s*(:|about|of|where)\s*(.+)$/i.exec(line);
  const text = cleanText(told?.[2] ?? "", 280);
  const aloud = told?.[1] === ":" ? `: "${text}"` : text ? ` ${told![1]!.toLowerCase()} ${text}` : "";
  // Nobody stops you telling another. It's the taking turns that makes the evening.
  const again = !!mine && now - mine.at < TOGETHER.storyRest;
  const parts = round(s, me.name, text || "a story", now);
  out.to(me.id, `You tell ${joke ? "a joke" : "a story"}${aloud}${/[."]$/.test(aloud) ? "" : "."}`).room(`${me.name} tells ${joke ? "a joke" : "a story"}${aloud}${/[."]$/.test(aloud) ? "" : "."}`, me.id);
  const fire = hot(s);
  const tellers = makers(parts).length;
  if (again) return out.merge(reply(s, me, now) ?? new Out());
  if (fire && tellers > 1) out.room(varyLine(s, me, "story:round", ["The fire's been fed twice and nobody has moved.", "It's gone round now, and each one sets off the next.", "Somebody laughs before it's finished. Everybody leans in."]));
  for (const p of [me, ...players]) addStatus(s, p, "heartened", now, out, { minutes: fire ? Math.min(240, 60 + 45 * (tellers - 1)) : 20 });
  for (const e of folk) if (now - Number(e.attrs?.heardAt ?? -Infinity) > 12 * HOUR) { (e.attrs ??= {}).heardAt = now; s.touch(e); regard(s, e, me, "told a good story", 4, now); }
  out.event({ type: "use", at: now, actor: me.id, text: `${me.name} told a story${text ? ` about ${text}` : ""}`, data: { affordance: "story" } });
  return out.merge(reply(s, me, now) ?? new Out());
}

/** Someone who lives here takes a turn: what they've heard is going on, if there's anything. */
function reply(s: AreaState, me: Entity, now: number): Out | undefined {
  const parts = traceOf(s, "fire", "stories", now)?.parts ?? [];
  const who = locals(s, me, now).find((e) => !parts.some((p) => p.by === e.name && now - p.at < TOGETHER.storyRest));
  if (!who) return undefined;
  const news = rumours(s).filter((r) => !parts.some((p) => p.what === r));
  const tale = news.length ? s.rng.pick(news) : undefined;
  const old = TALES.filter((x) => !parts.some((p) => p.what === x));
  const what = tale ?? (old.length ? s.rng.pick(old) : undefined);
  if (!what) return undefined;
  round(s, who.name, what, now);
  return new Out().room(tale ? `${capitalize(who.name)} looks at the ground a while. "This one's true. ${tale.replace(/^"|"$/g, "")}"` : `${capitalize(who.name)} tells one back, ${what}`);
}

function listen(s: AreaState, me: Entity, now: number): Out {
  return reply(s, me, now) ?? new Out().to(me.id, locals(s, me, now).length ? "They've told theirs. Somebody ought to give them one back." : "Nobody here has one.");
}

/** Alone it's only humming. When someone's already singing, it's something else. */
function song(s: AreaState, me: Entity, now: number): Out {
  const parts = traceOf(s, "fire", "song", now)?.parts ?? [];
  const band = others(s, me).filter((o) => parts.some((p) => p.by === o.name));
  leaveTrace(s, "fire", "song", { at: now, until: now + 10 * MINUTE, by: me.name, parts: [...parts.filter((p) => p.by !== me.name), { what: "song", by: me.name, at: now }] });
  if (!band.length) return new Out().to(me.id, "You sing a verse you half remember.").room(`${me.name} sings a half-remembered verse.`, me.id);
  const with_ = names(band.map((o) => o.name));
  const out = new Out().to(me.id, `You come in under ${with_}, and for a verse or two you've got it.`).room(`${me.name} joins in with ${with_}. Somebody finds the harmony.`, me.id);
  for (const p of [me, ...others(s, me)]) addStatus(s, p, "heartened", now, out, { minutes: 60 + 30 * band.length });
  for (const e of locals(s, me, now)) if (now - Number(e.attrs?.heardAt ?? -Infinity) > 12 * HOUR) { (e.attrs ??= {}).heardAt = now; s.touch(e); for (const n of [me, ...band]) regard(s, e, n, "sang with friends", 4, now); }
  return out;
}

// ---------- Weights ----------

/** How many backs it takes, or 0 for things that aren't to be moved. */
function weightOf(sc: Scenery, q: string): number {
  if (sc.talk?.length) return 0;
  if (/\b(?:fallen (?:fir|tree|trunk)|the log)\b/i.test(sc.name)) return 4;
  const k = affordanceTools.kinds(sc, q);
  if (k.includes("vehicle")) return /\b(?:bus|semis?|trailers?|streetcar)\b/i.test(`${q} ${sc.name}`) ? 4 : /\b(?:trucks?|vans?|jeeps?|wagon)\b/i.test(q) ? 3 : 2.5;
  if (k.includes("dumpster")) return 2;
  return 0;
}

const UNDER: [string, number][] = [["dollars", 12], ["pdx_tire_iron", 1], ["canned_food", 1], ["flashlight", 1], ["rope", 1], ["pdx_spark_plugs", 1], ["lockpick", 1], ["bandage", 1], ["canned_peaches", 1], ["duct_tape", 1]];

/** Put your back into it. Party members help; anyone else who shoves soon after counts too, and so does a friend who lives here. */
function heave(s: AreaState, me: Entity, sc: Scenery, weight: number, q: string, now: number, realNow: number, hooks: Hooks): Out {
  const kind = affordanceTools.kinds(sc, q).find((k) => k === "vehicle" || k === "dumpster") ?? "tree";
  const a = affordanceTools.act(s, me, sc, kind, now, realNow, q, hooks);
  const thing = kind === "vehicle" ? /\b(bus|semi|truck|van|jeep|taxi|wagon)s?\b/i.exec(q)?.[1]?.toLowerCase() ?? "car" : kind === "dumpster" ? "dumpster" : "log";
  if (traceOf(s, sceneKey(sc), "moved", now)) return tell(a, `That ${thing} has been moved as far as it's going.`);
  if (!effort(a, 6)) return a.out;
  const before = traceOf(s, a.key, "heave", now)?.parts ?? [];
  const pushing = new Set([me.name, ...before.map((p) => p.by), ...s.groupmatesHere(me).map((p) => p.name)]);
  const crew = [me, ...others(s, me).filter((p) => pushing.has(p.name))];
  const friend = locals(s, me, now).find((e) => attitudeOf(e, me, now) === "friendly");
  const lever = toolsFor(s, me, "pry")[0];
  const power = crew.reduce((n, p) => n + 1 + Math.max(0, mod(p.stats?.str ?? 10)) * 0.4, 0) + (friend ? 1 : 0) + (lever ? 0.6 : 0);
  if (friend) a.out.room(`${capitalize(friend.name)} says nothing, and puts a shoulder in beside ${me.name}.`);
  if (power < weight) {
    trace(a, "heave", TOGETHER.heaveWait / HOUR, { parts: [...before.filter((p) => p.by !== me.name), { what: "shove", by: me.name, at: now }] });
    room(a, crew.length > 1 ? `${me.name} leans into the ${thing} too. It lifts, hangs there, and drops back.` : `${me.name} puts a shoulder to the ${thing}. It rocks.`);
    practice(s, me, "athletics", now, a.out, false);
    return tell(a, crew.length > 1 ? `All together. The ${thing} lifts, hangs there, and drops back. Nearly.` : `You put your shoulder to it. The ${thing} rocks an inch, and rocks back. It's more than one back's worth.`);
  }
  delete s.traces[traceKey(a.key, "heave")];
  const helpers = crew.filter((p) => p.id !== me.id).map((p) => p.name);
  const goes = kind === "vehicle" ? "over it goes, onto its side, with a long groan of metal" : kind === "dumpster" ? "it breaks loose and goes screeching across the ground" : "it rolls, once, and settles";
  tell(a, `${helpers.length ? `You and ${names(helpers)} heave together, and` : lever ? "You get the bar under it, lean, and" : "You find the balance of it, and"} ${goes}.`);
  room(a, `${names([me.name, ...helpers])} ${helpers.length ? "heave" : "heaves"} at the ${thing}, and ${goes}.`);
  trace(a, "moved", TOGETHER.movedDays * 24, { look: kind === "vehicle" ? `One ${thing} has been tipped on its side.` : "It isn't where it used to be. There are long scrapes on the ground.", note: kind === "vehicle" ? `A ${thing} lies on its side, wheels in the air.` : undefined });
  noise(a, "crash", "crash");
  did(a, `moved the ${thing}`);
  for (const p of crew.slice(1)) practice(s, p, "athletics", now, a.out);
  practice(s, me, "athletics", now, a.out);
  if (s.area.safe) return a.out;
  // Nobody has looked under there in years. More hands turn more out.
  const from = affordanceTools.hash(`${s.area.id}:${a.key}:${Math.floor(now / (TOGETHER.movedDays * 24 * HOUR))}`);
  found(a, Array.from({ length: Math.min(3, crew.length) }, (_, i) => UNDER[(from + i * 3) % UNDER.length]!), `Under the ${thing}`);
  return a.out;
}
