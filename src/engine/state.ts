import { keepLevel } from "./progression";
import { repairBonesWeight } from "./corpse-weights";
import { ensurePersona } from "./npc-personalities";
import { withLocalOpportunities, type LocalOpportunityBook } from "./local-opportunities";
import { ensureNpcIdentity } from "./npc-identities";
import { rollInventory } from "./npc-inventory";
// In-memory state of one area, plus helpers. The host loads it from storage,
// the engine mutates it, and the host saves whatever is marked dirty.

import { applyVariety, listName } from "./variety";
import { ensureBackstory } from "./dialog";
import type { PartyBook } from "./parties";
import type { Gift, PlayerTrade } from "./trade";
import type { GmPending } from "./gm";
import type { Effort } from "./lasting";
import type { Writing } from "./writing";
import type { Trace } from "./traces";
import type { WildlifeSign } from "./wildlife";
import type { GameConfig } from "./config";
import { DEFAULT_CONFIG } from "./config";
import { TEMPLATES } from "./content";
import { mulberry32, type Rng } from "./rng";
import type {
  Zone, AreaDef, Entity, EntityId, GameEvent, HostRequest, Message, Outcome, Transfer, WeatherReport,
} from "./types";
import type { QuestDef } from "./quests";
import { QUESTS } from "./quests";
import { normalizeTarget } from "./synonyms";
import { recolor } from "./gear-mods";
import { tidySavedName } from "./item-names";
import { QUALITY, qualityRank } from "./quality";
import { rebalanceBeverage, repairWaterName } from "./beverage-balance";
import { refreshGroundedMaterial } from "./grounded-materials";
import { ensurePersonalSupplies } from "./npc-pockets";
import { plainName } from "./character-names";
import { ITEM_WEIGHT_VERSION, rebalanceItemWeight } from "./item-weights";
import { withDescriptionFeatures } from "./place-features";

let idCounter = 0;
export function newId(prefix = "e"): EntityId {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}${Date.now().toString(36)}${idCounter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

/** What is left of somebody: not a bag, though it has things in it. */
export const isBody = (e: Entity): boolean => e.id.startsWith("corpse") || (!!e.decay && e.keywords.includes("body"));

export class AreaState {
  territory?: import("./territory").Position;
  presenceOps: string[] = [];
  readonly entities = new Map<EntityId, Entity>();
  readonly dirty = new Set<EntityId>();
  readonly removed = new Set<EntityId>();
  weather?: WeatherReport;
  tides?: import("../data/tides").TideTable;
  /** Hourly weather supplied by the host in game time; refreshed after loading. */
  rainHistory?: { start: number; step: number; wet: boolean[] };
  /** Shared, persistent work on the finite supply of standing dead timber. */
  timber = { felled: 0, cuts: 0 };
  /** What the weather has left lying: snow, puddles, floods (ground.ts). Worked out by the host along with the weather, never saved. */
  ground?: import("./ground").Ground;
  /** Current game time, supplied by the host/engine, never wall-clock time. */
  now = 12 * 3_600_000;
  dayPhase?: string;
  /** Shared game-time limits for noise reactions and incidental encounters. */
  interactionClock: Record<string, number> = {};
  wildlifeSigns: WildlifeSign[] = [];
  /** Neighbouring area names, for exit listings. Filled by the host when known. */
  neighbourNames: Record<string, string> = {};
  /** Neighbouring areas that are safe (hostile NPCs won't wander in). */
  neighbourSafe: Record<string, boolean> = {};
  /** NPCs that wandered off from this area's spawners: id → spawner key and when. */
  away: Record<string, { key: string; at: number }> = {};
  /** World flags set by world plots, e.g. { rust_gang_strength: 2 }. */
  worldFlags: Record<string, number | string | boolean> = {};
  /** All player-facing regions, for 'regions' and 'travel'. Filled by the host. */
  zones: Zone[] = [];
  /** Last time a spawner produced something, keyed by spawner index. */
  spawnClock: Record<string, number> = {};
  /** Wildlife population per spawner index (fractional; regrows over time). */
  populations: Record<string, number> = {};
  /** Game time the area's wildlife was last advanced to. */
  wildlifeAt?: number;

  /**
   * Parties. Offline (tests, local play) the area keeps its own book; the deployed game sets this
   * to undefined and parties live in the World object (party commands become host requests).
   */
  partyBook?: PartyBook = { parties: {} };
  /** The host can discover persistent encounters shared with other journeys. */
  sharedJourneyStops = false;

  /** Graffiti and carvings players have left here (see writing.ts). */
  writings: Writing[] = [];
  /** What people have done to the scenery: broken windows, coins in the fountain (see traces.ts). */
  traces: Record<string, Trace> = {};
  /** Who each player has met lately, so text can use short names (naming.ts). Not saved. */
  familiar = new Map<EntityId, Map<EntityId, import("./naming").Familiar>>();
  /** Recent spontaneous room messages (real time), for duplicate and chatter suppression. */
  ambient: { at: number; text: string; key?: string }[] = [];

  /** Shared state of this area's scenery ("levers" → "oiled"), changed by players' actions. */
  scene: Record<string, string> = {};
  /** When once-per-area scenery actions were last done (action key → game time). */
  sceneDone: Record<string, number> = {};
  localOpportunities: LocalOpportunityBook = {};
  /** Recent fish kept here; pressure fades by one per game hour. */
  fishery?: { pressure: number; at: number };
  /** How much is left to find here, per search tier or resource (regrows over time). */
  pools: Record<string, number> = {};
  poolsAt?: number;
  /** A fire burning through the area itself (not a campfire): until when, and how fierce (1-3). */
  fire?: { until: number; level: number; at: number; by?: string; spread?: number; /** Fiercest it has been, rooms of the building it has reached from here, and buildings it has jumped between. */ peak?: number; lit?: string[]; hops?: number };
  /** Where the shot being settled just now came from: nobody runs that way. Never saved. */
  threatFrom?: string;
  /** When a fire through this area burned itself out (game time): it looks scorched, and can't burn again for a while. */
  burntAt?: number;
  /** This room's building has fallen, and what was in it has been seen to (ruins.ts). */
  ruined?: boolean;
  /** When that was last done. Not saved. */
  fellAt?: number;
  /** Trades between players here, and gifts held out waiting for an answer. */
  trades: Record<string, PlayerTrade> = {};
  gifts: Gift[] = [];
  /** Game master consequences waiting to happen here (see gm.ts), and when a player was last here (game time). */
  gmPending: GmPending[] = [];
  /** Work under way here that takes more than one go (see lasting.ts). */
  efforts: Record<string, Effort> = {};
  lastOccupiedAt?: number;

  /** Small per-area bookkeeping the host persists alongside entities. */
  /** Fixtures placed (first load done). */
  initialized = false;

  meta(): {
    localOpportunities?: LocalOpportunityBook;
    fishery?: AreaState["fishery"];
    territory?: AreaState["territory"]; presenceOps?: string[];
    timber?: AreaState["timber"];
    wildlifeSigns?: WildlifeSign[];
    traces?: Record<string, Trace>;
    interactionClock?: Record<string, number>;
    dayPhase?: string;
    spawnClock: Record<string, number>; populations: Record<string, number>; wildlifeAt?: number; initialized: boolean;
    away: Record<string, { key: string; at: number }>; scene: Record<string, string>; sceneDone: Record<string, number>;
    pools: Record<string, number>; poolsAt?: number; fire?: AreaState["fire"]; burntAt?: number; ruined?: boolean; writings?: Writing[]; ambient?: AreaState["ambient"]; trades?: Record<string, PlayerTrade>; gifts?: Gift[];
    gmPending?: GmPending[]; efforts?: Record<string, Effort>; lastOccupiedAt?: number;
  } {
    return {
      localOpportunities: this.localOpportunities,
      fishery: this.fishery,
      territory: this.territory, presenceOps: this.presenceOps,
      timber: this.timber,
      wildlifeSigns: this.wildlifeSigns,
      traces: this.traces,
      interactionClock: this.interactionClock,
      dayPhase: this.dayPhase,
      spawnClock: this.spawnClock, populations: this.populations, wildlifeAt: this.wildlifeAt, initialized: this.initialized, away: this.away,
      scene: this.scene, sceneDone: this.sceneDone, pools: this.pools, poolsAt: this.poolsAt, fire: this.fire, burntAt: this.burntAt, ruined: this.ruined,
      writings: this.writings, ambient: this.ambient, trades: this.trades, gifts: this.gifts,
      gmPending: this.gmPending, efforts: this.efforts, lastOccupiedAt: this.lastOccupiedAt,
    };
  }

  loadMeta(m: Partial<ReturnType<AreaState["meta"]>> | undefined): void {
    if (!m) return;
    this.territory = m.territory;
    this.presenceOps = (m.presenceOps ?? []).slice(-40);
    this.timber = m.timber ?? { felled: 0, cuts: 0 };
    this.wildlifeSigns = (m.wildlifeSigns ?? []).slice(-24);
    this.traces = m.traces ?? {};
    this.dayPhase = m.dayPhase;
    this.interactionClock = m.interactionClock ?? {};
    this.spawnClock = m.spawnClock ?? {};
    this.populations = m.populations ?? {};
    this.wildlifeAt = m.wildlifeAt;
    this.initialized = !!m.initialized;
    this.away = m.away ?? {};
    this.scene = m.scene ?? {};
    this.sceneDone = m.sceneDone ?? {};
    this.pools = m.pools ?? {};
    this.poolsAt = m.poolsAt;
    this.fire = m.fire;
    this.burntAt = m.burntAt;
    this.ruined = m.ruined;
    this.writings = m.writings ?? [];
    this.ambient = (m.ambient ?? []).slice(-8);
    this.trades = m.trades ?? {};
    this.gifts = m.gifts ?? [];
    this.gmPending = m.gmPending ?? [];
    this.efforts = m.efforts ?? {};
    this.lastOccupiedAt = m.lastOccupiedAt;
    this.localOpportunities = m.localOpportunities ?? {};
    this.fishery = m.fishery;
    this.area = withDescriptionFeatures(withLocalOpportunities(this));
  }

  constructor(
    public area: AreaDef,
    public config: GameConfig = DEFAULT_CONFIG,
    public rng: Rng = mulberry32(Date.now() & 0xffffffff),
    public quests: Record<string, QuestDef> = QUESTS,
  ) { this.area = withDescriptionFeatures(area); }

  // ---------- Lookup ----------

  get(id: EntityId | undefined): Entity | undefined {
    return id ? this.entities.get(id) : undefined;
  }

  /** Entities lying directly in the area. */
  here(): Entity[] {
    return [...this.entities.values()].filter((e) => e.loc.area === this.area.id);
  }

  contents(holder: EntityId): Entity[] {
    return [...this.entities.values()].filter((e) => e.loc.in === holder);
  }

  /** An entity plus everything nested inside it, depth first. */
  tree(id: EntityId): Entity[] {
    const root = this.get(id);
    if (!root) return [];
    const out = [root];
    for (const child of this.contents(id)) out.push(...this.tree(child.id));
    return out;
  }

  /** Players in the area who are connected. */
  onlinePlayers(): Entity[] {
    return this.here().filter((e) => e.kind === "player" && e.player?.online);
  }

  playerByName(name: string): Entity | undefined {
    const n = name.toLowerCase(), plain = plainName(name);
    return this.here().find((e) => e.kind === "player" && (e.name.toLowerCase() === n || e.id === `p:${n}` || e.keywords.includes(n) || e.keywords.includes(plain)));
  }

  /** Which area entity is ultimately in (walks up containers). */
  rootArea(e: Entity): string | undefined {
    let cur: Entity | undefined = e;
    for (let i = 0; cur && i < 20; i++) {
      if (cur.loc.area) return cur.loc.area;
      cur = this.get(cur.loc.in);
    }
    return undefined;
  }

  /**
   * Find an entity by what a player typed: "dog", "2.dog", "rusted crowbar", "all" not handled here.
   * Searches the given candidates in order.
   */
  find(query: string, candidates: Entity[]): Entity | undefined {
    if (query.trim().startsWith("#")) return candidates.find(e => e.id === query.trim().slice(1));
    const { nth, words, q, raw } = parseQuery(query);
    if (!q) return undefined;
    let seen = 0;
    // Exact name first ("Tin Jaw" even though "tin" is also a synonym for can).
    // A player comes before a survivor who happens to share their name.
    for (const e of candidates.some((c) => c.kind === "player") ? [...candidates].sort((a, b) => Number(b.kind === "player") - Number(a.kind === "player")) : candidates) {
      if ((e.name.toLowerCase() === raw || e.name.toLowerCase().replace(/^(a|an|the|some)\s+/, "") === raw || (e.kind === "npc" && listName(e).toLowerCase() === raw)) && ++seen === nth) return e;
    }
    // A specific keyword ('beans') beats incidental words in another name ('coffee beans').
    seen = 0;
    for (const e of candidates) if (e.keywords[0] === q && ++seen === nth) return e;
    seen = 0;
    for (const e of candidates) if (e.keywords.includes(q) && ++seen === nth) return e;
    // Whole words before prefixes: "fish" finds a fish before a fishing line.
    seen = 0;
    for (const e of candidates) {
      if (matchTier(e, query) >= 3 && ++seen === nth) return e;
    }
    seen = 0;
    for (const e of candidates) {
      if (matches(e, q, words) && ++seen === nth) return e;
    }
    // Nothing exact: allow small typos ("survivr", "scavanger").
    seen = 0;
    for (const e of candidates) {
      if (fuzzyMatches(e, words) && ++seen === nth) return e;
    }
    return undefined;
  }

  /** Every candidate matching a query ("corpses", "dog corpse"). */
  findAll(query: string, candidates: Entity[]): Entity[] {
    const { words, q } = parseQuery(query);
    if (!q) return [];
    return candidates.filter((e) => matches(e, q, words));
  }

  // ---------- Mutation ----------

  touch(e: Entity): void {
    this.dirty.add(e.id);
  }

  add(e: Entity): Entity {
    repairBonesWeight(e);
    ensureNpcIdentity(e, e.template ? TEMPLATES[e.template] : undefined);
    ensureBackstory(e);
    ensurePersona(e);
    keepLevel(this.config, e);
    if (e.template && TEMPLATES[e.template]) rebalanceItemWeight(e);
    rebalanceBeverage(e, QUALITY[e.quality?.tier ?? "common"].scale);
    repairWaterName(e);
    refreshGroundedMaterial(e);
    tidySavedName(e, recolor);
    this.entities.set(e.id, e);
    this.removed.delete(e.id);
    this.dirty.add(e.id);
    return e;
  }

  remove(id: EntityId): void {
    for (const e of this.tree(id)) {
      this.entities.delete(e.id);
      this.dirty.delete(e.id);
      this.removed.add(e.id);
    }
  }

  /** Create an entity from a template, including its gear. */
  spawn(templateId: string, loc: Entity["loc"], now: number, extra: Partial<Entity> = {}): Entity {
    const t = TEMPLATES[templateId];
    if (!t) throw new Error(`Unknown template ${templateId}`);
    const { inventory, randomInventory, wield, wear, gear, sidearm, asks: _asks, ...rest } = structuredClone(t);
    const e: Entity = {
      ...rest,
      id: newId(t.kind === "npc" ? "n" : "i"),
      loc,
      updatedAt: now,
      template: templateId,
      ...extra,
    };
    // Explicit spawn overrides already use the current weight units.
    if (extra.item) e.item = { ...extra.item, weightVersion: ITEM_WEIGHT_VERSION };
    if (e.kind === "npc" && e.npc) e.npc.template = templateId;
    if (e.kind === "npc" && this.config.npcs.variety && !extra.name) {
      const taken = new Set(this.entities.size ? [...this.entities.values()].filter((o) => o.kind === "npc").map((o) => o.name.toLowerCase()) : []);
      applyVariety(e, taken);
    }
    this.add(e);
    for (const sub of inventory ?? []) this.give(e, templateId === sub ? sub : sub, now);
    if (wield) {
      const w = this.spawn(wield, { in: e.id }, now);
      e.equipment = { ...e.equipment, weapon: w.id };
    }
    if (wear) {
      const a = this.spawn(wear, { in: e.id }, now);
      e.equipment = { ...e.equipment, armor: a.id };
    }
    for (const id of gear ?? []) {
      const g = this.spawn(id, { in: e.id }, now), slot = g.wearable?.slot;
      if (slot) e.equipment = { ...e.equipment, gear: { ...e.equipment?.gear, [slot]: g.id } };
    }
    // Some carry a gun: it goes in their hand, and whatever they'd have swung stays in the pack for later.
    if (sidearm && sidearm.guns.length && this.rng.next() < sidearm.chance) {
      const gunId = this.rng.pick(sidearm.guns) ?? "";
      const ammo = TEMPLATES[gunId]?.weapon?.ammo;
      if (gunId && TEMPLATES[gunId] && ammo && TEMPLATES[ammo]) {
        const g = this.spawn(gunId, { in: e.id }, now);
        e.equipment = { ...e.equipment, weapon: g.id };
        const [lo, hi] = sidearm.rounds ?? [4, 10];
        this.give(e, ammo, now, lo + Math.floor(this.rng.next() * (hi - lo + 1)));
      }
    }
    for (const item of rollInventory(randomInventory ?? [], this.rng)) this.give(e, item.template, now, item.qty);
    ensurePersonalSupplies(this, e, now);
    return e;
  }

  /** Put a new item from a template into a holder, merging stacks. */
  give(holder: Entity, templateId: string, now: number, qty = 1): Entity {
    const t = TEMPLATES[templateId];
    if (t?.item?.qty !== undefined) {
      const stack = this.contents(holder.id).find((c) => c.template === templateId);
      if (stack?.item) {
        stack.item.qty = (stack.item.qty ?? 1) + qty;
        this.touch(stack);
        return stack;
      }
      const e = this.spawn(templateId, { in: holder.id }, now);
      e.item!.qty = qty;
      return e;
    }
    let last: Entity | undefined;
    for (let i = 0; i < qty; i++) last = this.spawn(templateId, { in: holder.id }, now);
    return last!;
  }

  /**
   * Everything a holder has on them: loose things first, then what's in the gear they wear (a
   * bandolier's rounds, a pouch's cash), then what's in any other bag they carry, and bags inside
   * bags. Anything that asks "have they got one?" should ask this, not `contents`. A body they're
   * hauling is theirs to search, but what's on it isn't theirs yet.
   */
  held(holder: EntityId): Entity[] {
    const worn = Object.values(this.get(holder)?.equipment?.gear ?? {});
    const out: Entity[] = [], seen = new Set<EntityId>([holder]);
    let level = this.contents(holder);
    while (level.length) {
      out.push(...level);
      const bags = level.filter((e) => e.container && !isBody(e) && !seen.has(e.id));
      bags.sort((a, b) => Number(worn.includes(b.id)) - Number(worn.includes(a.id)));
      for (const b of bags) seen.add(b.id);
      level = bags.flatMap((b) => this.contents(b.id));
    }
    return out;
  }

  /**
   * What's out or in worn gear: a radio you'd hear, a lamp that lights your way. Packed in a bag
   * you only carry, it's still yours (`held`) but it does nothing from in there.
   */
  outOrWorn(holder: EntityId): Entity[] {
    const worn = Object.values(this.get(holder)?.equipment?.gear ?? {});
    return this.held(holder).filter((e) => e.loc.in === holder || worn.includes(e.loc.in!));
  }

  /** Count of a template held (stack quantity or number of items). */
  countOf(holder: EntityId, templateId: string): number {
    return this.held(holder)
      .filter((c) => c.template === templateId)
      .reduce((n, c) => n + (c.item?.qty ?? 1), 0);
  }

  /** Remove `qty` of a template from a holder. Returns false (and changes nothing) if not enough. */
  consume(holder: EntityId, templateId: string, qty = 1): boolean {
    if (this.countOf(holder, templateId) < qty) return false;
    let left = qty;
    // The plainest go first, and of those, spares before the one in your hand.
    const eq = this.get(holder)?.equipment;
    const inUse = (e: Entity) => Number([eq?.weapon, eq?.offhand, eq?.armor, ...Object.values(eq?.gear ?? {})].includes(e.id));
    for (const c of this.held(holder).filter((x) => x.template === templateId).sort((a, b) => qualityRank(a) - qualityRank(b) || inUse(a) - inUse(b))) {
      if (left <= 0) break;
      const have = c.item?.qty ?? 1;
      if (c.item?.qty !== undefined && have > left) {
        c.item.qty = have - left;
        this.touch(c);
        left = 0;
      } else {
        this.unequipIfNeeded(holder, c.id);
        this.remove(c.id);
        left -= have;
      }
    }
    return true;
  }

  /** Consume the selected instance, so variants of the same template aren't interchangeable. */
  consumeItem(holder: EntityId, item: Entity, qty = 1): boolean {
    if (!Number.isInteger(qty) || qty < 1 || !this.held(holder).some((e) => e.id === item.id) || (item.item?.qty ?? 1) < qty) return false;
    if ((item.item?.qty ?? 1) > qty) {
      item.item!.qty! -= qty;
      this.touch(item);
    } else {
      this.unequipIfNeeded(holder, item.id);
      this.remove(item.id);
    }
    return true;
  }

  unequipIfNeeded(holderId: EntityId, itemId: EntityId): void {
    const h = this.get(holderId);
    if (!h?.equipment) return;
    if (h.equipment.weapon === itemId) delete h.equipment.weapon;
    if (h.equipment.offhand === itemId) delete h.equipment.offhand;
    if (h.equipment.armor === itemId) delete h.equipment.armor;
    for (const [slot, id] of Object.entries(h.equipment.gear ?? {})) if (id === itemId) delete h.equipment.gear![slot as keyof typeof h.equipment.gear];
    this.touch(h);
  }

  /** Total carried weight of everything inside a holder, recursively. */
  carried(holder: EntityId): number {
    let w = 0;
    for (const c of this.contents(holder)) {
      w += (c.item?.weight ?? 0) * (c.item?.qty ?? 1) + this.carried(c.id);
    }
    return w;
  }

  capacity(e: Entity): number {
    if (e.container) return e.container.capacity;
    const str = e.stats?.str ?? 10;
    // Worn carrying gear (a backpack, a tool belt) adds its bonus.
    let gear = 0;
    for (const id of Object.values(e.equipment?.gear ?? {})) {
      const g = this.get(id);
      if (g?.loc.in === e.id) gear += g.wearable?.carry ?? 0;
    }
    return this.config.carry.base + str * this.config.carry.perStr + gear;
  }

  /** Group members (other than `e`) present and awake in this area. */
  groupmatesHere(e: Entity): Entity[] {
    const g = e.player?.group;
    if (!g) return [];
    return this.onlinePlayers().filter((p) => p.id !== e.id && p.player?.group === g && isAwake(p));
  }

  /** Snapshot entities that left the area (for transfer to another Durable Object). */
  extract(id: EntityId): Entity[] {
    const t = this.tree(id).map((e) => structuredClone(e));
    this.remove(id);
    return t;
  }

  /** Accept a transfer; only rollback of a failed departure may resume the previous stay. */
  receive(bundle: Entity[], options: { resumeStay?: boolean } = {}): Entity | undefined {
    const [root, ...rest] = bundle;
    if (!root) return undefined;
    if (root.player && !(options.resumeStay && root.loc.area === this.area.id)) delete root.player.pickupVisit;
    if (root.player && root.loc.area && root.loc.area !== this.area.id) (root.attrs ??= {}).cameFrom = root.loc.area;
    root.loc = { area: this.area.id };
    this.add(root);
    for (const e of rest) this.add(e);
    return root;
  }
}

/** Change HP by a possibly fractional amount, keeping hp a whole number (fractions carry over). */
export function addHp(e: Entity, amount: number): void {
  const st = e.stats;
  if (!st || amount === 0) return;
  const total = st.hp + (st.hpCarry ?? 0) + amount;
  if (total >= st.maxHp) {
    st.hp = st.maxHp;
    st.hpCarry = 0;
    return;
  }
  st.hp = Math.floor(total);
  st.hpCarry = Math.round((total - st.hp) * 1e6) / 1e6;
}

/** Real minutes (rounded up) until an unconscious entity comes to on its own. */
export function minutesUntilWake(state: AreaState, e: Entity, now: number): number {
  const until = e.conditions?.unconsciousUntil;
  if (until === undefined || until <= now) return 0;
  return Math.max(1, Math.ceil((until - now) / state.config.time.scale / 60_000));
}

/** What a downed player can do, and how long until they get up. */
export function downedHelp(state: AreaState, e: Entity, now: number): string {
  const m = minutesUntilWake(state, e, now);
  const friends = state.groupmatesHere(e).map((p) => p.name);
  const others = state.onlinePlayers().some((p) => p.id !== e.id && isAwake(p, now));
  if (!others && !state.area.safe) return "You're unconscious, and there's nobody here. Someone may come by.\nWhile you're down you can still: look, score, say, shout, tell, mail, quests, wait.";
  const help = friends.length
    ? `${friends.join(" and ")} ${friends.length > 1 ? "are" : "is"} right here and can 'revive ${e.name}'.`
    : "Anyone here can 'revive' you; 'shout' or 'tell' someone for help.";
  return [
    `You're unconscious. You'll come to on your own in about ${m} minute${m === 1 ? "" : "s"}.`,
    help,
    "While you're down you can still: look, score, say, shout, tell, mail, quests, wait. NPCs leave downed players alone.",
  ].join("\n");
}

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  "1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5, "6th": 6, "7th": 7, "8th": 8, "9th": 9, "10th": 10,
};

/** "2.dog", "second dog", "2nd dog", "the rusted crowbar" → which match, and the words to match. */
export function parseQuery(query: string): { nth: number; words: string[]; q: string; raw: string } {
  let q = query.trim().toLowerCase();
  let nth = 1;
  const dot = /^(\d+)\.([^\d].*)$/.exec(q);
  if (dot) {
    nth = Number(dot[1]);
    q = dot[2]!;
  }
  // Preserve the exact name after a word ordinal, before noun synonyms change it
  // ("second leather jacket" must still match "leather", not only "hide").
  const ordinal = /^(\S+)\s+(.+)$/.exec(q);
  // "11th 10mm pistol" too: "11.10mm pistol" would be a number.
  const which = ordinal && (ORDINALS[ordinal[1]!] ?? Number(/^(\d+)(?:st|nd|rd|th)$/.exec(ordinal[1]!)?.[1] ?? 0));
  if (which) {
    nth = which;
    q = ordinal[2]!;
  }
  const raw = q;
  q = normalizeTarget(q);
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1 && ORDINALS[words[0]!]) {
    nth = ORDINALS[words.shift()!]!;
    q = words.join(" ");
  }
  return { nth, words, q, raw };
}

/** A word matches a keyword prefix or the name; plurals ("corpses", "boxes") match too. */
function wordHits(e: Entity, name: string, w: string): boolean {
  const forms = [w];
  if (w.length > 3 && w.endsWith("es")) forms.push(w.slice(0, -2));
  if (w.length > 2 && w.endsWith("s")) forms.push(w.slice(0, -1));
  return forms.some((f) => e.keywords.some((k) => k.startsWith(f)) || name.includes(f));
}

/**
 * How well something matches what was typed: 6 exact name, 5 primary keyword, 4 keyword,
 * 3 every word is a whole keyword or
 * name word, 2 every word is a prefix ("fish" of "fishing"), 1 only with a typo, 0 no match.
 */
export function matchTier(e: { name: string; keywords: string[] }, query: string): number {
  // Something with a name of its own still answers to what it is.
  const plain = (e as Entity).attrs?.plain as string | undefined;
  if (plain) return Math.max(matchTier({ name: e.name, keywords: e.keywords }, query), matchTier({ ...(e as Entity), name: plain, attrs: { ...(e as Entity).attrs, plain: undefined } } as Entity, query));
  const { q, raw, words } = parseQuery(query);
  if (!q) return 0;
  const name = e.name.toLowerCase();
  const bare = name.replace(/^(a|an|the|some)\s+/, "");
  // "tall scarred raider" is all of "a tall, scarred raider".
  if (name === raw || bare === raw || name === q || bare === q || bare.replace(/,/g, "") === raw) return 6;
  if (e.keywords[0] === raw || e.keywords[0] === q) return 5;
  if (e.keywords.includes(raw) || e.keywords.includes(q)) return 4;
  const nameWords = `${bare} ${besideName(e as Entity)}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const whole = (w: string) => {
    const forms = [w, w.replace(/es$/, ""), w.replace(/s$/, "")];
    return forms.some((f) => e.keywords.includes(f) || nameWords.includes(f) || nameWords.includes(`${f}s`) || e.keywords.includes(`${f}s`));
  };
  if (words.every(whole)) return 3;
  const fake = e as Entity;
  if (matches(fake, q, words)) return 2;
  if (fuzzyMatches(fake, words)) return 1;
  return 0;
}

/** What's shown beside a name and not in it: "the fine knife", "the leather-wrapped one". */
const besideName = (e: Entity) => `${e.quality && e.quality.tier !== "common" ? e.quality.tier : ""} ${((e.attrs?.mods as { adj?: string }[] | undefined) ?? []).map((m) => m.adj ?? "").join(" ")}`.trim();

/** What it's called and what it is, for matching words against. */
const bothNames = (e: Entity) => (e.attrs?.plain ? `${e.name} ${e.attrs.plain as string}` : e.name).toLowerCase();

function matches(e: Entity, q: string, words: string[]): boolean {
  const name = bothNames(e);
  if (name === q) return true;
  const said = `${name} ${besideName(e).toLowerCase()}`;
  return words.every((w) => wordHits(e, said, w));
}

/** Edit distance, for typo-tolerant matching. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length]![b.length]!;
}

/** Words close enough to a keyword or name word: one typo for 4+ letters, two for 7+. */
export function fuzzyWord(w: string, vocab: string[]): boolean {
  if (w.length < 4) return false;
  const limit = w.length >= 7 ? 2 : 1;
  return vocab.some((v) => Math.abs(v.length - w.length) <= limit && editDistance(w, v) <= limit);
}

function fuzzyMatches(e: Entity, words: string[]): boolean {
  if (!words.length) return false;
  const vocab = [...e.keywords, ...bothNames(e).split(/[^a-z]+/).filter(Boolean)];
  const name = bothNames(e);
  return words.every((w) => wordHits(e, name, w) || fuzzyWord(w, vocab));
}

/** "a feral dog, a feral dog, a rope" → "a feral dog (x2), a rope". */
export function stackLabels(labels: string[]): string[] {
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  return [...counts].map(([l, n]) => (n > 1 ? `${l} (x${n})` : l));
}

export function isAwake(e: Entity, now?: number): boolean {
  const c = e.conditions;
  if (!c) return true;
  if (c.dead) return false;
  if (c.unconsciousUntil !== undefined && (now === undefined || c.unconsciousUntil > now)) return false;
  return true;
}

export function isAlive(e: Entity): boolean {
  return !e.conditions?.dead;
}

/** Collects an outcome while a command runs. */
export class Out implements Outcome {
  messages: Message[] = [];
  events: GameEvent[] = [];
  transfers: Transfer[] = [];
  host: HostRequest[] = [];

  to(ids: EntityId | EntityId[], text: string): this {
    this.messages.push({ to: Array.isArray(ids) ? ids : [ids], text });
    return this;
  }

  /** Like to(), but shown before everything else. */
  prepend(id: EntityId, text: string): this {
    this.messages.unshift({ to: [id], text });
    return this;
  }

  room(text: string, ...except: (EntityId | undefined)[]): this {
    this.messages.push({ to: "room", except: except.filter((x): x is string => !!x), text });
    return this;
  }

  event(e: GameEvent): this {
    this.events.push(e);
    return this;
  }

  merge(o: Outcome): this {
    this.messages.push(...o.messages);
    this.events.push(...o.events);
    this.transfers.push(...o.transfers);
    this.host.push(...o.host);
    return this;
  }
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
