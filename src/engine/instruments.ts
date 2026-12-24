/** Portable instruments: game item values and descriptive performance text. */
import type { Template } from "./content";

const instrument = (name: string, keywords: string[], desc: string, weight: number, value: number): Template =>
  ({ kind: "item", name, keywords, desc, item: { weight, value }, attrs: { tags: ["music"] } });

export const INSTRUMENT_ITEMS: Record<string, Template> = {
  acoustic_guitar: instrument("a worn acoustic guitar", ["acoustic guitar", "guitar"], "Six strings over a scratched wooden body. A neatly glued seam holds the lower bout together, and the tuning pegs still turn smoothly.", 2.1, 44),
  banjo: instrument("a five-string banjo", ["banjo", "five-string banjo"], "A wooden neck and a round head with a thumb-sized patch near the rim. The strings are tarnished but sound, with a short fifth string running partway up the neck.", 2.5, 46),
  fiddle: instrument("a fiddle and bow", ["fiddle", "violin", "fiddle and bow", "violin and bow"], "A small violin with worn varnish where a hand has held its neck. Its bow is tucked into the cloth wrap, the hair still carrying a little rosin.", 0.8, 42),
  mandolin: instrument("a small mandolin", ["mandolin"], "Paired strings cross a narrow bridge on a honey-colored wooden body. The pickguard is scratched smooth beside the sound hole.", 1, 38),
  tin_whistle: instrument("a tin whistle", ["tin whistle", "penny whistle", "whistle"], "A slim metal whistle with six finger holes and a dark mouthpiece. There is a shallow dent near the foot, clear of the holes.", 0.08, 12),
  concertina: instrument("a patched concertina", ["concertina", "button concertina"], "Small buttons cover the wooden ends. Cloth patches seal the corners of the bellows, and the hand straps have been replaced with soft leather.", 1.5, 54),
  tambourine: instrument("a wooden tambourine", ["tambourine"], "Pairs of metal jingles sit in slots around a wooden frame. The taut head is discolored at the edge where it has been tapped for years.", 0.35, 14),
  hand_drum: instrument("a small hand drum", ["hand drum", "drum"], "A round wooden shell with a taut hide head and a carrying strap. The center gives a low note; the edge answers more sharply.", 1.1, 24),
};
export const INSTRUMENT_STOCK = Object.keys(INSTRUMENT_ITEMS);

export interface InstrumentPerformance {
  label: string;
  /** Additional verbs beyond play/use that fit this instrument. */
  verbs: readonly string[];
  lines: readonly (readonly [string, string])[];
}

export const INSTRUMENT_PERFORMANCES: Record<string, InstrumentPerformance> = {
  acoustic_guitar: { label: "guitar", verbs: ["strum", "pluck"], lines: [
    ["You settle the guitar against your ribs and strum lightly, letting the wood carry the sound.", "{name} strums a guitar lightly, letting its wooden body ring."],
    ["You pick out a quiet tune with your fingertips. The strings leave a faint tingle in your hand.", "{name} picks out a quiet guitar tune with their fingertips."],
    ["You brush the strings, then still them with your palm before starting again more softly.", "{name} brushes the guitar strings, damping them between phrases."],
    ["You find an easy rhythm and settle into it, the guitar warm against your arm.", "{name} settles into an easy rhythm on a worn guitar."],
    ["You let a few soft chords ring, listening until the last of the sound leaves the wood.", "{name} plays a few soft guitar chords and lets them ring out."],
    ["Your fingers hesitate at a change. You take it slowly and carry the tune through.", "{name} takes a guitar passage slowly, working past a hesitant change."],
  ] },
  banjo: { label: "banjo", verbs: ["pluck", "strum"], lines: [
    ["You rest the banjo against your knee and pick a bright, measured tune.", "{name} picks a bright tune on a banjo resting against their knee."],
    ["You brush the strings with the backs of your fingers. The banjo answers with a dry, lively sound.", "{name} brushes the banjo strings, drawing a dry, lively sound."],
    ["You play softly, keeping the banjo's sharp edge down to a gentle chatter.", "{name} keeps the banjo quiet, its strings making a gentle chatter."],
    ["A note rings longer than you meant it to. You wait for it, then pick up the tune again.", "{name} pauses for a banjo note to fade, then resumes the tune."],
    ["You keep your picking even and unhurried, letting the short string ring through.", "{name} plays the banjo with even, unhurried picking."],
    ["You finish a brisk little passage and rest your hand across the strings to quiet them.", "{name} plays a brisk banjo passage, then stills the strings with one hand."],
  ] },
  fiddle: { label: "fiddle", verbs: ["bow"], lines: [
    ["You tuck the fiddle under your chin and draw the bow slowly across the strings.", "{name} draws a slow bow across a fiddle, letting the notes stretch out."],
    ["The bow catches roughly at first. You ease the pressure and find a steadier sound.", "{name}'s fiddle sounds rough at first, then steadies as the bow lightens."],
    ["You play a short, lilting tune, lifting the bow clear at the end.", "{name} plays a lilting fiddle tune and lifts the bow at the finish."],
    ["You keep the bow strokes small. The tune comes out quietly, close to your ear.", "{name} plays quietly on the fiddle with small bow strokes."],
    ["You let the fiddle's sound swell through a long phrase before drawing it back.", "{name} lets a fiddle phrase swell, then brings it gently back down."],
    ["You take your time over the tune, pausing to shift your grip before the last phrase.", "{name} plays an unhurried fiddle tune, adjusting their grip before the finish."],
  ] },
  mandolin: { label: "mandolin", verbs: ["pluck", "strum"], lines: [
    ["You pluck the mandolin's paired strings and settle into a clear, light tune.", "{name} plucks a clear, light tune on a small mandolin."],
    ["You brush a soft chord from the mandolin and let its bright sound fade before continuing.", "{name} lets a soft mandolin chord fade before playing on."],
    ["You keep the tune moving with small, quick strokes across the strings.", "{name} plays the mandolin with small, quick strokes."],
    ["The paired strings shimmer under your hand. You slow down to give each phrase room.", "{name} plays an unhurried mandolin tune, its paired strings shimmering."],
    ["You play a short passage twice, a little more confidently the second time.", "{name} repeats a short mandolin passage with growing confidence."],
    ["You end with a light sweep of the strings and quiet them against your palm.", "{name} finishes a mandolin tune with a light sweep across the strings."],
  ] },
  tin_whistle: { label: "tin whistle", verbs: ["blow"], lines: [
    ["You raise the whistle and begin gently, keeping your breath even through the tune.", "{name} plays a clear, gentle tune on a tin whistle."],
    ["The whistle squeaks at first. You soften your breath and begin again.", "{name}'s tin whistle squeaks once, then settles into a softer tune."],
    ["You play a light, quick tune, lifting your fingers close above the holes.", "{name}'s fingers move lightly over a tin whistle during a quick tune."],
    ["You leave a little silence between phrases, taking an easy breath each time.", "{name} pauses between phrases of a quiet whistle tune."],
    ["You hold the whistle loosely and play low and soft, its metal cool under your fingers.", "{name} plays a low, soft tune on a tin whistle."],
    ["You let the last note trail off with your breath, then lower the whistle.", "{name} lets the last whistle note fade before lowering the instrument."],
  ] },
  concertina: { label: "concertina", verbs: ["squeeze"], lines: [
    ["You ease the concertina's bellows apart and feel the first notes vibrate against your hands.", "{name} eases a concertina's bellows open and begins a gentle tune."],
    ["You work the bellows slowly, keeping the tune smooth through each change of direction.", "{name} plays a smooth concertina tune with slow movements of the bellows."],
    ["A strap shifts against your wrist. You settle it and play on, the reeds sounding warm and close.", "{name} adjusts a concertina strap and continues a warm, quiet tune."],
    ["You give the tune a little lift, opening the patched bellows wider before easing back.", "{name} opens the concertina's patched bellows wider, then softens the tune."],
    ["You play a short, measured passage, keeping the ends of the concertina level.", "{name} plays a measured passage on a small concertina."],
    ["You bring the tune to a quiet finish and let the bellows settle between your hands.", "{name} finishes a concertina tune quietly and closes the bellows."],
  ] },
  tambourine: { label: "tambourine", verbs: ["shake", "tap", "beat"], lines: [
    ["You tap the tambourine lightly against your palm. The jingles answer each touch.", "{name} taps a tambourine lightly against one palm."],
    ["You give the tambourine a gentle shake, then catch the frame to quiet its jingles.", "{name} shakes a tambourine gently and stills the jingles with one hand."],
    ["You keep a steady pulse with your fingertips, letting the jingles settle between taps.", "{name} keeps a steady pulse on a tambourine with their fingertips."],
    ["You tilt the tambourine as you play, changing the rattle from loose to crisp.", "{name} tilts a tambourine while playing, changing the sound of its jingles."],
    ["You tap near the edge of the head, keeping the sound small and dry.", "{name} plays near the edge of a tambourine, keeping it quiet."],
    ["You finish with a brief shake and let the last jingles die away.", "{name} finishes a tambourine rhythm with a brief shake."],
  ] },
  hand_drum: { label: "hand drum", verbs: ["tap", "beat"], lines: [
    ["You settle the drum on your knee and begin with soft taps from your fingertips.", "{name} rests a hand drum on one knee and taps it softly."],
    ["You move your hand toward the drum's center, finding a rounder, lower sound.", "{name} plays near the center of a hand drum, drawing a low, round sound."],
    ["You keep a steady pulse with relaxed hands, letting each stroke ring briefly.", "{name} keeps a steady pulse on a hand drum with relaxed strokes."],
    ["You play near the rim, keeping the taps light and crisp.", "{name} plays light, crisp taps near the rim of a hand drum."],
    ["You let the rhythm slow a little, leaving more space between the sounds.", "{name} slows a hand-drum rhythm, leaving space between the strokes."],
    ["You quiet the drum with your palm after the last stroke and lift your hands away.", "{name} stills the hand drum with one palm after the last stroke."],
  ] },
};
