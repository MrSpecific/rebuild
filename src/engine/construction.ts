import { baseHere } from "./bases";
import { isWorn } from "./carry";
import { BUILDING_PLANS, type Addition, type BuildingMaterial, type BuildingStage } from "./construction-catalog";
import { TEMPLATES } from "./content";
import { changeHygiene } from "./hygiene";
import { toolsFor, wear } from "./interact";
import { offerLoot, protectedPickup, respectedBy } from "./loot";
import { commandLink } from "./markup";
import { showMenu } from "./menus";
import { strenuousNeedProblem } from "./need-pressure";
import { practice, skillEdge } from "./progression";
import { AreaState, Out, isAlive, newId } from "./state";
import { planSupplies } from "./supplies";
import { baseSurface } from "./surfaces";
import { isRide } from "./transport";
import type { Entity } from "./types";
import { WORK_INTERVAL_MS } from "./work-cooldowns";

export const CONSTRUCTION = { energy: 6, intervalMs: WORK_INTERVAL_MS.building, maxSites: 4, maxRooms: 6 };
export const constructionSites = (s: AreaState) => s.here().filter(e => !!e.construction);
export const managesBuilding = (me: Entity, site: Entity) => site.construction?.owner === me.id || !!site.construction?.group && site.construction.group === me.player?.group;
export const buildingMaterial = (q: string): BuildingMaterial | undefined => (Object.keys(BUILDING_PLANS) as BuildingMaterial[]).find(key => BUILDING_PLANS[key].words.includes(q.toLowerCase().replace(/^(a|an|the)\s+/, "")));
export const constructionInput = (q: string) => !!buildingMaterial(q) || /^(?:plans|projects|status|supply|work|expand|cancel)(?:\s|$)/i.test(q);

export function constructionStages(site: Entity): BuildingStage[] {
  const phase = site.construction!.phase;
  if (!phase) return [];
  const stages = BUILDING_PLANS[phase.material].stages;
  return phase.kind === "workshop" ? [...stages, { name: "workbench and tool racks", needs: { plank: 3, nails: 1, scrap: 2 }, work: 6, tool: "hammer" }]
    : phase.kind === "storage" ? [...stages, { name: "storage shelves", needs: { plank: 4, nails: 1 }, work: 5, tool: "hammer" }] : stages;
}
export const currentBuildingStage = (site: Entity) => constructionStages(site)[site.construction?.phase?.stage ?? 0];
export const constructionTool = (s: AreaState, me: Entity, need: string) => toolsFor(s, me, need === "masonry_trowel" ? "masonry" : need)[0] ?? (need === "masonry_trowel" ? toolsFor(s, me, "hand_trowel")[0] : undefined);
const named = (id: string) => TEMPLATES[id]?.keywords[0] ?? id.replace(/_/g, " ");
const list = (counts: Record<string, number>) => Object.entries(counts).filter(([, n]) => n > 0).map(([id, n]) => `${n} × ${named(id)}`).join(", ");
const stageMissing = (site: Entity) => Object.fromEntries(Object.entries(currentBuildingStage(site)?.needs ?? {}).map(([id, n]) => [id, Math.max(0, n - (site.construction!.phase!.supplied[id] ?? 0))]).filter(([, n]) => Number(n) > 0));

export function constructionPlans(): string {
  return ["Buildings go up in stages. Supply each stage, then work on it; progress is saved for everyone.",
    ...Object.entries(BUILDING_PLANS).map(([id, plan]) => `${commandLink(`build ${id}`, plan.name)}: ${list(plan.stages.reduce<Record<string, number>>((all, stage) => { for (const [key, n] of Object.entries(stage.needs)) all[key] = (all[key] ?? 0) + n; return all; }, {}))}. Finished storage: ${plan.capacity}.`),
    `Materials: ${commandLink("search for wood", "find wood")}, ${commandLink("search for stone", "gather stone")}, ${commandLink("search for bricks", "salvage bricks")}. Saw cut logs for planks. Suppliers sell mortar, roofing felt, and tools.`,
    "Tools: a digging tool for foundations, a hammer for woodwork, and a masonry or garden trowel for stone and brick walls.",
    `${commandLink("build status", "View projects")}. Finished buildings can gain rooms, a workshop, or a storeroom.`,
  ].join("\n");
}

export function constructionStatus(site: Entity): string {
  const c = site.construction!, stage = currentBuildingStage(site);
  const done = c.rooms ? `${c.rooms} room${c.rooms === 1 ? "" : "s"}; shelter and ${site.container!.capacity} storage${c.additions.some(a => a.kind === "workshop") ? "; working bench" : ""}.` : "No shelter until the roof is finished.";
  if (!stage) return `${site.name}: ${done} ${commandLink(`build expand #${site.id}`, "Plan an addition")}.`;
  const missing = stageMissing(site);
  return `${site.name}: ${done}\n${c.phase!.kind === "initial" ? "Construction" : `${c.phase!.material} ${c.phase!.kind} addition`}, stage ${c.phase!.stage + 1}/${constructionStages(site).length}: ${stage.name}; work ${c.phase!.work}/${stage.work}.\nSupplied: ${list(c.phase!.supplied) || "none"}. Still needed: ${list(missing) || "nothing"}. Tool: ${stage.tool === "masonry_trowel" ? "masonry trowel (a garden trowel also works)" : stage.tool === "dig" ? "digging tool" : "hammer"}.\n${commandLink(`build supply #${site.id}`, "Contribute materials")}; ${commandLink(`build work #${site.id}`, "Work on this stage")}.`;
}

function describe(s: AreaState, site: Entity): void {
  const c = site.construction!, plan = BUILDING_PLANS[c.material];
  c.ownerName = s.get(c.owner)?.name ?? c.ownerName;
  site.container!.owner = c.ownerName.toLowerCase();
  site.attrs!.by = c.ownerName;
  site.name = c.rooms ? `a ${c.rooms > 1 ? `${c.rooms}-room ` : ""}${plan.name}` : `a ${plan.name} under construction`;
  site.keywords = [plan.name, "building", "construction", "project", ...plan.words];
  site.desc = c.rooms ? `${plan.name[0]!.toUpperCase()}${plan.name.slice(1)}, with a boarded roof and a dry interior. ${c.additions.map(a => `A ${a.material} ${a.kind === "storage" ? "storeroom" : a.kind} has been added.`).join(" ")}`
    : `A building site for a ${plan.name}. ${currentBuildingStage(site)?.name ?? "Construction"} is in progress; it does not provide shelter yet.`;
  site.desc += `\n${constructionStatus(site)}`;
  s.touch(site);
}

export function constructionPlaceProblem(s: AreaState, me: Entity): string | undefined {
  if (s.area.journeyStop) return "This is a temporary stop. Choose a permanent location for a building.";
  if (!s.area.outdoor || ["boards", "floor"].includes(baseSurface(s.area))) return "Choose open ground with room for a foundation, rather than an existing floor or deck.";
  if (s.area.safe || s.area.tags?.includes("hub")) return "This is shared settlement ground. Find an unclaimed outdoor site.";
  const claim = baseHere(s);
  if (claim && claim.owner !== me.name && (!claim.group || claim.group !== me.player?.group)) return "This land belongs to someone else's base.";
  if (s.here().some(e => e.npc && !isRide(e) && isAlive(e) && (e.npc.roams === false || e.attrs?.sells || e.attrs?.quests))) return "Someone already lives or works here. Find an unoccupied site.";
  if (constructionSites(s).length >= CONSTRUCTION.maxSites) return "There is no room for another building here. Expand an existing one.";
  if (constructionSites(s).some(e => e.construction!.owner === me.id && e.construction!.phase?.kind === "initial")) return "Finish or dismantle your existing building site here before starting another.";
}

function start(s: AreaState, me: Entity, material: BuildingMaterial, now: number): Out {
  const out = new Out(), problem = constructionPlaceProblem(s, me);
  if (problem) return out.to(me.id, problem);
  const site = s.add({ id: newId("building"), kind: "item", name: "a building site", keywords: ["building"], desc: "A marked-out building site.", loc: { area: s.area.id }, updatedAt: now,
    fixed: true, item: { weight: 0, value: 0 }, container: { capacity: 0, closed: true, owner: me.name.toLowerCase(), group: me.player?.group },
    attrs: { structure: true, by: me.name, group: me.player?.group, tags: material === "wood" ? ["flammable"] : [] },
    construction: { owner: me.id, ownerName: me.name, group: me.player?.group, material, rooms: 0, additions: [], installed: {}, phase: { kind: "initial", material, stage: 0, work: 0, supplied: {}, stock: {} } },
  });
  describe(s, site);
  return out.to(me.id, `You mark out a site for a ${BUILDING_PLANS[material].name}.\n${constructionStatus(site)}`)
    .room(`${me.name} marks out a new building site.`, me.id).event({ type: "craft", at: now, actor: me.id, target: site.id, text: `${me.name} planned a ${BUILDING_PLANS[material].name}` });
}

function materialPool(s: AreaState, me: Entity): Entity[] {
  return [...s.held(me.id), ...s.here()].filter(e => e.kind === "item" && !e.fixed && !e.container && !isWorn(me, e)
    && ![me.equipment?.weapon, me.equipment?.offhand, me.equipment?.armor].includes(e.id)
    && (!e.loc.area || (!respectedBy(s, e) || respectedBy(s, e) === me.id) && (!protectedPickup(s, e, s.now) || me.player?.lootOffer?.choices.some(c => c.id === e.id) || respectedBy(s, e) === me.id)));
}
export const buildingSupplyAvailable = (s: AreaState, me: Entity, site: Entity) => !!site.construction?.phase && planSupplies(materialPool(s, me), new Map(Object.entries(stageMissing(site)))).takes.length > 0;

export function supplyBuilding(s: AreaState, me: Entity, site: Entity): Out {
  const out = new Out(), c = site.construction!;
  if (!c.phase) return out.to(me.id, "This building is finished. Plan an addition before supplying more materials.");
  const missing = stageMissing(site);
  if (!Object.keys(missing).length) return out.to(me.id, "This stage already has its materials. It needs work now.");
  const plan = planSupplies(materialPool(s, me), new Map(Object.entries(missing)));
  if (!plan.takes.length) return out.to(me.id, `You have none of the missing supplies within reach: ${list(missing)}. Search nearby or visit a supplier.`);
  for (const { item, qty } of plan.takes) {
    const template = item.template!;
    c.phase.stock[template] = (c.phase.stock[template] ?? 0) + qty;
    if (item.loc.in) s.consumeItem(me.id, item, qty);
    else if ((item.item?.qty ?? 1) > qty) { item.item!.qty! -= qty; s.touch(item); }
    else s.remove(item.id);
  }
  for (const [id, n] of plan.have) c.phase.supplied[id] = (c.phase.supplied[id] ?? 0) + n;
  describe(s, site);
  return out.to(me.id, `You add ${list(Object.fromEntries(plan.have))} to the current stage.\n${constructionStatus(site)}`)
    .room(`${me.name} brings materials to ${site.name}.`, me.id);
}

export function buildingWorkProblem(s: AreaState, me: Entity, site: Entity): string | undefined {
  const stage = currentBuildingStage(site);
  if (!stage) return "This building is finished. You can plan an addition.";
  const missing = stageMissing(site);
  if (Object.keys(missing).length) return `This stage still needs ${list(missing)}. Use 'build supply' to contribute materials first.`;
  if (!constructionTool(s, me, stage.tool)) return `You need ${stage.tool === "dig" ? "a digging tool" : stage.tool === "hammer" ? "a hammer" : "a masonry trowel or garden trowel"} for ${stage.name}.`;
  return strenuousNeedProblem(s, me) ?? ((me.needs?.energy ?? 100) < CONSTRUCTION.energy ? "You're too tired for building work. Rest first; the project will wait." : undefined);
}

function work(s: AreaState, me: Entity, site: Entity, now: number, realNow: number): Out {
  const out = new Out(), why = buildingWorkProblem(s, me, site);
  if (why) return out.to(me.id, why);
  if (realNow - Number(me.attrs?.buildingWorkedAt ?? -Infinity) < CONSTRUCTION.intervalMs) return out.to(me.id, "You're still finishing the last piece of work. Give it a few seconds.");
  const c = site.construction!, phase = c.phase!, stage = currentBuildingStage(site)!, tool = constructionTool(s, me, stage.tool)!;
  const effort = tool.template === "hand_trowel" && stage.tool === "masonry_trowel" ? 1 : 2 + Math.min(2, Math.floor(skillEdge(s, me, "building") / 4));
  phase.work = Math.min(stage.work, phase.work + effort);
  (me.attrs ??= {}).buildingWorkedAt = realNow;
  (me.needs ??= { hunger: 0, thirst: 0 }).energy = (me.needs?.energy ?? 100) - CONSTRUCTION.energy;
  if (me.conditions) delete me.conditions.resting;
  changeHygiene(s, me, 2); s.touch(me); wear(s, me, tool, out);
  out.to(me.id, `You work on the ${stage.name} with ${tool.name}.`);
  if (phase.work >= stage.work) {
    for (const [id, n] of Object.entries(phase.stock)) c.installed[id] = (c.installed[id] ?? 0) + n;
    phase.stage++; phase.work = 0; phase.supplied = {}; phase.stock = {};
    if (phase.stage >= constructionStages(site).length) {
      c.rooms++;
      if (phase.kind === "initial") { site.container!.capacity = BUILDING_PLANS[c.material].capacity; site.container!.closed = false; }
      else {
        c.additions.push({ kind: phase.kind, material: phase.material });
        site.container!.capacity += phase.kind === "storage" ? 180 : 60;
      }
      delete c.phase;
      out.to(me.id, phase.kind === "initial" ? "The roof is secure. You now have a dry shelter and usable storage." : `The ${phase.kind === "storage" ? "storeroom" : phase.kind} addition is finished.${phase.kind === "workshop" ? " Its bench is ready for crafting." : ""}`);
      practice(s, me, "building", now, out);
    } else { out.to(me.id, `You finish the ${stage.name}. Time for the next stage.`); practice(s, me, "building", now, out); }
  }
  describe(s, site);
  return out.to(me.id, constructionStatus(site)).room(`${me.name} works on ${site.name}.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, target: site.id, text: `${me.name} worked on ${site.name}`, data: { activity: "construction", stage: stage.name } });
}

function expand(s: AreaState, me: Entity, args: string): Out {
  const out = new Out();
  const m = /^(.+?)\s+(?:with\s+)?(wood|wooden|stone|brick)\s+(room|workshop|storage|storeroom)$/i.exec(args);
  const site = s.find(m?.[1] ?? args, constructionSites(s));
  if (!site) return out.to(me.id, "Expand which building? Use 'build status' to choose one.");
  const c = site.construction!;
  if (!managesBuilding(me, site)) return out.to(me.id, `Only ${c.ownerName} or their building party can change the plan.`);
  if (c.phase) return out.to(me.id, "Finish the current construction stage and project before planning another addition.");
  if (c.rooms >= CONSTRUCTION.maxRooms) return out.to(me.id, `This building already has ${CONSTRUCTION.maxRooms} rooms. Start a separate building for more space.`);
  if (!m) {
    s.touch(me);
    return out.to(me.id, showMenu(me, { title: `Expand ${site.name}:`, options: (Object.keys(BUILDING_PLANS) as BuildingMaterial[]).flatMap(material => (["room", "workshop", "storage"] as Addition[])
      .filter(kind => kind !== "workshop" || !c.additions.some(a => a.kind === "workshop"))
      .map(kind => ({ label: `${material} ${kind === "storage" ? "storeroom" : kind}`, cmd: `build expand #${site.id} ${material} ${kind}` }))) }));
  }
  const material = (m[2]!.toLowerCase() === "wooden" ? "wood" : m[2]!.toLowerCase()) as BuildingMaterial;
  const kind = (m[3]!.toLowerCase() === "storeroom" ? "storage" : m[3]!.toLowerCase()) as Addition;
  if (kind === "workshop" && c.additions.some(a => a.kind === kind)) return out.to(me.id, "This building already has a working workshop.");
  c.phase = { kind, material, stage: 0, work: 0, supplied: {}, stock: {} };
  describe(s, site);
  return out.to(me.id, `You lay out a ${material} ${kind} addition. The finished part of the building stays usable.\n${constructionStatus(site)}`);
}

/** Refund only unused deliveries in full; installed materials yield partial salvage once. */
export function dismantleBuilding(s: AreaState, me: Entity, site: Entity, now: number): Out {
  const out = new Out(), c = site.construction!;
  if (s.get(site.id) !== site) return out.to(me.id, "That building is no longer here.");
  if (!managesBuilding(me, site)) return out.to(me.id, `This is ${c.ownerName}'s building. Only its owner or building party can dismantle it.`);
  if (c.rooms && baseHere(s)) return out.to(me.id, "Abandon this base before dismantling its building.");
  const refunds = { ...c.phase?.stock };
  for (const [id, n] of Object.entries(c.installed)) refunds[id] = (refunds[id] ?? 0) + Math.floor(n / 2);
  const items = s.contents(site.id);
  for (const item of items) { item.loc = { area: s.area.id }; s.touch(item); }
  s.remove(site.id);
  for (const [id, n] of Object.entries(refunds)) if (n) {
    if (TEMPLATES[id]?.item?.qty !== undefined) items.push(s.spawn(id, { area: s.area.id }, now, { item: { ...TEMPLATES[id]!.item!, qty: n } }));
    else for (let i = 0; i < n; i++) items.push(s.spawn(id, { area: s.area.id }, now));
  }
  out.to(me.id, `You take down ${site.name}. Unused deliveries and stored possessions are set aside, along with what could be salvaged.`);
  offerLoot(s, me, items, out, "Building salvage");
  return out.room(`${me.name} dismantles ${site.name}.`, me.id);
}

export function constructionCommand(s: AreaState, me: Entity, args: string, now: number, realNow: number): Out {
  const q = args.trim(), out = new Out(), material = buildingMaterial(q);
  if (material) return start(s, me, material, now);
  const [first = "", ...rest] = q.split(/\s+/), verb = first.toLowerCase(), query = rest.join(" ");
  if (["plans", "help"].includes(verb)) return out.to(me.id, constructionPlans());
  if (["status", "projects"].includes(verb)) {
    const sites = query ? [s.find(query, constructionSites(s))].filter((e): e is Entity => !!e) : constructionSites(s);
    return out.to(me.id, sites.length ? sites.map(constructionStatus).join("\n\n") : `There are no matching building projects here. ${commandLink("build plans", "View building plans")}.`);
  }
  if (verb === "expand") return expand(s, me, query);
  const sites = constructionSites(s), site = query ? s.find(query, sites) : sites.length === 1 ? sites[0] : undefined;
  if (!site) return out.to(me.id, "Choose a building with 'build status', then use 'build supply <building>' or 'build work <building>'.");
  if (verb === "supply") return supplyBuilding(s, me, site);
  if (verb === "work") return work(s, me, site, now, realNow);
  if (verb === "cancel") {
    const c = site.construction!;
    if (!managesBuilding(me, site)) return out.to(me.id, `Only ${c.ownerName} or their building party can cancel this project.`);
    if (!c.phase) return out.to(me.id, "There is no unfinished project to cancel. Use dismantle to take down a finished building.");
    if (!c.rooms) return dismantleBuilding(s, me, site, now);
    const stock = c.phase.stock; delete c.phase; describe(s, site);
    const refunds: Entity[] = [];
    for (const [id, n] of Object.entries(stock)) if (TEMPLATES[id]?.item?.qty !== undefined) refunds.push(s.spawn(id, { area: s.area.id }, now, { item: { ...TEMPLATES[id]!.item!, qty: n } }));
    else for (let i = 0; i < n; i++) refunds.push(s.spawn(id, { area: s.area.id }, now));
    out.to(me.id, "You cancel the addition. Installed work remains part of the building; unused stage supplies are returned. The existing rooms stay usable.");
    offerLoot(s, me, refunds, out, "Unused building supplies"); return out;
  }
  return out.to(me.id, constructionPlans());
}
