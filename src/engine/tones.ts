/**
 * What a reply does, marked beside it before it's picked: a lie, a kindness, a threat. Plain questions
 * and small talk have no mark. The mark says what the player would be doing, never how it will go down.
 *
 * Replies made by the engine are marked where they're made, or by what they mean (toneOf). A written
 * character's are marked by what they do (toneOfOption): handing a job in is a help, losing trust is
 * harsh. Where that isn't the whole truth, ENDING_TONES and LINES say so.
 */
import type { DialogOption } from "./dialog";

export type Tone = "lie" | "harsh" | "threat" | "kind" | "help" | "pay" | "betray";

/** Read out in place of the icon, and shown when it's pointed at. */
export const TONES: Record<Tone, string> = {
  lie: "a lie",
  harsh: "harsh",
  threat: "a threat",
  kind: "kind",
  help: "helps them",
  pay: "costs you",
  betray: "behind somebody's back",
};

/** Ways to finish a job that are something other than a help, as "quest:ending". */
export const ENDING_TONES: Record<string, Tone> = {
  // Not what you found out.
  "fac_blank_cards:lie": "lie", "fac_pritchards_winter:brother": "lie", "ms_still_signed_in:coffee": "lie", "ms_one_tin:kept": "lie",
  "ms_five_toes:fox": "lie", "ms_do_not_disturb:secret": "lie", "ms_moths_light:kind": "lie", "ms_tell_somebody:quiet": "lie",
  "ms_the_spring_slipped:quiet": "lie",
  // Giving somebody away.
  "fac_blank_cards:": "betray", "fac_whose_bowl:": "betray", "fac_letter_home:office": "betray", "fac_receipts:warn": "betray",
  "ms_knocking:captain": "betray", "ms_the_list_in_the_boot:registrar": "betray", "ms_beds_and_pay:names": "betray",
  "del_tell_them:names": "betray", "del_walk_the_line:toll": "betray",
  // What one person asked you for, taken to another.
  "fac_cold_box:ship": "betray", "fac_cold_box:kitchen": "betray", "fac_night_shift_flour:kitchen": "betray", "del_bad_joint:works": "betray",
  "del_glass:drips": "betray", "del_clean_linen:filters": "betray", "del_warm_beds:desk": "betray", "del_first_gear:brackets": "betray", "del_cold_box:motor": "betray",
  // Or else.
  "ms_beds_and_pay:terms": "threat",
};

/** Written replies whose words are the whole of it. */
export const LINES: Record<string, Tone> = {
  "Give me the plate, and I won't say your name.": "threat",
  "People are afraid of you.": "harsh",
  "You rob people.": "harsh",
  "Some of your people say ugly things.": "harsh",
  "You're a foreign army on American soil.": "harsh",
  "Not my fight.": "harsh",
  "You could have told her.": "harsh",
  "You could have asked again.": "harsh",
  "That must have been hard.": "kind",
  "You fed a lot of people with it.": "kind",
  "I'd have done the same.": "kind",
  "I didn't tell her about you.": "kind",
  "I won't say it was you.": "kind",
  "I won't tell him.": "kind",
  "I'd like to help you find him.": "help",
  "I could go and look for Jonah.": "help",
  "I'll see she gets it.": "help",
};

const SORRY = /^(?:i'm |i am )?(?:so |very )?sorry\b/i;
const OFFERS = /^i could (?:take|tell|carry|get word|say hi|look)\b/i;

/** A written character's reply. */
export function toneOfOption(o: DialogOption): Tone | undefined {
  if (o.tone) return o.tone;
  const said = LINES[o.text];
  if (said) return said;
  let sum = 0;
  for (const fx of o.do ?? []) {
    if ("turn_in" in fx) return ENDING_TONES[`${fx.turn_in}:${fx.ending ?? ""}`] ?? "help";
    if ("offer_quest" in fx || "take" in fx || "joins" in fx) return "help";
    if ("charge" in fx) return "pay";
    if ("trust" in fx) sum += fx.trust;
    if ("mood" in fx) sum += fx.mood;
  }
  if (sum < 0) return "harsh";
  return SORRY.test(o.text) ? "kind" : OFFERS.test(o.text) ? "help" : undefined;
}

const MEANT: [RegExp, Tone][] = [
  [/^threat$|^kin:\w+:fight$|^score:\w+:force$/, "threat"],
  [/^kin:\w+:(?:never|found)$|^score:\w+:nothing$/, "lie"],
  [/^leave:rude$|^kin:\w+:dismiss$|^recollect:dismiss:/, "harsh"],
  [/^pay$|^kin:\w+:(?:pay|owe)$|^score:\w+:buy$/, "pay"],
  [/^sorry$|^pt:startover$|^kin:\w+:(?:sorry|home|welcome)$|^score:\w+:keep$|^recollect:listen:|^battle:stop$/, "kind"],
  [/^bring:|^tell:(?!done$)|^cmd:give |^score:\w+:(?:yes|alive|truth|dead)$|^recollect:help:|^battle:with$/, "help"],
];

/** A reply made up as you talk, by what it means. */
export function toneOf(intent: string): Tone | undefined {
  return MEANT.find(([means]) => means.test(intent))?.[1];
}
