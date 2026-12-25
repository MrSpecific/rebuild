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
    ["You settle the guitar against your ribs and brush your thumb across the strings.", "{name} holds a guitar close and strums it with their thumb."],
    ["You pick out a quiet tune with your fingertips. The strings leave a faint tingle in your hand.", "{name} picks out a quiet guitar tune with their fingertips."],
    ["You brush the strings, then still them with your palm before starting again more softly.", "{name} brushes the guitar strings, damping them between phrases."],
    ["You settle into an easy rhythm, feeling the guitar vibrate against your arm.", "{name} settles into an easy rhythm on a guitar."],
    ["You let a few soft chords ring, listening until the last of the sound leaves the wood.", "{name} plays a few soft guitar chords and lets them ring out."],
    ["Your fingers hesitate at a change. You take it slowly and carry the tune through.", "{name} takes a guitar passage slowly, working past a hesitant change."],
    ["You alternate low notes with a light brush across the higher strings.", "{name} alternates low guitar notes with light strokes across the higher strings."],
    ["You leave the chords aside and work out a tune one string at a time.", "{name} picks out a guitar tune one string at a time."],
    ["A string buzzes under your finger. You shift your hand and try the change again.", "A guitar string buzzes; {name} adjusts their hand and tries again."],
    ["You strum with a little more weight, letting the chords ring before the next change.", "{name} strums full, ringing chords on the guitar."],
    ["You play with your palm resting lightly near the bridge. The notes come out short and muted.", "{name} rests a palm near the guitar's bridge, keeping the notes short and muted."],
    ["You repeat the opening of a tune, then find your way into the rest of it.", "{name} repeats the opening of a guitar tune before playing on."],
  ] },
  banjo: { label: "banjo", verbs: ["pluck", "strum"], lines: [
    ["You rest the banjo against your knee and pick a bright, measured tune.", "{name} picks a bright tune on a banjo resting against their knee."],
    ["You brush the strings with the backs of your fingers. The banjo answers with a dry, lively sound.", "{name} brushes the banjo strings, drawing a dry, lively sound."],
    ["You pick close to the neck, taking some of the sharpness out of the banjo's sound.", "{name} picks near the banjo's neck, giving the tune a softer sound."],
    ["A note rings longer than you meant it to. You wait for it, then pick up the tune again.", "{name} pauses for a banjo note to fade, then resumes the tune."],
    ["You keep your picking even and unhurried, letting the short string ring through.", "{name} plays the banjo with even, unhurried picking."],
    ["You finish a brisk little passage and rest your hand across the strings to quiet them.", "{name} plays a brisk banjo passage, then stills the strings with one hand."],
    ["You let your thumb catch the short string between strokes, its high note ringing above the others.", "A high note from the banjo's short string rings through {name}'s playing."],
    ["You start slowly, then let your picking speed up as your fingers find their way.", "{name}'s banjo picking starts slowly and gradually gathers speed."],
    ["You pick out the melody without the extra flourishes, giving each note a clear start.", "{name} picks a plain, clear melody on the banjo."],
    ["Your picking gets tangled for a moment. You stop, flex your fingers, and start from the top.", "{name} stops after a stumble on the banjo, flexes their fingers, and begins again."],
    ["You brush a chord and follow it with a few picked notes, keeping the tune moving.", "{name} mixes brushed chords with picked notes on the banjo."],
    ["You play nearer the bridge, bringing out the banjo's sharp, ringing sound.", "{name} picks near the banjo's bridge, giving the tune a sharp, ringing sound."],
  ] },
  fiddle: { label: "fiddle", verbs: ["bow"], lines: [
    ["You tuck the fiddle under your chin and draw the bow slowly across the strings.", "{name} draws a slow bow across a fiddle, letting the notes stretch out."],
    ["The bow catches roughly at first. You ease the pressure and find a steadier sound.", "{name}'s fiddle sounds rough at first, then steadies as the bow lightens."],
    ["You play a short, lilting tune, lifting the bow clear at the end.", "{name} plays a lilting fiddle tune and lifts the bow at the finish."],
    ["You keep the bow strokes small. The tune comes out quietly, close to your ear.", "{name} plays quietly on the fiddle with small bow strokes."],
    ["You let the fiddle's sound swell through a long phrase before drawing it back.", "{name} lets a fiddle phrase swell, then brings it gently back down."],
    ["You pause to settle the fiddle more comfortably under your chin, then play the last phrase.", "{name} adjusts the fiddle under their chin before finishing the tune."],
    ["You let an open string ring alongside the melody, filling out the fiddle's sound.", "An open string rings beneath the melody as {name} plays the fiddle."],
    ["You shorten the bow strokes and give the tune a quick, skipping feel.", "{name} plays a quick, skipping fiddle tune with short bow strokes."],
    ["You draw out the low notes, feeling them through the fiddle against your jaw.", "{name} draws long, low notes from the fiddle."],
    ["One note comes out sharp. You move your finger a little and play the phrase again.", "{name} adjusts a finger after a sharp fiddle note and repeats the phrase."],
    ["You ease from one string to the next, keeping the bow moving through the change.", "{name} carries a fiddle tune smoothly from one string to the next."],
    ["You repeat a lively phrase, finishing with a short stroke and the bow held clear.", "{name} repeats a lively fiddle phrase and ends with a short stroke of the bow."],
  ] },
  mandolin: { label: "mandolin", verbs: ["pluck", "strum"], lines: [
    ["You pluck the mandolin's paired strings and settle into a clear, light tune.", "{name} plucks a clear, light tune on a small mandolin."],
    ["You brush a soft chord from the mandolin and let its bright sound fade before continuing.", "{name} lets a soft mandolin chord fade before playing on."],
    ["You keep the tune moving with small, quick strokes across the strings.", "{name} plays the mandolin with small, quick strokes."],
    ["You play slowly enough to hear the slight wavering sound of the paired strings.", "The paired strings waver slightly as {name} plays a slow mandolin tune."],
    ["You play a short passage twice, a little more confidently the second time.", "{name} repeats a short mandolin passage with growing confidence."],
    ["You end with a light sweep of the strings and quiet them against your palm.", "{name} finishes a mandolin tune with a light sweep across the strings."],
    ["You use quick, repeated strokes to keep a long note ringing.", "{name} keeps a mandolin note ringing with quick, repeated strokes."],
    ["You work down into the mandolin's lower strings, where the notes sound rounder.", "{name} moves a mandolin tune onto the rounder-sounding lower strings."],
    ["You play a few clipped chords, relaxing your grip between each one.", "{name} plays short, clipped chords on the mandolin."],
    ["You let the tune pick up speed, your hand making small movements over the narrow neck.", "{name}'s hand moves along the mandolin's narrow neck as the tune quickens."],
    ["You catch the wrong pair of strings, pause, and try the phrase a little slower.", "{name} catches the wrong mandolin strings and takes the phrase again more slowly."],
    ["You leave a brief pause after each phrase, letting the last note fade on its own.", "{name} leaves small pauses in the mandolin tune as the last notes fade."],
  ] },
  tin_whistle: { label: "tin whistle", verbs: ["blow"], lines: [
    ["You raise the whistle and begin gently, keeping your breath even through the tune.", "{name} plays a clear, gentle tune on a tin whistle."],
    ["The whistle squeaks at first. You soften your breath and begin again.", "{name}'s tin whistle squeaks once, then settles into a softer tune."],
    ["You play a light, quick tune, lifting your fingers close above the holes.", "{name}'s fingers move lightly over a tin whistle during a quick tune."],
    ["You leave a little silence between phrases, taking an easy breath each time.", "{name} pauses between phrases of a quiet whistle tune."],
    ["You hold the whistle loosely and play low and soft, its metal cool under your fingers.", "{name} plays a low, soft tune on a tin whistle."],
    ["You let the last note trail off with your breath, then lower the whistle.", "{name} lets the last whistle note fade before lowering the instrument."],
    ["You begin in the whistle's low range and climb to a brighter finish.", "{name}'s whistle tune begins low and ends on brighter notes."],
    ["You lift a finger briefly to add a little flick to the tune.", "Small flicks of {name}'s fingers add quick flourishes to the whistle tune."],
    ["You lose your breath before the phrase is done. You take it again with an earlier pause.", "{name} runs out of breath, then tries the whistle phrase with an earlier pause."],
    ["You play a plain version of the tune, keeping the notes separate and clear.", "{name} plays a plain, clear tune on the tin whistle."],
    ["You hold a low note, then let your fingers move through a quicker passage.", "{name} follows a long, low whistle note with a quicker passage."],
    ["You repeat the tune more lightly, barely lifting your fingers from the holes.", "{name} repeats a whistle tune with lighter breath and small finger movements."],
  ] },
  concertina: { label: "concertina", verbs: ["squeeze"], lines: [
    ["You ease the concertina's bellows apart and feel the first notes vibrate against your hands.", "{name} eases a concertina's bellows open and begins a gentle tune."],
    ["You work the bellows slowly, keeping the tune smooth through each change of direction.", "{name} plays a smooth concertina tune with slow movements of the bellows."],
    ["A hand strap slips. You settle it back into place and pick up where you left off.", "{name} adjusts a concertina's hand strap, then picks up the tune again."],
    ["You give the tune a little lift, opening the patched bellows wider before easing back.", "{name} opens the concertina's patched bellows wider, then softens the tune."],
    ["You play a short, measured passage, keeping the ends of the concertina level.", "{name} plays a measured passage on a small concertina."],
    ["You bring the tune to a quiet finish and let the bellows settle between your hands.", "{name} finishes a concertina tune quietly and closes the bellows."],
    ["You give the bellows a firmer push, bringing out a full chord before returning to the tune.", "{name} brings a full chord out of the concertina, then returns to the tune."],
    ["You repeat a short passage until the buttons fall more easily under your fingers.", "{name} works through a short concertina passage several times."],
    ["You keep the bellows moving gently, playing just loud enough to hear their faint creak underneath.", "The bellows creak faintly beneath {name}'s quiet concertina playing."],
    ["You give the tune a brisk bounce, using short movements of the bellows.", "{name} plays a brisk, bouncing concertina tune with short bellows movements."],
    ["You hold a note while the bellows open, then pause before beginning the next phrase.", "{name} holds a concertina note as the bellows open, then pauses."],
    ["You press a wrong button, stop, and feel for the right one before carrying on.", "{name} stops after a wrong concertina note, checks the buttons, and carries on."],
  ] },
  tambourine: { label: "tambourine", verbs: ["shake", "tap", "beat"], lines: [
    ["You tap the tambourine lightly against your palm. The jingles answer each touch.", "{name} taps a tambourine lightly against one palm."],
    ["You give the tambourine a gentle shake, then catch the frame to quiet its jingles.", "{name} shakes a tambourine gently and stills the jingles with one hand."],
    ["You keep a steady pulse with your fingertips, letting the jingles settle between taps.", "{name} keeps a steady pulse on a tambourine with their fingertips."],
    ["You tilt the tambourine as you play, changing the rattle from loose to crisp.", "{name} tilts a tambourine while playing, changing the sound of its jingles."],
    ["You tap near the edge of the head, keeping the sound small and dry.", "{name} plays near the edge of a tambourine, keeping it quiet."],
    ["You finish with a brief shake and let the last jingles die away.", "{name} finishes a tambourine rhythm with a brief shake."],
    ["You alternate a tap on the head with a loose shake of the frame.", "{name} alternates taps and shakes on the tambourine."],
    ["You hold the frame nearly still and tap with one finger, keeping the jingles to a faint rattle.", "{name} taps the tambourine with one finger, barely stirring the jingles."],
    ["You shake the tambourine more firmly, making the jingles ring out over the taps.", "{name} gives the tambourine a firmer shake, its jingles ringing over the taps."],
    ["You pause with the tambourine raised, then bring the rhythm back with a tap of your palm.", "{name} pauses with the tambourine raised, then resumes with a palm tap."],
    ["You lose the rhythm for a moment and start again with a simpler pattern.", "{name} stumbles on the tambourine rhythm and starts again more simply."],
    ["You roll your wrist back and forth, keeping the jingles sounding before stopping them with your hand.", "{name} rolls the tambourine back and forth, then brings the jingles to a stop."],
  ] },
  hand_drum: { label: "hand drum", verbs: ["tap", "beat"], lines: [
    ["You settle the drum on your knee and begin with soft taps from your fingertips.", "{name} rests a hand drum on one knee and taps it softly."],
    ["You move your hand toward the drum's center, finding a rounder, lower sound.", "{name} plays near the center of a hand drum, drawing a low, round sound."],
    ["You keep a steady beat with loose hands, letting the drumhead rebound beneath your fingers.", "{name} keeps a steady beat on the hand drum with loose, relaxed hands."],
    ["You play near the rim, keeping the taps light and crisp.", "{name} plays light, crisp taps near the rim of a hand drum."],
    ["You let the rhythm slow a little, leaving more space between the sounds.", "{name} slows a hand-drum rhythm, leaving space between the strokes."],
    ["You quiet the drum with your palm after the last stroke and lift your hands away.", "{name} stills the hand drum with one palm after the last stroke."],
    ["You move between the center and the rim, mixing low thumps with sharper taps.", "{name} mixes low thumps and sharp taps on the hand drum."],
    ["You keep one hand on the drumhead while the other taps out a dry, muffled rhythm.", "{name} muffles the hand drum with one hand and taps with the other."],
    ["You build from fingertip taps to firmer strokes, then bring the sound back down.", "{name}'s drumming grows from light taps to firmer strokes, then softens again."],
    ["You leave a gap in the rhythm, letting the drum fall silent before coming back in.", "{name} leaves a gap in the drum rhythm before starting it up again."],
    ["Your hands fall out of time with each other. You slow down and get them working together again.", "{name} slows the drum rhythm after a stumble, then settles back into it."],
    ["You add a quick flurry of taps and return to the steady beat you started with.", "{name} adds a quick flurry of taps to the hand-drum rhythm."],
  ] },
};
