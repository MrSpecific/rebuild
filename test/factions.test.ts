import { describe, expect, it } from "vitest";
import { actionView } from "../src/engine/actions";
import { CHARACTERS } from "../src/engine/characters";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { FACTIONS, STANDING, defends, factionOf, guardAt, judgeDeed, manhunt, moveOn, shiftStanding, shuns, standingLines, standingOf, wants } from "../src/engine/factions";
import { storyView } from "../src/engine/journal-view";
import { plain } from "../src/engine/markup";
import { PLOTS, QUESTS, advancePlot, questLog, stageFlag, startPlot, startQuest } from "../src/engine/quests";
import { opinionOf } from "../src/engine/relationships";
import { recordDeed } from "../src/engine/reputation";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { aid, dressed } from "../src/engine/story";
import { noticeStranger } from "../src/engine/word";
import type { Entity } from "../src/engine/types";
import { FACTION_AREAS } from "../src/world/factions";
import { ARCS } from "../src/world/factions/arcs";
import { NEIGHBOUR_QUESTS, NEIGHBOUR_TEMPLATES } from "../src/world/factions/neighbours";
import { FACTION_CHARACTERS, FACTION_QUESTS, FACTION_TEMPLATES } from "../src/world/factions/people";
import { HEARTLAND_PLOTS, NORTHWEST_PLOTS } from "../src/world/factions/storylines";
import { MISSING_FACTION_WAYS, ZONES, allAreas, getArea, regionOf } from "../src/world/world";

setWorldLookup(getArea);
// Noon, so there's light to see and be seen by.
const T0 = 1_008 * HOUR + 12 * HOUR;
const DAY = 24 * HOUR;

function setup(id: string, seed = 3, flags: Record<string, string> = {}) {
  const s = new AreaState(dressed(getArea(id)!, flags), withConfig(), mulberry32(seed));
  s.worldFlags = { ...s.worldFlags, ...flags };
  s.zones = ZONES;
  s.quests = QUESTS;
  initArea(s, T0);
  const p = newPlayer(s, "Ana", T0);
  login(s, p.id, T0);
  const said = (o: { messages: { to: unknown; text: string }[] }) => o.messages.filter((m) => m.to === "room" || (Array.isArray(m.to) && m.to.includes(p.id))).map((m) => plain(m.text)).join("\n");
  let clock = T0;
  const run = (line: string) => { clock += 5_000; return said(handle(s, p.id, line, { now: clock, realNow: clock })); };
  const who = (template: string) => s.here().find((e) => e.template === template)!;
  return { s, p, run, said, who };
}
const put = (p: Entity, id: string, n: number) => { (p.player!.standing ??= {})[id] = { n, at: T0 }; };

describe("standing", () => {
  it("starts at nothing with everyone, and is kept for each faction apart", () => {
    const { s, p } = setup("pdx_guard_gate");
    expect(standingLines(p, T0)).toEqual([]);
    shiftStanding(s, p, "continuity", 20, T0, false);
    expect(standingOf(p, "continuity")).toBe(20);
    expect(standingOf(p, "commons")).toBe(0);
  });

  it("reaches a faction's friends and enemies, but hearsay only goes so far", () => {
    const { s, p } = setup("pdx_guard_gate");
    for (let i = 0; i < 20; i++) shiftStanding(s, p, "continuity", 10, T0);
    expect(standingOf(p, "continuity")).toBe(100);
    expect(standingOf(p, "commons")).toBe(STANDING.hearsayMin);
    const q = setup("pdx_guard_gate");
    for (let i = 0; i < 20; i++) shiftStanding(q.s, q.p, "council", 10, T0);
    expect(standingOf(q.p, "commons")).toBe(STANDING.hearsayMax);
  });

  it("cools from hatred to dislike with time, and friendship keeps", () => {
    const { p } = setup("pdx_guard_gate");
    put(p, "redoubt", -80);
    put(p, "canada", 60);
    expect(standingOf(p, "redoubt", T0 + 10 * DAY)).toBe(-65);
    expect(standingOf(p, "redoubt", T0 + 1_000 * DAY)).toBe(STANDING.coolsTo);
    expect(standingOf(p, "canada", T0 + 1_000 * DAY)).toBe(60);
  });

  it("judges the same deed differently", () => {
    const { s, p } = setup("pdx_guard_gate");
    judgeDeed(s, p, "theft", -40, T0);
    expect(standingOf(p, "redoubt")).toBeLessThan(standingOf(p, "commons"));
    expect(standingOf(p, "commons")).toBeLessThan(0);
  });

  it("doesn't grieve for an enemy, and only hears what's done nearby", () => {
    const { s, p } = setup("pdx_guard_gate");
    recordDeed(s, p, "violence", "killed a raider", -40, T0, false, "rust_gang");
    expect(standingOf(p, "canada")).toBe(0);
    recordDeed(s, p, "violence", "killed a survivor", -40, T0);
    expect(standingOf(p, "canada")).toBeLessThan(0);
    expect(standingOf(p, "mexico")).toBe(0);
  });

  it("colours what a member thinks of you", () => {
    const { p, who } = setup("pdx_shipyard_hall");
    const quill = who("council_chair");
    const before = opinionOf(quill, p, T0);
    put(p, "council", 50);
    expect(opinionOf(quill, p, T0)).toBeGreaterThan(before + 20);
  });

  it("shows in the reputation report as plain words, not numbers", () => {
    const { p, run } = setup("pdx_guard_gate");
    put(p, "council", 55);
    put(p, "redoubt", -70);
    const text = run("reputation");
    expect(text).toContain("The Workers' Council would strike for you.");
    expect(text).toContain("The Redoubt shoots at people who look like you");
    expect(text).not.toMatch(/-?\d\d/);
  });

  it("every faction has a reason, and somebody in the world who belongs to it", () => {
    for (const f of Object.values(FACTIONS)) {
      expect(f.because.length, f.id).toBeGreaterThan(60);
      for (const id of Object.keys({ ...f.ties })) expect(FACTIONS[id], `${f.id} → ${id}`).toBeDefined();
      expect(Object.values(TEMPLATES).some((t) => t.attrs?.faction === f.id), f.id).toBe(true);
      for (const t of f.hunts?.templates ?? []) expect(TEMPLATES[t], t).toBeDefined();
    }
  });
});

describe("what a faction does about you", () => {
  it("keeps the gate shut to strangers, and opens it to people it knows", () => {
    const { p, run, s } = setup("redoubt_gate");
    const x = getArea("redoubt_gate")!.exits.find((e) => e.dir === "north")!;
    expect(guardAt(s, p, x, T0)).toBeDefined();
    expect(run("north")).toContain("That's far enough");
    put(p, "redoubt", 15);
    expect(guardAt(s, p, x, T0)).toBeUndefined();
    const out = handle(s, p.id, "north", { now: T0 + 60_000, realNow: T0 + 60_000 });
    expect(JSON.stringify(out)).toContain("redoubt_green");
  });

  it("puts the guard's name into the sentence properly", () => {
    expect(setup("i_depot_gate").run("in")).toContain("a Continuity soldier says");
    expect(setup("pdx_guard_yard").run("up")).toMatch(/^A Continuity soldier gets/);
  });

  it("can't stop you with nobody on the gate", () => {
    const { s, p } = setup("redoubt_gate");
    for (const e of s.here()) if (factionOf(e)?.id === "redoubt") s.remove(e.id);
    expect(guardAt(s, p, getArea("redoubt_gate")!.exits.find((e) => e.dir === "north")!, T0)).toBeUndefined();
  });

  it("goes for somebody it wants, and leaves the rest alone", () => {
    const { s, p, who } = setup("pdx_guard_gate");
    const soldier = who("cont_regular");
    expect(wants(soldier, p, T0)).toBe(false);
    for (let i = 1; i < 20; i++) tick(s, T0 + i * 10_000);
    expect(soldier.attrs?.target).toBeUndefined();
    put(p, "continuity", -60);
    expect(wants(soldier, p, T0)).toBe(true);
    let struck = false;
    for (let i = 20; i < 60 && !struck; i++) { tick(s, T0 + i * 10_000); struck = s.here().some((e) => e.template === "cont_regular" && e.attrs?.target === p.id); }
    expect(struck).toBe(true);
  });

  it("stands beside its friends when somebody goes for them", () => {
    const { s, p, who, said } = setup("pdx_commons_yard");
    const raider = s.spawn("raider", { area: s.area.id }, T0);
    raider.attrs = { ...raider.attrs, target: p.id };
    const hand = who("commons_hand");
    expect(defends(s, hand, T0)).toBeUndefined();
    put(p, "commons", 50);
    expect(defends(s, hand, T0)?.foe.id).toBe(raider.id);
    let text = "";
    for (let i = 1; i < 20 && !/steps in beside you/.test(text); i++) text += said(tick(s, T0 + i * 10_000));
    expect(text).toContain("steps in beside you");
  });

  it("won't sell to people it dislikes", () => {
    const { p, run, who } = setup("pdx_shipyard_mess");
    expect(run("list")).toMatch(/hammer/i);
    put(p, "council", -30);
    expect(shuns(who("council_storekeeper"), p, T0)).toBe(true);
    expect(run("list")).toContain("Your money's no good here");
  });

  it("sends people after its worst enemies, who go home in the end", () => {
    const { s, p } = setup("pdx_kelley_point");
    put(p, "continuity", -90);
    let found = "";
    let t = T0;
    for (let i = 0; i < 80 && !found; i++) { t += 6 * HOUR; put(p, "continuity", -90); found = manhunt(s, p, t).messages.map((m) => m.text).join(""); }
    expect(found).toContain("comparing you with a sheet of paper");
    const hunters = s.here().filter((e) => e.template === "cont_regular");
    expect(hunters).toHaveLength(2);
    for (const h of hunters) delete h.attrs!.target;
    moveOn(s, t + STANDING.huntStays + HOUR);
    expect(s.here().filter((e) => e.template === "cont_regular")).toHaveLength(0);
  });

  it("doesn't hunt anyone who's merely unpopular", () => {
    const { s, p } = setup("pdx_kelley_point");
    put(p, "continuity", -50);
    for (let i = 0; i < 80; i++) expect(manhunt(s, p, T0 + i * 6 * HOUR).messages).toEqual([]);
  });

  it("costs you when you hit one of them, and more when you kill one", () => {
    const { p, run, s } = setup("pdx_guard_gate");
    run("attack soldier");
    expect(standingOf(p, "continuity")).toBeLessThan(0);
    expect(s.here().some((e) => e.attrs?.target === p.id)).toBe(true);
  });

  it("lets people say what they think of each other", () => {
    const { run } = setup("pdx_shipyard_hall");
    const said = run("ask picket about continuity");
    expect(FACTIONS.continuity!.outsiders.some((l) => said.includes(l))).toBe(true);
  });
});

describe("jobs with a choice in them", () => {
  /** Someone with the job done, in front of the person who'll hear about it. */
  function ready(quest: string, room: string) {
    const x = setup(room);
    startQuest(QUESTS[quest]!, x.p);
    const prog = questLog(x.p)[quest]!;
    QUESTS[quest]!.objectives.forEach((o, i) => {
      if (o.type === "collect") for (let n = 0; n < o.count; n++) x.s.give(x.p, o.template, T0);
      else prog.counts[i] = o.type === "kill" || o.type === "steal" ? o.count : 1;
    });
    const pick = (talk: string, reply: RegExp) => {
      const shown = x.run(`talk ${talk}`);
      const n = shown.split("\n").map((l) => /^\s*(\d+)\) (.*)/.exec(l)).find((m) => m && reply.test(m[2]!))?.[1];
      expect(n, shown).toBeDefined();
      return x.run(n!);
    };
    return { ...x, prog, pick };
  }

  it.each([
    ["fac_cold_box", "pdx_guard_hangar", "quartermaster", /For the roll/, { continuity: 1, commons: -1 }],
    ["fac_cold_box", "pdx_kelley_hospital", "surgeon", /belong to/, { canada: 1, continuity: -1 }],
    ["fac_cold_box", "pdx_commons_kitchen", "biscuit", /got a kid/, { commons: 1, continuity: -1 }],
    ["fac_blank_cards", "pdx_guard_yard", "registrar", /the address/, { continuity: 1, commons: -1 }],
    ["fac_blank_cards", "pdx_guard_yard", "registrar", /over the river/, { commons: 1 }],
    ["fac_blank_cards", "pdx_commons_loft", "printer", /looking for this press/, { commons: 1, continuity: -1 }],
    ["fac_last_orders", "pdx_control_tower", "operator", /Read them/, { continuity: -1, redoubt: 1, council: 1 }],
    ["fac_last_orders", "pdx_guard_office", "voss", /Nobody else has seen/, { continuity: 1 }],
    ["fac_night_shift_flour", "pdx_shipyard_hall", "quill", /Three sacks/, { council: 1 }],
    ["fac_night_shift_flour", "pdx_commons_kitchen", "biscuit", /need them worse/, { commons: 1, council: -1 }],
    ["fac_sponsor", "redoubt_gate", "nan", /go and knock/, { redoubt: 1 }],
    ["fac_sponsor", "redoubt_gate", "nan", /down to the falls/, { commons: 1, canada: 1 }],
    ["fac_receipts", "i_column", "reyes", /It's full/, { mexico: 1, continuity: -1 }],
    ["fac_receipts", "i_depot_store", "warrant", /counting your tanks/, { continuity: 1, mexico: -1 }],
  ] as const)("%s, finished in %s", (quest, room, talk, reply, signs) => {
    const { p, prog, pick } = ready(quest, room);
    const text = pick(talk, reply);
    expect(prog.done, text).toBe(true);
    for (const [id, sign] of Object.entries(signs)) expect(Math.sign(standingOf(p, id)), `${id}: ${standingOf(p, id)}`).toBe(sign);
  });

  it("can only be finished once", () => {
    const { p, prog, pick, run } = ready("fac_cold_box", "pdx_kelley_hospital");
    pick("surgeon", /belong to/);
    expect(prog.done).toBe(true);
    const n = standingOf(p, "canada");
    expect(run("talk surgeon")).not.toMatch(/belong to/);
    expect(standingOf(p, "canada")).toBe(n);
  });

  it("offers a card, and the card opens the gate", () => {
    const { p, run } = setup("pdx_guard_yard");
    const shown = run("talk registrar");
    run(/(\d+)\) Put me down/.exec(shown)![1]!);
    run("1");
    expect(p.attrs?.flags).toContain("cont_card");
    expect(standingOf(p, "continuity")).toBeGreaterThan(0);
    expect(standingOf(p, "commons")).toBeLessThan(0);
  });
});

describe("the factions' stories", () => {
  const plots = { ...NORTHWEST_PLOTS, ...HEARTLAND_PLOTS, ...ARCS };

  it("are each told where they happen", () => {
    expect(PLOTS.fac_the_count!.region).toBe("pacific_northwest");
    expect(PLOTS.fac_the_column!.region).toBe("heartland");
    for (const def of Object.values(plots)) for (const st of Object.values(def.stages)) {
      for (const room of Object.keys({ ...st.signs, ...st.props })) expect(regionOf(room), `${def.id}/${st.id}: ${room}`).toBe(def.region);
    }
  });

  it("come round again by themselves if nobody does anything", () => {
    for (const def of Object.values(plots)) {
      let st = startPlot(def, 0), now = 0;
      for (let i = 0; i < 12 && !(st.round ?? 0); i++) {
        now += Math.min(...def.stages[st.stage]!.next.flatMap((n) => (n.when.type === "time" ? [n.when.hours * HOUR] : [])));
        st = advancePlot(def, st, now).state;
      }
      expect(st.round, def.id).toBe(1);
      expect(now, def.id).toBeLessThan(200 * DAY);
    }
  });

  it("every ending can be reached", () => {
    for (const def of Object.values(plots)) {
      const seen = new Set([def.start]), todo = [def.start];
      while (todo.length) for (const n of def.stages[todo.pop()!]!.next) if (!seen.has(n.to)) { seen.add(n.to); todo.push(n.to); }
      expect([...seen].sort()).toEqual(Object.keys(def.stages).sort());
    }
  });

  it("helping one side is taking it", () => {
    const { s, p } = setup("pdx_shipyard_hall");
    s.worldFlags = { ...s.worldFlags, [stageFlag("fac_the_count")]: "levy" };
    aid(s, p, "strike", 5, new Out(), T0);
    expect(standingOf(p, "council")).toBeGreaterThan(0);
    expect(standingOf(p, "continuity")).toBeLessThan(0);
    // Out of season, it's only a kindness.
    const q = setup("pdx_shipyard_hall");
    aid(q.s, q.p, "strike", 5, new Out(), T0);
    expect(standingOf(q.p, "council")).toBe(0);
  });
});

it("soldiers who've nothing against you don't bring up the fight bar", () => {
  const { s, p } = setup("i_column");
  const theirs = () => actionView(s, p, T0).targets.filter((t) => factionOf(s.get(t.id)!)?.id === "mexico");
  expect(theirs().length).toBeGreaterThan(0);
  expect(theirs().every((t) => t.friendly)).toBe(true);
  put(p, "mexico", -90);
  expect(theirs().some((t) => t.hostile && !t.friendly)).toBe(true);
});

describe("taking part in a story", () => {
  const yard = () => {
    const x = setup("pdx_guard_yard");
    x.s.worldFlags = { ...x.s.worldFlags, [stageFlag("fac_the_count")]: "tables" };
    x.s.area = dressed(x.s.area, x.s.worldFlags);
    return x;
  };

  it("shows in the room what you could lend a hand with, and only while it's there", () => {
    expect(yard().run("look")).toContain("Also here: the pencil boxes.");
    expect(setup("pdx_guard_yard").run("look")).not.toContain("Also here");
  });

  it("can be done by the name it's offered under", () => {
    const { run } = yard();
    expect(run("Sit down and take names.")).toMatch(/Name, trade, next of kin|registrar|pencil/i);
    expect(run("factions")).not.toMatch(/Nothing happens/);
  });
});

describe("the factions' ground", () => {
  it("is all joined on, and everybody lives somewhere", () => {
    expect(MISSING_FACTION_WAYS).toEqual([]);
    expect(FACTION_AREAS.length).toBe(20);
    const spawned = new Set(FACTION_AREAS.flatMap((a) => (a.spawns ?? []).map((x) => x.template)));
    for (const [id, t] of Object.entries(FACTION_TEMPLATES)) if (t.kind === "npc") expect(spawned.has(id), id).toBe(true);
    for (const id of Object.keys(FACTION_CHARACTERS)) expect(CHARACTERS[id]).toBe(FACTION_CHARACTERS[id]);
    for (const id of Object.keys(FACTION_QUESTS)) expect(QUESTS[id]).toBe(FACTION_QUESTS[id]);
  });

  it("describes every room, and gives something to find in it", () => {
    for (const a of FACTION_AREAS) {
      expect(a.desc.length, a.id).toBeGreaterThanOrEqual(100);
      expect(a.scenery!.length, a.id).toBeGreaterThanOrEqual(3);
      expect(a.finds, a.id).toBeDefined();
    }
  });

  it("walks you in on somebody who's heard of you", () => {
    const { s, p, who } = setup("pdx_commons_yard");
    put(p, "commons", 40);
    const text = noticeStranger(s, who("commons_hand"), p, T0) ?? "";
    expect(FACTIONS.commons!.notices.good.some((l) => text.includes(l)), text).toBe(true);
  });
});

describe("the four later stories", () => {
  const stages = Object.values(ARCS).flatMap((def) => Object.values(def.stages).map((st) => ({ def, st })));

  it("anything put in a room for a while can be looked at and worked on", () => {
    for (const { def, st } of stages) for (const [room, props] of Object.entries(st.props ?? {})) {
      for (const prop of props) for (const act of prop.actions ?? []) {
        const { p, run } = setup(room, 3, { [stageFlag(def.id)]: st.id });
        p.stats!.hp = p.stats!.maxHp;
        const name = prop.name.replace(/^the /, "");
        expect(run(`look at ${name}`), `${def.id}/${st.id}: ${name}`).toContain(prop.desc.slice(0, 40));
        const said = run(`${act.verbs[0]} ${name}`);
        expect(said, `${def.id}/${st.id}: ${act.verbs[0]} ${name}\n${said}`).toContain(act.text.slice(0, 40));
      }
    }
  });

  it("no two things in one room answer to the same name", () => {
    for (const { def, st } of stages) for (const [room, props] of Object.entries(st.props ?? {})) {
      const others = stages.filter((o) => o.def !== def).flatMap((o) => o.st.props?.[room] ?? []);
      const taken = new Set([...getArea(room)!.scenery ?? [], ...others].flatMap((x) => [x.name, ...x.keywords]));
      for (const prop of props) expect(prop.keywords.filter((k) => taken.has(k)), `${st.id} in ${room}: ${prop.name}`).toEqual([]);
    }
  });

  it("everyone with something on their mind exists, and everything collected does too", () => {
    for (const { def, st } of stages) {
      for (const id of [...Object.keys(st.asks ?? {}), ...(st.takes ?? []).flatMap((t) => [...t.to, ...Object.keys(t.items)]), ...(st.credit?.items ?? [])]) expect(TEMPLATES[id], `${def.id}/${st.id}: ${id}`).toBeDefined();
      const tracks = st.next.flatMap((n) => (n.when.type === "aid" ? [n.when.track] : []));
      for (const t of tracks) expect(def.sides?.[t], `${def.id}/${st.id}: ${t}`).toBeDefined();
    }
  });

  it("show in the journal while they're going on, with how far along they are", () => {
    for (const { def, st } of stages) {
      const v = storyView(def, { ...startPlot(def, 0), stage: st.id } as ReturnType<typeof startPlot>, []);
      if (!st.text) { expect(v, `${def.id}/${st.id}`).toBeUndefined(); continue; }
      expect(v!.title).toBe(def.title);
      if (st.next.some((n) => n.when.type === "aid")) expect(st.measure, `${def.id}/${st.id}`).toBeDefined();
    }
  });

  it("the new people all live somewhere, and their jobs are known", () => {
    for (const [id, t] of Object.entries(NEIGHBOUR_TEMPLATES)) if (t.kind === "npc") expect(allAreas().some((a) => a.spawns?.some((x) => x.template === id)), id).toBe(true);
    for (const id of Object.keys(NEIGHBOUR_QUESTS)) expect(QUESTS[id]).toBe(NEIGHBOUR_QUESTS[id]);
  });

  it("Lowell's letter can go to a mother or to an office, and they aren't the same thing", () => {
    for (const [template, node, room] of [["cont_clerk", "mother", "pdx_guard_yard"], ["cont_administrator", "office", "pdx_guard_office"]] as const) {
      const { s, p, run } = setup(room);
      put(p, "continuity", 40);
      startQuest(QUESTS.fac_letter_home!, p);
      s.give(p, "lowell_letter", T0);
      const char = CHARACTERS[template]!, line = char.nodes.hello!.options.find((o) => o.do?.some((fx) => "turn_in" in fx && fx.ending === node))!;
      const shown = run(`talk ${TEMPLATES[template]!.keywords[0]}`);
      expect(shown).toContain(line.text);
      const n = new RegExp(`(\\d+)[.)\\]]*\\s*${line.text.slice(0, 20).replace(/[?.]/g, "\\$&")}`).exec(shown)?.[1];
      expect(run(n ?? line.text)).toContain(QUESTS.fac_letter_home!.endings![node]!.complete!.slice(0, 30));
      expect(standingOf(p, "canada") > 0).toBe(node === "mother");
    }
  });
});
