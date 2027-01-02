// Core data model for the Rebuild engine.
//
// The engine is pure TypeScript with no Cloudflare dependencies. It works on an
// in-memory AreaState and returns messages plus events; the host (an Area
// Durable Object, or a test) loads and saves state around each call.

export type EntityId = string;
export type AreaId = string;

/** Where an entity is: lying in an area, or inside another entity (inventory, container, corpse). */
export type Location =
  | { area: AreaId; in?: undefined }
  | { in: EntityId; area?: undefined };

export type Kind = "player" | "npc" | "item";

export type Direction =
  | "north" | "south" | "east" | "west"
  | "northeast" | "northwest" | "southeast" | "southwest"
  | "up" | "down" | "in" | "out";

/** What can be ridden, rowed or driven (ride-catalog.ts). */
export type Rideable = "canoe" | "rowboat" | "skiff" | "horse" | "motorbike" | "car" | "pickup" | "van";

/** Something to ride that belongs in this room: for sale if it has a price, and lacking what it `needs`. */
export interface RideSpot { ride: Rideable; price?: number; needs?: string[] }

/** A junction part-way along a road: `at` is how far along, from 0 to 1, going this way. */
export interface RoadFork { to: AreaId; at: number; name: string; /** Where it's a turning for: "Harrisburg". */ sign: string }

export interface Exit {
  /** Fictional foot crossing, gated by regional tide height in metres MLLW. */
  tide?: { station: string; belowM: number };
  dir: Direction;
  to: AreaId;
  /** By water, for anyone here with a boat of their own (AreaDef.water). */
  afloat?: true;
  /** Authored separation in kilometres, used when map coordinates are unavailable. */
  distanceKm?: number;
  /** Shown instead of the default when listing exits, e.g. "a collapsed stairwell". */
  desc?: string;
  /** If set, the exit needs this many people present (and grouped) to use, e.g. a jammed shutter. */
  needsPeople?: number;
  /** How you get through, for messages: a road, a climb, a ferry... */
  kind?: "road" | "trail" | "door" | "gate" | "climb" | "boat" | "overland";
  /** Needs an item: a capability ("pry", "binding") or a template id (a key). Not used up. */
  requires?: string;
  /** Not shown until a player finds it with 'search' (d20 + wits vs dc). */
  hidden?: { dc: number };
  /** Paid each time (a ferry): template and quantity. */
  fare?: { template: string; qty: number; waivedBy?: string };
  /** A long walk between regions: game hours on the road, paid in energy, hunger and thirst. */
  overland?: { hours: number };
  /** Junctions along a long road, nearest first, where a traveller can turn off (forks.ts, src/world/forks.ts). */
  forks?: RoadFork[];
  /** This is the way only as far as a fork on it (forkExit). Never on an authored exit. */
  fork?: true;
  /** Deliberately one way (a slide, a drop). The world check expects every other exit to have a way back. */
  oneWay?: boolean;
  /**
   * Closed until a condition holds: a scenery state in this area ("trailer=open") or a world flag
   * ("flag:railyard_points"). Puzzles open ways this way; the state is shared by everyone.
   */
  opensWhen?: string;
  /** Said when someone tries a closed exit. */
  closedMsg?: string;
  /** Watched by a faction: with one of its fighters here to see you, only people it thinks this well of (or with the flag) get by. */
  guarded?: { faction: string; atLeast: number; flag?: string; refusal: string };
  /** Crosses water that can flood and close it (src/world/crossings.ts, ground.ts). lastWay: the only way back, so it never quite closes. */
  water?: { kind: "stream" | "river"; name: string; lastWay?: boolean };
}

export interface Spawner {
  /** Template id from the content catalog. */
  template: string;
  max: number;
  /** Minutes of game time before a missing spawn returns. */
  respawnMinutes: number;
  /**
   * Wildlife spawners draw from a per-area population instead of respawning
   * forever. Hunting lowers the population; it regrows slowly (logistic growth
   * plus a trickle of migration), so a hunted-out area stays quiet for a while.
   */
  wildlife?: { capacity: number };
  /** Whose doing it is that they're here ("<plot>/<stage>", story.ts): they leave when it's over. */
  story?: string;
}

/** A player-facing region of the world. New players pick one; fast travel moves between their hubs. */
export interface Zone {
  id: string;
  name: string;
  desc: string;
  /** The larger region this area (zone) belongs to, e.g. "pacific_northwest" (see src/world/atlas.ts). */
  region?: string;
  /** Area where new players start and fast travel arrives. */
  hub: AreaId;
  coords?: Coordinates;
  /** Regional defaults; individual areas can override these. */
  environment?: Partial<EnvironmentProfile>;
}

export interface EnvironmentProfile {
  terrain: "urban" | "industrial" | "plains" | "hills" | "mountains" | "wetlands" | "coast" | "water" | "underground";
  biome: "temperate_forest" | "grassland" | "wetland" | "coastal" | "arid" | "alpine";
  /** Fractions from 0 (none) to 1 (complete coverage). */
  treeCover: number;
  buildingDensity: number;
  waterCover: number;
  /** Ground elevation in metres above sea level. See elevationSource for measured/estimated origin. */
  elevationM: number;
  elevationSource?: {
    kind: "terrain" | "nearby" | "regional" | "route";
    dataset?: "ned10m" | "srtm90m" | "estimate";
    sample?: Coordinates;
  };
  /** Occupied height above the ground, separate from terrain and gameplay sight bonuses. */
  heightAboveGroundM?: number;
  /** The building occupied by this area, distinct from surrounding building density. */
  building?: {
    kind: "residential" | "commercial" | "industrial" | "public" | "bunker" | "vehicle";
    material: "wood" | "masonry" | "concrete" | "metal";
    condition: "intact" | "damaged" | "ruined";
    floors: number;
  };
}

/** Game channel groups, not a real-world frequency or licensing model. FRS/GMRS share personal channels. */
export type RadioBand = "personal" | "amateur_vhf" | "amateur_hf" | "cb" | "weather";
export interface RadioProps {
  band: RadioBand;
  channels: number;
  channel: number;
  maxPowerW: number;
  powerW: number;
  /** Open-country range at one watt, a gameplay balance value. */
  rangePerWattKm: number;
  on: boolean;
  /** 0–100; this first pass spends charge on transmission only. */
  charge: number;
}

export interface RadioTransmission {
  /** Only first-turn NPC calls may prompt a reply; acknowledgements never do. */
  npc?: boolean;
  intent?: "check-in" | "report" | "request" | "reply";
  faction?: string;
  report?: import("./territory").IntelReport;
  replyTo?: EntityId;
  from: string;
  sender: EntityId;
  origin: AreaId;
  band: RadioBand;
  channel: number;
  rangeKm: number;
  weather?: WeatherReport;
  text: string;
  /** Rooms of the places it names that the sender knows (hearsay.ts). */
  places?: AreaId[];
}

export interface Coordinates {
  lat: number;
  lon: number;
}

export interface AreaDef {
  /** Optional habitat/population overrides for a known fishery; absent uses local geography. */
  fishing?: { habitat: import("./fishing-habitat").FishingHabitat | "none"; species?: string[] };
  /** Regional tide board; isolated sites cannot be reached by direct friend/zone travel. */
  tide?: { station: string; isolated?: boolean };
  /** An isolated journey stop, never registered as a permanent map location. */
  journeyStop?: { origin: string; destination: string; fraction?: number; kind: "rest" | "shelter" | "natural" | "friendly" | "hostile" | "ambush"; closed?: boolean;
    /** Which sort of place it is and how it looks from the route (waysides.ts); whether whoever's there is hurt. */
    wayside?: string; look?: string; hurt?: boolean;
    /** Beside a footpath, not a road. */
    trail?: boolean;
    /** Who will come along while people are stopped here. */
    visitor?: import("./waysides").WaysideVisitor };
  id: AreaId;
  name: string;
  desc: string;
  /** Local ground material for narration; overrides inferred terrain and description hints. */
  surface?: import("./surfaces").GroundSurface;
  /** Outdoor areas show weather and are affected by it. */
  outdoor: boolean;
  /** A public clock here that keeps time ("the steam clock"): anybody who can see it knows the hour. */
  clock?: string;
  /** Weather region key. Areas sharing a region share weather. */
  region: string;
  /** Player-facing world region (zone) this area belongs to, e.g. "oldtown". */
  zone?: string;
  /**
   * The place this room belongs to (see src/world/atlas.ts): a building, corner, bridge or park,
   * made of one or more rooms. In player terms a zone is an "area" and an AreaDef is a "room".
   * Unset: the atlas groups rooms joined by in/out/up/down into one place.
   */
  place?: string;
  /** Real-world position, when the area was seeded from map data. */
  coords?: Coordinates;
  environment?: Partial<EnvironmentProfile>;
  /** Optional fixed position on the map (grid units, y grows downward). Otherwise laid out from exits. */
  pos?: { x: number; y: number };
  /** Where the area came from, for attribution (e.g. "osm:way/123"). */
  source?: string;
  exits: Exit[];
  /** Ways by water from this landing, for people in a boat (src/world/transport.ts). */
  water?: Exit[];
  /** Accessible washing facilities; swimming requires an explicitly suitable spot. */
  bathing?: { name: string; keywords: string[]; swim?: boolean; clean?: boolean; cold?: boolean };
  /** Horses, boats and vehicles found here. When one has been gone a good while, another turns up. */
  rides?: RideSpot[];
  spawns?: Spawner[];
  /** Templates placed once when the area is first created (lockers, a generator...). */
  fixtures?: string[];
  /** Safe areas forbid all combat. */
  safe?: boolean;
  /** Whether a place welcomes casual music or calls for quiet; unset uses current surroundings. */
  musicSetting?: "social" | "quiet";
  /** Where new arrivals land: the wandering trader here carries everyday goods only (economy.ts). */
  starter?: boolean;
  tags?: string[];
  /**
   * Things the description mentions that aren't entities: the ferryman, the nets, the bridge.
   * They can be looked at, and people among them talked to. Every person the description
   * mentions must be scenery or an entity (test/world.test.ts checks).
   */
  scenery?: Scenery[];
  /**
   * What you can see from here: keyed by a direction ("down", "north") or a word ("view", "sky",
   * "ground", "around", or a place name). 'look down', 'look over the rail yard', 'look at the view'.
   */
  views?: Record<string, string>;
  /** What searching turns up here. Missing tiers fall back to defaults from the area's tags. */
  finds?: Finds;
  /** Too dark to read or search well without a light (a torch, a fire). */
  dark?: boolean;
  /**
   * What you're in or under, to finish "You're ...": "inside the trailer", "under the bridge". On an
   * outdoor room it means there's a roof overhead (shelter.ts).
   */
  within?: string;
  /** How much of the sky's light gets in, where the description would be misread (light.ts). */
  light?: "open" | "skylit" | "windows" | "few" | "none";
  /** Storeys above the street, for how far you can see (vantage.ts). Unset: read from the name. */
  height?: number;
  /** Burns: dry grass, wooden shacks. Fire can spread through it. */
  flammable?: boolean;
}

/** Searching: what is easy, medium and hard to find, plus resources found only when asked for. */
export interface Finds {
  easy?: string[];
  medium?: string[];
  hard?: string[];
  /** "water", "wood", "plants"...: templates found by 'search for water'. */
  resources?: Record<string, string[]>;
}

export interface Scenery {
  /** Read from the current shared tide state, not fixed scenery prose. */
  tideBoard?: boolean;
  /** Persistent instance identity for generated scenery; commands still use its ordinary keywords. */
  instance?: string;
  /** Authored public services become available only after their shared repair state is met. */
  waterSource?: { when?: string; quality: "clean" | "raw"; /** Visible but not reachable from this room. */ accessible?: boolean };
  /** A maintained stove, range or cooking hearth available to people here. */
  cooking?: boolean;
  cookingWhen?: string;
  name: string;
  /** Words that find it, including role synonyms (ferryman, boatman, fisherman). */
  keywords: string[];
  desc: string;
  /** A person you can talk to, with canned lines. */
  talk?: string[];
  /** Text shown by 'read' (logbooks, a sign, a list). */
  read?: string;
  /** Things you can do to it: pull, oil, pry, search, repair, use... Multi-step via shared state. */
  actions?: SceneryAction[];
  /** The local exit into or through this scenery; follow-up menus use normal movement checks. */
  entrance?: Direction;
  /** Different descriptions as its state changes (first match wins): "levers=oiled". */
  states?: { when: string; desc: string; note?: string }[];
  /** Heavy enough to drag across a door as a barricade (pews, pallets). */
  heavy?: boolean;
  /** Burns if set alight. */
  flammable?: boolean;
}

/**
 * One thing you can do to a piece of scenery. Conditions and results are small strings so areas
 * stay easy to write:
 * - when: "levers=oiled", "!trailer=open", "flag:ferry_pass", "flag:dryer=on", "job:quest_id" (they're on it), "lit" (a light source), several joined by ","
 * - set: { levers: "oiled" } changes the area's scenery state (everyone sees it; saved with the area)
 */
export interface SceneryAction {
  /** Verbs that do it: "pull", "yank". The first is used in menus. */
  verbs: string[];
  /** Menu label: "Pull the points lever". */
  label: string;
  when?: string;
  /** Said instead when 'when' doesn't hold (otherwise the action isn't offered). */
  notYet?: string;
  /** A capability or template the player must carry (pry, fire, oil_can), and whether it's used up. */
  needs?: { item: string; consume?: boolean };
  /** Carried components consumed together on success; failed attempts leave them intact. */
  materials?: { template: string; qty: number }[];
  /** Energy paid on each valid attempt, including a failed check. */
  energy?: number;
  /** Fine work cannot be attempted without local light. */
  light?: boolean;
  /** A roll: d20 + stat modifier (+1 per groupmate here) against dc. fail is said on a miss. */
  check?: { stat: "str" | "agi" | "end" | "wits"; skill?: Skill; dc: number; fail: string;
    /** Minor, nonfatal injury on failure. Shown in the action menu. */
    damage?: number;
    /** Failed checks on this scenery share a per-player cooldown, in game minutes. */
    retryMinutes?: number };
  /** What the player sees, and (optionally) what others see ({name} is the player). */
  text: string;
  room?: string;
  set?: Record<string, string>;
  /** A world flag set for everyone (for exits and plots elsewhere). */
  worldFlag?: string;
  /** One item or a mixed cache of supplies. */
  give?: { template: string; qty?: number } | { template: string; qty?: number }[];
  /** Only once per area (loot in a desk), or once per player (a clue). With 'every', refills after N game hours. */
  once?: "area" | "player";
  every?: number;
  /** Feedback when this action has already been done or is still on cooldown. */
  repeatText?: string;
  xp?: number;
  /** Quench thirst (a rain barrel) or warm up. */
  thirst?: number;
  /** Shouted to neighbouring areas (a bell). */
  shout?: string;
  /** Work toward a shared effort in a world plot (see story.ts); party members here add to it. */
  aid?: { track: string; points: number };
  /** Who thinks better or worse of you for doing it (factions.ts). */
  standing?: Record<string, number>;
  /** Something the player knows or has done from now on. Party members here on a job waiting for it have it too. */
  flag?: string;
  /** Whoever this job (a quest id) has you walk somewhere comes along (escorts.ts). */
  joins?: string;
  /** Who turns up because of it, and how. */
  brings?: { template: string; count: number; text: string };
}

// ---------- Components ----------
// An entity carries any combination of components. New features add new
// optional components rather than new tables.

export interface Stats {
  /** Whole hit points. Slow regen/starvation fractions accumulate in hpCarry. */
  hp: number;
  hpCarry?: number;
  maxHp: number;
  /** Ability scores, tabletop style (10 = average). */
  str: number;
  agi: number;
  end: number;
  wits: number;
}

export type Ability = "str" | "agi" | "end" | "wits";
export type Skill = "melee" | "marksmanship" | "athletics" | "survival" | "crafting" | "cooking" | "medicine" | "stealth" | "sleight" | "lockpicking" | "perception" | "hearing"
  | "archery" | "building" | "mechanics" | "animals" | "hacking" | "bartering" | "persuasion" | "coercion" | "meditation";
export interface SkillProgress { xp: number; practicedAt?: number }
export interface Concealment {
  mode: "hiding" | "sneaking";
  /** Sneaking until something ends it, wherever they go, rather than for one move. */
  steady?: true;
  area: AreaId;
  until: number;
  score: number;
  /** Each observer checks once per interval, and keeps a detected target in sight. */
  observers: Record<EntityId, { at: number; detected: boolean }>;
}

export interface Needs {
  /** 0 = full, 100 = starving. */
  hunger: number;
  /** 0 = hydrated, 100 = dying of thirst. */
  thirst: number;
  /** 100 = fully rested, 0 = exhausted. Walking costs energy; resting and sleeping restore it. */
  energy?: number;
}

/** Online exposure and warning cadence travel with the character; offline time does not add strain. */
export interface NeedPressure {
  at: number;
  levels: Needs;
  hungerMinutes: number;
  thirstMinutes: number;
  energyMinutes: number;
  lastNoticeAt?: number;
  noticed: Partial<Record<"hunger" | "thirst" | "energy", number>>;
  notices: number;
}

export interface Conditions {
  /** Game-time ms until the entity wakes up. */
  unconsciousUntil?: number;
  /** Bound entities cannot move, fight, eat or drink. Stays until someone frees them. */
  bound?: boolean;
  boundBy?: string;
  /** Game time they were tied up. */
  boundAt?: number;
  /** What they're tied to ("a tree"). */
  boundTo?: string;
  dead?: boolean;
  diedAt?: number;
  /** Bleeding loses HP over time until it stops or is bandaged. */
  bleeding?: { until: number; perMinute: number; since: number; nextClotAt?: number; processedAt?: number; compression?: { since: number; until: number } };
  /** Stunned (game time): can't attack until then. */
  stunnedUntil?: number;
  /** Resting (sitting), asleep or meditating. Moving or fighting ends it. */
  resting?: "rest" | "sleep" | "meditate";
  /** Accumulated insufficiently protected cold exposure, in game hours. */
  coldExposure?: { hours: number; noticedAt?: number };
}

/** Persistent appearance, separate from wounds and short-lived status effects. */
export interface Hygiene {
  dirt: number;
  blood: number;
  hairMm: number;
  /** Real-time throttle for deliberate washing/grooming actions. */
  readyAt?: number;
}

export interface ItemProps {
  weight: number;
  /** Carry-weight balance already applied; saved items without this are migrated once. */
  weightVersion?: number;
  /** Barter value in scrap. */
  value: number;
  /** Stackable items carry a quantity (ammo, scrap). */
  qty?: number;
  /** Too heavy for one person: needs this many group members present to pick up. */
  liftPeople?: number;
}

export type DamageType = "slash" | "pierce" | "blunt" | "ballistic";
export type AttackStyle = "stab" | "slash" | "bash" | "shoot" | "throw" | "unarmed";

/** How a weapon handles, for how long it takes to put away and get ready (switching.ts). */
export type Handling = "light" | "onehand" | "heavy" | "sidearm" | "longgun" | "bow";

export interface Weapon {
  /** Mounting hardware on this particular weapon; an empty object explicitly has none. */
  mounts?: { top?: "picatinny" | "scope"; underbarrel?: "picatinny" };
  /** Dice expression, e.g. "1d6", "2d4+1". */
  damage: string;
  /** Ways this weapon can be used; the first is the default. */
  styles?: AttackStyle[];
  /** Added to attack rolls. */
  accuracy?: number;
  /** Chance of poisoning on a landed hit (including natural venomous attacks). */
  poisonChance?: number;
  ranged?: boolean;
  /** Item id template for ammo consumed per shot. */
  ammo?: string;
  /** Accuracy at each range band; a missing band means it can't reach (see tactics.ts for defaults by ammo). */
  rangeMods?: Partial<Record<"close" | "near" | "far", number>>;
  /** Rounds the gun holds; reloading takes a turn. Loaded rounds are kept in the item's attrs.loaded. */
  magazine?: number;
  /** Needs both hands: can't be paired with an off-hand weapon. */
  twoHanded?: boolean;
  /** Bows: drawing it adds the archer's strength to damage. */
  draw?: boolean;
  /** Chance a spent round (an arrow) can be picked up again. */
  recover?: number;
  /** Gunshots: alarm everything in the area. */
  loud?: boolean;
}

export interface Armor {
  /** Damage absorbed per hit. */
  soak: number;
  /** soft (leather, hide) or hard (plates, riot gear: can block). */
  kind?: "soft" | "hard";
  /** Extra soak (or weakness, if negative) against a damage type. */
  resist?: Partial<Record<DamageType, number>>;
  /** Penalty to defense from bulk. */
  bulk?: number;
}

export interface Food {
  nutrition: number;
  water: number;
  /** One-time beverage balance migration; copied with bottled contents. */
  hydrationVersion?: number;
  drink?: boolean;
  energy?: number;
  caffeine?: boolean;
  /** Immediate HP restored per serving. */
  healing?: number;
  /** Game impairment stacks per serving, not a real-world alcohol measure. */
  alcohol?: number;
  /** Raw or spoiled food can make you sick (future). */
  spoilsAfterHours?: number;
}

export interface Container {
  capacity: number;
  /** Closed containers must be opened before taking or putting things. */
  closed?: boolean;
  /** Stash containers can be locked to a party (party id)... */
  group?: string;
  /** ...or to one person (lower-case name; with a group too, either may open it). See bases.ts. */
  owner?: string;
}

export interface Equipment {
  weapon?: EntityId;
  /** A light one-handed weapon in the other hand (dual-wielding). */
  offhand?: EntityId;
  armor?: EntityId;
  /** Clothing and carrying gear, one item per body slot. */
  gear?: Partial<Record<GearSlot, EntityId>>;
}

export type GearSlot = "back" | "shoulder" | "waist" | "chest" | "hip" | "head" | "ears" | "neck" | "torso" | "outer" | "legs" | "feet" | "hands" | "knees" | "elbows" | "wrist" | "shield";

/** Clothing or carrying gear worn in a slot. Only bags also have a container. */
export interface Wearable {
  slot: GearSlot;
  /** Extra carrying capacity while worn. */
  carry: number;
  /** Things in it are at hand in a fight (a holster, a belt pouch): no digging around. */
  quick?: boolean;
  /** Only these fit: capabilities ("blade", "ammo"), templates, or "small" (weight 1 or less). */
  holds?: string[];
  /** How to say what fits: "tools", "a pistol". */
  holdsLabel?: string;
}

/** Portable lights retain their remaining charge/fuel in saved instances. */
export interface Lamp {
  on: boolean;
  charge: number;
  hours: number;
  refill: string;
  flame?: boolean;
  updatedAt?: number;
}

export interface FieldTrap {
  kind: "caltrops" | "alarm";
  owner?: string;
  armed?: boolean;
}

/** Stable catalog IDs, saved on the individual rather than rerolled for each conversation. */
export interface NpcPersona {
  version: 1;
  speech?: "terse" | "conversational" | "measured";
  likes: string[];
  dislikes: string[];
  values: string[];
  history: string[];
}

export interface PersonalThread {
  node: "start" | "detail" | "difference" | "closed" | "repaired" | "shared" | "done" | `more_${string}`;
  lastReply?: string;
  lastChoice?: string;
  /** Follow-up paths already entered, so returning to a topic cannot replay their rewards. */
  explored?: string[];
  /** Completed follow-up path -> stable response ID (or legacy numeric index). */
  responses?: Record<string, string>;
  /** A practical offer remembers which completed work predates this conversation. */
  outcome?: { baseline: number; done?: { item: string; at: number }; acknowledged?: boolean };
}

/** brute: slow, heavy blows. skirmisher: in and out. shooter: aims. defender: hard to hit. trickster: dirty. soldier: a bit of everything. medic: patches the others up. */
export type FightStyle = "brawler" | "brute" | "skirmisher" | "shooter" | "defender" | "trickster" | "soldier" | "medic";

export interface NpcBrain {
  identity?: import("./npc-identities").NpcIdentity;
  /** A new person connected to a recorded player event, retained across travel. */
  storyContact?: import("./gm-opportunities").StoryContact;
  /** aggressive: attacks players on sight. defensive: fights back. passive: flees. */
  temper: "aggressive" | "defensive" | "passive";
  /** Template this NPC came from (for respawn bookkeeping). */
  template?: string;
  /** Spawn point that created it, if any. */
  spawnedBy?: string;
  /** Human roles: raider, trader, survivor. Animals: prey, predator, livestock. */
  role?: "raider" | "trader" | "survivor" | "guard" | "prey" | "predator" | "livestock";
  persona?: NpcPersona;
  /** Prey bolts instead of fighting when hurt (it escapes; the population is unchanged). */
  skittish?: boolean;
  /** Lines said by 'talk' when there is no quest to offer. */
  talk?: string[];
  /** Lines only somebody in these zones would say. */
  talkIn?: Record<string, string[]>;
  /** Food template that can tame this animal. */
  tameWith?: string;
  /** Owner (player name) of a tamed animal. */
  owner?: string;
  /** Livestock produce items over time while owned, e.g. eggs. */
  produces?: { template: string; everyHours: number; max: number; lastAt?: number };
  /** Natural weapon, e.g. teeth. Used when no weapon is equipped. */
  attack?: Weapon & { verb: string };
  /** How dangerous they are, 1 (easy) to 5 (deadly). Left out: worked out from what they are (threat.ts). */
  threat?: number;
  /** How well they fight alongside others, 0 (a crowd) to 3 (a trained squad). Left out: goes by who they're with (threat.ts). */
  drill?: number;
  /** How they like to fight (squads.ts). Left out: goes by their build and weapon. */
  style?: FightStyle;
  /** The others look to this one. */
  leads?: true;
  /** Extra discovery on a credited player kill; belongings still remain in the corpse. */
  loot?: string[];
  /** Whether it wanders between areas (default from its role's profile in minds.ts). */
  roams?: boolean;
  /** Per-NPC tweaks to its role's personality. */
  personality?: Partial<Personality>;
  /** Optional taste in live music; otherwise derived from individual identity and sociability. */
  musicTaste?: "enjoys" | "indifferent" | "quiet";
  /** Principles and preferred response to threats; old NPCs inherit role defaults. */
  moralCode?: MoralCode;
  threatResponse?: ThreatResponse;
  baseOpinion?: number;
  /** Ambient lines it may emote when idle ("hums to herself"). */
  idle?: string[];
  /** What it's doing through the day, shown after its name (routines.ts). */
  day?: RoutinePart[];
  /** Its inner state: mood, drives and current goal. Created on first thought. */
  mind?: Mind;
}

/** Part of an NPC's day, in hours (21 to 5 runs through midnight). */
export interface RoutinePart {
  from: number;
  to: number;
  /** Finishes "Mara is here, ...". One is picked for each person each day. */
  doing: string[];
}

export type GoalKind =
  | "idle" | "wander" | "patrol" | "scavenge" | "eat" | "rest" | "flee"
  | "hunt" | "trade" | "socialize" | "follow" | "go_home";

export interface Goal {
  kind: GoalKind;
  /** An entity id (prey, leader) when the goal has one. */
  target?: string;
  /** Game time it was chosen, and until when it's held no matter what (set by the GM or admin). */
  since: number;
  until?: number;
  by?: "engine" | "gm" | "admin" | "player";
  note?: string;
}

/** 0..1 traits, except baseMood (-100..100). */
export interface Personality {
  bravery: number;
  greed: number;
  sociability: number;
  wanderlust: number;
  aggression: number;
  baseMood: number;
}

export interface Mind {
  /** -100 (miserable or furious) .. 100 (cheerful). Drifts back to the personality's baseMood. */
  mood: number;
  /** 0..100 drives. */
  fear: number;
  hunger: number;
  boredom: number;
  goal?: Goal;
  /** Real time of the last think, and game time of the last update and move. */
  thoughtAt?: number;
  /** Real time of the last ambient line, and the last social partner. */
  ambientAt?: number;
  socialTarget?: EntityId;
  updatedAt?: number;
  movedAt?: number;
  /** Area it calls home, and the way back (area ids, most recent last). */
  home?: string;
  trail?: string[];
  /** Short memory of what moved its mood, newest last. */
  memories?: { at: number; text: string; delta: number }[];
  /** Bounded, identity-based memories of players and other NPCs; saved with this NPC. */
  relationships?: Record<EntityId, Relationship>;
  /** Promises, debts and favours with players (see deals.ts). */
  deals?: import("./deals").Deal[];
  reaction?: { target: EntityId; kind: ThreatResponse; until: number; fromTalk?: boolean; ready?: boolean };
  /** Saying goodbye before moving on (leaving.ts): where to, and how long they'll wait for an answer. */
  leaving?: { to: AreaId; until: number };
  /** Talked into staying a little longer, until this game time; and only once per stop. */
  stayUntil?: number;
  heldUp?: boolean;
  /** What they've decided to do about somebody else's fight (bystanders.ts). */
  stand?: Stand;
  /** Coming for somebody who shot at them from another place: who, where from, and when (real time) they take the next step (longshot.ts). */
  chase?: { who: EntityId; area: AreaId; at: number };
}

export interface Stand {
  as: "join" | "hide" | "watch";
  /** Joined in: beside whom, against whom, and who they think began it. */
  with?: EntityId;
  against?: EntityId;
  blames?: EntityId;
  /** Hiding: behind what. */
  behind?: string;
  /** They've heard shots, so more of them are no surprise. */
  shots?: boolean;
  /** Game time they decided, and of the last blow since. */
  since: number;
  at: number;
}

export type MoralCode = "peaceful" | "honorable" | "pragmatic" | "ruthless" | "feral";
export type ThreatResponse = "flee" | "guard" | "retaliate" | "lethal";
export interface Relationship {
  name: string;
  kind: "player" | "npc";
  opinion: number;
  /** Verbal friction decays; recent accepted choices cannot repeatedly reroll a confrontation. */
  friction?: { score: number; at: number; recent: { key: string; at: number }[] };
  /** Branch progress is per NPC/player pair. Earned goodwill is capped and never resets on replay. */
  personalTalk?: { earned: number; threads: Record<string, PersonalThread> };
  /** Latest completed service of each kind, per provider/customer. Quotes never create receipts. */
  services?: Partial<Record<import("./npc-services").Service, { count: number; item: string; at: number }>>;
  lastSeenAt: number;
  lastAttackedAt?: number;
  /** They were already hostile when the other first struck: self-defence, not violence. */
  theyStarted?: boolean;
  lastGiftAt?: number;
  /** Caught stealing from them: when, and what it would take to make good (item value). */
  stole?: { at: number; worth: number };
  /** Conversations (conversation.ts): how many, when, what they've told them, and the place they last sent them to. */
  talk?: { times: number; last: number; told: string[]; /** What they've been asked, and when (talk.ts). */ asked?: Record<string, number>; sentTo?: { id: AreaId; name: string };
    /** The last occupational memory discussed with this listener; choices are consumed once. */
    recollection?: { key: string; response?: "listen" | "help" | "dismiss"; recalled?: boolean };
    /** Places they were warned about by this person, to mention another day (tip-offs.ts). */
    tips?: { place: string; at: number; how: "kept" | "ours" | "animals"; back?: boolean }[];
    /** What they've asked this person, the answer they got, and whether they've mentioned it since (talk-back.ts). */
    yours?: Record<string, { at: number; is?: string; back?: boolean }>;
  };
  /** Stories about them this person has already brought up (word.ts), by when each began. */
  raised?: number[];
  /** Talked out of attacking until this game time, and when that was last tried. */
  truceUntil?: number;
  /** When they last gave this person something out of goodwill (gm-acts.ts). */
  gaveAt?: number;
  parleyAt?: number;
  negotiatedAt?: number;
  concededAt?: number;
  /** Frightened into something (coercion.ts), and talked round when low: when. */
  leanedAt?: number;
  calmedAt?: number;
  /** Their last haggle: when, and what it did to prices until when (haggle.ts). */
  haggle?: { at: number; until: number; off: number };
  /** Last patched up by them. */
  treatedAt?: number;
  /** What they have to be grateful to them for (kin.ts). */
  owed?: import("./kin").Owed[];
  memories: { at: number; kind: "attack" | "gift" | "conversation" | "pet" | "heard" | "saw" | "deal" | "theft" | "threat" | "care"; text: string; delta: number }[];
}

export interface RememberedAction {
  line: string;
  label: string;
  area: AreaId;
  target?: EntityId;
  scenery?: { key: string; action: number; instance?: string };
}

export interface PlayerProps {
  /** Hidden game-time reminder after extra liquid; persists through saves and travel. */
  urination?: { dueAt: number; notified?: boolean };
  /** Game time of their last command (or login): after config.idle.afterMinutes they count as idle. */
  activeAt?: number;
  /** Real-time attention for optional chatter; independent of the accelerated game clock. */
  ambientAttention?: { area: AreaId; at: number };
  /** Game time the latest quiet command began; recovery is measured from here, never per click. */
  quietAt?: number;
  /** How fit they are, 0 to 100, and when (game time) they last exerted themselves (fitness.ts). */
  fitness?: { level: number; exertedAt: number; /** The last level they were told about. */ told: number };
  /** Sets of exercise their muscles haven't got over yet, as of a game time (exercise.ts). */
  workout?: { sets: number; at: number };
  /** The last few wholesome things they ate, newest first (diet.ts). */
  ate?: string[];
  /** Vitals when they logged out, to say on return what the break did for them. */
  away?: { at: number; hp: number; energy: number };
  lootOffer?: import("./loot").LootOffer;
  /** Internal identity for this uninterrupted stay; ground items may reference it. */
  pickupVisit?: string;
  online: boolean;
  /** Opt-in PvP. Players can only attack and be attacked by others who opted in. */
  pvp: boolean;
  /** Game time until which this player counts as hostile (attacked someone). */
  hostileUntil?: number;
  group?: string;
  /** Who this player follows when they move (a display name; for an NPC, its name as shown). */
  following?: string;
  /** Set when following an NPC: its entity id (NPCs can share names). */
  followingNpc?: EntityId;
  /** Following a friend or party member: where they are and where they're heading, from the World object (see guide.ts). */
  guide?: import("./guide").Whereabouts;
  /** The way they last saw whoever they follow go, when they couldn't go along. */
  lastSeen?: { area: AreaId; dir: Direction };
  /** Turn away followers who aren't in your party. */
  noFollow?: boolean;
  /** Pending group invite. */
  invitedTo?: string;
  /** Last area for respawn after death. */
  home?: AreaId;
  /** Experience. Levels are read off it (progression.ts), and `xpCurve` says which curve it was counted on. */
  xp: number;
  xpCurve?: number;
  combatTarget?: { id: EntityId; area: AreaId };
  /** Most recent attackers first, bounded to eight identities; includes missed attacks. */
  recentAttackers?: { id: EntityId; area: AreaId; at: number }[];
  repeatAction?: RememberedAction;
  recentActions?: RememberedAction[];
  /** What this player has done that people talk about (see reputation.ts). */
  deeds?: import("./reputation").Deed[];
  /** Whose families have something to say to them (see kin.ts). */
  kin?: import("./kin").Matter[];
  /** Things they've said they'd get back for somebody (see scores.ts). */
  scores?: import("./scores").Score[];
  /** What they've seen and done (see journal.ts). */
  journal?: import("./journal").Note[];
  /** Bounded, private facts used for personal GM follow-ups. */
  activity?: import("./gm-history").PlayerHistory;
  personalJobs?: import("./gm-opportunities").PersonalJob[];
  /** Where they stand with each faction (see factions.ts). */
  standing?: import("./factions").Standings;
  /** Enlisted faction; access to reports/orders is checked against current standing. */
  serviceFaction?: string;
  /** Real ms of the last fast travel (cooldown is real time so it can't be skipped by idling offline). */
  lastTravelAt?: number;
}

export interface Decay {
  /** What this rots into, by stage. Each stage lasts `hours` of game time. */
  stages: { name: string; desc: string; hours: number }[];
  startedAt: number;
  /** Corpse decay accumulated at the temperatures experienced; ordinary timers omit it. */
  agedHours?: number;
  agedAt?: number;
  /** Balanced skeletal mass, recorded once when a body becomes bones (also repairs older saves). */
  bonesWeight?: number;
}

export interface Entity {
  /** Explicit language preferences; separate from any identity or appearance. */
  pronouns?: import("./pronouns").Pronouns;
  /** Templates only: things to ask this kind of person, and their possible answers. Each of them settles on one (talk.ts). */
  asks?: [ask: string, says: string, ...more: string[]][];
  id: EntityId;
  kind: Kind;
  /** Display name, e.g. "a rusted crowbar". */
  name: string;
  /** Words players can use to refer to it. */
  keywords: string[];
  desc: string;
  loc: Location;
  /** Game time this entity's lazy simulation was last advanced to. */
  updatedAt: number;
  template?: string;
  /** Rolled once at discovery; absent on older and ordinary items. Stats are stored on the item. */
  quality?: { tier: "common" | "fine" | "superior" | "exceptional" | "superb" | "legendary"; level: number; source: "search" | "enemy" | "cooking" | "crafting" };
  /** Bounded recent narration choices, kept across saves and area transfers. */
  narration?: Record<string, { recent: string[]; count: number }>;

  stats?: Stats;
  hygiene?: Hygiene;
  skills?: Partial<Record<Skill, SkillProgress>>;
  /** Practice since the last character level, used to choose attribute growth. */
  statPractice?: Partial<Record<Ability, number>>;
  concealment?: Concealment;
  /** Persists through area changes and reconnects so hiding cannot be rerolled by spamming. */
  stealthAttemptAt?: number;
  needs?: Needs;
  needPressure?: NeedPressure;
  conditions?: Conditions;
  /** Buffs, debuffs and statuses (see statuses.ts), keyed by id. */
  statuses?: Record<string, { until: number; stacks: number; since: number; at: number }>;
  item?: ItemProps;
  weapon?: Weapon;
  armor?: Armor;
  food?: Food;
  /** Packaged medicines and crafted remedies; effects and servings are fictional game rules. */
  medicine?: { effect: string; sideEffect?: string; cures?: string[]; energy?: number };
  /** A single persistent production batch, travelling with its crock. */
  fermentation?: { recipe: string; readyAt: number };
  /** A saved batch at a fixed preservation station. */
  preservation?: { recipe: string; readyAt: number; fish?: import("./fish-cooking").FishOrigins };
  /** Shared excavation; contents stay as real entities inside it, including during decay. */
  excavation?: { size: "hole" | "grave"; work: number; required: number; sealed: boolean; searched: boolean; marker?: "marked" | "unmarked" | "hidden"; dedication?: string; knownBy?: string[]; uncover?: number };
  /** A body already committed to a funeral pyre cannot be butchered or disposed of twice. */
  disposal?: "burning";
  /** Persistent, shared building stages. Delivered units are consumed once and kept in the ledger. */
  construction?: {
    owner: EntityId; ownerName: string; group?: string;
    material: import("./construction-catalog").BuildingMaterial;
    rooms: number; additions: { kind: import("./construction-catalog").Addition; material: import("./construction-catalog").BuildingMaterial }[];
    installed: Record<string, number>;
    phase?: { kind: "initial" | import("./construction-catalog").Addition; material: import("./construction-catalog").BuildingMaterial; stage: number; work: number; supplied: Record<string, number>; stock: Record<string, number> };
  };
  radio?: RadioProps;
  /** Contents of one physical package. A serving is a game unit, never a dosage instruction. */
  portions?: { remaining: number; total: number; emptyWeight: number; keepEmpty?: boolean };
  container?: Container;
  equipment?: Equipment;
  /** Clothing or carrying gear (see Wearable). */
  wearable?: Wearable;
  lamp?: Lamp;
  trap?: FieldTrap;
  npc?: NpcBrain;
  player?: PlayerProps;
  decay?: Decay;
  /** Fixed in place (cannot be picked up), e.g. a stash locker. */
  fixed?: boolean;
  /** Uses before it breaks (makeshift gear, a lighter). attrs.worn counts uses so far. */
  durability?: number;
  /** Free-form attributes for future features and the game master. */
  attrs?: Record<string, unknown>;
}

// ---------- Events ----------

export type EventType =
  | "enter" | "leave" | "say" | "emote" | "take" | "drop" | "put" | "give"
  | "equip" | "unequip" | "eat" | "drink" | "use"
  | "attack" | "miss" | "knockout" | "death" | "rout" | "wake" | "bind" | "free"
  | "spawn" | "despawn" | "decay" | "starve" | "group" | "pvp" | "craft"
  | "login" | "logout" | "connection" | "gm" | "admin" | "mood" | "goal" | "fire" | "deal" | "aid" | "power";

/** Every state change is recorded as an event. The log is the area's memory. */
export interface GameEvent {
  type: EventType;
  /** Game time. */
  at: number;
  actor?: EntityId;
  target?: EntityId;
  /** Human-readable summary for the log and for game master context. */
  text: string;
  data?: Record<string, unknown>;
}

/** A message to deliver to one or more connected players. */
export interface Message {
  /** Recipient entity ids. "room" means everyone in the area except those in `except`. */
  to: EntityId[] | "room";
  except?: EntityId[];
  text: string;
  /** The same about an item, laid out for the page's own details window (item-card.ts). */
  card?: import("./item-card").ItemCard;
}

/** A player that must be moved to another area by the host. */
export interface Transfer {
  /** Internal journey transfers can create a private stop or restore a paused route. */
  journey?: { area?: AreaDef; existing?: boolean; seed?: string; seen?: string[]; resume?: import("./trips").Trip; leader?: string };
  entity: EntityId;
  to: AreaId;
  dir?: Direction;
  /** How a non-player arrives: dragged in by someone, or thrown. */
  how?: "dragged" | "thrown" | "fallen" | "ridden" | "rescued";
  by?: string;
  /** A player who isn't connected: they wake up there, rather than being online there now. */
  asleep?: boolean;
}

/**
 * Work that reaches beyond this area, handed to the host: shouts to
 * neighbouring areas, tells and mail through the world directory, and events
 * that world-scale plots listen to.
 */
export type HostRequest =
  | { type: "journey-discover"; player: EntityId; seed: string; kind: NonNullable<AreaDef["journeyStop"]>["kind"] | "none"; origin: string; destination: string; fraction: number; seen: string[] }
  | { type: "presence"; position: import("./territory").Position }
  | { type: "faction-intel"; faction: string; report: import("./territory").IntelReport }
  | { type: "strategy"; player: EntityId; faction: string; target: string; mode: "scout" | "patrol" | "reinforce" | "raid" }
  | { type: "rename"; player: EntityId; name: string }
  | { type: "shout"; from: string; text: string; areas: AreaId[] }
  | { type: "radio"; transmission: RadioTransmission }
  | { type: "radio-scan"; player: EntityId; item: EntityId; at: number }
  | { type: "tell"; from: string; to: string; text: string; /** Rooms of the places it names that the sender knows. */ places?: AreaId[] }
  /** What they know of the world changed: send their map again. */
  | { type: "map"; player: string }
  /** They've picked somewhere to navigate to, or stopped: friends following them see it too. */
  | { type: "heading"; player: EntityId }
  /** They've started following another player: find out where that one is heading, if they may know. */
  | { type: "guide"; player: EntityId }
  | { type: "mail"; action: "send"; from: string; to: string; subject: string; body: string }
  | { type: "mail"; action: "list" | "read" | "delete"; player: string; id?: number }
  | { type: "who"; player: string }
  | { type: "plot"; event: GameEvent }
  /** Set a world flag for everyone (a puzzle solved), telling these areas at once. */
  | { type: "flag"; key: string; value: string | number | boolean; areas: AreaId[] }
  | { type: "news"; player: string }
  /** A fire next door: level 0 is only smoke on the wind; 1-3 sets these areas alight. */
  | { type: "fire"; areas: AreaId[]; level: number; from: string; by?: string; /** Buildings it has jumped between already. */ hops?: number }
  /** A loud noise (a gunshot) that neighbouring areas hear. */
  | { type: "noise"; kind: "gunshot" | "crash" | "alarm" | "horn" | "birds" | "collapse" | "engine" | "cry" | "battle"; from: AreaId; areas: AreaId[] }
  /** A combat move made too soon: run this line for them in `ms`, unless they do something else first. */
  | { type: "next"; player: EntityId; line: string; ms: number; target?: EntityId }
  /** Someone climbed up for a look: ask these areas what can be seen in them, and tell the player. */
  | { type: "lookout"; player: string; areas: { id: AreaId; dir: Direction; far?: string; near?: string; faint?: boolean }[]; how?: "listen"; glass?: boolean; mapped?: boolean }
  /** A shot into another place: the first of these with that target in it takes it (longshot.ts). */
  | { type: "longshot"; player: EntityId; line: string; areas: { id: AreaId; shot: import("./longshot").Shot }[] }
  /** Up high with a weapon that carries: which enemies in these places could be shot at from here? */
  | { type: "sights"; player: EntityId; shooter: Entity; areas: { id: AreaId; dir: Direction; m: number }[] }
  /** A player in a party has gone down: tell the others, and find out if any of them could come. */
  | { type: "down"; player: EntityId }
  /** A party command ('party invite Bo'), run by the World object where parties live. */
  | { type: "party"; player: string; args: string }
  /** A friend command ('friend Bo'), run by the World object where friendships live (friends.ts). */
  | { type: "friend"; player: EntityId; args: string }
  | { type: "friend-contact"; player: EntityId; name: string; message?: string }
  | { type: "friend-message"; player: EntityId; name: string; message: string }
  /** Set out for a friend or party member, if they are one and they're online. `miss` is said when they aren't one. */
  | { type: "visit"; player: EntityId; to: string; miss?: string; /** See Ctx.trips. */ trips?: "start"; completedTrip?: import("./trips").Trip }
  /** A free-form action the rules don't cover: handed to the game master (later an LLM). */
  | { type: "gm"; player: string; text: string; /** Said instead when the game master isn't available. */ fallback?: string; /** Something they're trying to do, rather than something they said to someone. */ attempt?: boolean; /** A world moment: silent if the game master can't answer. */ beat?: boolean }
  /** Admin: the game master's monthly spend, from the World object. */
  | { type: "gmstatus"; player: string }
  /** Add to the world for everyone (a place or room beside this one): checked and stored by the World object (src/world/builder.ts). */
  | { type: "build"; by: string; player: string; op: Record<string, unknown> };

export interface Outcome {
  messages: Message[];
  events: GameEvent[];
  transfers: Transfer[];
  host: HostRequest[];
}

export interface WeatherReport {
  condition: "clear" | "cloudy" | "fog" | "drizzle" | "rain" | "storm" | "snow" | "heatwave";
  tempC: number;
  windKph: number;
  /** Rain or snow falling, in millimetres of water an hour, when known. */
  mm?: number;
  /** Optional live-model details. Older saves and procedural skies need none of these. */
  weatherCode?: number;
  feelsLikeC?: number;
  gustKph?: number;
  windDirectionDeg?: number;
  cloudCoverPct?: number;
  visibilityM?: number;
  /** Model valid time and fetch time, both real-world epoch milliseconds. */
  observedAt?: number;
  fetchedAt?: number;
  stale?: boolean;
  /** Predictions only; never used as observed rain or snow on the ground. */
  forecast?: WeatherForecastHour[];
  /** Where the data came from: "procedural" or "open-meteo". */
  source: string;
}

export interface WeatherForecastHour {
  at: number;
  condition: WeatherReport["condition"];
  tempC: number;
  precipitationChance?: number;
}
