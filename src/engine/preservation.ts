import { recordActivity } from "./idle";
import { reveal } from "./stealth";
import { cancelCompression } from "./bleeding";
import type { Hooks } from "./affordances";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { fireHere, toolsFor, wear } from "./interact";
import { consumeIngredients, ingredientCount } from "./portions";
import { respectPlayerItem } from "./loot";
import { PRESERVATION_RECIPES, PRESERVATION_STATIONS } from "./preservation-catalog";
import { practice } from "./progression";
import { Out, type AreaState } from "./state";
import type { Entity } from "./types";
import { commandLink } from "./markup";
import { durationWords } from "./duration";
import { cookingFish, nameFishMeal } from "./fish-cooking";

export function preservationNote(e: Entity, now: number): string | undefined {
  if (!PRESERVATION_STATIONS[e.template ?? ""]) return undefined;
  const batch = e.preservation;
  const owner = e.attrs?.by ? ` (${e.attrs.by}'s)` : "";
  if (!batch) return `${e.name}${owner}: empty. Use 'preserve recipes' to choose a batch.`;
  const minutes = Math.ceil((batch.readyAt - now) / MINUTE);
  return `${e.name}${owner}: ${batch.recipe}, ${minutes > 0 ? `${durationWords(minutes)} remaining` : "ready to collect"}. ${commandLink(`preserve collect #${e.id}`, `Collect ${batch.recipe} from ${e.name}`)}.`;
}
const allowed = (me: Entity, e: Entity) => !e.attrs?.by || e.attrs.by === me.name || !!e.attrs.group && e.attrs.group === me.player?.group;

export function preserve(s: AreaState, me: Entity, line: string, now: number, hooks: Hooks): Out | undefined {
  const m = /^(?:preserve|preservation)(?:\s+(.*))?$/.exec(line);
  if (!m) return undefined;
  const q = m[1]?.trim() ?? "", out = new Out(), say = (text: string) => out.to(me.id, text);
  const stations = s.here().filter(e => PRESERVATION_STATIONS[e.template ?? ""]);
  if (!q || ["recipes", "list", "help"].includes(q)) return say([
    "Leave a batch at a built station, then return to collect it. One batch per station; ingredients and smoker fuel are paid up front.",
    ...PRESERVATION_RECIPES.map(r => `preserve ${r.id}: ${r.uses.map(n => `${n.qty} ${TEMPLATES[n.id]!.keywords[0]} (have ${ingredientCount(s, me, n.id)})`).join(" + ")} → ${r.yield} × ${TEMPLATES[r.makes]!.name}; ${durationWords(r.hours * 60)} in ${TEMPLATES[r.station]!.name}.`),
    "Use 'preserve status' or 'preserve collect'. With several stations, name one: 'preserve smoked fish in #<station id>'.",
  ].join("\n"));
  if (q === "status") return say(stations.length ? stations.map(e => preservationNote(e, now)).join("\n") : "No preservation stations here. Build a smoker, drying rack, or pickling vat.");
  const blocked = hooks.blocked();
  if (blocked) return say(blocked);
  if (me.conditions?.resting === "sleep") return say("Wake up before handling a batch.");
  if (hooks.fighting()) return say("Finish the fight before handling food.");
  recordActivity(s, me, now);
  reveal(s, me);
  cancelCompression(s, me, undefined, now);
  const collect = /^(collect|discard)(?:\s+(.+))?$/.exec(q);
  if (collect) {
    const key = collect[2], own = stations.filter(e => allowed(me, e));
    const ready = own.filter(e => e.preservation && e.preservation.readyAt <= now);
    const choices = key ? [s.find(key, stations)].filter((e): e is Entity => !!e) : collect[1] === "collect" && ready.length ? ready : own.filter(e => e.preservation);
    if (choices.length > 1) return say(`Choose a station: ${choices.map(e => commandLink(`preserve ${collect[1]} #${e.id}`, `${collect[1]} ${e.preservation!.recipe} from ${e.name}`)).join("; ")}. Nothing changed.`);
    const e = choices[0];
    if (!e?.preservation) return say("No matching batch here. Check 'preserve status'.");
    if (!allowed(me, e)) return say("That batch belongs to someone else.");
    if (collect[1] === "discard") { delete e.preservation; s.touch(e); return say("You discard the batch and clean the station. Its ingredients are gone."); }
    if (e.preservation.readyAt > now) return say(preservationNote(e, now)!);
    const recipe = PRESERVATION_RECIPES.find(r => r.id === e.preservation!.recipe);
    if (!recipe) return say("This batch's recipe is unavailable. The batch has been kept.");
    for (let i = 0; i < recipe.yield; i++) {
      const meal = s.spawn(recipe.makes, { area: s.area.id }, now);
      nameFishMeal(s, meal, e.preservation.fish); respectPlayerItem(s, me, meal);
    }
    delete e.preservation; s.touch(e);
    practice(s, me, "cooking", now, out);
    return say(`You pack the ${recipe.id} and set ${recipe.yield} finished package${recipe.yield === 1 ? "" : "s"} on the ground to collect. The station is empty.`)
      .event({ type: "craft", at: now, actor: me.id, target: e.id, text: `${me.name} finished preserving ${recipe.id}` });
  }
  const [name, key] = q.split(/\s+in\s+/);
  const recipe = PRESERVATION_RECIPES.find(r => r.id === name);
  if (!recipe) return say("That isn't a preservation recipe. Try 'preserve recipes'. Nothing used.");
  const candidates = stations.filter(e => e.template === recipe.station);
  const station = key ? s.find(key, candidates) : candidates.find(e => allowed(me, e) && !e.preservation);
  if (!station) return say(`You need an empty ${TEMPLATES[recipe.station]!.keywords[0]} here. Nothing used.`);
  if (!allowed(me, station)) return say("That station belongs to someone else. Nothing used.");
  if (station.preservation) return say("That station already has a batch. Collect or discard it first. Nothing used.");
  const ignition = recipe.smoke && !fireHere(s) ? toolsFor(s, me, "ignite")[0] : undefined;
  if (recipe.smoke && !fireHere(s) && !ignition) return say("You need a flame or an ignition tool to light the smoker's fuel. Nothing used.");
  const fish = cookingFish(s, me, recipe.uses);
  if (!consumeIngredients(s, me, recipe.uses)) return say(`Missing ingredients: ${recipe.uses.filter(n => ingredientCount(s, me, n.id) < n.qty).map(n => `${n.qty} ${TEMPLATES[n.id]!.keywords[0]}`).join(", ")}. Nothing used.`);
  station.preservation = { recipe: recipe.id, readyAt: now + recipe.hours * HOUR, ...(fish ? { fish } : {}) };
  // An unowned station becomes the starter's station, so the batch is protected while away.
  if (!station.attrs?.by) Object.assign(station.attrs ??= {}, { by: me.name, group: me.player?.group });
  s.touch(station);
  if (ignition) wear(s, me, ignition, out);
  return say(`You prepare the ${recipe.id} and load ${station.name}. Ready in ${durationWords(recipe.hours * 60)}; you can leave it working and come back.`)
    .room(`${me.name} starts a batch of ${recipe.id}.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: station.id, text: `${me.name} started preserving ${recipe.id}` });
}
