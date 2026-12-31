import { DISTILLATIONS, FERMENTATIONS, type ProductionRecipe } from "./apothecary-catalog";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { consumeIngredients, ingredientCount } from "./portions";
import { practice } from "./progression";
import { AreaState, Out } from "./state";
import type { Entity } from "./types";
import { commandLink } from "./markup";
import { durationWords } from "./duration";

export const productionRecipe = (recipes: ProductionRecipe[], q: string) => {
  const name = q.replace(/_/g, " ");
  return recipes.find(r => r.id === name || r.aliases?.includes(name));
};
const accessible = (s: AreaState, me: Entity, template: string) => [...s.held(me.id), ...s.here()]
  .filter(e => e.template === template && e.kind === "item" && !e.fixed);
const needsOf = (r: ProductionRecipe) => [...new Set(r.uses)].map(id => ({ id, qty: r.uses.filter(x => x === id).length }));

export function productionRecipes(s: AreaState, me: Entity, distill = false): string {
  return [distill ? "Distillation: keep a camp still carried or loose here, and work beside a fire." : "Fermentation: one empty crock carried or loose here per batch; no fire needed.",
    ...(distill ? DISTILLATIONS : FERMENTATIONS).map(r => {
      const ingredients = needsOf(r).map(n => `${n.qty} ${TEMPLATES[n.id]!.keywords[0]} (have ${ingredientCount(s, me, n.id)})`).join(" + ");
      return `  ${distill ? "distill" : "brew"} ${r.id}: ${ingredients} → ${TEMPLATES[r.makes]!.portions!.total} servings${r.hours ? ` after ${durationWords(r.hours * 60)}` : ""}.`;
    }),
    "Ingredients use servings from your pack, worn bags, or loose supplies here.",
    ...(distill ? [] : ["Check 'brew status'; 'brew collect' bottles a ready batch. With several crocks, choose a batch from 'brew status'."]),
  ].join("\n");
}

export function fermentationDetails(item: Entity, now: number): string {
  if (item.template !== "fermentation_crock") return "";
  const batch = item.fermentation;
  if (!batch) return "Crock: empty; ready for 'brew <recipe>'.";
  const recipe = productionRecipe(FERMENTATIONS, batch.recipe);
  const left = Math.ceil((batch.readyAt - now) / MINUTE);
  return `Crock: ${recipe?.id ?? batch.recipe}; ${left > 0 ? `${durationWords(left)} remaining` : "ready to bottle"}. ${commandLink(`brew collect #${item.id}`, `Collect ${recipe?.id ?? batch.recipe} from ${item.name}`)}.`;
}

/** Readiness is derived from a saved game timestamp, including while offline or travelling. */
export function ferment(s: AreaState, me: Entity, q: string, now: number): Out | undefined {
  const reply = (text: string) => new Out().to(me.id, text);
  const crocks = accessible(s, me, "fermentation_crock");
  if (q === "status") return reply(crocks.length ? crocks.map(e => `${e.name}: ${fermentationDetails(e, now)}`).join("\n") : "No fermentation crock here. Craft or buy one, then try 'brew recipes'.");
  if (/^collect(?:\s|$)/.test(q)) {
    const key = q.slice(7).trim();
    const batches = crocks.filter(e => e.fermentation);
    const ready = batches.filter(e => e.fermentation!.readyAt <= now);
    const choices = key ? crocks.filter(e => e.id === key.replace(/^#/, "") || e.keywords.includes(key)) : ready.length ? ready : batches;
    if (choices.length > 1) return reply(`Choose a crock: ${choices.map(e => commandLink(`brew collect #${e.id}`, `${e.name} (${e.fermentation?.recipe ?? "empty"})`)).join(", ")}. Nothing used.`);
    const crock = choices[0];
    if (!crock?.fermentation) return reply("No matching batch. Try 'brew status'.");
    if (crock.fermentation.readyAt > now) return reply(fermentationDetails(crock, now));
    const recipe = productionRecipe(FERMENTATIONS, crock.fermentation.recipe);
    if (!recipe) return reply("This batch's recipe is unavailable. The batch has been preserved.");
    const made = s.give(me, recipe.makes, now);
    delete crock.fermentation;
    s.touch(crock);
    const out = reply(`You bottle ${recipe.id}: ${made.portions!.total} servings. The crock is empty and ready for another batch.`);
    practice(s, me, "cooking", now, out);
    return out.event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} bottled ${recipe.id}` });
  }
  const recipe = productionRecipe(FERMENTATIONS, q);
  if (!recipe) return undefined;
  const crock = crocks.find(e => !e.fermentation);
  if (!crock) return reply("You need an empty fermentation crock carried or loose here. Check 'brew status'. No ingredients used.");
  const missing = needsOf(recipe).filter(n => ingredientCount(s, me, n.id) < n.qty);
  if (missing.length) return reply(`Missing: ${missing.map(n => `${n.qty} ${TEMPLATES[n.id]!.keywords[0]}`).join(", ")}. No ingredients used.`);
  consumeIngredients(s, me, needsOf(recipe));
  crock.fermentation = { recipe: recipe.id, readyAt: now + recipe.hours! * HOUR };
  s.touch(crock);
  return reply(`You start ${recipe.id} in the crock. Ready in ${durationWords(recipe.hours! * 60)}. ${fermentationDetails(crock, now)}`)
    .room(`${me.name} starts a batch of ${recipe.id}.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: crock.id, text: `${me.name} started brewing ${recipe.id}` });
}

export function distill(s: AreaState, me: Entity, q: string, now: number, fire: boolean): Out {
  const reply = (text: string) => new Out().to(me.id, text);
  if (!q || ["recipes", "list", "help"].includes(q)) return reply(productionRecipes(s, me, true));
  const recipe = productionRecipe(DISTILLATIONS, q);
  if (!recipe) return reply("Unknown distillation recipe. Try 'distill recipes'. No ingredients used.");
  if (!fire || !accessible(s, me, "camp_still").length) return reply("You need a fire and a camp still carried or loose here. No ingredients used.");
  const missing = needsOf(recipe).filter(n => ingredientCount(s, me, n.id) < n.qty);
  if (missing.length) return reply(`Missing: ${missing.map(n => `${n.qty} ${TEMPLATES[n.id]!.keywords[0]} servings (have ${ingredientCount(s, me, n.id)})`).join(", ")}. No ingredients used.`);
  consumeIngredients(s, me, needsOf(recipe));
  const made = s.give(me, recipe.makes, now);
  const out = reply(`You finish ${made.name}: ${made.portions!.total} servings. The still is ready to use again.`);
  practice(s, me, "cooking", now, out);
  return out.room(`${me.name} finishes a batch at the still.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} distilled ${recipe.id}` });
}
