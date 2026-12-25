// How a run is written down (see engine/runs.ts for what happens to it, and docs/DELIVERIES.md for how to add one).

import type { Template } from "../../engine/content";
import type { QuestDef, RunTerms } from "../../engine/quests";

type Ending = NonNullable<QuestDef["endings"]>[string];

export interface RunSpec extends Omit<RunTerms, "others"> {
  id: string;
  title: string;
  /** Who sends it. */
  from: string;
  /** The item handed over, all of it as one thing. */
  cargo: string;
  /** What to do, for the jobs list. */
  label: string;
  /** "in Multnomah Village", after their name. */
  where: string;
  /** What they say when they're asked. */
  offer: string;
  /** What happens when it's handed over. */
  complete: string;
  pays: QuestDef["rewards"];
  requires?: string[];
  /** Somebody else to take it to, and what comes of that. */
  others?: Record<string, { who: string; hand: string; opened?: boolean } & { complete: string; pays: Ending["rewards"] }>;
}

export function run(x: RunSpec): QuestDef {
  const { id, title, from, cargo, label, where, offer, complete, pays, requires, others, ...terms } = x;
  const list = Object.entries(others ?? {});
  return {
    id, title, giver: from, offer, complete, ...(requires ? { requires } : {}),
    reminder: "You haven't got it any more. Somebody ought to be told.",
    returnTo: `${x.toName[0]!.toUpperCase()}${x.toName.slice(1)} is ${where}.`,
    objectives: [{ type: "collect", template: cargo, count: 1, label }],
    rewards: pays,
    ...(list.length ? { endings: Object.fromEntries(list.map(([k, o]) => [k, { complete: o.complete, rewards: o.pays }])) } : {}),
    run: { ...terms, ...(list.length ? { others: Object.fromEntries(list.map(([k, { who, hand, opened }]) => [k, { who, hand, ...(opened ? { opened } : {}) }])) } : {}) },
  };
}

export const runs = (...all: RunSpec[]): Record<string, QuestDef> => Object.fromEntries(all.map((x) => [x.id, run(x)]));

/** A load: worth nothing to a shop, and as heavy as it looks. */
export function load(name: string, keywords: string[], weight: number, desc: string, category = "other"): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value: 0 }, attrs: { cargo: true, category } };
}
