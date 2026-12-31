// Every tunable number in the game lives here. Defaults are deliberately
// generous: Rebuild is about exploring and adventuring together, not about
// hardcore survival. Hosts can override any value with `withConfig()`.

import type { Handling } from "./types";

export interface GameConfig {
  /** Shared, finite discoveries from actual local weather and terrain. */
  localOpportunities: { enabled: boolean; chance: number; checkHours: number; lifetimeHours: number; renewHours: number };
  progression: {
    skillCap: number; skillXpStep: number; earlyLevels: number; levelsPerPower: number; lateLevelsPerPower: number; lateGrowth: number; practiceCooldownSeconds: number;
    successXp: number; failureXp: number;
    /** A player learns half as much from each go at this skill level (a third at twice it, and so on). */
    practiceHalvesAt: number;
    characterXpPerSkillLevel: number; statCap: number;
  };
  stealth: {
    durationMinutes: number; retrySeconds: number; detectionSeconds: number;
    hideEnergy: number; sneakEnergy: number; rushEnergy: number; surpriseBonus: number;
    /** Extra rolls of the weapon's damage when a player strikes somebody who hasn't noticed them. */
    surpriseDice: number;
    /** Noticing a shot from somewhere else: what a loud one adds, and what a shooter out in the open does. */
    shotLoud: number; shotOpen: number;
  };
  /** What the hour and the weather add to a d20, by name (conditions.ts). Names ending in Moving count only against somebody sneaking. */
  conditions: Record<string, { sight?: number; sound?: number; search?: number; track?: number; shot?: number; fish?: number }>;
  /** Light from the sky (0 to 1) and how much of it each kind of room lets in (light.ts). */
  light: {
    moon: number; stars: number; twilight: number;
    /** From these up you can see well, and see at all. */
    clear: number; dim: number;
    /** What's left of moonlight through each kind of weather. */
    cloud: Record<string, number>;
    glazing: Record<"open" | "skylit" | "windows" | "few" | "none", number>;
  };
  loot: {
    levelCap: number;
    /** Real seconds to consider a new pickup before autonomous NPCs may take it. */
    pickupGraceSeconds: number;
    searchBonusPerLevel: number;
    maxSearchBonus: number;
    /** Absolute chances; the remaining probability is common. */
    start: { fine: number; superior: number; exceptional: number; superb: number; legendary: number };
    end: { fine: number; superior: number; exceptional: number; superb: number; legendary: number };
    /** Times that chance, by the enemy's threat, 1 to 5. */
    byThreat: number[];
    enemyChanceStart: number;
    enemyChanceEnd: number;
  };
  time: {
    /** Game time runs this many times faster than real time. */
    scale: number;
    /** How often (real ms) an area with players online ticks NPC behaviour. */
    tickMs: number;
  };
  needs: {
    /** Hunger points gained per game hour (100 = starving). 100/72 ≈ three game days to starve. */
    hungerPerHour: number;
    thirstPerHour: number;
    /** At or below this thirst, another drink schedules a bathroom break. */
    urinationThirstBelow: number;
    /** Game minutes before that need appears; no accumulating penalties. */
    urinationDelayMinutes: number;
    /** Above this, the player gets a gentle warning and a small combat penalty. */
    warnAt: number;
    /** Continuous game minutes above warnAt before movement slows / strenuous work is restricted. */
    slowAfterMinutes: number;
    restrictAfterMinutes: number;
    /** At this hunger/thirst, the grace periods are halved. */
    criticalAt: number;
    /** Repeated reminders, and minimum spacing for newly urgent warnings, in game minutes. */
    remindEveryMinutes: number;
    noticeGapMinutes: number;
    /** Combat penalty when hungry or thirsty above warnAt. */
    hungryPenalty: number;
    /** HP lost per game hour once hunger or thirst hits 100. Players: 0 = never starve to death. */
    playerStarveDamagePerHour: number;
    npcStarveDamagePerHour: number;
    /** Free NPCs forage for themselves (their needs don't rise). Bound NPCs can't: their needs rise at this fraction of a player's rate. */
    npcHungerScale: number;
    /** While a player is offline their needs only follow the gentle `idle` rules; false runs the full simulation. */
    pauseWhileOffline: boolean;
  };
  /** Being idle (connected but not typing) or away (logged out): a slow, gentle rest. */
  idle: {
    /** Game minutes without a command before a connected player counts as idle. */
    afterMinutes: number;
    /** Energy recovered per game hour while idle, away, or doing quiet activities. Slower than 'rest'. */
    energyPerHour: number;
    /** HP per game hour while idle or away: more than being up and about, less than a proper rest. */
    healPerHour: number;
    /** Hunger and thirst rise at this fraction of the normal rate... */
    needsMult: number;
    /** ...and stop rising here, below needs.warnAt, however long you're gone. */
    needsCap: number;
  };
  energy: {
    /** Energy spent per step between areas (outdoors costs a bit more). */
    perMove: number;
    outdoorExtra: number;
    /** Drain per game hour while awake and active. */
    drainPerHour: number;
    /** Recovery per game hour while resting / sleeping. Sleeping indoors or in a safe place gets a bonus. */
    restPerHour: number;
    sleepPerHour: number;
    /** Extra energy per game hour spent resting or sleeping beside a controlled fire. */
    fireRestPerHour: number;
    shelterMult: number;
    /** Below this energy you can't keep walking: rest or sleep first. */
    minToMove: number;
    /** Legacy setting retained for old configs; hunger/thirst now slow travel instead of blocking it. */
    tooHungryToMove: number;
    /** Warn when energy drops below this. */
    warnAt: number;
    /** Fast travel costs this much energy and adds this much hunger/thirst (a long road). */
    travelCost: number;
    travelHunger: number;
    /** Combat penalty when exhausted (below warnAt). */
    tiredPenalty: number;
    /** Resting (or meditating) and sleeping heal extra HP per hour, on top of health.regenPerHour. */
    restHealPerHour: number;
    sleepHealPerHour: number;
  };
  /** Fitness, 0 to 100 (fitness.ts). At `base` it changes nothing; above that everything comes back faster. */
  fitness: {
    /** Where everybody starts, and as low as it ever goes. */
    base: number;
    /** Gained per point of energy spent getting about, and as far as that alone takes you. */
    perEnergy: number;
    activeMost: number;
    /** Fades this much per game hour once this many have gone by without exertion... */
    fadePerHour: number;
    fadeAfterHours: number;
    /** ...counting no more than this many after their last command, and nothing while logged out. */
    fadeIdleHours: number;
    /** At 100: how much faster energy and HP come back, and how much more energy a meal gives. */
    energyBonus: number;
    healBonus: number;
    foodBonus: number;
  };
  /** Working out (exercise.ts). */
  exercise: {
    /** Fitness from a set at `fitness.base`; less the fitter you are. */
    gain: number;
    /** Real ms a set takes. */
    setMs: number;
    /** What each set in a row is worth. After the last, muscles need a rest. */
    sets: number[];
    /** Game hours to get over one set. */
    recoverHours: number;
    /** More for proper equipment, and for each other player working out here (at most two). */
    gearBonus: number;
    companyBonus: number;
  };
  meditation: {
    energyPerHour: number;
    /** Share more for each point of Meditation. */
    perPower: number;
    /** More people than this about is too many (or this many, somewhere known for its quiet). */
    company: number;
    quietCompany: number;
    /** Game minutes a loud noise hangs in the air. */
    noiseMinutes: number;
    /** Game minutes of it that count as practice, and that leave you focused if you get up fully recovered. */
    practiceMinutes: number;
    focusMinutes: number;
  };
  /** Eating well (diet.ts): never worse for you, only better. Per stack of 'eating well'. */
  diet: { energyBonus: number; healBonus: number; fitnessBonus: number };
  hunting: {
    /** Tracking: d20 + wits modifier must reach this to find game when none is in sight. */
    trackDc: number;
    /** Attack bonus for a stalked first shot, and the prey can't bolt from it. */
    stalkBonus: number;
    /** Chance (0-1) a skittish animal bolts after surviving an ordinary (unstalked) hit. */
    preyBoltChance: number;
    energyCost: number;
    /** Carcass meat is only good while the carcass is fresh; hide and bone keep. */
    meatOnlyWhenFresh: boolean;
  };
  fishing: {
    /** d20 + wits modifier (+5 with a fishing line) must reach this. */
    dc: number;
    /** Game minutes between casts in the same area. */
    cooldownMinutes: number;
    energyCost: number;
    /** Real seconds: a cast waits before a bite; interactions have generous response windows. */
    biteSeconds: number; hookSeconds: number; fightSeconds: number; actionSeconds: number;
    /** Real seconds between quiet-water checks and maximum time to leave an unbitten cast out. */
    retrySeconds: number; waitSeconds: number;
  };
  cooking: {
    /** Game hours a campfire burns. */
    campfireHours: number;
  };
  /** Buffs and debuffs (the statuses themselves are in statuses.ts). */
  fire: {
    /** Game hours a lit torch burns before it gutters out (to a stick of charcoal). */
    torchHours: number;
    /** Out in rain, snow or a storm, fires and torches burn down this many times faster. */
    rainBurnMult: number;
    /** Game hours a fire through the whole area burns, by fierceness (index 1-3). */
    areaHours: number[];
    /** Burn damage per game hour to anyone in a burning area, by fierceness. Players never die of it (it stops at 1 HP). */
    damagePerHour: number[];
    /** Each game hour, the chance a fierce fire (2+) jumps to a neighbouring area. */
    spreadChancePerHour: number;
    /** How many times one fire can jump to its neighbours. */
    maxSpreads: number;
    /** Each game hour, the chance a loose flammable thing on the ground burns up. */
    itemBurnChancePerHour: number;
    /** A burnt-out area can't burn again (and looks scorched) for this many game days. */
    burntDays: number;
    /** Game hours one piece of fuel adds to a campfire, per point of fuel. */
    fuelHours: number;
    /** Fires in buildings (ruins.ts). */
    building: {
      /** Chance an hour that an open fire on a floor catches the room, with somebody there and without. */
      sparkPerHour: number;
      sparkUnwatchedPerHour: number;
      /** Chance a dropped torch, a thing set alight, or something big set alight does. */
      torchSpark: number;
      burnSpark: number;
      bigBurnSpark: number;
      /** Chance a try at beating out a small fire works, with no water. */
      beatOutChance: number;
      /** How readily it catches, by what it's built of (multiplies the chances above). */
      tinder: Record<"wood" | "masonry" | "concrete" | "metal", number>;
      /** Chance a quarter hour that it grows a step, and that it gets into each next room (a third of that going down). */
      growChance: Record<"wood" | "masonry" | "concrete" | "metal", number>;
      spreadChance: number;
      /** Game days a burned-out room stays that way. */
      guttedDays: number;
      /** Share of its rooms that must be gutted before it can fall, and the chance it then does. */
      fallShare: number;
      fallChance: Record<"wood" | "masonry" | "concrete" | "metal", number>;
      /** Share of full health lost by a player inside when it falls (never the last point). */
      fallHurt: number;
      /** At most this share of an area's buildings can ever be lost. */
      maxLostShare: number;
      arsonDeed: number;
    };
  };
  building: {
    /** How much bashing a barricade takes (each bash: 1d6 + strength bonus, +2 with a hammer or pry bar). */
    barricadeHp: number;
    /** A base's door: a sturdier barricade (see bases.ts). */
    doorHp: number;
    /** A snare gets one chance per this many game hours. */
    snareHours: number;
    /** Chance per try that a snare catches something, when there's game about. */
    snareChance: number;
    /** Animals small enough for a snare. */
    snarePrey: string[];
    /** What you get back when you take a structure down. */
    salvage: Record<string, string[]>;
  };
  bargaining: {
    /** Real minutes a trade request waits to be opened. */
    requestMinutes: number;
    /** Real seconds a held-out gift waits to be accepted. */
    giftSeconds: number;
  };
  writing: {
    /** Longest message, in characters. */
    maxLength: number;
    /** Graffiti and carvings kept per area; the oldest graffiti is painted over first. */
    perArea: number;
    /** Real days before graffiti fades away on its own (carvings don't). 0 = never. */
    graffitiDays: number;
  };
  party: {
    maxSize: number;
    /** Real hours an invite stays open. */
    inviteHours: number;
    /** Offer to start next to a party member when logging in. */
    joinOnLogin: boolean;
  };
  follow: {
    /** Most people (and animals) that can follow one player. */
    maxFollowers: number;
  };
  statusRules: {
    /** Eating a meal that leaves hunger at or below this makes you well fed. */
    wellFedBelow: number;
    /** Trip: d20 + agility vs this + the target's agility (+3 for something big). */
    tripDc: number;
    /** Game minutes between pep talks from the same person. */
    encourageCooldownMinutes: number;
  };
  explore: {
    /** Game minutes before the same player can search the same area again. */
    searchCooldownMinutes: number;
    /** d20 needed (plus wits modifier) to find something. */
    findDc: number;
    /** Energy cost of a search (doubled for a careful one). */
    energyCost: number;
    /** Real seconds a careful search takes. */
    carefulSeconds: number;
  };
  health: {
    /** HP regained per game hour while up and about and not starving: slow, so rest, bandages and medicine count. */
    regenPerHour: number;
    /** The same for everybody else in the world. */
    npcRegenPerHour: number;
    /** Base HP and HP per point of endurance above 10. */
    baseHp: number;
    hpPerEnd: number;
    /** Share of max HP that reaching a new level gives back. */
    levelUpHeal: number;
  };
  combat: {
    /** Real ms between a player's attacks. */
    attackCooldownMs: number;
    /** Changing weapons in a fight (switching.ts), in real ms for someone unskilled. */
    switching: {
      stowMs: Record<Handling, number>;
      drawMs: Record<Handling, number>;
      /** Extra to dig it out of a backpack or other slow gear. */
      digMs: number;
      /** From a holster, sheath or belt, drawing takes this share of the time. */
      quickGearMult: number;
      /** Share of the time each point of the weapon's skill takes off, and the least it can come down to. */
      cutPerSkill: number;
      bestShare: number;
    };
    /** Defense = base + agility modifier + armor bulk penalty. */
    baseDefense: number;
    /** Attack roll bonus per ally who also hit the same target recently. */
    assistBonus: number;
    /** Max total assist bonus. */
    assistCap: number;
    /** Game ms that an ally's hit counts toward assist. */
    assistWindowMs: number;
    /** Unarmed damage. */
    unarmed: string;
    /** Taking careful aim first (aiming.ts). */
    aim: {
      /** Real ms to steady, unskilled, by how the weapon handles, and the least share practice brings it down to. */
      ms: Record<Handling, number>;
      bestShare: number;
      /** Real ms it can be held once steady. */
      holdMs: number;
      /** To hit when steady, and against somebody who hasn't noticed; less for striking sooner. */
      hit: number;
      unaware: number;
      /** Steady, a hit this good on the d20 is a critical one: usually, and against the unaware. */
      crit: number;
      critUnaware: number;
      /** How much of the target's cover still counts. */
      cover: number;
      /** Chance a skittish animal that can see it coming runs. */
      spook: number;
    };
    /** Getting hold of somebody (grappling.ts): d20 + strength or agility against these. */
    grapple: {
      dc: number;
      escape: number;
      /** Added for coming from behind, for already having hold, and against for anything heavy. */
      surprise: number;
      held: number;
      big: number;
      /** Squeezes to put somebody out: one, and one more for every so many HP, up to a most. A hold from behind starts with some done. */
      hpEach: number;
      most: number;
      surpriseSqueeze: number;
    };
    /** Trying to knock somebody out: the chance a landed blow does it outright, whatever HP they have left (tougher people: less). */
    knockOut: { base: number; hurt: number; unaware: number; aimed: number; crit: number; perSkill: number; toughHp: number };
    /** Heaviest weapon worth throwing, for the client's list. */
    throwMaxWeight: number;
    /** Flee succeeds on d20 + agi mod >= this. */
    fleeDc: number;
    /** Base chance (d20 roll at least this) for an aggressive NPC to start a fight on a tick. */
    npcAggroRoll: number;
    /** Real ms an NPC waits between its own attacks (ticks and counterattacks alike). */
    npcAttackCooldownMs: number;
    /** Per attack style: accuracy bonus, armor ignored, and chances of special effects. */
    styles: Record<string, { accuracy: number; armorPen: number; bleedChance: number; stunChance: number }>;
    /** Tactics (tactics.ts): defense from cover against ranged attacks (outdoors behind something solid, and indoors). */
    coverDefense: number;
    indoorCoverDefense: number;
    /** Accuracy penalty for the off-hand strike when dual-wielding. */
    offhandPenalty: number;
    /** Heaviest weapon (weight) that works in the off hand. */
    offhandMaxWeight: number;
    /** Game minutes after the last blow before two combatants are back to "close" by default. */
    rangeStaleMinutes: number;
    /** Slashing hits on someone with no armor do this much extra. */
    slashVsUnarmored: number;
    /** Bleeding: maximum game minutes before clotting and HP lost per game minute. It never takes anyone below 1 HP. */
    bleedMinutes: number;
    bleedPerMinute: number;
    clotCheckMinutes: number;
    clotBaseChance: number;
    clotHealthBonus: number;
    clotFedBonus: number;
    clotHydratedBonus: number;
    clotWellFedBonus: number;
    compressionMinutes: number;
    /** Stun: real seconds a stunned fighter can't attack (doubled on a critical blunt hit: knockdown). */
    stunSeconds: number;
    /** Defender reactions against melee: parry needs a weapon; block needs hard armor. */
    parryChance: number;
    blockChance: number;
    blockReduction: number;
    /** Stance trade-offs: attack and defense modifiers. */
    stances: Record<"defensive" | "normal" | "aggressive", { attack: number; defense: number; parry: number }>;
  };
  knockout: {
    /** Game minutes an NPC stays unconscious after being subdued. */
    npcMinutes: number;
    /** Chance that a player's killing blow only knocks a person out, by what kind of blow it was. */
    insteadOfDeath: { blunt: number; other: number; shot: number };
    /** Chance, at each check of a bad wound, that a person with almost nothing left passes out. */
    bleedsOut: number;
    /** Game minutes a downed player stays down before getting up on their own. */
    playerMinutes: number;
    /** HP a downed player gets back when they get up alone. */
    playerWakeHp: number;
    /** Fraction of max HP restored when an ally revives you, or drags you somewhere safe. */
    reviveFraction: number;
    /** A player down with nobody there to help is found and carried to the nearest safe place (rescue.ts). */
    rescue: {
      /** Game minutes alone before somebody comes along. */
      aloneMinutes: number;
      /** The same, while anyone in their party is online and might get there first. */
      partyMinutes: number;
      /** Fraction of max HP they wake up with. */
      hpFraction: number;
      /** Hunger and thirst are brought down to this, if they're worse. */
      needsAtMost: number;
      /** XP for dragging somebody to safety. */
      dragXp: number;
    };
    /** NPCs never attack downed players. Set false for a harsher game. */
    npcsSpareDowned: boolean;
    /** Each tick, chance (0-1) that a hostile NPC with nobody awake to fight wanders off while a player lies downed here. */
    hostilesLeaveChance: number;
  };
  death: {
    /** Players who drop below -maxHp (PvP only) respawn at home. Inventory is kept by default. */
    playerDropsInventory: boolean;
  };
  decay: {
    /** Corpse stages in game hours. */
    corpseFreshHours: number;
    corpseRottingHours: number;
    corpseBonesHours: number;
    /** Items dropped on the ground vanish after this many game hours (0 = never). */
    litterHours: number;
  };
  xp: {
    /** XP for a kill = target max HP * this. */
    perHp: number;
    /** Every group member present gets full XP, times (1 + this * others present). */
    groupBonusPerMember: number;
    /** XP from level 1 to 2, and how much further each level after that is than the one before. */
    perLevel: number;
    stepGrowth: number;
    /** What an enemy's threat, 1 to 5, does to what they're worth. */
    byThreat: number[];
  };
  pvp: {
    /** Game minutes you stay flagged hostile after attacking a player. */
    hostileMinutes: number;
    /** Game minutes after the last blow that two players still count as fighting (no fast travel, and the fight bar stays up). */
    fightMinutes: number;
  };
  trade: {
    /** Maximum units in one cart quantity edit. */
    quantityLimit: number;
    /** Traders sell at value * markup and buy at value * buyback. */
    markup: number;
    buyback: number;
    /** Units of each ware a trader likes to keep; prices rise as stock falls below it. */
    stockTarget: number;
    /** Every trader keeps stockTarget of everything they could sell, every day. For tests that are about something else. */
    evenStock: boolean;
    /** Price change per unit of stock away from the target (0.1 = 10%). Clamped to scarcityRange. */
    scarcityPerUnit: number;
    scarcityRange: [number, number];
    /** Units restocked per game hour, per ware, toward the target. */
    restockPerHour: number;
    /** Best mood (100) takes this fraction off prices; worst adds it. */
    moodDiscount: number;
    /**
     * What a trader usually has to spend, in value units (a dollar is 0.2): the base, plus a share of the dearest
     * thing they sell, varying by person, times `fence` for fences. It takes refillHours to go from nothing to that.
     */
    purse: { base: number; perDearest: number; varies: number; fence: number; refillHours: number };
  };
  money: {
    /**
     * Currencies each region (zone) accepts, local favourite first, with how far it is trusted there
     * (1 = full value, 0.6 = worth 40% less). "" is the default for zones not listed.
     * Currencies themselves (what they're made of, base worth, volatility) are in currencies.ts.
     */
    accepted: Record<string, Record<string, number>>;
    /** Day-to-day wobble in what a currency is worth: up to this fraction, times its volatility. */
    dailyDrift: number;
    /** Traders keep this fraction when changing one currency for another. */
    exchangeSpread: number;
    /** What a new character starts with, by currency. */
    start: Record<string, number>;
    /** Fraction of carried money dropped when a player is knocked out (0 = keep it all). Players are downed, not killed. */
    loseWhenDowned: number;
  };
  work: {
    /** A shift (shifts.ts): usual pay in value units, plus this per level for the first `levelMost`. */
    wage: number;
    wagePerLevel: number;
    levelMost: number;
    /** Things to do in one shift, the real ms each takes, and the energy the whole shift does. */
    tasks: number;
    taskMs: number;
    energy: number;
    /** Game hours before the same place wants you again, before you're up to a shift anywhere, and before an unfinished one lapses. */
    cooldownHours: number;
    restHours: number;
    lapseHours: number;
    xp: number;
    /** d20 + ability + skill against `dc`: `fitDc` easier for the sensible way, harder for the daft one. `greatBy` over is work to be proud of. */
    dc: number;
    fitDc: number;
    greatBy: number;
    toolRoll: number;
    /** Each person on the shift with you, up to `mateMost`: on the roll, and as a share of the wage. */
    mateRoll: number;
    mateWage: number;
    mateMost: number;
    /** The share of the wage paid when nothing went right. An ordinary shift pays the usual, a fine one that much over. */
    poorest: number;
    /** Added to the wage for each whole shift done there before, up to `regularMost`. */
    regular: number;
    regularMost: number;
    /** A tip in value units (twice that for something done very well), and how much better they are at busy times. */
    tip: number;
    busyTips: number;
    /** What a good shift does for you with whoever ran it, and with their side. */
    regard: number;
    standing: number;
  };
  npcs: {
    /** Give NPCs random looks and sometimes names (tables in variety.ts). */
    variety: boolean;
  };
  /** Real time that getting somewhere takes, shown on the bar over the command line (trips.ts). */
  trips: {
    /** One step out of doors, on foot. Going between rooms indoors, or through a door, is at once. */
    stepMs: number;
    /** The quickest a step gets, however fast the ride. */
    leastMs: number;
    /** A ferry or boat crossing that isn't a long one. */
    crossingMs: number;
    /** A road between places: this much, plus roadHourMs times the square root of its hours, up to mostMs. */
    roadMs: number;
    roadHourMs: number;
    mostMs: number;
    /** 'travel' and 'visit', on foot. */
    journeyMs: number;
    /** Recovery stops on journeys that exceed available energy, in real milliseconds. */
    longTravel: { leastMs: number; perEnergyMs: number; mostMs: number; arrivalEnergy: number };
    /**
     * Places come upon along the way (journeys.ts): how long a trip has to be (real ms) before anything turns up, how
     * long before robbers might, the time between one thing and the next, and the most on one trip.
     * A plain stop can only turn out to have something about it once every `pauseMs`.
     */
    /** Said this long before a fork in the road is reached (forks.ts). */
    forkMs: number;
    sights: { leastMs: number; dangerMs: number; gapMs: number; most: number; pauseMs: number };
    /** Sneaking and rushing take this many times as long. */
    sneak: number;
    rush: number;
    /** And so does dragging somebody. */
    haul: number;
    /**
     * Travelling by itself (auto-travel.ts), in real ms: before setting off, between one thing and the next, and
     * after coming somewhere new. It sits down to rest below `restBelow` energy, or `shelterBelow` with a roof or
     * somewhere safe, until `restTo` (or enough to get there); and pauses if hurt below this share of health.
     */
    auto: { startMs: number; beatMs: number; newMs: number; restBelow: number; shelterBelow: number; restTo: number; hurtBelow: number };
  };
  overland: {
    /** Per game hour on an overland route: energy spent, hunger and thirst gained. */
    energyPerHour: number;
    hungerPerHour: number;
    thirstPerHour: number;
  };
  minds: {
    /** Turn NPC goals and wandering on or off. */
    enabled: boolean;
    /** Real ms between an NPC's thoughts (plus up to 50% jitter). Only while players are in the area. */
    thinkEveryMs: number;
    /** Game minutes an NPC stays in an area before it may move on. */
    minStayMinutes: number;
    /** How far (areas) a roaming NPC strays from home before it heads back. */
    maxTrail: number;
    /** Drive rates per game hour. */
    hungerPerHour: number;
    boredomPerHour: number;
    fearDecayPerHour: number;
    moodRecoverPerHour: number;
    /** Mood shifts from things that happen to it. */
    moodHurt: number;
    moodGift: number;
    moodEat: number;
    moodChat: number;
    moodAllyDied: number;
    /** Fear added per hit taken, scaled down by bravery. */
    fearPerHit: number;
    /** Chance per think of an ambient line when idle. */
    idleChatter: number;
    /** Real-time spacing for spontaneous narration; actual pickups, combat and movement still report. */
    ambientCooldownMs: number;
    ambientRoomCooldownMs: number;
    ambientRepeatMs: number;
    /** Minimum room spacing after this much real time without player input. */
    ambientIdleTiers: { afterMs: number; cooldownMs: number }[];
    /** Hours a spawner keeps counting an NPC that wandered off (so it isn't replaced at once). */
    awayForgetHours: number;
    /** Commitment: a new goal must beat the current one by this much to switch. */
    stickiness: number;
  };
  carry: {
    /** Comfortable load = base + str * perStr + worn gear (weight units). */
    base: number;
    perStr: number;
    /** Added duration per full capacity carried above the comfortable load. */
    movePenalty: number;
    attackPenalty: number;
    /** Cap the excess ratio used for penalties; carrying itself stays unrestricted. */
    maxExcess: number;
  };
  travel: {
    /** Real minutes between fast travels. */
    cooldownMinutes: number;
    /** Fast travel is refused while anything is fighting you. */
    blockedInCombat: boolean;
  };
  wildlife: {
    /** Logistic growth rate per game day (fraction of current population). */
    growthPerDay: number;
    /** Animals that wander in per game day even when an area is hunted out. */
    migrationPerDay: number;
    /** A tamed animal that isn't fed for this many game hours goes wild again (0 = never). */
    tameKeepsHours: number;
  };
  /** What weather leaves behind (ground.ts). Hours are real hours, like the weather. */
  ground: {
    snowCmPerMm: number;
    /** Snow lost per hour for each degree above freezing, and for each millimetre of rain on it. */
    meltCmPerDegreeHour: number;
    rainMeltCmPerMm: number;
    /** Lying snow packs down, faster the deeper it is. */
    settlePerHour: number;
    /** From here on, walking in it is hard work. */
    deepSnowCm: number;
    puddleMm: number;
    puddleMaxMm: number;
    puddleHalfLifeHours: number;
    /** How fast water drains away, and how much has to be running to flood. */
    streamHalfLifeHours: number;
    streamFloodMm: number;
    riverHalfLifeHours: number;
    riverFloodMm: number;
    /** Share of a flood at which the water is noticeably high. */
    high: number;
    trendHours: number;
    /** Energy to get across a flooded way that's the only way back. */
    fordEnergy: number;
  };
  weather: {
    coldBelowC: number;
    hotAboveC: number;
    /** Need-rate multipliers outdoors in bad conditions. */
    coldHungerMult: number;
    hotThirstMult: number;
    stormRangedPenalty: number;
    coldEnergyPerHour: number;
    rainEnergyPerHour: number;
    coldDamagePerHour: number;
    coldGraceMinutes: number;
  };
  /** The game master: an LLM that handles what the rules don't (docs/DESIGN.md section 12). */
  /** How places read as the light, the weather and people change them (scenes.ts). */
  scenes: {
    /** Walking through, the share of places that get a line about the light or weather there. */
    passingChance: number;
    /** Game hours before the same line is read again somewhere else. */
    repeatHours: number;
    /** Game days that what people did shows, in the dry. Somewhere safe it's cleaned up after safeDays. */
    bloodDays: number;
    bloodDaysIndoors: number;
    casingDays: number;
    brokenDays: number;
    nameDays: number;
    safeDays: number;
    /** Deaths before it reads as a battle. */
    battleDeaths: number;
    /** Game days between asking the game master for a line about the same place, and how long one lasts. */
    askDays: number;
    aftermathDays: number;
  };
  gm: {
    /** Off = always the offline fallback. Also off when no API key is set. */
    enabled: boolean;
    model: string;
    /** Hard monthly spend cap in USD, counted from the API's reported token usage. */
    monthlyUsd: number;
    /** USD per million tokens (check current pricing if the model changes). */
    prices: { input: number; output: number; cacheRead: number; cacheWrite: number };
    /** The share of monthlyUsd that scenes nobody asked for (world moments, aftermaths) may be asked within. */
    quietShare: number;
    /** Personal follow-ups: chance per batch of completed actions, and real-time spacing. */
    activityChance: number;
    activityMinActions: number;
    activityCooldownMinutes: number;
    /** Thinking effort: low keeps replies quick and cheap. */
    effort: "low" | "medium" | "high";
    maxTokens: number;
    timeoutMs: number;
    /** Real seconds between one player's GM calls, and calls per player per real day. */
    cooldownSeconds: number;
    perPlayerDaily: number;
    /** Caps on what one answer may do. */
    maxEffects: number;
    maxDamage: number;
    maxCreates: number;
    /** Longest the GM may knock someone out or tie them up for, in game minutes (0 = engine default). */
    maxConditionMinutes: number;
    /** The only templates the GM may conjure: plain junk, never weapons, money or medicine. */
    createTemplates: string[];
    /** Who the GM may bring in, how many per answer, and how many GM arrivals an area holds at once. */
    spawnTemplates: string[];
    maxSpawns: number;
    maxSpawnedHere: number;
    /** Places or rooms the GM may add to the world per answer (0 = never). Caps per place type still apply. */
    maxBuilds: number;
    /** Consequences waiting per area. */
    maxPending: number;
    /** Changes to one place the GM keeps at a time, and the longest one lasts (game days). */
    maxPlaceChanges: number;
    maxChangeDays: number;
    /** Strength of a way blocked with whatever was to hand (a built barricade is building.barricadeHp). */
    blockHp: number;
    /** Work that takes several goes: how many per place, the most steps, and what each go costs. */
    maxEfforts: number;
    maxEffort: number;
    effortEnergy: number;
    /** Game minutes before the same person can put in another go. */
    effortRestMinutes: number;
    /** Game hours before the same person's improvising counts toward a shared effort again. */
    aidHours: number;
    /** Statuses the GM may put on the actor or an NPC. */
    statuses: string[];
    /** Statuses the GM may end early, for a roll or something used up. */
    relieves: string[];
    /** Ordinary commands the GM may carry out for the actor, and how many per answer. */
    commands: string[];
    maxCommands: number;
    /** The roll it takes to get past a barred way, and past a guard. */
    passDc: number;
    passGuardDc: number;
    /** The roll that counts as really persuading someone, and dollars that do as well. */
    persuadeDc: number;
    bribe: number;
    /** Dollars' worth an NPC hands over: to a friend, to anyone they've nothing against, and on top when persuaded. Game hours between gifts. */
    giveFriend: number;
    giveStranger: number;
    givePersuaded: number;
    giveHours: number;
    /** Game hours someone called off leaves the actor alone. */
    truceHours: number;
    /** Most hp mended, most energy, hunger or thirst moved, how bad a need this can make, and game hours between easings. */
    maxHeal: number;
    maxVitals: number;
    worstNeed: number;
    easeHours: number;
    /** Things with a use the GM may put up, by how many things must be used up on the spot (or it takes an effort), and how many a place holds. */
    structures: Record<string, number>;
    maxStructures: number;
    findEnergy: number;
    noiseMinutes: number;
    maxStanding: number;
    standingHours: number;
    /** World moments: when someone arrives somewhere empty this many game hours, this chance of a GM scene. */
    beatEmptyHours: number;
    beatChance: number;
  };
}

export const DEFAULT_CONFIG: GameConfig = {
  progression: { skillCap: 200, skillXpStep: 10, earlyLevels: 30, levelsPerPower: 3, lateLevelsPerPower: 10, lateGrowth: 1.03, practiceCooldownSeconds: 30, successXp: 3, failureXp: 1, practiceHalvesAt: 25, characterXpPerSkillLevel: 3, statCap: 60 },
  stealth: { durationMinutes: 5, retrySeconds: 15, detectionSeconds: 30, hideEnergy: 2, sneakEnergy: 2, rushEnergy: 6, surpriseBonus: 3, surpriseDice: 1, shotLoud: 8, shotOpen: 5 },
  conditions: {
    dark: { sight: -5, search: -4, track: -4, shot: -3 },
    // Night, but somebody has a light going. Sound carries at night either way.
    lamplight: { sight: -2, search: -1, shot: -1 },
    quiet: { sound: 2 },
    twilight: { sight: -2, fish: 2 },
    bright: { search: 1 },
    brightMoving: { sight: 1 },
    fog: { sight: -4, search: -2, shot: -3 },
    poorVisibility: { sight: -3, search: -1, shot: -2 },
    denseFog: { sight: -2, search: -1, shot: -2 },
    ice: { shot: -1, track: -1 },
    drizzle: { sound: -1, fish: 1 },
    rain: { sight: -1, sound: -3, search: -2, track: -3, shot: -1, fish: 2 },
    // A storm's effect on shooting is weather.stormRangedPenalty.
    storm: { sight: -2, sound: -6, search: -3, track: -5, fish: -3 },
    snow: { sight: -3, sound: -1, search: -2, track: -1, shot: -1 },
    wind: { sound: -2, shot: -1 },
    lying: { search: -2, track: 5 },
    lyingMoving: { sight: 1, sound: 2 },
    deep: { search: -4, track: 6 },
    deepMoving: { sight: 2, sound: 1 },
    mud: { track: 3 },
    roofRain: { sound: -2 },
    ownLight: { sight: 5 },
    // Shut in with no light at all.
    pitch: { sight: -8, search: -6, track: -4, shot: -6 },
    // Moonlight, or what little gets in through a window.
    dim: { sight: -2, search: -1, shot: -1 },
  },
  light: {
    moon: 0.28, stars: 0.02, twilight: 0.5, clear: 0.15, dim: 0.08,
    cloud: { cloudy: 0.3, fog: 0.3, drizzle: 0.28, rain: 0.2, snow: 0.3, storm: 0.12 },
    glazing: { open: 1, skylit: 0.8, windows: 0.4, few: 0.15, none: 0 },
  },
  loot: {
    levelCap: 20, searchBonusPerLevel: 0.25, maxSearchBonus: 5,
    pickupGraceSeconds: 120,
    start: { fine: 0.10, superior: 0.02, exceptional: 0, superb: 0, legendary: 0 },
    end: { fine: 0.35, superior: 0.24, exceptional: 0.04, superb: 0.018, legendary: 0.002 },
    byThreat: [0.4, 1, 1.15, 1.35, 1.5], enemyChanceStart: 0.35, enemyChanceEnd: 0.65,
  },
  time: { scale: 4, tickMs: 6000 },
  needs: {
    hungerPerHour: 100 / 72,
    thirstPerHour: 100 / 48,
    urinationThirstBelow: 10,
    urinationDelayMinutes: 20,
    warnAt: 70,
    slowAfterMinutes: 30,
    restrictAfterMinutes: 90,
    criticalAt: 90,
    remindEveryMinutes: 20,
    noticeGapMinutes: 5,
    hungryPenalty: 1,
    playerStarveDamagePerHour: 0,
    npcStarveDamagePerHour: 2,
    npcHungerScale: 0.5,
    pauseWhileOffline: true,
  },
  idle: { afterMinutes: 8, energyPerHour: 30, healPerHour: 5, needsMult: 0.4, needsCap: 60 },
  energy: {
    perMove: 2,
    outdoorExtra: 1,
    drainPerHour: 2,
    restPerHour: 55,
    sleepPerHour: 80,
    fireRestPerHour: 10,
    shelterMult: 1.5,
    minToMove: 5,
    tooHungryToMove: 95,
    warnAt: 25,
    travelCost: 30,
    travelHunger: 15,
    tiredPenalty: 1,
    restHealPerHour: 9,
    sleepHealPerHour: 15,
  },
  fitness: { base: 20, perEnergy: 0.02, activeMost: 60, fadePerHour: 1, fadeAfterHours: 8, fadeIdleHours: 12, energyBonus: 0.5, healBonus: 0.4, foodBonus: 0.25 },
  exercise: { gain: 3, setMs: 8000, sets: [1, 1, 1, 0.5, 0.25], recoverHours: 3, gearBonus: 0.35, companyBonus: 0.25 },
  meditation: { energyPerHour: 130, perPower: 0.03, company: 3, quietCompany: 6, noiseMinutes: 5, practiceMinutes: 10, focusMinutes: 15 },
  diet: { energyBonus: 0.08, healBonus: 0.08, fitnessBonus: 0.1 },
  hunting: { trackDc: 8, stalkBonus: 4, preyBoltChance: 0.5, energyCost: 3, meatOnlyWhenFresh: true },
  fishing: { dc: 10, cooldownMinutes: 4, energyCost: 2, biteSeconds: 8, hookSeconds: 25, fightSeconds: 90, actionSeconds: 0.7, retrySeconds: 12, waitSeconds: 300 },
  cooking: { campfireHours: 6 },
  fire: {
    torchHours: 2, rainBurnMult: 3, areaHours: [0, 1, 2, 3], damagePerHour: [0, 20, 40, 60],
    spreadChancePerHour: 0.3, maxSpreads: 2, itemBurnChancePerHour: 0.6, burntDays: 7, fuelHours: 1,
    building: {
      sparkPerHour: 0.02, sparkUnwatchedPerHour: 0.06, torchSpark: 0.15, burnSpark: 0.06, bigBurnSpark: 0.15, beatOutChance: 0.5,
      tinder: { wood: 1.5, masonry: 1, metal: 0.6, concrete: 0.4 },
      growChance: { wood: 0.35, masonry: 0.2, metal: 0.12, concrete: 0.1 },
      spreadChance: 0.12, guttedDays: 30, fallShare: 0.6, fallChance: { wood: 0.8, masonry: 0.5, metal: 0.2, concrete: 0.1 },
      fallHurt: 0.35, maxLostShare: 0.25, arsonDeed: -12,
    },
  },
  building: {
    barricadeHp: 30, doorHp: 60, snareHours: 3, snareChance: 0.5, snarePrey: ["rabbit", "feral_chicken", "rat", "squirrel", "pigeon", "duck"],
    salvage: { camp_smoker: ["metal_plate", "wire"], drying_rack: ["tarp", "wire"], pickling_vat: ["glass_jar", "plank"], barricade: ["plank"], lean_to: ["tarp"], snare: ["wire"], workbench: ["plank", "plank"], crate: ["plank"], door: ["plank"], cache: ["plank"], planter: ["plank"], rain_barrel: ["plank", "tarp"], tarp_catchment: ["tarp"], lockbox: ["metal_plate", "padlock"], pitched_tent: ["tent"], fish_basket: ["fish_trap"] },
  },
  bargaining: { requestMinutes: 5, giftSeconds: 120 },
  writing: { maxLength: 200, perArea: 8, graffitiDays: 30 },
  party: { maxSize: 6, inviteHours: 24, joinOnLogin: true },
  follow: { maxFollowers: 8 },
  statusRules: { wellFedBelow: 20, tripDc: 11, encourageCooldownMinutes: 30 },
  explore: { searchCooldownMinutes: 120, findDc: 9, energyCost: 3, carefulSeconds: 20 },
  health: { regenPerHour: 3, npcRegenPerHour: 6, baseHp: 20, hpPerEnd: 2, levelUpHeal: 0.25 },
  combat: {
    attackCooldownMs: 1500,
    switching: {
      stowMs: { light: 300, onehand: 400, heavy: 700, sidearm: 400, longgun: 700, bow: 600 },
      drawMs: { light: 500, onehand: 700, heavy: 1200, sidearm: 800, longgun: 1500, bow: 1600 },
      digMs: 1200,
      quickGearMult: 0.6,
      cutPerSkill: 0.04,
      bestShare: 0.3,
    },
    baseDefense: 10,
    assistBonus: 2,
    assistCap: 6,
    assistWindowMs: 60_000 * 4,
    unarmed: "1d3",
    aim: {
      ms: { light: 1500, onehand: 1700, heavy: 2200, sidearm: 2000, longgun: 2600, bow: 2600 },
      bestShare: 0.5, holdMs: 30_000, hit: 4, unaware: 6, crit: 18, critUnaware: 16, cover: 0.5, spook: 0.25,
    },
    grapple: { dc: 9, escape: 12, surprise: 6, held: 2, big: 5, hpEach: 10, most: 6, surpriseSqueeze: 2 },
    knockOut: { base: 0.05, hurt: 0.4, unaware: 0.45, aimed: 0.15, crit: 0.3, perSkill: 0.01, toughHp: 30 },
    throwMaxWeight: 3,
    fleeDc: 8,
    npcAggroRoll: 12,
    npcAttackCooldownMs: 5000,
    styles: {
      stab: { accuracy: 0, armorPen: 1, bleedChance: 0.15, stunChance: 0 },
      slash: { accuracy: 1, armorPen: 0, bleedChance: 0.35, stunChance: 0 },
      bash: { accuracy: 0, armorPen: 0, bleedChance: 0, stunChance: 0.25 },
      shoot: { accuracy: 0, armorPen: 1, bleedChance: 0.25, stunChance: 0 },
      throw: { accuracy: -1, armorPen: 0, bleedChance: 0.1, stunChance: 0.1 },
      unarmed: { accuracy: 1, armorPen: 0, bleedChance: 0, stunChance: 0.1 },
    },
    coverDefense: 4,
    indoorCoverDefense: 3,
    offhandPenalty: 3,
    offhandMaxWeight: 1.5,
    rangeStaleMinutes: 15,
    slashVsUnarmored: 1,
    bleedMinutes: 60,
    bleedPerMinute: 0.5,
    clotCheckMinutes: 5,
    clotBaseChance: 0.05,
    clotHealthBonus: 0.15,
    clotFedBonus: 0.1,
    clotHydratedBonus: 0.1,
    clotWellFedBonus: 0.1,
    compressionMinutes: 2,
    stunSeconds: 6,
    parryChance: 0.12,
    blockChance: 0.2,
    blockReduction: 2,
    stances: {
      defensive: { attack: -2, defense: 2, parry: 0.1 },
      normal: { attack: 0, defense: 0, parry: 0 },
      aggressive: { attack: 2, defense: -2, parry: -0.05 },
    },
  },
  knockout: {
    npcMinutes: 120,
    insteadOfDeath: { blunt: 0.35, other: 0.1, shot: 0.06 },
    bleedsOut: 0.5,
    playerMinutes: 10,
    playerWakeHp: 5,
    reviveFraction: 0.5,
    rescue: { aloneMinutes: 1, partyMinutes: 6, hpFraction: 0.3, needsAtMost: 60, dragXp: 10 },
    npcsSpareDowned: true,
    hostilesLeaveChance: 0.25,
  },
  death: { playerDropsInventory: false },
  decay: { corpseFreshHours: 24, corpseRottingHours: 72, corpseBonesHours: 24 * 7, litterHours: 0 },
  xp: { perHp: 2, groupBonusPerMember: 0.1, perLevel: 100, stepGrowth: 50, byThreat: [1, 1, 1.15, 1.4, 1.7] },
  pvp: { hostileMinutes: 30, fightMinutes: 4 },
  trade: { quantityLimit: 1000, markup: 1.5, buyback: 0.5, stockTarget: 4, evenStock: false, scarcityPerUnit: 0.1, scarcityRange: [0.7, 1.6], restockPerHour: 0.25, moodDiscount: 0.1,
    purse: { base: 30, perDearest: 0.4, varies: 0.25, fence: 1.5, refillHours: 24 } },
  money: {
    accepted: {
      "": { usd: 1, scrap: 1 },
      oldtown: { usd: 1, scrap: 1 },
      riverside: { usd: 0.9, scrap: 1, ammo: 1 },
      interstate: { usd: 1.1, ammo: 1.2, scrap: 0.9 },
      marsh: { scrap: 1.1, usd: 0.6 },
    },
    dailyDrift: 0.05,
    exchangeSpread: 0.1,
    start: { usd: 60, scrap: 5 },
    loseWhenDowned: 0,
  },
  work: {
    wage: 7, wagePerLevel: 0.5, levelMost: 10, tasks: 5, taskMs: 2500, energy: 15, cooldownHours: 4, restHours: 1, lapseHours: 6, xp: 5,
    dc: 12, fitDc: 4, greatBy: 4, toolRoll: 2, mateRoll: 2, mateWage: 0.1, mateMost: 2,
    poorest: 0.5, regular: 0.05, regularMost: 10, tip: 0.5, busyTips: 1.5, regard: 4, standing: 1,
  },
  npcs: { variety: true },
  trips: { stepMs: 800, leastMs: 300, crossingMs: 2000, roadMs: 15_000, roadHourMs: 15_000, mostMs: 120_000, journeyMs: 60_000, sneak: 1.5, rush: 0.6, haul: 2,
    longTravel: { leastMs: 30_000, perEnergyMs: 2000, mostMs: 600_000, arrivalEnergy: 8 },
    forkMs: 15_000,
    sights: { leastMs: 28_000, dangerMs: 45_000, gapMs: 60_000, most: 4, pauseMs: 180_000 },
    auto: { startMs: 300, beatMs: 1200, newMs: 3000, restBelow: 15, shelterBelow: 35, restTo: 60, hurtBelow: 0.4 } },
  overland: { energyPerHour: 8, hungerPerHour: 4, thirstPerHour: 5 },
  minds: {
    enabled: true, thinkEveryMs: 15_000, minStayMinutes: 20, maxTrail: 3,
    hungerPerHour: 3, boredomPerHour: 8, fearDecayPerHour: 60, moodRecoverPerHour: 8,
    moodHurt: -15, moodGift: 20, moodEat: 10, moodChat: 4, moodAllyDied: -20,
    fearPerHit: 25, idleChatter: 0.15, awayForgetHours: 12, stickiness: 0.15,
    ambientCooldownMs: 45_000, ambientRoomCooldownMs: 5_000, ambientRepeatMs: 120_000,
    ambientIdleTiers: [
      { afterMs: 120_000, cooldownMs: 30_000 },
      { afterMs: 300_000, cooldownMs: 90_000 },
      { afterMs: 600_000, cooldownMs: 180_000 },
    ],
  },
  carry: { base: 60, perStr: 3, movePenalty: 1, attackPenalty: 0.5, maxExcess: 2 },
  travel: { cooldownMinutes: 30, blockedInCombat: true },
  wildlife: { growthPerDay: 0.35, migrationPerDay: 0.25, tameKeepsHours: 0 },
  ground: {
    snowCmPerMm: 1, meltCmPerDegreeHour: 0.12, rainMeltCmPerMm: 0.3, settlePerHour: 0.004, deepSnowCm: 15,
    puddleMm: 1.5, puddleMaxMm: 12, puddleHalfLifeHours: 4,
    streamHalfLifeHours: 8, streamFloodMm: 34, riverHalfLifeHours: 40, riverFloodMm: 110,
    high: 0.65, trendHours: 6, fordEnergy: 12,
  },
  weather: { coldBelowC: 3, hotAboveC: 32, coldHungerMult: 1.25, hotThirstMult: 1.5, stormRangedPenalty: 2, coldEnergyPerHour: 3, rainEnergyPerHour: 2, coldDamagePerHour: 2, coldGraceMinutes: 30 },
  scenes: {
    passingChance: 0.6, repeatHours: 8, bloodDays: 4, bloodDaysIndoors: 10, casingDays: 5, brokenDays: 7, nameDays: 21, safeDays: 0.5,
    battleDeaths: 3, askDays: 3, aftermathDays: 21,
  },
  localOpportunities: { enabled: true, chance: 0.3, checkHours: 6, lifetimeHours: 24, renewHours: 72 },
  gm: {
    enabled: true,
    model: "claude-haiku-5-5",
    monthlyUsd: 5,
    quietShare: 0.6,
    activityChance: 0.12,
    activityMinActions: 5,
    activityCooldownMinutes: 15,
    prices: { input: 0.10, output: 0.50, cacheRead: 0.01, cacheWrite: 0.125 },
    effort: "low",
    maxTokens: 2000,
    timeoutMs: 20_000,
    cooldownSeconds: 8,
    perPlayerDaily: 100,
    maxEffects: 8,
    maxDamage: 8,
    maxCreates: 2,
    maxConditionMinutes: 60,
    createTemplates: ["rag", "rope", "glass_shard", "paper", "bone", "feather", "firewood", "wire", "plank", "murky_water", "wild_greens", "charcoal"],
    spawnTemplates: ["raider", "scavenger", "survivor", "feral_dog", "rat_swarm", "rabbit", "feral_chicken"],
    maxSpawns: 2,
    maxSpawnedHere: 4,
    maxBuilds: 1,
    maxPending: 3,
    maxPlaceChanges: 5,
    maxChangeDays: 60,
    blockHp: 15,
    maxEfforts: 3,
    maxEffort: 8,
    effortEnergy: 8,
    effortRestMinutes: 20,
    aidHours: 2,
    statuses: ["off_balance", "knocked_down", "sick", "smoke", "burned", "soothed", "heartened", "encouraged", "lucky", "unlucky"],
    relieves: ["off_balance", "knocked_down", "poisoned", "sick", "smoke", "burned", "stiff", "jitters", "drowsy", "tipsy", "dry_mouth", "exposed"],
    commands: ("take get drop put wield wear remove modify attach wrap combine improve name eat drink use open close light douse burn search find chop tie untie free bandage compress revive cook brew craft build repair sharpen clean "
      + "reinforce break set disarm fish hunt skin drag throw read pull push turn pry unlock hide attack aim grapple subdue shoot reload threaten calm persuade distract steal rest wake").split(" "),
    maxCommands: 3,
    passDc: 13,
    passGuardDc: 18,
    persuadeDc: 13,
    bribe: 5,
    giveFriend: 20,
    giveStranger: 5,
    givePersuaded: 10,
    giveHours: 12,
    truceHours: 6,
    maxHeal: 3,
    maxVitals: 15,
    worstNeed: 90,
    easeHours: 3,
    structures: { lean_to: 2, snare: 1, caltrops: 1, noise_trap: 1, rain_barrel: 2, planter: 2, crate: 2, workbench: 3 },
    maxStructures: 6,
    findEnergy: 5,
    noiseMinutes: 4,
    maxStanding: 4,
    standingHours: 12,
    beatEmptyHours: 12,
    beatChance: 0.25,
  },
};

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export function withConfig(overrides: DeepPartial<GameConfig> = {}): GameConfig {
  const out = structuredClone(DEFAULT_CONFIG) as unknown as Record<string, Record<string, unknown>>;
  for (const [section, values] of Object.entries(overrides)) {
    if (values && typeof values === "object") Object.assign(out[section] ?? (out[section] = {}), values);
  }
  if (overrides.loot?.start) out.loot!.start = { ...DEFAULT_CONFIG.loot.start, ...overrides.loot.start };
  if (overrides.loot?.end) out.loot!.end = { ...DEFAULT_CONFIG.loot.end, ...overrides.loot.end };
  return out as unknown as GameConfig;
}

export const HOUR = 3_600_000;
export const MINUTE = 60_000;
