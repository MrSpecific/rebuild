import type { Template } from "./content";
import type { RadioBand } from "./types";

function radio(name: string, keywords: string[], desc: string, band: RadioBand, channels: number, watts: number, range: number, weight: number, value: number): Template {
  return {
    kind: "item", name, keywords, desc,
    item: { weight, value },
    radio: { band, channels, channel: 1, maxPowerW: watts, powerW: watts, rangePerWattKm: range, on: false, charge: 100 },
    attrs: { tags: ["radio"] },
  };
}

/** Radio powers/ranges are gameplay values, not specifications for real products. */
export const FIELD_GEAR: Record<string, Template> = {
  washing_soap: {
    kind: "item", name: "soap portions", keywords: ["soap", "washing soap"],
    desc: "Small cuts of plain soap. Washing or bathing automatically uses one portion for a thorough clean.", item: { weight: 0.02, value: 2, qty: 1 }, attrs: { tags: ["hygiene"] },
  },
  bath_towel: {
    kind: "item", name: "a cotton bath towel", keywords: ["towel", "bath towel"],
    desc: "A patched, absorbent towel. 'dry off' after bathing or swimming. Reusable.", item: { weight: 0.3, value: 8 }, attrs: { tags: ["hygiene"] },
  },
  grooming_shears: {
    kind: "item", name: "a pair of grooming scissors", keywords: ["grooming scissors", "scissors", "hair scissors"],
    desc: "Small scissors with rounded tips. 'cut hair' or 'cut hair cropped'.", item: { weight: 0.08, value: 12 }, attrs: { tags: ["blade:1", "hygiene"] },
  },
  grooming_razor: {
    kind: "item", name: "a manual grooming razor", keywords: ["razor", "grooming razor"],
    desc: "A guarded hand razor. 'shave head' gives a close shave; hair gradually grows back.", item: { weight: 0.07, value: 14 }, attrs: { tags: ["hygiene"] },
  },
  zippo_lighter: {
    kind: "item", name: "a brass Zippo lighter", keywords: ["zippo", "brass lighter", "refillable lighter", "lighter"],
    desc: "A battered brass windproof lighter with a hinged lid and a replaceable wick. Refill it with lighter fluid: 'refill zippo'.",
    item: { weight: 0.15, value: 22 }, attrs: { tags: ["ignite:3"], refillWith: "lighter_fluid" }, durability: 80,
  },
  lighter_fluid: {
    kind: "item", name: "lighter fluid", keywords: ["lighter fluid", "fluid", "refill fuel"],
    desc: "A small sealed refill for a wick lighter.", item: { weight: 0.15, value: 5, qty: 1 }, attrs: { tags: ["fuel:1", "flammable"] },
  },
  paracord: {
    kind: "item", name: "a coil of paracord", keywords: ["paracord", "cord", "cordage"],
    desc: "Braided nylon cord with fine inner strands. Lash shelters, bind things, or turn it into fishing tackle.",
    item: { weight: 0.3, value: 9 }, attrs: { tags: ["binding:3", "material"] },
  },
  fish_hook: {
    kind: "item", name: "fishing hooks", keywords: ["hook", "hooks", "fish hook", "fish hooks"],
    desc: "Small barbed hooks, useful with a length of line. Craft a hook from wire with a blade, then 'craft fishing tackle'.",
    item: { weight: 0.01, value: 2, qty: 1 }, attrs: { tags: ["material"] },
  },
  radio_battery: {
    kind: "item", name: "radio battery packs", keywords: ["radio battery", "battery", "batteries", "battery pack"],
    desc: "Salvaged battery packs with adapter leads. 'radio battery' replaces the selected set's battery.",
    item: { weight: 0.25, value: 12, qty: 1 }, attrs: { tags: ["power"] },
  },
  radio_headset: {
    kind: "item", name: "a wired radio headset", keywords: ["headset", "radio headset", "earpiece"],
    desc: "A single earpiece and a small microphone with adapter leads. Wear it to hear incoming radio calls privately without breaking your sneak. Speaking into it can still give you away.",
    item: { weight: 0.15, value: 25 }, wearable: { slot: "ears", carry: 0 }, attrs: { radioHeadset: true },
  },
  frs_radio: radio("a yellow FRS walkie-talkie", ["frs", "walkie", "walkie-talkie", "radio"], "A simple short-range handheld. Shares personal channels with GMRS sets. Select it with 'radio frs'.", "personal", 22, 0.5, 3, 0.25, 25),
  gmrs_radio: radio("a rugged GMRS handheld radio", ["gmrs", "handheld", "radio"], "A sturdier personal-channel set with a stronger transmitter. Extra power costs battery charge.", "personal", 22, 5, 3, 0.45, 60),
  ham_handheld: radio("a VHF ham handheld radio", ["ham handheld", "vhf", "ham", "radio"], "An amateur VHF set with stored channel presets. High ground helps; hills and buildings obstruct signals.", "amateur_vhf", 16, 5, 4, 0.5, 85),
  ham_field_radio: radio("a portable HF ham field radio", ["ham field", "hf", "field radio", "ham", "radio"], "A portable amateur HF set and wire antenna. Stronger, heavier, and hungry for batteries. Uses its own channel presets.", "amateur_hf", 16, 20, 8, 3, 180),
  cb_radio: radio("a portable CB radio", ["cb", "citizens band", "radio"], "A scarred citizens-band set with a telescoping antenna. Its channels are separate from the handheld personal radios.", "cb", 40, 4, 3, 1.5, 50),
  weather_radio: radio("a pocket weather radio", ["weather radio", "weather receiver", "receiver", "radio"], "A receive-only weather set. 'radio listen' gives the local weather bulletin while it is switched on.", "weather", 7, 0, 0, 0.3, 30),
};

export const FIELD_STOCK = ["lighter", ...Object.keys(FIELD_GEAR)];
export const HYGIENE_STOCK = ["washing_soap", "bath_towel", "grooming_shears", "grooming_razor"];
