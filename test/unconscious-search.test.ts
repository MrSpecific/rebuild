import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { pickerTargets } from "../src/engine/suggest";
import { handle, login, newPlayer } from "../src/engine/engine";
import { lootView } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import "../src/world/world";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "A quiet yard.", outdoor: false, region: "test", tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }), scripted([20]));
  s.now = NOW;
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const n = s.spawn("survivor", { area: s.area.id }, NOW);
  for (const who of [p, n]) { for (const i of s.held(who.id)) s.remove(i.id); who.equipment = {}; }
  n.conditions = { unconsciousUntil: NOW + HOUR };
  const knife = s.give(n, "knife", NOW), armor = s.give(n, "leather_jacket", NOW), bag = s.give(n, "backpack", NOW);
  n.equipment = { weapon: knife.id, armor: armor.id, gear: { back: bag.id } };
  const run = (command: string, now = NOW, actor = p) => handle(s, actor.id, command, { now, realNow: now });
  const text = (command: string, now = NOW) => plain(run(command, now).messages.map(m => m.text).join("\n"));
  const view = () => lootView(s, p);
  return { s, p, n, knife, armor, bag, run, text, view };
}

describe("searching incapacitated NPCs", () => {
  it.each(["search", "loot", "steal from"])("%s opens real belongings without automatically taking or creating loot", verb => {
    const g = setup(), before = g.s.entities.size;
    expect(g.text(`${verb} #${g.n.id}`)).toContain("taking them counts as theft");
    expect(g.view()!.items.map(i => i.id).sort()).toEqual([g.knife.id, g.armor.id, g.bag.id].sort());
    expect(g.view()!.items.every(i => i.description.startsWith("Currently equipped."))).toBe(true);
    expect(g.s.entities.size).toBe(before); expect(g.knife.loc.in).toBe(g.n.id);
    g.run("collect none"); expect(g.view()).toBeUndefined(); expect(g.n.equipment!.weapon).toBe(g.knife.id);
  });

  it("offers search through inspection, the search menu and autocomplete, using the right NPC", () => {
    const g = setup();
    const inspected = g.run(`inspect #${g.n.id}`).messages.map(m => m.text).join("\n");
    expect(plain(inspected)).toContain(`search ${g.n.name}`);
    expect(plain(inspected)).not.toContain(g.n.id);
    expect(inspected).toContain(`⟦cmd#${encodeURIComponent(`search #${g.n.id}`)}|`);
    expect(g.text("search")).toContain("belongings");
    expect((g.p.attrs!.menu as { options: string[] }).options).toContain(`search #${g.n.id}`);
    const awake = g.s.spawn("survivor", { area: g.s.area.id }, NOW); awake.name = "Awake neighbor";
    const options = pickerTargets(g.s, g.p, NOW).searches;
    // Display labels capitalize and shorten randomized NPC names. Check the actual command target.
    const choice = options.find(o => g.s.find(o.fill, g.s.here()) === g.n);
    expect(choice).toBeDefined();
    expect(options.some(o => g.s.find(o.fill, g.s.here()) === awake)).toBe(false);
    g.run(`search ${choice!.fill}`);
    expect(g.view()!.items.map(i => i.id).sort()).toEqual([g.knife.id, g.armor.id, g.bag.id].sort());
  });

  it("takes the exact selected gear, removes its equipment slot and records actual theft", () => {
    const g = setup(); g.knife.attrs = { ...g.knife.attrs, inscription: "Family knife" };
    g.run(`search #${g.n.id}`);
    const offer = g.view()!, out = g.run(`collect @${offer.id} ${g.knife.id}`);
    expect(g.knife.loc.in).toBe(g.p.id); expect(g.knife.attrs.inscription).toBe("Family knife");
    expect(g.knife.attrs.stolen).toMatchObject({ from: g.n.id });
    expect(g.n.equipment!.weapon).toBeUndefined(); expect(g.n.equipment!.armor).toBe(g.armor.id);
    expect(g.n.conditions!.unconsciousUntil).toBe(NOW + HOUR);
    expect(out.events.filter(e => e.type === "take" && e.target === g.knife.id)).toHaveLength(1);
    expect(out.events.find(e => e.data?.theft)?.data?.victim).toBe(g.n.id);
    expect(relationship(g.n, g.p)).toBeUndefined(); // Nobody unconscious identifies an unseen thief.
  });

  it.each(["collect all", "take all from", "steal all from"])("clears all equipment consistently through %s", command => {
    const g = setup(); g.run(`search #${g.n.id}`);
    g.run(command === "collect all" ? command : `${command} #${g.n.id}`);
    expect(g.n.equipment).toEqual({ gear: {} });
    expect(g.s.contents(g.n.id)).toEqual([]);
    expect([g.knife, g.armor, g.bag].every(i => i.loc.in === g.p.id)).toBe(true);
  });

  it("leaves equipment in place if the player cannot lift it", () => {
    const g = setup(); g.armor.item!.liftPeople = 3;
    g.run(`search #${g.n.id}`);
    expect(g.text(`take #${g.armor.id} from #${g.n.id}`)).toContain("too heavy");
    expect(g.n.equipment!.armor).toBe(g.armor.id); expect(g.armor.loc.in).toBe(g.n.id);
    expect(g.armor.attrs?.stolen).toBeUndefined();
  });

  it("preserves nested contents and stolen stack identity instead of merging them into clean goods", () => {
    const g = setup();
    const nested = g.s.spawn("bandage", { in: g.bag.id }, NOW), stolen = g.s.give(g.n, "ammo_9mm", NOW, 5), clean = g.s.give(g.p, "ammo_9mm", NOW, 3);
    g.run(`search #${g.n.id}`); g.run("collect all");
    expect(nested.loc.in).toBe(g.bag.id); expect(nested.attrs?.stolen).toMatchObject({ from: g.n.id });
    expect(g.s.get(stolen.id)).toBe(stolen); expect(stolen.loc.in).toBe(g.p.id);
    expect(stolen.item!.qty).toBe(5); expect(clean.item!.qty).toBe(3); expect(clean.attrs?.stolen).toBeUndefined();
  });

  it("allows recovering one's own stolen equipment without labelling the recovery as theft", () => {
    const g = setup(); g.knife.attrs = { ...g.knife.attrs, stolen: { from: g.p.id, name: g.p.name, at: NOW } };
    const out = g.run(`steal #${g.knife.id} from #${g.n.id}`);
    expect(g.knife.loc.in).toBe(g.p.id); expect(g.knife.attrs.stolen).toBeUndefined();
    expect(out.events.some(e => e.data?.theft)).toBe(false);
  });

  it("withdraws stale choices when the NPC wakes or leaves, even before a wake tick", () => {
    const g = setup(); g.run(`search #${g.n.id}`); const offer = g.view()!;
    g.run(`collect @${offer.id} ${g.knife.id}`, NOW + HOUR);
    expect(g.knife.loc.in).toBe(g.n.id); expect(g.n.equipment!.weapon).toBe(g.knife.id);
    expect(g.view()).toBeUndefined();
    g.n.conditions!.unconsciousUntil = NOW + 3 * HOUR;
    g.run(`search #${g.n.id}`, NOW + HOUR); const next = g.view()!;
    g.n.loc.area = "elsewhere";
    g.run(`collect @${next.id} ${g.knife.id}`, NOW + HOUR);
    expect(g.knife.loc.in).toBe(g.n.id);
  });

  it("prevents two players from taking the same offered item", () => {
    const g = setup(), other = newPlayer(g.s, "Bo", NOW); login(g.s, other.id, NOW);
    g.run(`search #${g.n.id}`); const offer = g.view()!;
    g.run(`take #${g.knife.id} from #${g.n.id}`, NOW, other);
    g.run(`collect @${offer.id} ${g.knife.id}`);
    expect(g.knife.loc.in).toBe(other.id);
    expect(g.s.held(g.p.id).some(i => i.id === g.knife.id)).toBe(false);
  });

  it("lets actual witnesses react without giving the unconscious victim impossible knowledge", () => {
    const g = setup(), witness = g.s.spawn("survivor", { area: g.s.area.id }, NOW); witness.npc!.moralCode = "honorable";
    g.run(`search #${g.n.id}`); g.run("collect all");
    expect(relationship(witness, g.p)!.opinion).toBeLessThan(0);
    expect(relationship(witness, g.p)!.memories.filter(m => m.kind === "saw")).toHaveLength(1);
    expect(relationship(g.n, g.p)).toBeUndefined();
  });

  it("rejects awake NPC searches and never exposes another player's equipment", () => {
    const g = setup(); delete g.n.conditions!.unconsciousUntil;
    expect(g.text(`search #${g.n.id}`)).toContain("awake"); expect(g.view()).toBeUndefined();
    const other = newPlayer(g.s, "Bo", NOW); login(g.s, other.id, NOW); other.conditions = { unconsciousUntil: NOW + HOUR };
    expect(g.text(`search #${other.id}`)).toContain("can't search another player's");
    expect(g.view()).toBeUndefined();
  });
});
