import { FACTION_POSTS } from "../../engine/territory";

/** Regional anchors. Civilian populations remain separate from the armed force holding a post. */
export function registerPresence(): void {
  Object.assign(FACTION_POSTS, {
    pdx_guard_gate: { faction: "continuity", kind: "base", templates: ["cont_regular"] },
    pdx_kelley_landing: { faction: "canada", kind: "base", templates: ["can_sailor"] },
    pdx_shipyard_hall: { faction: "council", kind: "base", templates: ["council_picket"] },
    pdx_commons_yard: { faction: "commons", kind: "base", templates: ["commons_lookout"] },
    redoubt_gate: { faction: "redoubt", kind: "base", templates: ["redoubt_rifle"] },
    i_depot_gate: { faction: "continuity", kind: "outpost", templates: ["cont_regular"] },
    i_column: { faction: "mexico", kind: "base", templates: ["mex_soldier"] },
    pdx_rose_quarter: { faction: "rust_gang", kind: "base", templates: ["raider"] },
    mall_atrium: { faction: "ash_circle", kind: "outpost", templates: ["ash_zealot"] },
  });
}
