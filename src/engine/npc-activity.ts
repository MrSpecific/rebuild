/** The same live activity informs answers, room descriptions and overheard conversation. */
import { activeNpcFoodWork } from "./npc-provisions";
import { TEMPLATES } from "./content";
import { stockOf } from "./economy";
import { placeOf } from "./shelter";
import { isAlive, isAwake, type AreaState } from "./state";
import type { Entity } from "./types";

export interface NpcActivity {
  key: string;
  question: string;
  doing: string;
  answers: string[];
  /** Listener asks, worker answers. Neither line promises an unperformed action. */
  exchange: [string, string, string?];
}

function available(s: AreaState, npc: Entity, now: number): boolean {
  return !!npc.npc && ["survivor", "trader", "guard", "raider"].includes(npc.npc.role ?? "")
    && npc.loc.area === s.area.id && isAlive(npc) && isAwake(npc, now)
    && !npc.conditions?.bound && !npc.conditions?.resting && (npc.conditions?.stunnedUntil ?? 0) <= now
    && !npc.attrs?.target && (npc.npc.mind?.fear ?? 0) < 50 && !npc.npc.mind?.stand
    && !s.here().some(e => isAlive(e) && e.attrs?.target === npc.id);
}

export function npcActivity(s: AreaState, npc: Entity, now: number): NpcActivity | undefined {
  if (!npc.attrs?.npcFoodWork || !available(s, npc, now)) return;
  const work = activeNpcFoodWork(s, npc, now);
  if (!work) return;
  if (work.kind === "cook") {
    const name = s.get(work.item)!.name;
    return { key: "cooking", question: "What are you cooking?", doing: `cooking ${name}, keeping close to the heat`,
      answers: [`I'm cooking ${name}. You can stay and talk; I just need to keep watching it.`,
        `Trying to get ${name} cooked before I eat. I'm hungry enough to rush it, which wouldn't help.`],
      exchange: ["Want me to leave you to it?", `You can talk. I'm just keeping an eye on ${name} while it cooks.`, "All right. I'll stay out of your way."] };
  }
  if (work.kind === "fish") return { key: "fishing", question: "What are you fishing for?", doing: "watching a fishing line, waiting for a bite",
    answers: ["Fishing for something to eat. Nothing on this cast yet; I'm trying to be patient.", "Watching the line. I can talk, but I might stop halfway through a sentence."],
    exchange: ["Am I in the way of your line?", "You're fine there. Just give me room if I need to bring it in."] };
  if (work.kind === "gather" && work.resource === "wood") return { key: "firewood", question: "Am I interrupting your search for firewood?", doing: "looking for dry fallen wood for a cooking fire",
    answers: ["Looking for dry wood. I've got something to cook, but I need a fire first.", "Trying to get enough fuel together to cook a meal. Damp wood would only make more work."],
    exchange: ["Looking for fuel?", "Yes. I need a cooking fire before I can eat. I'm checking for dry pieces."] };
  if (work.kind === "gather") {
    const plants = work.resource === "plants";
    return { key: plants ? "foraging" : "finding_food", question: "Any luck?", doing: plants ? "checking wild plants for something edible" : "searching for food",
      answers: plants ? ["Looking for something I recognize well enough to eat. I'd rather come back empty than guess.", "Checking the plants for food. It takes longer when you leave the doubtful ones alone."]
        : [`Looking for food here at ${s.area.name}. I haven't found a meal yet.`, "Checking for something edible. Finding a packet isn't enough; I still need to check what's inside."],
      exchange: plants ? ["Found anything you recognize?", "Still looking. I'm leaving the uncertain ones alone."]
        : ["Any luck finding food?", "Nothing to eat yet. I'm still checking."] };
  }
}

/** Optional small actions, not inventory transfers, repairs, radio traffic or fabricated discoveries. */
export function contextualIdleActions(s: AreaState, npc: Entity, now: number): string[] {
  if (!available(s, npc, now) || npc.attrs?.ride) return [];
  const lines: string[] = [], held = s.held(npc.id);
  const weapon = held.find(e => e.id === npc.equipment?.weapon && e.weapon);
  if (weapon) lines.push(`checks the grip of ${weapon.name}`, `adjusts {their} hold on ${weapon.name}`);
  const radio = held.find(e => e.radio?.on && e.radio.charge > 0);
  if (radio) lines.push(`leans closer to ${radio.name}, listening without transmitting`);
  const bag = held.find(e => e.container && !e.fixed);
  if (bag) lines.push(`settles ${bag.name} more comfortably`, `checks the fastening on ${bag.name}`);
  const open = placeOf(s, npc).cover === "open";
  if (open && ["rain", "storm"].includes(s.weather?.condition ?? "")) lines.push("blinks rain out of {their} eyes", "turns {their} face away from the rain");
  if (open && s.weather?.condition === "snow") lines.push("brushes melting snow from {their} eyebrows");
  if (open && (s.weather?.tempC ?? 20) < 5) lines.push("rubs {their} hands together, then tucks them close for warmth");
  if (npc.stats && npc.stats.hp < npc.stats.maxHp * 0.5) lines.push("moves carefully, trying not to jar {their} injuries");
  return lines;
}

/** A shop advertises stock it actually has, without claiming it buys every kind of salvage. */
export function traderCallActions(s: AreaState, npc: Entity, now: number): string[] {
  if (!available(s, npc, now) || npc.npc?.role !== "trader" || !Array.isArray(npc.attrs?.sells)) return [];
  return (npc.attrs.sells as string[]).filter(id => TEMPLATES[id]?.item && stockOf(s, npc, id) >= 1).map(id =>
    `says, "I've got ${TEMPLATES[id]!.name} to trade, if you need it."`);
}
