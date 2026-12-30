import { describe, expect, it } from "vitest";
import { withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { deathLine, fadingLine, hitLine, knockoutLine, missLine, parryLine, plainWeapon, turnLine, type Blow } from "../src/engine/fight-lines";
import { attack } from "../src/engine/combat";
import { TEMPLATES } from "../src/engine/content";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AttackStyle, Entity } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 500 * 3600_000;
function setup() {
  const s = new AreaState(getArea("main_street")!, withConfig({ minds: { enabled: false } } as never), mulberry32(3));
  s.zones = ZONES; initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0); login(s, ana.id, T0);
  return { s, ana, foe: (id = "raider") => s.spawn(id, { area: s.area.id }, T0) };
}
const blow = (attacker: Entity, target: Entity, style: AttackStyle, name = "", more: Partial<Blow> = {}): Blow =>
  ({ attacker, target, style, name, weapon: { damage: "1d6", styles: [style], ranged: style === "shoot" }, ...more });

describe("how a fight reads", () => {
  it("never leaves a gap unfilled, whoever fights whoever with whatever", () => {
    const { s, ana, foe } = setup();
    const raider = foe(), dog = foe("feral_dog");
    const said: string[] = [];
    const verbs = new Set(Object.values(TEMPLATES).flatMap((x) => (x.npc?.attack?.verb ? [x.npc.attack.verb] : [])));
    const styles: [AttackStyle, string][] = [["stab", "a kitchen knife"], ["slash", "a brush machete"], ["bash", "a length of steel pipe"], ["unarmed", ""], ["shoot", "a battered 9mm pistol"], ["throw", "a throwing knife"]];
    const every = (b: Blow) => {
      for (let i = 0; i < 9; i++) for (const dmg of [1, 3, 30]) said.push(...Object.values(hitLine(s, b, { dmg, helpless: i === 8 })));
      for (let i = 0; i < 9; i++) for (const short of [1, 9]) said.push(...Object.values(missLine(s, b, { fumble: i > 6, short, cover: i === 3 ? "a rusted car" : undefined })));
      for (let i = 0; i < 6; i++) said.push(...Object.values(parryLine(s, b, "a good club")), deathLine(s, raider, ana), knockoutLine(s, dog, ana), knockoutLine(s, raider, ana, "bleeding"), ...Object.values(turnLine(s, dog, ana)));
    };
    for (const [style, name] of styles) for (const [a, t] of [[ana, raider], [raider, ana], [ana, dog], [raider, dog]] as const) every(blow(a, t, style, name));
    for (const v of verbs) { every(blow(raider, ana, "bash", "", { natural: v })); every(blow(dog, ana, "stab", "", { natural: v })); }
    for (const line of said) {
      expect(line).not.toMatch(/[{}[\]<>|]|undefined|\byour your\b|you's|\byou (?:is|has|was)\b/);
      expect(line).toMatch(/^[A-Z]/);
    }
  });

  it("says something new each time, for a good while", () => {
    const { s, ana, foe } = setup(); const raider = foe();
    const b = blow(ana, raider, "stab", "a kitchen knife");
    const lines = Array.from({ length: 40 }, () => hitLine(s, b, { dmg: 3 }).attacker.replace(/shoulder|ribs|side|thigh|forearm|hip|upper arm|chest|stomach/g, "_"));
    expect(new Set(lines).size).toBeGreaterThanOrEqual(7);
    for (let i = 5; i < lines.length; i++) expect(lines.slice(i - 5, i)).not.toContain(lines[i]);
  });

  it("always says who it was when more than one of them is at you", () => {
    const { s, ana, foe } = setup(); const raider = foe();
    raider.name = "Lugnut";
    for (const [style, name] of [["bash", "a length of steel pipe"], ["unarmed", ""], ["slash", "an axe"]] as const) {
      const b = blow(raider, ana, style, name);
      for (let i = 0; i < 25; i++) for (const line of [hitLine(s, b, { dmg: i % 6 + 1 }).target, missLine(s, b, { fumble: i % 7 === 0, short: i % 5 }).target, parryLine(s, b, "a knife").target]) expect(line).toContain("Lugnut");
    }
  });

  it("an animal fights like one, even when it's only warning you off", () => {
    const { s, ana, foe } = setup(); const snake = foe("rattlesnake");
    ana.stats!.hp = ana.stats!.maxHp = 500;
    for (let i = 0; i < 20; i++) {
      const out = attack(s, snake, ana, T0 + i * 60_000, { style: "unarmed", subdue: true });
      expect(out.messages.map((m) => plain(m.text)).join("\n")).not.toMatch(/fist|punch|elbow|knuckle|cuff/);
    }
  });

  it("doesn't change what the dice do", () => {
    const run = (seen: boolean) => {
      const { s, ana, foe } = setup(); const raider = foe();
      raider.stats!.hp = raider.stats!.maxHp = 400;
      if (seen) ana.narration = { "fight:line": { recent: [], count: 31 } };
      return Array.from({ length: 12 }, (_, i) => attack(s, ana, raider, T0 + i * 60_000).events.filter((e) => e.actor === ana.id).map((e) => `${e.type}:${e.data?.dmg}`)).join();
    };
    expect(run(false)).toBe(run(true));
  });

  it("calls a weapon by its plain name", () => {
    expect(plainWeapon("a length of steel pipe")).toMatchObject({ full: "steel pipe", short: "pipe" });
    expect(plainWeapon("a battered 9mm pistol").short).toBe("pistol");
    expect(plainWeapon("a hammered-flat pipe end").short).toBe("pipe end");
    expect(plainWeapon("a tire iron").short).toBe("tire iron");
    expect(plainWeapon("Old Faithful").own).toBe(true);
  });

  it("says once when somebody starts to fade, and again near the end", () => {
    const { s, ana, foe } = setup(); const raider = foe(); raider.stats!.maxHp = 40;
    const b = blow(ana, raider, "stab", "a knife");
    const at = (before: number, hp: number) => { raider.stats!.hp = hp; return fadingLine(s, b, before, "attacker"); };
    expect(at(40, 30)).toBe("");
    expect(at(30, 18)).not.toBe("");
    expect(at(18, 14)).toBe("");
    expect(at(14, 8)).not.toBe("");
    expect(at(8, 0)).toBe("");
  });
});
