import { describe, expect, it } from "vitest";
import { basesOf, stashLock, standing } from "../src/engine/bases";
import { applyCharacterNames, nameDirectory, updateEntityNames, type CharacterIdentity } from "../src/engine/character-names";
import { commandWords } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { regard, opinionOf } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";

const NOW = 1008 * HOUR + 12 * HOUR;
const renamed: CharacterIdentity[] = [{ account: "ana", display: "Briar", aliases: ["ana", "briar"] }];
function setup() {
  const s = new AreaState({ id: "garden", name: "Garden", desc: "A quiet garden.", region: "r", outdoor: true, safe: true, exits: [], tags: ["lit"] }, withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const text = (line: string) => run(line).messages.map(m => plain(m.text)).join("\n");
  return { s, me, run, text };
}

describe("rename command", () => {
  it("requests an authoritative rename without changing the local character prematurely", () => {
    const { me, run, text } = setup();
    expect(text("rename")).toContain("Your name is Ana");
    expect(run("rename briar").host).toEqual([{ type: "rename", player: "p:ana", name: "Briar" }]);
    expect(run("rename McBriar").host).toEqual([{ type: "rename", player: "p:ana", name: "McBriar" }]);
    expect(me.name).toBe("Ana");
    expect(commandWords()).toContain("rename");
    expect(text("help rename")).toContain("rename <new name>");
  });

  it.each(["A", "123", "<Briar>", "abcdefghijklmnopqrstuvwxy", "-Briar", "2.dog", "everyone", "Бриар"])("rejects invalid name %s without requesting host work", name => {
    const { run, me } = setup(), out = run(`rename ${name}`);
    expect(out.host).toEqual([]);
    expect(out.messages.some(m => /^(Names|That)/.test(m.text))).toBe(true);
    expect(me.name).toBe("Ana");
  });

  it("recognizes unchanged names and local collisions, including an old alias", () => {
    const { s, run, text } = setup();
    const other = newPlayer(s, "Briar", NOW, "bo"); other.keywords.push("bo");
    expect(text("rename ana")).toContain("already called Ana");
    expect(text("rename Briar")).toContain("already taken");
    expect(run("rename Bo").host).toEqual([]);
  });
});

describe("character identity across renames", () => {
  it("preserves ID, stats, inventory, quests, relationships, equipment and saved progress", () => {
    const { s, me } = setup();
    me.player!.xp = 570; me.player!.group = "gardeners";
    me.attrs = { visited: ["camp_square", "garden"], quests: { supplies: { done: true } }, custom: "Ana" };
    const npc = s.spawn("survivor", { area: s.area.id }, NOW);
    regard(s, npc, me, "helped with the harvest", 10, NOW);
    const inventory = structuredClone(s.contents(me.id));
    const before = { stats: structuredClone(me.stats), equipment: structuredClone(me.equipment), attrs: structuredClone(me.attrs), opinion: opinionOf(npc, me, NOW) };
    expect(applyCharacterNames(s, renamed)).toBe(true);
    expect(me.id).toBe("p:ana"); expect(me.name).toBe("Briar");
    expect(me.desc).toBe("Briar, a survivor with a road-worn look.");
    expect(me.stats).toEqual(before.stats); expect(me.equipment).toEqual(before.equipment); expect(me.attrs).toEqual(before.attrs);
    expect(me.player).toMatchObject({ xp: 570, group: "gardeners" });
    expect(s.contents(me.id)).toEqual(inventory);
    expect(opinionOf(npc, me, NOW)).toBe(before.opinion);
    expect(s.playerByName("Briar")).toBe(me); expect(s.playerByName("Ana")).toBe(me);
    expect(applyCharacterNames(s, renamed)).toBe(false);
    const next = new AreaState(s.area, s.config);
    const arrived = next.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    expect(arrived.id).toBe("p:ana"); expect(arrived.name).toBe("Briar");
    expect(next.contents(arrived.id)).toEqual(inventory);
  });

  it("updates pets, player followers, crops, writing ownership and outstanding promises in a dormant area", () => {
    const { s, me, text } = setup();
    const dog = s.spawn("feral_dog", { area: s.area.id }, NOW);
    dog.name = "Ana's dog"; dog.keywords = ["dog"]; dog.npc!.owner = "Ana";
    const follower = newPlayer(s, "Bo", NOW); follower.player!.following = "Ana";
    const planter = s.spawn("planter", { area: s.area.id }, NOW);
    planter.attrs = { by: "Ana", crop: { seed: "carrot_seeds", grown: 60, by: "Ana", ripeAt: NOW } };
    s.writings = [{ id: 1, kind: "graffiti", text: "Ana was here", by: "Ana", on: "the wall", at: NOW, with: "chalk" }];
    const promise = s.spawn("survivor", { area: s.area.id }, NOW);
    promise.attrs = { deals: [{ player: me.id, playerName: "Ana", text: "Ana promised seeds" }] };
    applyCharacterNames(s, renamed);
    expect(dog.npc!.owner).toBe("Briar"); expect(dog.name).toBe("Briar's dog");
    expect(follower.player!.following).toBe("Briar");
    expect(text("heel dog")).not.toContain("isn't yours");
    expect(text("harvest carrots")).toContain("3 good ones");
    expect(s.countOf(me.id, "carrot")).toBe(3);
    expect(text("scrub 1")).toContain("You scrub out");
    expect(promise.attrs.deals).toEqual([{ player: "p:ana", playerName: "Briar", text: "Ana promised seeds" }]);
  });

  it("preserves base and stash permissions, guest access, PvP, and party invites", () => {
    const { s, me } = setup();
    const claim = { id: "garden", name: "Ana's garden", owner: "Ana", since: NOW, rooms: ["garden"], allow: ["ana"] };
    s.worldFlags = { "base:garden": JSON.stringify(claim), "base:of:ana": "garden", "pvp:ana": true };
    const chest = s.spawn("backpack", { area: s.area.id }, NOW);
    chest.container!.owner = "ana"; chest.attrs = { ownerName: "Ana", claimedBy: "Ana" };
    s.partyBook = { parties: { gardeners: { id: "gardeners", name: "Ana's party", leader: "Ana", members: ["Ana"], created: NOW, invites: { ana: { at: NOW, by: "Ana" } } } } };
    applyCharacterNames(s, renamed);
    expect(stashLock(chest, me)).toBeUndefined();
    const updated = basesOf(s, me)[0]!;
    expect(updated.owner).toBe("Briar"); expect(updated.allow).toEqual(["briar"]);
    expect(standing(updated, me)).toBe("owner"); expect(s.worldFlags["pvp:briar"]).toBe(true);
    expect(s.partyBook.parties.gardeners).toMatchObject({ name: "Ana's party", leader: "Briar", members: ["Briar"], invites: { briar: { by: "Briar" } } });
  });

  it("normalizes incoming possessions and repeated renames without rewriting user-authored prose", () => {
    const { s, me } = setup();
    me.desc = "Ana is a name written on my coat.";
    const note = s.give(me, "note", NOW); note.name = "Ana"; note.attrs = { by: "Ana", text: "Ana, meet Briar at dawn." };
    const latest = [{ account: "ana", display: "Fern", aliases: ["ana", "briar", "fern"] }];
    for (const entity of [me, note]) updateEntityNames(entity, latest, nameDirectory(latest));
    expect(me.name).toBe("Fern"); expect(me.desc).toBe("Ana is a name written on my coat.");
    expect(note.name).toBe("Ana"); expect(note.attrs).toEqual({ by: "Fern", text: "Ana, meet Briar at dawn." });
    applyCharacterNames(s, [{ ...latest[0]!, display: "Ana" }]);
    expect(me.name).toBe("Ana"); expect(note.attrs.by).toBe("Ana");
    expect(me.id).toBe("p:ana");
  });

  it("creates a renamed account's missing character with its original entity ID", () => {
    const { s } = setup();
    const p = newPlayer(s, "Fern", NOW, "original");
    expect(p.id).toBe("p:original");
    expect(s.contents(p.id).length).toBeGreaterThan(0);
    expect(s.get("p:fern")).toBeUndefined();
  });
});
