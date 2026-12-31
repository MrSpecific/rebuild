import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import "../src/world/world";
// @ts-expect-error browser module
import { moveCommand, movePicks, placesFor } from "../public/item-panels.js";
// @ts-expect-error browser module
import { PackGuesses } from "../public/pack-guess.js";

const NOW = 1020 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Test", desc: "Quiet.", outdoor: false, region: "r", exits: [], safe: true }, withConfig({}));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const i of s.held(me.id)) s.remove(i.id); me.equipment = {};
  const view = () => panelView(s, me, NOW), run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  const guesses = new PackGuesses(); let n = 0;
  guesses.update(structuredClone(view()), 0);
  /** What the page says will happen, then what does. */
  const both = (about: any, line: string) => {
    guesses.update(structuredClone(view()), n); guesses.add(about).n = ++n;
    const guessed = guesses.view; run(line); return [tidy(guessed), tidy(view())];
  };
  const move = (ids: string[], to: string, count?: number) => {
    const all = view().items, place = placesFor(ids.map(id => all.find(i => i.id === id)), all).find((p: any) => p.id === to);
    return both({ move: { picks: movePicks(place, count), to } }, moveCommand(place, count));
  };
  return { s, me, view, run, give, guesses, both, move };
}
const near = (n: number) => Math.round(n * 1e6) / 1e6;
/** What matters about a pack, whatever the order and whatever id a new pile gets. */
const tidy = (p: any) => ({ weight: p.weight, kinds: p.kinds, items: p.items.map((i: any) => [i.stack.name, i.count, near(i.weight), i.location.name === "Loose items" ? "loose" : i.location.id,
  i.id.endsWith("+") ? "" : [...i.fits].sort().join(), i.storage && [i.storage.used, near(i.storage.free)]].map(x => JSON.stringify(x ?? null)).join(" ")).sort() });
/** A new pile's bags aren't guessed, as nothing can be done with it until it has an id. */
const sansFits = (t: any) => ({ ...t, items: t.items.map((x: string) => x.replace(/ "(?:i?\w*,?)*" null$/, "")).sort() });

describe("the pack drawn before the answer", () => {
  it("moves things as the engine does: in, out, across, merging piles, and only as many as fit", () => {
    const { give, move, view, s } = setup();
    const a = give("backpack"), b = give("satchel"), knife = give("knife"), nails = give("fasteners", 12);
    for (const [ids, to, n] of [[[knife.id], a.id], [[nails.id], a.id, 5], [[nails.id], a.id, 3], [[knife.id], b.id], [[nails.id], b.id], [[knife.id], "loose"]] as [string[], string, number?][]) {
      const [guessed, real] = move(ids, to, n);
      expect(sansFits(guessed), `${ids} to ${to}`).toEqual(sansFits(real));
    }
    s.get(b.id)!.container!.capacity = s.carried(b.id) + (nails.item!.weight ?? 0) * 2.5;
    const left = view().items.find(i => i.pile === "fasteners" && i.location.id === a.id)!;
    const [guessed, real] = move([left.id], b.id);
    expect(sansFits(guessed)).toEqual(sansFits(real));
    expect(view().items.find(i => i.id === left.id)!.count).toBe(left.count - 2);
  });

  it("drops things as the engine does, a bag with all that's in it", () => {
    const { give, both, move } = setup();
    const bag = give("backpack"), knife = give("knife"), rope = give("rope");
    move([knife.id], bag.id);
    for (const id of [rope.id, bag.id]) { const [guessed, real] = both({ drop: id }, `drop #${id}`); expect(guessed).toEqual(real); }
  });

  it("keeps later presses drawn while earlier ones are answered, and gives in to a refusal", () => {
    const { give, guesses, view, run } = setup();
    const knife = give("knife"), rope = give("rope");
    guesses.update(structuredClone(view()), 0);
    guesses.add({ drop: knife.id }).n = 1; guesses.add({ drop: rope.id }).n = 2;
    expect(guesses.view.items).toHaveLength(0);
    run(`drop #${knife.id}`); guesses.update(structuredClone(view()), 1);
    expect(guesses.view.items).toHaveLength(0);
    guesses.update(structuredClone(view()), 2); // the rope wouldn't go
    expect(guesses.view.items.map((i: any) => i.id)).toEqual([rope.id]);
  });

  it("holds a row whose outcome isn't certain, and changes nothing else", () => {
    const { give, guesses, view } = setup();
    const water = give("water_bottle"); guesses.update(view(), 0);
    guesses.add({ busy: water.id }).n = 1;
    expect(guesses.busy(water.id)).toBe(true); expect(guesses.view).toBe(guesses.base);
    guesses.update(view(), 1); expect(guesses.busy(water.id)).toBe(false);
  });
});
