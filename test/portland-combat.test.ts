import { describe, expect, it } from "vitest";
import { npcTurn } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { coverHere, weaponTraits } from "../src/engine/tactics";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;

function at(areaId: string) {
  const s = new AreaState(getArea(areaId)!, withConfig({ minds: { enabled: false } } as never), mulberry32(3));
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const p = newPlayer(s, "Ana", T0);
  login(s, p.id, T0);
  p.stats!.hp = p.stats!.maxHp = 500;
  return { s, p };
}

describe("Portland gear and fights under the tactical rules", () => {
  it("every place the Rust Gang shoots from has cover to get behind", () => {
    for (const id of ["pdx_raceway", "pdx_pit_garage", "pdx_tank_farm", "pdx_tank_top", "pdx_smith_bybee"]) {
      expect(coverHere(at(id).s), id).toBeDefined();
    }
  });

  it("Portland's ranged weapons get the right range profiles", () => {
    const bow = weaponTraits(TEMPLATES.pdx_compound_bow!.weapon!, TEMPLATES.pdx_compound_bow as never);
    expect(bow.draw).toBe(true);
    expect(bow.profile.far).toBeGreaterThan(bow.profile.close!);
    const xbow = weaponTraits(TEMPLATES.pdx_crossbow!.weapon!, TEMPLATES.pdx_crossbow as never);
    expect(xbow.draw).toBe(false);
    expect(xbow.magazine).toBe(1);
    expect(weaponTraits(TEMPLATES.pdx_slingshot!.weapon!, TEMPLATES.pdx_slingshot as never).recover).toBeGreaterThan(0);
  });

  it("a Rust Gang rifleman shoots, and spends ammunition doing it", () => {
    const { s, p } = at("pdx_tank_farm");
    const gunner = s.spawn("pdx_rust_gunner", { area: s.area.id }, T0);
    expect(s.countOf(gunner.id, "ammo_22lr")).toBeGreaterThan(0);
    (gunner.attrs ??= {}).target = p.id;
    let fired = false;
    for (let i = 0; i < 6 && !fired; i++) {
      const before = s.countOf(gunner.id, "ammo_22lr") + Number((s.get(gunner.equipment?.weapon ?? "")?.attrs?.loaded as number | undefined) ?? 0);
      npcTurn(s, gunner, T0 + i * 60_000, 50_000_000 + i * 60_000);
      const after = s.countOf(gunner.id, "ammo_22lr") + Number((s.get(gunner.equipment?.weapon ?? "")?.attrs?.loaded as number | undefined) ?? 0);
      if (after < before) fired = true;
    }
    expect(fired).toBe(true);
  });
});
