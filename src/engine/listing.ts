// Long lists made readable: a trader's wares by kind, and the recipe book by what you can make now.

import { RECIPES, TEMPLATES, type Recipe, type Template } from "./content";
import { capsOf, type Capability } from "./capabilities";
import { t as mk } from "./markup";
import { plainName } from "./item-names";
import type { Entity } from "./types";

// ---------- Kinds of item ----------

/**
 * The kinds that items are sorted into, in the order shown: a trader's wares, and what you carry.
 * The words work after 'list' and 'inventory'. An item's kind comes from what it is and does
 * (see wareKind); a template's attrs.category overrides that.
 */
export const WARE_KINDS = [
  { id: "weapons", icon: "sword", words: ["weapons", "weapon", "guns", "firearms", "arms"] },
  { id: "ammo", icon: "ammo", words: ["ammo", "ammunition", "rounds", "bullets", "arrows"] },
  { id: "armor", icon: "shield", words: ["armor", "armour", "protection"] },
  { id: "clothing", icon: "shirt", words: ["clothing", "clothes", "garments"] },
  { id: "bags", icon: "bag", words: ["bags", "bag", "packs", "containers", "holsters"] },
  { id: "medicine", icon: "med", words: ["medicine", "medicines", "meds", "medical", "drugs"] },
  { id: "food", icon: "food", words: ["food", "foods", "eats", "meals", "groceries"] },
  { id: "drinks", icon: "drop", words: ["drinks", "drink", "beverages", "water"] },
  { id: "alcohol", icon: "bottle", words: ["alcohol", "booze", "liquor", "beer", "spirits"] },
  { id: "tools", icon: "wrench", words: ["tools", "tool"] },
  { id: "lights", icon: "bulb", words: ["lights", "light", "lamps", "lanterns"] },
  { id: "radios", icon: "radio", words: ["radios", "radio"] },
  { id: "outdoors", icon: "tent", words: ["outdoors", "camping", "camp", "fishing", "traps", "seeds", "fuel"] },
  { id: "reading", icon: "note", words: ["reading", "books", "papers", "notes", "maps"] },
  { id: "materials", icon: "gear", words: ["materials", "material", "parts", "scrap", "salvage"] },
  { id: "other", icon: "box", words: ["other", "misc", "supplies", "everything else"] },
] as const;
export type WareKind = (typeof WARE_KINDS)[number]["id"];

/** An item, or the template for one: they say what they are in the same fields. */
type Thing = Pick<Template, "name" | "weapon" | "armor" | "food" | "medicine" | "wearable" | "radio" | "lamp" | "trap" | "container" | "attrs">;

const AMMO = new Set(Object.values(TEMPLATES).flatMap((tpl) => (tpl.weapon?.ammo ? [tpl.weapon.ammo] : [])));
const KIND_IDS = new Set<string>(WARE_KINDS.map((k) => k.id));

/** Things whose best-known use isn't what they're kept for. New items can say it themselves with attrs.category. */
const PLACED: Record<string, WareKind> = {
  rag: "materials", bone: "materials", wire: "materials", nails: "materials", glass_shard: "materials", cooking_fat: "materials",
  duct_tape: "tools", paracord: "tools", rope: "tools", fuel_can: "outdoors", firewood: "outdoors", tarp: "outdoors",
  snare_kit: "outdoors", fish_hook: "outdoors", pdx_seed_packet: "outdoors", lamp_oil: "lights", lamp_wick: "lights",
  coffee_beans: "drinks", ground_coffee: "drinks", instant_coffee: "drinks", black_tea: "drinks", green_tea: "drinks", herbal_tea: "drinks",
  marker: "tools", spray_paint: "tools",
};

/** The kind a word names: 'guns' is weapons. */
export function kindNamed(word: string): (typeof WARE_KINDS)[number] | undefined {
  const w = word.trim().toLowerCase();
  return WARE_KINDS.find((k) => k.id === w || (k.words as readonly string[]).includes(w));
}

const capsFor = (id: string | undefined, thing: Thing) => capsOf({ ...thing, template: id } as Entity);

/** What kind of item this is, for sorting a shop or a pack. */
export function wareKind(id: string | undefined, thing: Thing | undefined = id ? TEMPLATES[id] : undefined): WareKind {
  if (!thing) return "other";
  // Asked for every ware on a stall at a time, so the answer for a plain template is kept.
  if (!id || thing !== TEMPLATES[id]) return sortOut(id, thing);
  let kind = kindOfTemplate.get(thing);
  if (!kind) kindOfTemplate.set(thing, (kind = sortOut(id, thing)));
  return kind;
}
const kindOfTemplate = new WeakMap<Thing, WareKind>();
function sortOut(id: string | undefined, thing: Thing): WareKind {
  const chosen = thing.attrs?.category ?? (id && TEMPLATES[id]?.attrs?.category);
  if (typeof chosen === "string" && KIND_IDS.has(chosen)) return chosen as WareKind;
  if (id && PLACED[id]) return PLACED[id]!;
  if (/\b(corpse|carcass|bones) of\b/.test(plainName(thing))) return "other";
  const caps = capsFor(id, thing);
  const any = (...list: Capability[]) => list.some((c) => caps.has(c));
  if ((id && AMMO.has(id)) || caps.has("ammo")) return "ammo";
  if (thing.medicine || any("medical", "antidote")) return "medicine";
  if (thing.food) return thing.food.alcohol ? "alcohol" : thing.food.drink || !thing.food.nutrition ? "drinks" : "food";
  if (thing.radio) return "radios";
  if (thing.lamp) return "lights";
  if (thing.weapon) return "weapons";
  if (thing.wearable && (thing.wearable.carry || thing.container) || thing.container) return "bags";
  if (thing.armor) return "armor";
  if (thing.wearable) return "clothing";
  if (thing.attrs?.torch || caps.has("light")) return "lights";
  if (any("trap", "bedding", "shelter", "cookware", "seed", "fishing", "bait", "lure", "signal", "deterrent", "purify", "climb")) return "outdoors";
  if (any("repair", "sharpen", "gun_care", "bow_care", "unlock", "dig", "hammer", "pry", "blade", "ignite", "scope", "sight", "charger", "quiet", "lubricant", "power")) return "tools";
  if (thing.attrs?.text !== undefined || /\b(book|note|letter|map|paper|magazine|journal|postcard)\b/.test(plainName(thing))) return "reading";
  if (any("material", "binding", "hide")) return "materials";
  if (any("fuel")) return "outdoors";
  return "other";
}

/**
 * Closer icons than the kind's own, by the words in an item's name or template id: the first match in its kind wins.
 * Going by words means things made up during play get one too. Each icon is a symbol `i-<name>` in public/index.html.
 */
const ICON_WORDS: Partial<Record<WareKind, [icon: string, words: RegExp][]>> = {
  weapons: [
    ["pickaxe", /pickaxe|mattock/], ["machete", /machete|billhook/], ["cleaver", /cleaver/], ["staff", /staff\b/], ["sledge", /sledge ?hammer|\bmaul\b/],
    ["crossbow", /crossbow/], ["slingshot", /slingshot/], ["bow", /\bbow\b/], ["revolver", /revolver/], ["shotgun", /shotgun/], ["rifle", /rifle|carbine/],
    ["spear", /spear|harpoon|pike\b|javelin/], ["axe", /\baxe|hatchet/], ["shovel", /shovel|spade/], ["chain", /chain|flail/],
    ["crowbar", /crowbar|pry ?bar|tire iron|bent bar/], ["hammer", /hammer(?!ed)|mallet|maul/], ["wrench", /wrench/],
    ["club", /club|\bbat\b|stick|\bpipe\b|baton|cudgel/], ["sword", /sword|sab(?:er|re)|katana/], ["knife", /knife|shiv|machete|dagger|razor|billhook|cleaver/],
  ],
  ammo: [["shell", /\b12g|shells?\b|buckshot/], ["arrow", /arrow|\bbolts?\b/], ["shot", /steel shot|\bballs?\b/]],
  armor: [["buckler", /buckler/], ["cuirass", /cuirass|breastplate/], ["helmet", /helmet/], ["pads", /pads|guards|wraps/], ["glove", /mittens|gloves/], ["trousers", /trousers/], ["apron", /apron/], ["jacket", /jacket|leathers|rain shell|\bcoat|gambeson/], ["vest", /vest|carrier/]],
  clothing: [
    ["headset", /headset/], ["balaclava", /balaclava/], ["overalls", /overalls|coveralls/], ["sweater", /sweater|undershirt|jumper/],
    ["mask", /respirator|\bmask/], ["cloak", /cloak|\bcape\b|hood\b|poncho/], ["apron", /apron/], ["beanie", /beanie|watch ?cap/], ["hat", /\bhat\b|\bcap\b/],
    ["scarf", /scarf|neck wrap|bandana/], ["glove", /glove|mitten/], ["boot", /boot|shoe/], ["trousers", /trousers|overalls|jeans|pants/],
    ["jacket", /jacket|parka|coat|smock|liner/],
  ],
  bags: [
    ["boat", /canoe|rowboat|skiff|dinghy|kayak/], ["motorbike", /motorbike|motorcycle/], ["pickup", /pickup|truck/], ["van", /\bvan\b/], ["car", /\bcar\b|station wagon|sedan/],
    ["lunch-bag", /lunch/], ["duffel", /duffel/], ["chest", /lockbox|strongbox|\bchest\b(?! rig)/], ["pack", /daypack/], ["satchel", /shoulder bag|haversack/], ["vest", /vest/],
    ["holster", /holster|sheath/], ["belt", /belt(?! pouch)|bandolier|chest rig|\broll\b/], ["pouch", /pouch/], ["satchel", /satchel|sling bag/],
    ["pack", /backpack|\bpack\b|rucksack|school bag/], ["trap", /snare|trap/], ["basket", /basket|creel/], ["box", /crate|locker|cache|\bbox\b|chest\b/],
  ],
  medicine: [
    ["gauze", /gauze/],
    ["med", /\bkit\b|cold box/], ["bandage", /bandage|dressing/], ["herb", /yarrow|herbs/], ["vial", /draught|tonic|syrup|potion/], ["jar", /salve|balm|honey|ointment/],
    ["pills", /blister pack|tablets?|antacid|aspirin|charcoal|pills?/],
  ],
  food: [
    ["pear", /^orchard pear\b|\bpears\b/], ["ration", /\bration/], ["shaker", /paprika|cumin|\bsalt\b(?! cured)|seasoning|spice mix/], ["skewer", /skewers?\b/],
    ["jar", /\bjar of pickled/], ["cup", /\bcup of .*broth/],
    ["candy", /cand(?:y|ies)|caramel chews|gummies|lemon drops|peanut butter cups/],
    ["snack-bar", /granola bar|energy bar|chocolate bar|oat bar/],
    ["can", /\bcan(?:ned)?\b|\btins?\b/], ["jar", /butter\b|\bjam\b|compote|powdered milk/],
    ["bowl", /stew|soup|chowder|porridge|potage|pilaf|\bhash\b|\bpot\b|\bbowl\b|skillet|noodles|braised|crumble\b/],
    ["biscuit", /cracker|biscuit|cakes?\b|fritter|bread|cookie/], ["fish", /fish|salmon|trout|tuna|sardine/], ["meat", /meat|jerky|steak|venison/], ["egg", /\beggs?\b/], ["dish", /serving of (?!watercress$)/],
    ["nut", /nuts?\b|trail mix|kernels/], ["berries", /berr(?:y|ies)|cherr(?:y|ies)/], ["apple", /apples?\b|plums?\b|\bfig|apricot|peach|mango/],
    ["mushroom", /mushroom/], ["corn", /\bcorn\b/], ["wheat", /grain|barley|\boats?\b|rice|buckwheat|millet|couscous|lentils/], ["cabbage", /cabbage/], ["herb", /greens|watercress|kale|spinach/],
    ["potato", /potato/], ["onion", /onion/], ["tomato", /tomato/], ["squash", /squash|pumpkin/], ["peas", /\bpeas?\b/], ["leek", /leek/], ["beet", /beets?\b|radish|turnip/], ["carrot", /carrot|vegetable/],
  ],
  drinks: [["beans", /coffee beans/], ["teabag", /packet of .*tea/], ["thermos", /thermos|flask/], ["carton", /carton/], ["canteen", /canteen/], ["bottle", /bottled .*tea|bottle of .*tea/], ["cup", /coffee|\btea\b|latte|cold brew/], ["soda", /cola|soda|beer|\bale\b|energy drink|sports drink|protein drink|juice/]],
  alcohol: [["wine", /wine|perry|mead|cognac|brandy/], ["beer", /beer|\bales?\b|lager|pilsner|\bipa\b|stout|porter|cider/]],
  tools: [
    ["saw", /\bsaw\b/], ["screwdriver", /screwdriver/], ["scissors", /scissors|shears/], ["pliers", /pliers/], ["file-tool", /steel file/], ["drill", /drill/], ["alarm", /alarm/],
    ["sundial", /sundial/], ["multitool", /multitool/], ["trowel", /trowel/], ["socket", /socket set/], ["toolbox", /punch set/], ["wrench", /wrench/],
    ["watch", /watch\b/], ["clock", /clock|sundial/],
    ["scope", /\bscope\b/], ["sight", /\bsight\b/], ["cutters", /cutters|pliers|shears/], ["feather", /string silencers/], ["silencer", /silencer/], ["binoculars", /binocular|telescope|spyglass/], ["crowbar", /pry ?bar/], ["tape", /\btape\b/], ["spray", /spray/],
    ["pencil", /marker|pencil|\bpen\b|chalk|crayon/], ["needle", /sewing|mending|marlinspike/], ["whetstone", /whetstone|sharpener|steel file/],
    ["oil", /\boil\b/], ["jar", /\bwax\b|grease/], ["mortar", /apothecary|mortar/], ["vial", /\bstill\b/], ["barrel", /crock|barrel/],
    ["toolbox", /\bkit\b|toolbox|hand.cranked drill/], ["battery", /batter(?:y|ies)/], ["solar", /solar/], ["lighter", /lighter/], ["match", /match(?:es)?\b/], ["wrench", /multitool/],
  ],
  lights: [["flashlight", /flashlight|headlamp/], ["lantern", /lantern|\blamp$|jar lamp/], ["oil", /\boil\b/], ["torch", /torch/]],
  outdoors: [
    ["float", /cork float/], ["kettle", /kettle/], ["stove", /stove/], ["blanket", /blanket|coverlet/], ["seeds", /seeds$|^potato seeds/],
    ["worm", /worm|grub/], ["fly", /(?:dry|streamer) fly/], ["lure", /spinner/], ["spear", /fish spear/], ["egg", /salmon eggs/], ["fish", /cut bait/], ["hook", /fish(?:ing)? hook/], ["rod", /\brod\b|\bpole\b|handline|fishing line/], ["trap", /trap|snare|caltrop/], ["bedroll", /sleep|blanket|coverlet|bedroll/],
    ["cloth", /tarp/], ["pan", /skillet|\bpan\b/], ["pot", /\bpot\b|kettle|mess tin/], ["log", /firewood|\blogs?\b/], ["fuel", /fuel|jerry can|diesel|gasoline|lighter fluid/],
    ["flare", /flare/], ["bomb", /firecracker|smoke|grenade/], ["spray", /spray/], ["whistle", /\bcall\b|whistle/], ["grapple", /grappl/], ["pills", /tablets?/],
  ],
  reading: [["map", /\bmap\b|\bchart\b/], ["letter", /letter|postcard|envelope/], ["book", /book|journal|magazine|manual|diary/]],
  materials: [
    ["filter", /filter/], ["log", /timber log/], ["shafts", /shafts/], ["arrowhead", /arrowhead/], ["stone", /\bstone\b/], ["brick", /\bbrick/], ["sack", /\bsack of/], ["shaker", /\bsalt\b/],
    ["bottle", /vinegar/], ["padlock", /padlock/], ["paint", /\bpaint\b/], ["dye", /\bdye\b/], ["buckle", /buckle/], ["toggle", /toggle|\bbuttons?\b/], ["battery", /battery/], ["loop-belt", /fan belt/],
    ["tyre", /tyre|\btire\b/], ["chain", /\bchain\b/], ["footprint", /print\b|plaster/], ["float", /\bfloat\b/],
    ["feather", /feather/], ["bone", /\bbones?\b/], ["hide", /\bhide\b|\bpelt|leather/], ["nail", /nails|fasteners|screws|rivets/], ["plank", /plank|board|lumber/],
    ["sign", /\bsign\b/], ["shard", /shard/], ["plate", /\bplates?\b/], ["spool", /thread|\bspool/], ["cloth", /\brag\b|fabric|cloth|rubber sheet|canvas|felt/],
    ["coil", /\bwire\b|coils?\b/], ["chip", /\bled\b|circuit|\bchips?\b/], ["bulb", /vacuum tube/], ["plug", /spark plug/], ["bundle", /bundle/], ["vial", /essence|hydrosol/],
    ["jar", /\bjars?\b|honey|\bfat\b|culture/], ["herb", /lemon balm|licorice|peppermint|dawnleaf|duskroot|silvermoss/], ["wheat", /barley|malt|split peas|grain/],
  ],
  other: [
    ["fist", /foregrip/], ["bipod", /bipod/], ["flashlight", /flashlight/],["soap", /soap/], ["towel", /towel/], ["razor", /razor/], ["keepsake", /keepsake|locket/], ["rack", /drying rack/], ["smoker", /smoker/], ["barrel", /\bvat\b/], ["tarp-drop", /catchment/],
    ["guitar", /guitar|banjo|mandolin/], ["fiddle", /fiddle|violin/], ["drum", /drum|tambourine/], ["accordion", /concertina|accordion/], ["harmonica", /harmonica/], ["flute", /whistle|flute/],
    ["pencil", /pencil|chalk/], ["laptop", /laptop|computer/], ["drive", /data stick|\bdrive\b/], ["reel", /film reel/], ["record", /vinyl|\brecord\b/],
    ["barrel", /barrel|\bkeg\b/], ["leaf", /planter/], ["bowl", /\bbowl\b/], ["log", /\blog\b/], ["plank", /barricade/], ["door", /\bdoor\b/], ["sign", /\bsign\b/],
    ["bench", /bench|table/], ["flame", /campfire/], ["tent", /lean ?to|shelter/], ["note", /orders|paper/],
  ],
};

/** The icon that stands for an item: its kind's, or a closer one where a glance should tell them apart. */
export function wareIcon(id: string | undefined, thing: Thing | undefined = id ? TEMPLATES[id] : undefined): string {
  const kind = wareKind(id, thing);
  const base = WARE_KINDS.find((k) => k.id === kind)!.icon;
  if (!thing) return base;
  if (thing.attrs?.plasticBottle) return "bottle";
  const caps = capsFor(id, thing);
  const has = (c: Capability) => caps.has(c);
  if (/\b(corpse|carcass|bones) of\b/.test(plainName(thing))) return "skull";
  if (kind !== "ammo" && has("currency")) return "coin";
  const said = `${id ? `${id.replaceAll("_", " ")} ` : ""}${plainName(thing).replaceAll("-", " ")}`.toLowerCase();
  const close = ICON_WORDS[kind]?.find(([, words]) => words.test(said));
  if (close) return close[0];
  // Nothing in the name to go on, so go by what it does.
  if (kind === "weapons") {
    if (thing.weapon?.ammo) return thing.weapon.ammo.startsWith("ammo_") ? "gun" : "bow";
    return has("blade") || thing.weapon?.styles?.some((x) => x === "slash" || x === "stab") ? "knife" : "club";
  }
  if (kind === "tools") return has("binding") ? "rope" : has("write") ? "pencil" : has("unlock") && !has("blade") && !has("pry") ? "key" : has("dig") ? "shovel" : has("ignite") ? "flame" : has("power") || has("charger") ? "plug" : has("scope") ? "binoculars" : has("hammer") ? "hammer" : base;
  if (kind === "outdoors") return has("fishing") ? "rod" : has("bedding") ? "bedroll" : has("cookware") ? "pot" : has("trap") ? "trap" : has("signal") ? "flare" : has("fuel") ? "flame" : has("seed") || id === "pdx_seed_packet" ? "leaf" : has("climb") ? "grapple" : has("purify") ? "drop" : base;
  if (kind === "materials") return has("binding") ? "rope" : base;
  if (kind === "lights") return thing.attrs?.torch || thing.lamp?.flame ? "flame" : base;
  if (kind === "other") return has("wheels") ? "bike" : has("music") ? "music" : base;
  return base;
}

// ---------- Wares ----------

export interface Ware { id: string; name: string; price: string; left: number }

/** Up to this many wares are simply listed; more are summed up by kind. */
const SHORT_LIST = 15;

/**
 * The body of 'list [what]': everything for a small stall, a summary by kind for a big one,
 * or just the wares of a kind ('list weapons') or matching a word ('list knife').
 */
export function wareList(wares: Ware[], asked: string): { body: string; miss?: string } {
  const q = asked.trim().toLowerCase();
  if (q === "all" || (!q && wares.length <= SHORT_LIST)) return { body: wareRows(wares) };
  if (q) {
    const kind = kindNamed(q);
    const hits = kind ? wares.filter((w) => wareKind(w.id) === kind.id)
      : wares.filter((w) => w.name.toLowerCase().includes(q) || (TEMPLATES[w.id]?.keywords ?? []).some((k) => k === q));
    if (hits.length) return { body: wareRows(hits) };
  }
  const width = Math.max(...WARE_KINDS.map((k) => k.id.length));
  const rows = WARE_KINDS.flatMap((k) => {
    const of = wares.filter((w) => wareKind(w.id) === k.id && w.left > 0);
    if (!of.length) return [];
    const names = of.slice(0, 3).map((w) => w.name.replace(/^(a|an|the|some) /, ""));
    return [`  ${mk("cmd", `list ${k.id}`)}${" ".repeat(width - k.id.length)}  ${names.join(", ")}${of.length > 3 ? ` and ${of.length - 3} more` : ""}`];
  });
  return { body: rows.join("\n") || "  Nothing left today.", miss: q || undefined };
}

function wareRows(wares: Ware[]): string {
  const name = Math.max(...wares.map((w) => w.name.length)), price = Math.max(...wares.map((w) => w.price.length));
  return wares.map((w) => `  ${w.name.padEnd(name)}  ${w.price.padEnd(price)}  ${w.left > 0 ? `x${w.left}` : "sold out"}`).join("\n");
}

// ---------- Recipes ----------

/** What to type for a recipe: its keyword, or its full name when two share a keyword (the spears). */
export function recipeWord(r: Recipe): string {
  const word = r.keywords[0]!;
  if (RECIPES.filter((x) => x.keywords[0] === word).length < 2) return word;
  return (TEMPLATES[r.makes]?.name ?? word).replace(/^(a|an|the|some) /, "");
}

/** The recipe book: what you can make right now, what's one thing short, and the rest by name. */
export function recipeBook(missing: (r: Recipe) => string[], all: boolean, only: (r: Recipe) => boolean = () => true): string {
  const rows = (list: Recipe[], text: (r: Recipe) => string) => {
    const width = Math.max(...list.map((r) => recipeWord(r).length));
    return list.map((r) => `  ${mk("cmd", `craft ${recipeWord(r)}`)}${" ".repeat(width - recipeWord(r).length)}  ${text(r)}`);
  };
  if (all) return [mk("head", "Everything you know how to make"), ...rows(RECIPES.filter(only), (r) => r.desc)].join("\n");
  const ready: Recipe[] = [], close: { r: Recipe; needs: string }[] = [], rest: Recipe[] = [];
  for (const r of RECIPES.filter(only)) {
    const m = missing(r);
    if (!m.length) ready.push(r);
    else if (m.length === 1 && r.uses.length + (r.tools?.length ?? 0) > 1) close.push({ r, needs: m[0]! });
    else rest.push(r);
  }
  const lines: string[] = [];
  if (ready.length) lines.push(mk("head", "You can make now"), ...rows(ready, (r) => r.desc));
  if (close.length) lines.push(mk("head", "One thing short"), ...rows(close.map((c) => c.r), (r) => `needs ${close.find((c) => c.r === r)!.needs}`));
  if (rest.length) lines.push(mk("head", ready.length || close.length ? "You also know" : "You know how to make"), `  ${rest.map(recipeWord).join(", ")}`);
  if (only(RECIPES.find((r) => !r.place)!)) lines.push(`Meals: ${mk("cmd", "cook recipes")}. Remedies: ${mk("cmd", "recipes medicine")}. Brewing: ${mk("cmd", "brew recipes")}. Distillation: ${mk("cmd", "distill recipes")}.`);
  return lines.join("\n");
}
