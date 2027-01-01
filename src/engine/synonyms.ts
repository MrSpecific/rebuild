import type { AttackStyle } from "./types";
// The synonyms dictionary: plain data, safe to edit. It maps the many ways
// players phrase things onto the engine's canonical commands and names.
//
// - PHRASES are checked first, longest first: multi-word openings like
//   "pick up" or "knock out". The phrase is replaced by the canonical command.
// - VERBS map a single first word to a canonical command.
// - NOUNS map words players use for things onto words the game knows
//   ("mutt" → "dog"), used when matching targets.
// - FILLER words are ignored when matching targets ("the", "my", "that"...).

export const PHRASES: Record<string, string> = {
  "apply compression": "compress",
  "apply pressure": "compress",
  "hold pressure": "compress",
  "pick up": "take",
  "set fire to": "burn",
  "set fire": "burn",
  "set alight": "burn",
  "burn down": "burn area",
  "put out": "douse",
  "turn on": "light",
  "switch on": "light",
  "turn off": "douse",
  "switch off": "douse",
  "stamp out": "douse",
  "tend bar": "work bar",
  "tend the bar": "work bar",
  "serve drinks": "work bar",
  "mix drinks": "work bar",
  "bartend": "work bar",
  "farm work": "work farm",
  "work the fields": "work farm",
  "kitchen work": "work kitchen",
  "dock work": "work docks",
  "workshop work": "work workshop",
  "clinic work": "work clinic",
  "mind a stall": "work stall",
  "mind the stall": "work stall",
  "stable work": "work stable",
  "timber work": "work timber",
  "help at the school": "work school",
  "stand a watch": "work watch",
  "stand watch": "work watch",
  "odd jobs": "work odd jobs",
  "clock off": "work done",
  "what time is it": "time",
  "check the time": "time",
  "check time": "time",
  "tell the time": "time",
  "knock off": "work done",
  "check the card": "work card",
  "warm up": "warm",
  "feed fire": "stoke fire",
  "feed the fire": "stoke fire",
  "tend fire": "stoke fire",
  "tend the fire": "stoke fire",
  "add wood to fire": "stoke fire",
  "add wood to the fire": "stoke fire",
  "warm hands": "warm",
  "make sign": "sign",
  "make a sign": "sign",
  "put up sign": "sign",
  "put up a sign": "sign",
  "take down": "takedown",
  "pull down": "takedown",
  "get back up": "stand",
  "trip up": "trip",
  "stop sneaking": "unsneak",
  "start sneaking": "sneak",
  "stop hiding": "unhide",
  "pep talk": "encourage",
  "go out": "leave",
  "go outside": "leave",
  "step out": "leave",
  "head out": "leave",
  "go inside": "enter",
  "go in": "enter",
  "step inside": "enter",
  "go back": "back",
  "head back": "back",
  "climb up": "climb up",
  "climb down": "descend",
  "grab hold of": "take",
  "put on": "wear",
  "take off": "remove",
  "look at": "look",
  "look around": "look",
  "check out": "look",
  "take aim": "aim",
  "take careful aim": "aim",
  "line up": "aim",
  "break free": "struggle",
  "get free": "struggle",
  "grab hold": "grapple",
  "get hold of": "grapple",
  "put in a chokehold": "grapple",
  "knock out": "subdue",
  "knock down": "subdue",
  "tie up": "tie",
  "set free": "free",
  "let go": "free",
  "get up": "stand",
  "stand up": "stand",
  "wake up": "wake",
  "lie down": "sleep",
  "go to sleep": "sleep",
  "take a nap": "sleep",
  "sit down": "rest",
  "take a rest": "rest",
  "have a rest": "rest",
  "run away": "flee",
  "patch up": "bandage",
  "chop up": "butcher",
  "cut up": "butcher",
  "light a fire": "build fire",
  "start a fire": "build fire",
  "make a fire": "build fire",
  "make camp": "build fire",
  "abandon base": "base abandon",
  "focus on": "focus",
  "abandon mission": "abandon",
  "abandon quest": "abandon",
  "leave base": "base abandon",
  "go home": "goto home",
  "go fishing": "fish",
  "go hunting": "hunt",
  "share map": "sharemap",
  "share my map": "sharemap",
  "show map to": "sharemap",
  "show my map to": "sharemap",
  "look for": "search",
  "search for": "search",
  "talk to": "talk",
  "speak to": "talk",
  "speak with": "talk",
  "talk with": "talk",
  "trade with": "list",
  "check inventory": "inventory",
  "what am i carrying": "inventory",
  "where am i": "look",
  "who am i": "inspect self",
  "what am i like": "inspect self",
  "describe me": "inspect self",
  "describe myself": "inspect self",
  "calm down": "calm",
  "talk down": "calm",
  "shake down": "extort",
  "check over": "diagnose",
  "log out": "logout",
  "sign out": "logout",
};

/** Verbs that attack in a particular style. Each is its own command, so the style survives. */
export const STYLE_VERBS: Record<string, AttackStyle> = {
  stab: "stab", jab: "stab", skewer: "stab", impale: "stab", spear: "stab", pierce: "stab",
  slash: "slash", slice: "slash", cut: "slash", hack: "slash",
  bash: "bash", club: "bash", smash: "bash", whack: "bash", bludgeon: "bash", clobber: "bash", pummel: "bash",
  shoot: "shoot", fire: "shoot", snipe: "shoot",
  punch: "unarmed", kick: "unarmed", headbutt: "unarmed", elbow: "unarmed", slap: "unarmed",
};

export const VERBS: Record<string, string> = {
  barricade: "build barricade", campfire: "light fire", home: "goto home",
  // Fighting
  strike: "attack", fight: "attack", swing: "attack",
  pin: "grapple", wriggle: "struggle",
  murder: "attack", slay: "attack", assault: "attack", beat: "attack",
  restrain: "tie", truss: "tie", rope: "tie", release: "free", unbind: "free",
  heal: "bandage", patch: "bandage", treat: "bandage", resuscitate: "revive", rouse: "wake", assist: "aid", star: "focus", unstar: "unfocus",
  run: "flee", escape: "flee", retreat: "flee",
  // Items
  swipe: "steal", filch: "steal", pilfer: "steal", nick: "steal", shoplift: "steal", pinch: "steal",
  grab: "take", collect: "take", gather: "take", acquire: "take", snag: "take", pocket: "take",
  discard: "drop", ditch: "drop",
  store: "put", place: "put", stow: "put",
  hand: "give", offer: "give",
  don: "wear", wield: "wield", brandish: "wield", ready: "wield", draw: "wield",
  unequip: "remove", doff: "remove", sheathe: "remove", holster: "remove",
  consume: "eat", devour: "eat", munch: "eat", chew: "eat", swallow: "eat",
  sip: "drink", gulp: "drink", quaff: "drink", chug: "drink",
  inv: "inventory", items: "inventory", pack: "inventory", bag: "inventory",
  // Looking
  inspect: "look", examine: "look", x: "look", check: "look", view: "look", study: "look", peek: "look", glance: "look",
  status: "score", health: "score", me: "emote", whoami: "inspect self", vitals: "score", stats: "score",
  // Talking
  speak: "say", tell: "tell", chat: "say", ask: "talk", greet: "talk", hail: "talk",
  scream: "shout", holler: "shout", call: "shout",
  murmur: "whisper", mutter: "whisper",
  message: "mail", letter: "mail",
  // Survival
  nap: "sleep", snooze: "sleep", relax: "rest", sit: "rest",
  scrounge: "search", rummage: "search", salvage: "search", scavenge: "search",
  stalk: "hunt", track: "tracks", trap: "hunt",
  skin: "skin", flay: "skin", pelt: "skin", harvest: "butcher", dress: "butcher", gut: "butcher",
  cook: "cook", roast: "cook", grill: "cook", fry: "cook", bake: "cook", smoke: "cook", boil: "cook",
  fish: "fish", angle: "fish", cast: "fish",
  craft: "craft", make: "craft", build: "craft", assemble: "craft", fashion: "craft", forge: "craft", construct: "craft",
  tame: "tame", befriend: "tame", domesticate: "tame", feed: "tame",
  // Moving
  walk: "go", head: "go", travel: "travel", journey: "travel",
  // Trading
  purchase: "buy", shop: "list", wares: "list", browse: "list", barter: "list", trade: "list", pawn: "sell", vend: "sell",
  // Groups
  join: "accept", team: "group", party: "group", invite: "group invite", unfriend: "friend remove",
};

export const NOUNS: Record<string, string> = {
  mutt: "dog", hound: "dog", cur: "dog", mongrel: "dog", canine: "dog", wolf: "dog",
  // Bandits are a distinct archetype; raiders still accept it as an explicit keyword.
  thug: "raider", ganger: "raider", marauder: "raider",
  bunny: "rabbit", hare: "rabbit",
  stag: "deer", doe: "deer", buck: "deer", fawn: "deer",
  hen: "chicken", rooster: "chicken", chick: "chicken",
  rat: "rats", vermin: "rats", rodents: "rats",
  gun: "pistol", handgun: "pistol", firearm: "pistol", sidearm: "pistol",
  bullets: "ammo", rounds: "ammo", cartridges: "ammo",
  blade: "knife", dagger: "knife", shiv: "knife",
  bar: "crowbar", prybar: "crowbar",
  tin: "can",
  water: "water", h2o: "water",
  body: "corpse", remains: "corpse", carcass: "carcass",
  bandages: "bandage", gauze: "bandage",
  pelt: "hide", skin: "hide", leather: "hide",
  wood: "firewood", sticks: "firewood", logs: "firewood",
  merchant: "trader", vendor: "trader", shopkeeper: "scavenger",
  coins: "scrap", money: "scrap", cash: "scrap",
};

/** Words skipped when matching what a player is pointing at. */
export const FILLER = new Set(["the", "a", "an", "my", "some", "that", "this", "those", "these", "his", "her", "their", "its", "your", "at", "with"]);

// The authored dictionary is fixed. Build this lazily, rather than sorting it for every
// action link in an inventory/status update (or adding work to Worker startup).
let longestPhrases: string[] | undefined;

/** Rewrite the opening of a line using PHRASES and VERBS. Unknown openings are left alone. */
export function canonicalize(line: string, known: (verb: string) => boolean): string {
  const lower = line.toLowerCase();
  const phrases = longestPhrases ??= Object.keys(PHRASES).sort((a, b) => b.length - a.length);
  for (const p of phrases) {
    if (lower === p || lower.startsWith(p + " ")) return PHRASES[p] + line.slice(p.length);
  }
  const sp = line.indexOf(" ");
  const verb = (sp < 0 ? line : line.slice(0, sp)).toLowerCase();
  if (known(verb)) return line;
  const to = VERBS[verb];
  return to ? to + (sp < 0 ? "" : line.slice(sp)) : line;
}

/** Normalize the words of a target ("that mangy mutt" → "mangy dog"). */
export function normalizeTarget(q: string): string {
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w))
    .map((w) => NOUNS[w] ?? w)
    .join(" ");
}
