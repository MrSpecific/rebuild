import { HOUR } from "./config";
import { fishingHabitat } from "./fishing-habitat";
import { campfireHere } from "./fire";
import { lootItems, offerLoot } from "./loot";
import { strenuousNeedProblem } from "./need-pressure";
import { AreaState, Out, isBody } from "./state";
import type { Entity } from "./types";

export function disposalWater(s: AreaState): "river" | "lake" | "sea" | undefined {
  if (!s.area.outdoor) return;
  const water = fishingHabitat(s.area);
  return water === "river" ? "river" : water === "lake" ? "lake" : water && ["estuary", "surf", "rocky"].includes(water) ? "sea" : undefined;
}

function problem(s: AreaState, me: Entity, body: Entity): string | undefined {
  if (!isBody(body) || body.kind !== "item") return "This disposal method is for corpses and animal carcasses.";
  if (body.disposal) return "That body is already burning. Let the pyre burn down.";
  return strenuousNeedProblem(s, me) ?? ((me.needs?.energy ?? 100) < 6 ? "You're too tired to move the body. Rest before trying again." : undefined);
}

const pyreWood = (s: AreaState, me: Entity) => [...s.held(me.id), ...s.here()].filter(e => !e.fixed && ["firewood", "plank"].includes(e.template ?? "")
  && ![me.equipment?.weapon, me.equipment?.offhand, me.equipment?.armor, ...Object.values(me.equipment?.gear ?? {})].includes(e.id));
const woodNeeded = (body: Entity) => Math.max(2, Math.min(12, Math.ceil((body.item?.weight ?? 60) / 20)));
export function burnCorpseProblem(s: AreaState, me: Entity, body: Entity): string | undefined {
  const why = problem(s, me, body); if (why) return why;
  if (!s.area.outdoor) return "Build the funeral pyre outdoors, away from indoor floors and furnishings.";
  if (!campfireHere(s)) return "You need a burning campfire and extra wood for a funeral pyre. Build and light a fire first.";
  const needed = woodNeeded(body);
  if (pyreWood(s, me).reduce((n, e) => n + (e.item?.qty ?? 1), 0) < needed) return `The pyre needs ${needed} armfuls of firewood or planks. The body and your supplies stay untouched.`;
}

function belongings(s: AreaState, me: Entity, body: Entity, out: Out): void {
  s.unequipIfNeeded(me.id, body.id);
  const items = lootItems(s, body);
  for (const item of items) { item.loc = { area: s.area.id }; s.touch(item); }
  if (items.length) {
    out.to(me.id, "You set the body's belongings and recoverable projectiles aside first.");
    offerLoot(s, me, items, out, "Belongings set aside");
  }
  (me.needs ??= { hunger: 0, thirst: 0 }).energy = (me.needs?.energy ?? 100) - 6;
  if (me.conditions) delete me.conditions.resting;
  s.touch(me);
}

/** A sustained pyre, not a lighter that instantly erases a body. Decay completes it while offline. */
export function burnCorpse(s: AreaState, me: Entity, body: Entity, now: number): Out {
  const out = new Out(), why = burnCorpseProblem(s, me, body);
  if (why) return out.to(me.id, why);
  const fuel = pyreWood(s, me), needed = woodNeeded(body);
  let left = needed;
  for (const wood of fuel) {
    const used = Math.min(left, wood.item?.qty ?? 1);
    if (used === (wood.item?.qty ?? 1)) s.remove(wood.id);
    else { wood.item!.qty! -= used; s.touch(wood); }
    left -= used; if (!left) break;
  }
  const name = body.name;
  belongings(s, me, body, out);
  body.loc = { area: s.area.id }; body.disposal = "burning"; body.fixed = true;
  body.name = "a burning funeral pyre"; body.keywords = ["pyre", "funeral pyre"];
  Object.assign((body.attrs ??= {}), { fire: true, litAt: now });
  body.desc = "Flames work through a carefully stacked pyre. It will take about an hour to burn down.";
  delete body.container;
  if (body.attrs) { delete body.attrs.yields; delete body.attrs.skinYields; }
  body.decay = { startedAt: now, stages: [
    { name: body.name, desc: body.desc, hours: 1 },
    { name: "the ashes of a funeral pyre", desc: "Cold ash and charred fragments of bone mark where a body was laid to rest.", hours: 48 },
  ] };
  body.updatedAt = now; s.touch(body);
  return out.to(me.id, `You lay ${name} on the wood and kindle a funeral pyre. It will burn down over the next hour.`)
    .room(`${me.name} lights a funeral pyre.`, me.id)
    .event({ type: "fire", at: now, actor: me.id, target: body.id, text: `${me.name} committed ${name} to a funeral pyre`, data: { activity: "corpse_disposal", method: "burning", finishesAt: now + HOUR } });
}

export function dumpCorpse(s: AreaState, me: Entity, body: Entity, now: number, requested?: string): Out {
  const out = new Out(), why = problem(s, me, body);
  if (why) return out.to(me.id, why);
  const water = disposalWater(s);
  if (!water || requested && requested !== "water" && requested !== water && !(water === "sea" && requested === "ocean")) return out.to(me.id, "You need access to a river, lake, or the sea here. A tap, well, or small creek will not do.");
  const name = body.name;
  belongings(s, me, body, out);
  s.remove(body.id);
  return out.to(me.id, `You lower ${name} into the ${water}. ${water === "river" ? "The current carries it away." : "It slips below the surface and out of reach."}`)
    .room(`${me.name} lowers a body into the ${water}.`, me.id)
    .event({ type: "drop", at: now, actor: me.id, target: body.id, text: `${me.name} disposed of ${name} in the ${water}`, data: { activity: "corpse_disposal", method: "water" } });
}
