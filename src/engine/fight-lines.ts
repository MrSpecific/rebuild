/**
 * How a fight reads. combat.ts decides what happens; this puts it into words, so no two blows in a row
 * read the same. Nothing here rolls dice: lines are picked by narration.ts, which remembers what was
 * said lately, and the same picture is told to whoever struck, whoever was struck and everyone watching.
 *
 * A line is written once, for all three:
 *   {A} the attacker      [drive|drives] the verb after them      {ap} their ("your knife")
 *   {T} the target, {T's} <stagger|staggers> the verb after the target's name
 *   {ts} {to} {tp} they/them/their for the target, (stagger|staggers) the verb after {ts}
 *   {w} the weapon ("your knife"), {part} where it lands, {cover} what they're behind
 * {ap} and {tp} both in one line read badly between two strangers, so use one or the other.
 */
import { varyLine } from "./narration";
import { calledShort, givenName, introduce, shortType } from "./item-names";
import { pronoun, pronounsOf } from "./pronouns";
import { rangedKind } from "./tactics";
import { capitalize, type AreaState } from "./state";
import { targetIcon } from "./targets";
import type { AttackStyle, Entity, Weapon } from "./types";

type Pool = readonly string[];
type Weight = "light" | "solid" | "heavy";
type Miss = "wild" | "clean" | "close";
type Manner = "stab" | "slash" | "bash" | "punch" | "kick" | "shove" | "gun" | "bow" | "sling" | "thrown" | "bite" | "claw" | "gore" | "peck" | "buffet" | "own";

/** Everything the words depend on. */
export interface Blow {
  attacker: Entity;
  target: Entity;
  style: AttackStyle;
  weapon: Weapon;
  /** The weapon's name, or "" for bare hands and animals. */
  name: string;
  item?: Entity;
  /** The attacker's own way of fighting ("bites", "swings a wrench at"), when they aren't using a weapon. */
  natural?: string;
}

const HIT: Record<Manner, Record<Weight, Pool>> = {
  stab: {
    light: [
      "{A} [nick|nicks] {T's} {part} with {w}",
      "{w} skates along {T's} {part}",
      "{A} [catch|catches] {T} with just the point of {w}",
      "{w} goes in at {T's} {part}, but not deep",
      "{A} [jab|jabs] {T} in the {part} and [draw|draws] a little blood",
      "{T} half <turn|turns>, and {w} only scores {tp} {part}",
      "{A} [prick|pricks] {T} in the {part}, no more than that",
    ],
    solid: [
      "{A} [stab|stabs] {T} in the {part}",
      "{A} [put|puts] {w} into {T's} {part}",
      "{A} [step|steps] in and [stick|sticks] {T} in the {part}",
      "{w} finds a gap and slides into {T's} {part}",
      "{A} [feint|feints] low, then [sink|sinks] {w} into {T's} {part}",
      "{T} <open|opens> up for a moment, and {w} goes in at the {part}",
      "{A} [punch|punches] the point of {w} into {T's} {part}",
      "{A} [get|gets] inside {T's} reach and [stab|stabs] {to} in the {part}",
    ],
    heavy: [
      "{A} [drive|drives] {w} deep into {T's} {part}",
      "{A} [bury|buries] {w} in {T's} {part} and [wrench|wrenches] it free",
      "{w} goes into {T's} {part} as far as it will go",
      "{A} [ram|rams] {w} into {T's} {part} with everything behind it",
      "{A} [lunge|lunges], and {w} goes clean through {T's} guard and into the {part}",
      "{A} [run|runs] {w} into {T}, and it comes back red",
    ],
  },
  slash: {
    light: [
      "{A} [draw|draws] a thin red line across {T's} {part}",
      "{w} just grazes {T's} {part}",
      "{A} [cut|cuts] {T} across the {part}, shallow and stinging",
      "{T} <lean|leans> away, and only the tip of {w} reaches {tp} {part}",
      "{A} [slash|slashes] {T}, and it's more scratch than wound",
      "{A} [clip|clips] {T's} {part} on the way past",
    ],
    solid: [
      "{A} [slash|slashes] {T} across the {part}",
      "{A} [open|opens] a cut along {T's} {part}",
      "{w} bites into {T's} {part}",
      "{A} [bring|brings] {w} round in an arc that ends in {T's} {part}",
      "{A} [catch|catches] {T} on the backswing and [lay|lays] open {tp} {part}",
      "{A} [carve|carves] a stripe down {T's} {part}",
      "{A} [hack|hacks] at {T} and [connect|connects] with the {part}",
    ],
    heavy: [
      "{A} [hack|hacks] deep into {T's} {part}",
      "{w} opens {T's} {part} to the bone",
      "{A} [put|puts] both shoulders into it, and {w} shears into {T's} {part}",
      "{A} [slash|slashes] {T} wide open across the {part}",
      "{A} [swing|swings] {w} hard enough to spin {T} half round",
      "{w} comes down on {T's} {part}, and there's a lot of blood",
    ],
  },
  bash: {
    light: [
      "{A} [clip|clips] {T's} {part} with {w}",
      "{w} glances off {T's} {part}",
      "{A} [thump|thumps] {T} on the {part}, without much behind it",
      "{T} <roll|rolls> with it, and {w} only bruises {tp} {part}",
      "{A} [rap|raps] {T} on the {part}",
      "{A} [catch|catches] {T} with the end of the swing",
    ],
    solid: [
      "{A} [crack|cracks] {T} across the {part} with {w}",
      "{A} [slam|slams] {w} into {T's} {part}",
      "{w} lands on {T's} {part} with a dull smack",
      "{A} [club|clubs] {T} on the {part}",
      "{A} [swing|swings] {w} low and [catch|catches] {T} in the {part}",
      "{A} [bring|brings] {w} down on {T's} {part}",
      "{A} [batter|batters] through {T's} guard and into the {part}",
      "{A} [whip|whips] {w} round into {T's} {part}",
    ],
    heavy: [
      "{A} [bring|brings] {w} down on {T's} {part}, and something gives",
      "{w} crunches into {T's} {part}",
      "{A} [take|takes] a full swing and [fold|folds] {T} around {w}",
      "{A} [smash|smashes] {T} in the {part} hard enough to lift {to}",
      "{A} [hit|hits] {T} so hard that {w} rings with it",
      "{A} [hammer|hammers] {T} in the {part}, and {ts} nearly (go|goes) down",
    ],
  },
  punch: {
    light: [
      "{A} [clip|clips] {T} with a loose fist",
      "{A} [jab|jabs] {T} in the {part}, more push than punch",
      "{T} <take|takes> most of the punch on the {part}",
      "{A} [cuff|cuffs] {T} on the {part}",
      "{A} [land|lands] a quick, light one on {T's} {part}",
    ],
    solid: [
      "{A} [punch|punches] {T} in the {part}",
      "{A} [drive|drives] a fist into {T's} {part}",
      "{A} [duck|ducks] in and [thump|thumps] {T} in the {part}",
      "{A} [hook|hooks] a fist round {T's} guard and into the {part}",
      "{A} [throw|throws] an elbow into {T's} {part}",
      "{A} [slug|slugs] {T} in the {part}, knuckles and all",
      "{A} [land|lands] one square on {T's} {part}",
    ],
    heavy: [
      "{A} [knock|knocks] the breath out of {T} with a fist to the {part}",
      "{A} [hit|hits] {T} with a haymaker that turns {to} half round",
      "{A} [plant|plants] both feet and [bury|buries] a fist in {T's} {part}",
      "{A} [catch|catches] {T} flush, and {tp} knees dip",
    ],
  },
  kick: {
    light: ["{A} [scuff|scuffs] {T's} {part} with a kick", "{A} [catch|catches] {T} with half a kick to the {part}", "{A} [lash|lashes] out and [clip|clips] {T's} {part}"],
    solid: ["{A} [kick|kicks] {T} in the {part}", "{A} [lash|lashes] out and [land|lands] a kick on {T's} {part}", "{A} [plant|plants] a kick in {T's} {part}", "{A} [stamp|stamps] a kick into {T's} {part}"],
    heavy: ["{A} [kick|kicks] {T} in the {part}, hard enough to lift {to}", "{A} [slam|slams] a kick into {T's} {part}, and something cracks", "{A} [lash|lashes] out and [send|sends] {T} reeling"],
  },
  shove: {
    light: ["{A} [shoulder|shoulders] into {T}", "{A} [push|pushes] {T} off balance"],
    solid: ["{A} [shove|shoves] {T} back a step, hard", "{A} [shove|shoves] {T} with both hands, square in the {part}", "{A} [barge|barges] into {T}, elbows first"],
    heavy: ["{A} [shove|shoves] {T} clean off {tp} feet", "{A} [slam|slams] {T} backwards, and {ts} (hit|hits) the ground hard"],
  },
  gun: {
    light: [
      "{A} [wing|wings] {T}",
      "{A} [fire|fires] {w}, and the shot burns across {T's} {part}",
      "{A} [shoot|shoots] {T}, but it only creases {tp} {part}",
      "The shot plucks at {T's} {part}",
      "{A} [squeeze|squeezes] off a shot that grazes {T's} {part}",
    ],
    solid: [
      "{A} [shoot|shoots] {T} in the {part}",
      "{A} [fire|fires] {w}, and {T} <jerk|jerks> as it hits {tp} {part}",
      "{A} [put|puts] a shot into {T's} {part}",
      "{A} [fire|fires], and the shot takes {T} in the {part}",
      "{w} kicks, and {T} <take|takes> it in the {part}",
      "{A} [hit|hits] {T} in the {part}, and the crack of it rolls away",
    ],
    heavy: [
      "{A} [shoot|shoots] {T} in the {part}, and it nearly takes {to} off {tp} feet",
      "{A} [fire|fires] {w}, and the shot punches right through {T's} {part}",
      "{A} [put|puts] one dead centre, and {T} <fold|folds> around it",
      "The shot hits {T} like a hammer and throws {to} back a step",
    ],
  },
  bow: {
    light: ["{A} [loose|looses], and it slices past {T's} {part}, taking skin with it", "{A} [shoot|shoots] {T}, but it only scores {tp} {part}", "{A} [graze|grazes] {T's} {part} with a hurried shot"],
    solid: ["{A} [shoot|shoots] {T} in the {part}", "{A} [loose|looses], and the shaft thuds into {T's} {part}", "{A} [put|puts] a shaft in {T's} {part}", "The string snaps, and {T} <have|has> a shaft standing out of {tp} {part}"],
    heavy: ["{A} [shoot|shoots] {T} deep in the {part}, almost to the feathers", "{A} [loose|looses], and the shaft goes right through {T's} {part}", "{A} [sink|sinks] a shaft into {T} that staggers {to}"],
  },
  sling: {
    light: ["{A} [sting|stings] {T's} {part} with a stone", "{A} [shoot|shoots] {T}, and the stone skips off {tp} {part}"],
    solid: ["{A} [shoot|shoots] {T} in the {part} with a stone", "{A} [let|lets] fly, and the stone cracks into {T's} {part}", "{A} [put|puts] a stone into {T's} {part}"],
    heavy: ["{A} [let|lets] fly, and the stone hits {T's} {part} with a crack you can hear", "{A} [shoot|shoots] {T} so hard with a stone that {ts} (stumble|stumbles)"],
  },
  thrown: {
    light: ["{A} [throw|throws] {w}, and it clips {T's} {part}", "{A} [hit|hits] {T} a glancing blow with {w}"],
    solid: ["{A} [throw|throws] {w} and [hit|hits] {T} in the {part}", "{A} [fling|flings] {w} into {T's} {part}", "{A} [let|lets] fly with {w}, and it catches {T} in the {part}"],
    heavy: ["{A} [hurl|hurls] {w}, and it hits {T's} {part} with a sickening thud", "{A} [throw|throws] {w} hard enough to stagger {T}"],
  },
  bite: {
    light: ["{A} [nip|nips] {T's} {part}", "{A} [snap|snaps] at {T}, and teeth just break the skin", "{A} [scrape|scrapes] teeth along {T's} {part}", "{A} [catch|catches] {T's} {part} and [lose|loses] it again"],
    solid: ["{A} [bite|bites] {T} in the {part}", "{A} [sink|sinks] teeth into {T's} {part}", "{A} [dart|darts] in low and [bite|bites] {T's} {part}", "{A} [clamp|clamps] down on {T's} {part} and [shake|shakes]", "{A} [lunge|lunges] and [get|gets] hold of {T's} {part}", "{A} [bite|bites] {T}, [let|lets] go, and [bite|bites] again"],
    heavy: ["{A} [tear|tears] into {T's} {part}", "{A} [bite|bites] deep into {T's} {part} and won't let go", "{A} [hit|hits] {T} at a run, all teeth, and [rip|rips] {tp} {part}"],
  },
  claw: {
    light: ["{A} [scratch|scratches] {T's} {part}", "{A} [catch|catches] {T} with the tip of a claw"],
    solid: ["{A} [rake|rakes] claws across {T's} {part}", "{A} [swat|swats] {T} across the {part}", "{A} [claw|claws] at {T's} {part} and [leave|leaves] deep scratches"],
    heavy: ["{A} [tear|tears] {T's} {part} open with one swipe", "{A} [hit|hits] {T} with a swipe that throws {to} sideways"],
  },
  gore: {
    light: ["{A} [scrape|scrapes] a tusk along {T's} {part}", "{A} [bump|bumps] {T} aside at a run"],
    solid: ["{A} [gore|gores] {T} in the {part}", "{A} [charge|charges] and [hook|hooks] a tusk into {T's} {part}", "{A} [put|puts] {ap} head down and [plough|ploughs] into {T}"],
    heavy: ["{A} [rip|rips] a tusk up through {T's} {part}", "{A} [hit|hits] {T} at full charge and [toss|tosses] {to} aside"],
  },
  peck: {
    light: ["{A} [peck|pecks] at {T's} {part}", "{A} [flap|flaps] at {T}, all beak"],
    solid: ["{A} [jab|jabs] {T's} {part} with a sharp beak", "{A} [peck|pecks] {T} hard on the {part}", "{A} [dart|darts] in and [peck|pecks] {T's} {part}"],
    heavy: ["{A} [stab|stabs] {ap} beak into {T's} {part}"],
  },
  buffet: {
    light: ["{A} [flap|flaps] in {T's} face", "{A} [buffet|buffets] {T} with a wing"],
    solid: ["{A} [beat|beats] at {T} with both wings", "{A} [buffet|buffets] {T's} {part}, hissing", "{A} [come|comes] at {T} in a storm of wings"],
    heavy: ["{A} [crack|cracks] {T} across the {part} with a wing"],
  },
  own: { light: ["{A} [own] {T} and barely [connect|connects]"], solid: ["{A} [own] {T} and [connect|connects]"], heavy: ["{A} [own] {T} and [connect|connects] hard"] },
};

/** Blows on someone who can't do anything about it: out cold, or tied up. */
const HELPLESS: Partial<Record<Manner, Pool>> = {
  stab: ["{A} [put|puts] {w} into {T}, who can't move to stop it", "{A} [stab|stabs] {T} where {ts} (lie|lies)"],
  slash: ["{A} [cut|cuts] {T}, who can't even turn away", "{A} [slash|slashes] {T} where {ts} (lie|lies)"],
  bash: ["{A} [bring|brings] {w} down on {T}, who can't move to stop it", "{A} [hit|hits] {T} where {ts} (lie|lies)"],
  punch: ["{A} [punch|punches] {T}, who can't lift a hand to stop it", "{A} [hit|hits] {T} where {ts} (lie|lies)"],
};

const MELEE_MISS: Record<Miss, Pool> = {
  wild: [
    "{A} [swing|swings] at {T} and [hit|hits] nothing but air",
    "{A} [overreach|overreaches], and {T} <is|is> nowhere near it",
    "{A} [misjudge|misjudges] it completely, and {T} <watch|watches> it go by",
    "{A} [go|goes] for {T}, [slip|slips], and [get|gets] nothing",
  ],
  clean: [
    "{A} [go|goes] for {T's} {part}, but {ts} (step|steps) aside",
    "{T} <duck|ducks> under {w}",
    "{T} <see|sees> it coming and <sidestep|sidesteps>",
    "{A} [come|comes] in fast, but {T} <is|is> already moving",
    "{T} <give|gives> ground, and {w} cuts through empty air",
    "{T} <twist|twists> out of the way of {w}",
    "{A} [try|tries] for {T's} {part} and [find|finds] only air",
    "{T} <lean|leans> back and <let|lets> it go past",
  ],
  close: [
    "{w} misses {T's} {part} by a finger's width",
    "{T} <jerk|jerks> back just in time",
    "{w} catches {T's} clothes and nothing else",
    "{A} almost [have|has] {T}, but {ts} (get|gets) an arm in the way",
    "{T} barely <get|gets> out of the way of {w}",
    "{T} <knock|knocks> {w} aside at the last moment",
  ],
};
/** Bare hands, feet and teeth: nothing in these is held. */
const BODY_MISS: Record<Miss, Pool> = {
  wild: MELEE_MISS.wild,
  clean: MELEE_MISS.clean.filter((l) => !l.includes("{w}")).concat("{T} <slip|slips> out of reach", "{T} <dance|dances> back out of range"),
  close: ["{T} <jerk|jerks> back just in time", "{A} [come|comes] so close that {T} <feel|feels> the wind of it", "{A} [grab|grabs] at {T} and [close|closes] on nothing", "{A} [brush|brushes] {T's} {part}, no more", "{T} only just <get|gets> clear", "{A} almost [have|has] {T}, but {ts} (get|gets) an arm in the way"],
};
/** Something with teeth that misjudged it. */
const LUNGE_WILD: Pool = ["{A} [lunge|lunges] at {T} and [get|gets] nothing but air", "{A} [skid|skids] straight past {T}", "{A} [snap|snaps] at {T} from too far off"];
/** Animals don't sidestep. */
const ANIMAL_MISS: Record<Miss, Pool> = {
  wild: ["{A} [swing|swings] at {T} and [hit|hits] nothing but air", "{A} [go|goes] for {T}, but {ts} (is|is) long gone from there"],
  clean: ["{A} [go|goes] for {T}, but {ts} (dart|darts) aside", "{T} <shy|shies> away before it lands", "{T} <skitter|skitters> out of reach", "{T} <spring|springs> sideways, quicker than it looked", "{A} [lunge|lunges], and {T} <is|is> already somewhere else"],
  close: ["{T} <flinch|flinches> away just in time", "{A} [come|comes] within a hair of {T}", "{A} [get|gets] a little fur and nothing else", "{T} <twist|twists> clear by a whisker"],
};
const SHOT_MISS: Record<Miss, Pool> = {
  wild: ["{A} [snatch|snatches] at the shot, and it goes nowhere near {T}", "{A} [shoot|shoots] at {T} and [miss|misses] by yards"],
  clean: ["{A} [shoot|shoots] at {T}, but it goes wide", "{A} [fire|fires] at {T} and [miss|misses]", "{A} [take|takes] a shot at {T}, and it goes over {tp} head", "{T} <move|moves> just as {A} [fire|fires], and the shot goes past", "{A} [lead|leads] {T} too far, and the shot goes in front"],
  close: ["{A} [shoot|shoots], and it passes {T} close enough to feel", "{A} [miss|misses] {T's} {part} by an inch", "{A} [fire|fires], and {T} <flinch|flinches> as it goes by"],
};
const loosed = (l: string) => l.replaceAll("[fire|fires]", "[loose|looses]");
const THROWN_MISS: Pool = ["{A} [throw|throws] {w} at {T}, but it goes wide", "{A} [fling|flings] {w}, and {T} <let|lets> it sail past", "{A} [throw|throws] {w}, and it lands well short of {T}"];
const COVER_MISS: Pool = ["{A} [shoot|shoots] at {T}, but {cover} takes it", "{A} [aim|aims] for {T} and [hit|hits] {cover} instead", "{T} <keep|keeps> low, and {cover} stops the shot"];
/** When the person shot at is told next what it hit instead (incoming.ts). */
const SHOT_AT_YOU: Pool = ["{A} [shoot|shoots] at {T} and [miss|misses]", "{A} [take|takes] a shot at {T}", "{A} [fire|fires] at {T}, and it goes wide", "{A} [swing|swings] {w} toward {T} and [fire|fires]"];

const PARRY: Pool = [
  "{T} <parry|parries> with {d}",
  "{T} <catch|catches> {w} on {d} and <turn|turns> it aside",
  "{T} <knock|knocks> it away with {d}",
  "{T} <get|gets> {d} in the way, and the shock runs up both arms",
  "{A} [swing|swings], and {d} is there to meet it",
  "{T} <beat|beats> the blow down with {d}",
];
const BLOCK: Pool = ["{g} takes some of it", "{g} turns the worst of it", "it lands half on {g}"];
const SOAK: Pool = ["{g} takes most of it", "{g} soaks up the worst of it", "it hardly gets through {g}"];

/** Said as somebody passes the point where it starts to show (half gone), and where it can't go on (a quarter left). */
const FADING: Record<"you" | "person" | "animal", { half: Pool; last: Pool }> = {
  you: {
    half: ["You're breathing hard now.", "Your hands have started to shake.", "There's blood in your mouth.", "Everything is starting to hurt at once.", "Your legs feel heavier than they did."],
    last: ["The edges of things are going dark.", "You can't take much more of this.", "Your knees almost go.", "You can hear your own heart, and not much else.", "One more like that might finish it."],
  },
  person: {
    half: ["{Ts} (is|is) breathing hard now.", "{Ts} (wipe|wipes) blood out of {tp} eyes.", "{Ts} (is|is) favouring one side.", "{Ts} (do|does)n't look so sure any more.", "{Ts} (spit|spits) blood and (reset|resets) {tp} feet."],
    last: ["{Ts} (is|is) swaying on {tp} feet.", "{Ts} can hardly keep {tp} hands up.", "{Ts} (stumble|stumbles) and only just (stay|stays) standing.", "There isn't much fight left in {to}.", "{Ts} (look|looks) round for a way out."],
  },
  animal: {
    half: ["{Ts} (is|is) limping now.", "{Ts} (give|gives) a high, hurt sound.", "There's blood all down {tp} side.", "{Ts} (is|is) slower than {ts} was."],
    last: ["{Ts} can hardly stand.", "{Ts} (is|is) shaking all over.", "{Ts} (is|is) nearly done.", "{Ts} (stagger|staggers) and (find|finds) {tp} feet again."],
  },
};

const DEATH: Record<"person" | "animal", Pool> = {
  person: [
    "{T} dies.",
    "{T} drops, dead before {ts} (hit|hits) the ground.",
    "{T} sits down slowly, and dies there.",
    "{T} goes down and doesn't get up again. Dead.",
    "{T} takes one more step, falls, and is dead.",
    "{T} looks surprised, more than anything. Then {ts} (is|is) dead.",
    "{T} folds up without a word. Dead.",
    "{T} falls, breathes out, and doesn't breathe in again.",
    "The fight goes out of {T} all at once, and so does everything else. Dead.",
  ],
  animal: [
    "{T} dies.",
    "{T} goes down, kicks once, and is dead.",
    "{T} drops where {ts} (stand|stands), dead.",
    "{T} runs a few steps before {ts} (fall|falls), dead.",
    "{T} rolls onto {tp} side and lies still. Dead.",
    "{T} lets out a long breath and dies.",
  ],
};
const KNOCKOUT: Record<"blow" | "bleeding" | "animal", Pool> = {
  blow: [
    "{T} slumps to the ground, unconscious.",
    "{T} goes down in a heap, out cold.",
    "{T's} eyes roll up, and {ts} (drop|drops), unconscious.",
    "{T} hits the ground and stays there, knocked out but breathing.",
    "{T's} legs fold, and {ts} (is|is) out cold.",
    "{T} takes half a step and falls flat on {tp} face, unconscious.",
    "The lights go out for {T}. Unconscious, still breathing.",
  ],
  bleeding: [
    "{T} goes grey, sinks to the ground and passes out from loss of blood.",
    "{T} puts out a hand for something to hold, misses it, and passes out.",
    "{T} has lost too much blood. {Ts} (slide|slides) down, unconscious.",
  ],
  animal: ["{T} drops and lies still, still breathing.", "{T} goes down, stunned senseless.", "{T} slumps to the ground, unconscious."],
};

/** What they do when they pick you out, a turn before the first blow. */
const TURN: Record<"person" | "animal", Pool> = {
  person: [
    "{A} turns on {T}, ready to attack!",
    "{A} squares up to {T}!",
    "{A} fixes on {T} and starts forward!",
    "{A} has made up {ap} mind about {T}, and comes on!",
    "{A} rounds on {T}!",
  ],
  animal: [
    "{A} turns on {T}, hackles up!",
    "{A} drops {ap} head and comes for {T}!",
    "{A} starts circling {T}!",
    "{A} fixes on {T} and goes very still!",
  ],
};
const CLOSE_IN: Record<"you" | "they", Pool> = {
  you: ["{A} [close|closes] in on {T}.", "{A} [cross|crosses] the open ground to {T}.", "{A} [run|runs] at {T}.", "{A} [cover|covers] the last few yards to {T}."],
  they: ["{A} [charge|charges] {T}!", "{A} [close|closes] in on {T}!", "{A} [come|comes] at {T} at a run!", "{A} [rush|rushes] {T}!"],
};

const animal = (e: Entity) => ["prey", "predator", "livestock"].includes(e.npc?.role ?? "");
const PARTS: Record<"person" | "beast" | "small", Pool> = {
  person: ["shoulder", "ribs", "side", "thigh", "forearm", "hip", "upper arm", "chest", "stomach"],
  beast: ["shoulder", "flank", "side", "neck", "ribs", "back"],
  small: ["side", "back", "neck"],
};
const SMALL = new Set(["snake", "owl", "heron", "duck", "chicken", "bird", "rat", "squirrel", "rabbit"]);

/** "a length of steel pipe" is a pipe once it's been mentioned. */
export function plainWeapon(name: string): { full: string; short: string; own: boolean } {
  const own = !/^(?:an?|some|the) /i.test(name);
  const full = name.replace(/^(?:an?|some|the) /i, "").replace(/ \(.*\)$/, "").replace(/^(?:length|pair|piece) of /i, "");
  const words = full.split(/ (?:with|of|made) /)[0]!.split(" ");
  const last = words.at(-1)!;
  const keep = /^(?:end|butt|pole|stock|iron|lock|bar|stick|paddle|rod|gun)$/i.test(last) && words.length > 1 ? words.slice(-2).join(" ") : last;
  return { full, short: keep.toLowerCase(), own };
}

const TOOL = /\b(?:an?|the) (.+?)(?: (?:at|into|across|down on|on))?$/;
/** What sort of blow it is, and what with. */
function mannerOf(b: Blow): { manner: Manner; name: string } {
  if (b.style === "throw") return { manner: "thrown", name: b.name };
  if (b.natural) {
    const v = b.natural;
    if (/\bbolt|pebble\b/.test(v)) return { manner: "own", name: "" };
    if (animal(b.attacker)) {
      return { name: "", manner: /talon|claw|swat|rake/.test(v) ? "claw" : /gore/.test(v) ? "gore" : /peck/.test(v) ? "peck" : /buffet/.test(v) ? "buffet" : /kick/.test(v) ? "kick" : /bite|nip/.test(v) ? "bite" : "own" };
    }
    if (/^kicks/.test(v)) return { manner: "kick", name: "" };
    const tool = !/\bfist\b/.test(v) && (TOOL.exec(v)?.[1] ?? /\bwith (secateurs)$/.exec(v)?.[1]);
    if (tool) return { manner: b.style === "stab" ? "stab" : b.style === "slash" ? "slash" : "bash", name: `a ${tool}` };
    return { manner: /^shoves/.test(v) ? "shove" : "punch", name: "" };
  }
  if (b.style === "shoot") {
    const kind = rangedKind(b.weapon, b.item);
    return { manner: kind === "bow" ? "bow" : kind === "sling" ? "sling" : "gun", name: b.name };
  }
  // Bare hands have no name, and a rifle butt hits like a club.
  return { manner: b.style === "unarmed" || !b.name ? "punch" : b.style, name: b.name };
}

/** Who's to be spared the repeats: the player who's in it, or else whoever struck. */
const listener = (b: { attacker: Entity; target: Entity }) => (b.attacker.kind !== "player" && b.target.kind === "player" ? b.target : b.attacker);
/** Lines somebody remembers from this fight, across every kind of blow. */
const KEEP = 14;

export interface Told { attacker: string; target: string; room: string }

interface Parts { w?: string; cover?: string; part?: string; d?: string; own?: string }
function fill(line: string, a: Entity, tgt: Entity, view: keyof Told, p: Parts): string {
  const youA = view === "attacker", youT = view === "target";
  const possessive = (e: Entity) => `${e.name}'s`;
  const many = youT || pronounsOf(tgt).plural;
  // With more than one of them about, "her pipe" could be anybody's.
  const w = p.w && !p.w.startsWith("=") && !youA && !line.includes("{A}") ? `${possessive(a)} ${p.w}` : plainPossessed(p.w, a, youA), d = plainPossessed(p.d, tgt, youT);
  const text = line
    .replace("[own]", p.own ?? "")
    .replace(/\[([^|\]]+)\|([^\]]+)\]/g, (_, you: string, they: string) => (youA ? you : they))
    .replace(/<is\|is>/g, youT ? "are" : "is").replace(/\(is\|is\)/g, many ? "are" : "is")
    .replace(/<([^|>]+)\|([^>]+)>/g, (_, you: string, they: string) => (youT ? you : they))
    .replace(/\(([^|)]+)\|([^)]+)\)/g, (_, plural: string, one: string) => (many ? plural : one))
    .replaceAll("{A}", youA ? "you" : a.name)
    .replaceAll("{ap}", youA ? "your" : pronoun(a, "determiner"))
    .replaceAll("{T's}", youT ? "your" : possessive(tgt)).replaceAll("{T}", youT ? "you" : tgt.name)
    .replaceAll("{ts}", youT ? "you" : pronoun(tgt, "subject")).replaceAll("{Ts}", youT ? "You" : pronoun(tgt, "subject", true))
    .replaceAll("{to}", youT ? "you" : pronoun(tgt, "object")).replaceAll("{tp}", youT ? "your" : pronoun(tgt, "determiner"))
    .replaceAll("{w}", w).replaceAll("{d}", d)
    .replaceAll("{part}", p.part ?? "side").replaceAll("{cover}", p.cover ?? "cover");
  // "Sally, the ridge rifle," closes with a comma only where the sentence goes on.
  return capitalize(text.replace(/,(?=[,.;:!?]|$)/g, ""));
}
/** "=a thrown thing" is said as it stands; "the crowbar" belongs to somebody. */
function plainPossessed(w: string | undefined, e: Entity, you: boolean): string {
  if (!w) return "it";
  return w.startsWith("=") ? w.slice(1) : `${you ? "your" : pronoun(e, "determiner")} ${w}`;
}

/**
 * What it is the first time somebody uses it ("her ridge rifle"), and plainer after that ("her
 * rifle"). One with a name is introduced ("Sally, the ridge rifle") and then known.
 */
function weaponWords(s: AreaState, e: Entity, name: string, item?: Entity, thrown = false): string | undefined {
  if (!name) return undefined;
  const key = item?.id ?? name, seen = e.narration?.["fight:arm"]?.recent[0] === key;
  if (!seen && !thrown) varyLine(s, e, "fight:arm", [key], 1);
  if (item && givenName(item)) return `=${seen ? calledShort(item) : `${introduce(item)},`}`;
  if (thrown) return `=${name}`;
  const { full, short, own } = plainWeapon(name);
  return own ? `=${name}` : seen ? short : item ? shortType(item) : full;
}
/** "secateurs" and "knuckles" would need a verb of their own. */
const agrees = (pool: Pool, w: string | undefined): Pool => (w && /[^s]s$/.test(w) ? pool.filter((l) => !/(?:^|, |, and ){w}/.test(l)) : pool);
/** It has to be plain who's behind it, unless it's the reader. */
const named = (pool: Pool, b: Blow, w: string | undefined): Pool => {
  const kept = b.attacker.kind === "player" ? pool : pool.filter((l) => l.includes("{A}") || (w && l.includes("{w}")));
  return kept.length ? kept : pool;
};
const part = (s: AreaState, b: Blow) => {
  const icon = animal(b.target) ? targetIcon(b.target) : "";
  return varyLine(s, listener(b), "fight:part", PARTS[!icon ? "person" : SMALL.has(icon) ? "small" : "beast"]);
};
const tell = (line: string, b: Blow, p: Parts): Told => ({
  attacker: fill(line, b.attacker, b.target, "attacker", p),
  target: fill(line, b.attacker, b.target, "target", p),
  room: fill(line, b.attacker, b.target, "room", p),
});
const own = (b: Blow) => b.natural?.replace(/ (?:at|into|across|down on|on)$/, " at") ?? "";

/** A blow that landed, without its full stop: the damage goes after it. */
export function hitLine(s: AreaState, b: Blow, hurt: { dmg: number; crit?: boolean; helpless?: boolean }): Told {
  const { manner, name } = mannerOf(b);
  const share = hurt.dmg / Math.max(1, b.target.stats?.maxHp ?? 1);
  const weight: Weight = hurt.crit || share >= 0.25 ? "heavy" : share >= 0.08 ? "solid" : "light";
  const w = weaponWords(s, b.attacker, name, b.item, manner === "thrown");
  const pool = (hurt.helpless && HELPLESS[manner]) || HIT[manner][weight];
  const line = varyLine(s, listener(b), "fight:line", named(agrees(pool, w), b, w), KEEP);
  return tell(line, b, { w, part: part(s, b), own: own(b) });
}

/** One that didn't. `short`: how far under what they needed. */
export function missLine(s: AreaState, b: Blow, how: { fumble: boolean; short: number; cover?: string }): Told {
  const { manner, name } = mannerOf(b);
  const w = weaponWords(s, b.attacker, name, b.item, manner === "thrown");
  const kind: Miss = how.fumble ? "wild" : how.short <= 2 ? "close" : "clean";
  const shot = manner === "gun" || manner === "bow" || manner === "sling";
  let pool: Pool = shot ? (how.cover ? COVER_MISS : SHOT_MISS[kind])
    : manner === "thrown" ? (how.cover ? ["{A} [throw|throws] {w} at {T}, but it bounces off {cover}"] : THROWN_MISS)
    : manner === "own" ? ["{A} [own] {T} and [miss|misses]"]
    : kind === "wild" && animal(b.attacker) ? LUNGE_WILD
    : animal(b.target) ? ANIMAL_MISS[kind] : w ? MELEE_MISS[kind] : BODY_MISS[kind];
  if (shot && manner !== "gun") pool = pool.map(loosed);
  const p = { w, cover: how.cover, part: part(s, b), own: own(b) };
  const said = tell(varyLine(s, listener(b), "fight:line", named(agrees(pool, w), b, w), KEEP), b, p);
  // They hear where it went next, so theirs needn't say so too.
  if (shot && !how.cover && b.target.kind === "player") {
    said.target = fill(varyLine(s, b.target, "fight:shot-at", manner === "gun" ? SHOT_AT_YOU : SHOT_AT_YOU.map(loosed)), b.attacker, b.target, "target", p);
  }
  return said;
}

export function parryLine(s: AreaState, b: Blow, withWhat: string | Entity): Told {
  const { manner, name } = mannerOf(b);
  const w = weaponWords(s, b.attacker, name, b.item, manner === "thrown"), d = typeof withWhat === "string" ? weaponWords(s, b.target, withWhat) : weaponWords(s, b.target, withWhat.name, withWhat);
  return tell(varyLine(s, listener(b), "fight:parry", named(agrees(w ? PARRY : PARRY.filter((l) => !l.includes("{w}")), w), b, w)), b, { w, d });
}

/** What their gear did about it, to go in brackets. */
export function armorNote(s: AreaState, b: Blow, gear: string, blocked: boolean): string {
  return varyLine(s, listener(b), "fight:armor", blocked ? BLOCK : SOAK).replace("{g}", gear.replace(/^(?:an?|some) /i, "the "));
}

/** The sentence that says how somebody is holding up, on the blow that takes them past half or a quarter. */
export function fadingLine(s: AreaState, b: Blow, before: number, view: "attacker" | "target"): string {
  const st = b.target.stats!;
  if (st.hp <= 0) return "";
  const passed = (at: number) => before > st.maxHp * at && st.hp <= st.maxHp * at;
  const stage = passed(0.25) ? "last" : passed(0.5) ? "half" : undefined;
  if (!stage) return "";
  const who = view === "target" ? "you" : animal(b.target) ? "animal" : "person";
  return fill(varyLine(s, view === "target" ? b.target : listener(b), `fight:fading:${who === "you" ? "you" : "them"}`, FADING[who][stage]), b.attacker, b.target, view, {});
}

/** For an NPC, to everyone there. `by` is who remembers having read it. */
export function deathLine(s: AreaState, dead: Entity, by: Entity): string {
  return fill(varyLine(s, by, "fight:death", DEATH[animal(dead) ? "animal" : "person"], 6), by, dead, "room", {});
}
export function knockoutLine(s: AreaState, down: Entity, by?: Entity, cause: "blow" | "bleeding" = "blow"): string {
  const pool = KNOCKOUT[animal(down) ? "animal" : cause];
  return fill(varyLine(s, by ?? down, "fight:knockout", pool, 4), by ?? down, down, "room", {});
}
export function turnLine(s: AreaState, npc: Entity, target: Entity): Told {
  return tell(varyLine(s, target, "fight:turn", TURN[animal(npc) ? "animal" : "person"]), { attacker: npc, target } as Blow, {});
}
export function closeInLine(s: AreaState, attacker: Entity, target: Entity): Told {
  return tell(varyLine(s, attacker.kind === "player" ? attacker : target, "fight:close", CLOSE_IN[attacker.kind === "player" ? "you" : "they"]), { attacker, target } as Blow, {});
}

/** What enemies do besides hit you (squads.ts). {T} is who it's done to, {X} somebody or something else in it. */
export type Tactic = "aim" | "windup" | "flank" | "fallback" | "drag" | "pin" | "rally" | "grit" | "spring" | "patch" | "withdraw" | "run" | "falter" | "abandon" | "backing" | "whiff";
const TACTICS: Record<Tactic, Pool> = {
  aim: ["{A} [steady|steadies] {w} on {T}, taking careful aim", "{A} [stop|stops] moving, [let|lets] out a breath, and [sight|sights] on {T}", "{A} [settle|settles] into a crouch and [draw|draws] a bead on {T}", "{A} [track|tracks] {T} along {w}, in no hurry at all", "{A} [brace|braces] {w} and [line|lines] {T} up"],
  windup: ["{A} [draw|draws] back for a huge swing at {T}", "{A} [plant|plants] both feet and [haul|hauls] {w} right back", "{A} [raise|raises] {w} high over {T}", "{A} [coil|coils] up to put everything into the next one", "{A} [roll|rolls] {ap} shoulders and [heave|heaves] {w} up for a killing blow at {T}"],
  flank: ["{A} [slip|slips] round to get behind {T}", "{A} [circle|circles] wide, out of the corner of {T's} eye", "{A} [edge|edges] round toward {T's} back", "{A} [let|lets] the others keep {T} busy and [work|works] round the side"],
  fallback: ["{A} [fall|falls] back behind the others, bleeding", "{A} [stumble|stumbles] out of reach, holding {ap} side", "{A} [give|gives] ground and [let|lets] the others close up in front", "{A} [back|backs] off, one hand pressed to the wound"],
  drag: ["{A} [get|gets] {X} under the arms and [start|starts] to drag", "{A} [grab|grabs] {X} by the collar and [haul|hauls]", "{A} [stoop|stoops] for {X} and [take|takes] hold of both wrists", "{A} won't leave {X}, and [start|starts] pulling"],
  pin: ["{A} [fire|fires] past {T}, again and again, keeping {tp} head down", "{A} [put|puts] shot after shot into everything round {T}", "{A} [keep|keeps] {T} pinned with one shot after another", "{A} [shoot|shoots] every time {T} <look|looks> up"],
  rally: ["{A} [shout|shouts] the others back into line", "\"Hold together!\" {A} [bark|barks], and the others do", "{A} [point|points], [call|calls] names, and the rest close up", "{A} [steady|steadies] the others with a word"],
  grit: ["{A} [fling|flings] a handful of grit in {T's} face", "{A} [kick|kicks] dirt up into {T's} eyes", "{A} [scoop|scoops] up a fistful of dust and [throw|throws] it at {T}"],
  spring: ["{A} [spring|springs] back out of reach", "{A} [hop|hops] clear before {T} can answer", "{A} [dance|dances] away again, light on {ap} feet", "{A} [is|is] gone from there before {T} can turn"],
  patch: ["{A} [tie|ties] off {X} wound", "{A} [press|presses] a dressing onto {X} wound and [bind|binds] it tight", "{A} [wind|winds] a strip of cloth round {X} wound"],
  withdraw: ["{A} [signal|signals] the others to pull back", "\"That's enough. Out, all of you!\" {A} [start|starts] waving the others off", "{A} [whistle|whistles] twice, and the others begin to give ground", "{A} [look|looks] at who's left and [call|calls] it off"],
  run: ["{A} [have|has] had enough, and [run|runs] for it", "{A} [look|looks] round, [see|sees] how it's going, and [bolt|bolts]", "{ap'} nerve goes, and {A} [run|runs]", "{A} [turn|turns] and [run|runs] without looking back"],
  falter: ["{A} [look|looks] for a way out, [find|finds] none, and [falter|falters]", "{A} [back|backs] up until there's nowhere left to back to", "{A} [glance|glances] about for some way out of this, and there isn't one"],
  abandon: ["{A} [leave|leaves] {X} lying there", "{A} [step|steps] right over {X}", "{A} [look|looks] at {X}, and [leave|leaves] {Xo} to it"],
  backing: ["{A} [start|starts] backing toward the way out, still facing {T}", "{A} [give|gives] ground a step at a time, eyes on {T}"],
  whiff: ["{A} [swing|swings] at where {T} <were|was>, and [stagger|staggers] after it", "{A} [put|puts] everything into it, and {T} <aren't|isn't> there any more"],
};
/** Somebody's move, as told to whoever it's aimed at and to everybody else. `x`: what or who else is in it. */
export function tacticLine(s: AreaState, npc: Entity, kind: Tactic, target: Entity | undefined, more: { weapon?: string; x?: string; xo?: string } = {}): { target: string; room: string } {
  const reader = target?.player ? target : s.onlinePlayers()[0] ?? npc;
  const w = more.weapon ? plainWeapon(more.weapon) : undefined;
  const pool = agrees(TACTICS[kind], w?.short).filter((l) => (w || !l.includes("{w}")) && (target || !/\{(?:T|tp)/.test(l)));
  const line = varyLine(s, reader, `fight:${kind}`, pool.length ? pool : TACTICS[kind]);
  const say = (view: "target" | "room") => {
    const said = fill(line.replaceAll("{ap'}", pronoun(npc, "determiner", true)), npc, target ?? npc, view, { w: w && (w.own ? `=${more.weapon}` : w.short) })
      .replaceAll("{Xo}", more.xo ?? "them").replaceAll("{X}", more.x ?? "them");
    return `${said}.`;
  };
  return { target: say("target"), room: say("room") };
}

/** How it's going, said to the player when it turns. {way}: a way out nobody's standing in. */
export const TIDE = {
  dire: ["Things are looking dire. Maybe it's time to run.", "You're losing this. There's no shame in getting out.", "This is going badly, and it isn't getting better. Leaving looks good.", "You can see how this ends if you stay.", "It might be time to be somewhere else."],
  won: ["You've got the better of them now, and they know it.", "It's turning your way.", "They've stopped pushing. This one's yours if you want it.", "You can feel the fight going out of them."],
  way: ["The way {way} is still clear.", "Nobody's covering the way {way}.", "There's still a gap {way}."],
} as const;
