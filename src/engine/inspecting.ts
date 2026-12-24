/**
 * What a closer look adds to an ordinary one ('inspect'): how somebody carries themselves and whether
 * you'd want to fight them, what a thing is good for next to what you've already got, and what a
 * place has to offer. Nothing here changes anything. How much you can tell about a person depends
 * on your eye (Perception), and on whether they're a friend.
 */
import { CURRENCIES, priceText } from "./currencies";
import { COOKING_RECIPES, RECIPES, TEMPLATES } from "./content";
import { priceFor } from "./economy";
import { fireHere, lightHere } from "./interact";
import { around, t as mk } from "./markup";
import { moodWord } from "./minds";
import { SKILLS, skillLevel } from "./progression";
import { mod } from "./rng";
import { RESOURCES, resourcesOf, scarcityNote } from "./scavenge";
import { attitudeOf } from "./relationships";
import { bareName, describe, wordList, woundWords } from "./self";
import { placeOf } from "./shelter";
import { capitalize, isAlive, isAwake, type AreaState } from "./state";
import { statusView } from "./statuses";
import type { Entity, Skill, Weapon } from "./types";

const PEOPLE = ["raider", "survivor", "trader", "guard"];
/** What an NPC has to be good at before it shows. */
const SHOWS = 2;

function might(s: AreaState, e: Entity): number {
  const w = s.get(e.equipment?.weapon)?.weapon ?? e.npc?.attack;
  return (e.stats?.hp ?? 1) * (3 + (w ? average(w.damage) : 2) + mod(e.stats?.str ?? 10) + skillLevel(s, e, "melee") / 2);
}

export function sizeUp(s: AreaState, me: Entity, t: Entity, now: number): string[] {
  if (!t.stats || !isAlive(t)) return [];
  const lines: string[] = [];
  const person = t.kind === "player" || PEOPLE.includes(t.npc?.role ?? "") || !!t.npc?.talk?.length;
  const friend = t.kind === "player" && !!me.player?.group && t.player?.group === me.player.group;
  const eye = skillLevel(s, me, "perception") + Math.max(0, mod(me.stats?.wits ?? 10));
  if (person) {
    const best = (Object.keys(SKILLS) as Skill[]).map((k) => ({ k, n: skillLevel(s, t, k) })).filter((x) => x.n >= SHOWS).sort((a, b) => b.n - a.n)
      .slice(0, friend ? undefined : Math.floor(eye / 2)).map((x) => x.k);
    const like = describe(s, t, false, best);
    if (like) lines.push(like);
  }
  const ails = statusView(s, t, now).filter((c) => c.kind === "debuff" && c.id !== "unconscious").map((c) => c.name);
  if (t.stats.hp < t.stats.maxHp || ails.length) {
    lines.push(`${person ? woundWords(t, false) : woundWords(t, false).replace("They're", "It's")}${ails.length ? ` ${capitalize(wordList(ails))}.` : ""}`);
  }
  if (!isAwake(t, now)) return lines;
  if (person && t.npc?.mind) lines.push(`They seem ${moodWord(t.npc.mind.mood)}.`);
  if (t.npc && !t.npc.owner && (["raider", "guard", "predator"].includes(t.npc.role ?? "") || attitudeOf(t, me, now) === "hostile")) {
    const odds = might(s, t) / Math.max(1, might(s, me));
    lines.push(odds > 1.8 ? "You wouldn't bet on yourself." : odds > 0.8 ? "It would be a close thing, if it came to that." : "You could take them, if it came to that.".replace("them", person ? "them" : "it"));
  }
  if (t.npc?.tameWith && !t.npc.owner && skillLevel(s, me, "animals") >= 1) lines.push(`It might come round for ${TEMPLATES[t.npc.tameWith]?.name ?? "something to eat"}.`);
  return lines;
}

const average = (dice: string): number => {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(dice);
  return m ? Number(m[1]) * (Number(m[2]) + 1) / 2 + Number(m[3] ?? 0) : Number(dice) || 0;
};
const plain = (name: string) => name.replace(/^(a|an|the|some|my) /i, "");

/** Next to what you're using now, and what it could go into. */
export function itemNotes(s: AreaState, me: Entity, item: Entity, now: number): string[] {
  const lines: string[] = [];
  const eq = me.equipment ?? {};
  const inUse = [eq.weapon, eq.offhand, eq.armor, ...Object.values(eq.gear ?? {})].includes(item.id);
  const using = (id: string | undefined) => { const e = s.get(id); return e && e.loc.in === me.id && e.id !== item.id ? e : undefined; };
  const versus = (a: number, b: number, other: Entity, better: string, worse: string, same: string) =>
    lines.push(`${a > b ? better : a < b ? worse : same} than your ${plain(other.name)}.`.replace("About the same than", "About the same as"));
  if (!inUse && item.weapon) {
    const w = using(eq.weapon);
    const dmg = (x: Entity) => average(({ ...TEMPLATES[x.template ?? ""]?.weapon, ...x.weapon } as Weapon).damage);
    if (w?.weapon) versus(dmg(item), dmg(w), w, "It would hit harder", "It wouldn't hit as hard", "About the same");
  }
  if (!inUse && item.armor) {
    const w = using(eq.armor);
    if (w?.armor) versus(item.armor.soak, w.armor.soak, w, "It would stop more", "It would stop less", "About the same");
  } else if (!inUse && item.wearable) {
    const w = using(eq.gear?.[item.wearable.slot]);
    const warm = (x: Entity) => Number(x.attrs?.insulation ?? 0);
    if (w && (item.wearable.carry || w.wearable?.carry)) versus(item.wearable.carry, w.wearable?.carry ?? 0, w, "It would carry more", "It would carry less", "About the same");
    else if (w && warm(item) + warm(w)) versus(warm(item), warm(w), w, "Warmer", "Not as warm", "About the same");
  }
  const id = item.template ?? "";
  const makes = [...new Set([...RECIPES, ...COOKING_RECIPES].filter((r) => r.uses.includes(id)).map((r) => bareName(r.makes)))];
  if (makes.length) lines.push(`You could make something of it: ${makes.slice(0, 4).join(", ")}${makes.length > 4 ? ", and more" : ""}.`);
  // An eye for what things fetch comes with the haggling.
  if (skillLevel(s, me, "bartering") >= 1 && item.item?.value && !Object.values(CURRENCIES).some((c) => c.template === id)) {
    lines.push(`You'd expect about ${priceText(s, priceFor(s, undefined, id, "sell", item), now, undefined, "get")} for it.`);
  }
  return lines;
}

/** 'inspect here': the place itself, and what it's good for. */
export function placeNotes(s: AreaState, me: Entity, now: number, ways: string[]): string {
  if (!lightHere(s, now)) return [`You're ${placeOf(s, me).where}. It's too dark to make out much.`, ways.length ? around("sys", `Ways on: ${ways.join(" ")}`) : ""].filter(Boolean).join("\n");
  const here = s.here();
  const scenery = (s.area.scenery ?? []).map((x) => x.name.replace(/^(a|an) /, "the "));
  const good = [
    fireHere(s) ? "a fire to cook on" : "", s.area.tags?.includes("water") ? "water" : "", here.some((e) => e.template === "workbench") ? "a workbench" : "",
    here.some((e) => e.npc?.role === "trader" && isAlive(e)) ? "somebody to trade with" : "", s.area.safe ? "people who keep the peace" : "",
  ].filter(Boolean);
  const finds = resourcesOf(s.area).map((r) => RESOURCES[r]?.label ?? r);
  return [
    `${mk("head", s.area.name)}. You're ${placeOf(s, me).where}.`,
    scenery.length ? `What catches your eye: ${wordList(scenery.slice(0, 12))}.` : "",
    good.length ? `There's ${wordList(good)}.` : "",
    [finds.length ? `Somebody patient could turn up ${wordList(finds, "or")}.` : "", scarcityNote(s, now)].filter(Boolean).join(" "),
    ways.length ? around("sys", `Ways on: ${ways.join(" ")}`) : "",
  ].filter(Boolean).join("\n");
}
