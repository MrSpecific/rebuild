import { expect, it } from "vitest";
import { tradeView } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";
import type { TradeView } from "../src/engine/trade";
import type { Entity } from "../src/engine/types";
// @ts-expect-error browser module
import { TradeGuesses } from "../public/trade-guess.js";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "Quiet.", region: "r", outdoor: false, safe: true, exits: [] }, withConfig({}));
  initArea(s, NOW);
  const ana = newPlayer(s, "Ana", NOW), bo = newPlayer(s, "Bo", NOW); login(s, ana.id, NOW); login(s, bo.id, NOW);
  const run = (p: Entity, line: string) => handle(s, p.id, line, { now: NOW, realNow: 1_700_000_000_000 }).messages.filter(m => m.to !== "room" && m.to.includes(p.id)).map(m => plain(m.text)).join("\n");
  const view = () => structuredClone(tradeView(s, ana, NOW, 1_700_000_000_000)) as TradeView;
  const rope = s.give(ana, "rope", NOW), nails = s.give(ana, "fasteners", NOW, 5); s.give(ana, "dollars", NOW, 40); s.give(ana, "scrap", NOW, 3); s.give(bo, "rope", NOW);
  run(ana, "trade Bo"); run(bo, "trade Ana");
  const guesses = new TradeGuesses(); let n = 0; guesses.update(view(), 0);
  const step = (about: any) => { guesses.add(about).n = ++n; };
  return { s, ana, bo, run, view, rope, nails, guesses, step };
}
/** Which row of a kind something comes back to is for the server to say. */
const tidy = (v: any) => ({ ...v, pack: v.pack.map((i: any) => i.id).sort(), wallet: [...v.wallet].sort((a, b) => a.id.localeCompare(b.id)) });

it("draws each step as the engine will, and takes back both nods with any change", () => {
  const { run, ana, bo, view, rope, nails, guesses, step } = setup();
  run(bo, "trade offer rope"); run(bo, "trade accept"); guesses.update(view(), 0);
  expect(guesses.view.theyAccepted).toBe(true);
  const steps: [any, string][] = [[{ offer: rope.id }, `trade offer #${rope.id}`], [{ offer: nails.id }, `trade offer #${nails.id}`], [{ pay: ["usd", 5] }, "trade offer 5 dollars"], [{ pay: ["usd", 6] }, "trade offer 6 dollars"],
    [{ pay: ["scrap", 1] }, "trade offer 1 scrap"], [{ back: rope.id }, `trade remove #${rope.id}`], [{ unpay: "usd" }, "trade remove dollars"], [{ show: true }, "trade equipment show"], [{ accept: view().rev }, `trade accept @${view().rev}`]];
  for (const [about] of steps) step(about);
  const after = guesses.view;
  for (const [, line] of steps) run(ana, line);
  expect(tidy(after)).toEqual(tidy(view())); expect(after.youAccepted).toBe(true); expect(after.theyAccepted).toBe(false);
});

it("never accepts an offer that changed while the nod was on its way", () => {
  const { s, run, ana, bo, view, guesses, step, rope } = setup();
  run(bo, "trade offer rope"); guesses.update(view(), 0);
  const rev = view().rev; step({ accept: rev }); expect(guesses.view.youAccepted).toBe(true);
  run(bo, "trade remove rope"); run(bo, "trade accept"); guesses.update(view(), 0);
  expect(guesses.view.youAccepted).toBe(false);
  run(ana, `trade offer #${rope.id}`); run(bo, "trade accept");
  expect(run(ana, `trade accept @${rev}`)).toContain("Look again"); expect(rope.loc.in).toBe(ana.id);
  expect(run(ana, `trade accept @${view().rev}`)).toContain("Deal!"); expect(rope.loc.in).toBe(bo.id); expect(Object.keys(s.trades)).toHaveLength(0);
});

it("shows what the other does under steps still unanswered, puts refusals back, and drops all with the trade", () => {
  const { run, bo, view, guesses, step, rope } = setup();
  step({ offer: rope.id }); run(bo, "trade offer rope"); guesses.update(view(), 0);
  expect(guesses.view.mine).toHaveLength(1); expect(guesses.view.theirs).toHaveLength(1);
  guesses.update(view(), 1); expect(guesses.view.mine).toHaveLength(0);
  step({ cancel: true }); expect(guesses.view).toBeUndefined();
  guesses.update({ ...view(), id: "another" }, 1); expect(guesses.view.id).toBe("another");
});
