/**
 * Beyond the commands. "Dig out the old cellar" starts with a word the engine knows (digging is
 * searching), so the command would only answer that it can't find that. When a command fails that
 * way and the player plainly said more than it covers, the game master gets the whole line instead.
 * The command's own refusal is still what they read if the game master isn't available.
 *
 * Real refusals (no fire, no rope, not safe) are rules and stand. So do typos and simple misses:
 * "take lamp" where there's no lamp should cost nothing.
 */
import { plain } from "./markup";
import { AreaState, Out, isAlive, isAwake } from "./state";
import type { Entity } from "./types";

/** Answers that only mean "I couldn't match those words to anything". */
const NOT_UNDERSTOOD = /^(You don't see |You aren't carrying|You don't have "|You're not sure what "|Nobody like that|There's no \w+ here to |There's nobody here to |You find no readable |You can't tame that|You're already up|You don't know how to (?:make|build) |You can make now|One thing short|Nothing you can make)/;

/** Verbs that are never a typo for a command, though they look like one ("bury" / "buy"). */
const REAL_VERBS = new Set(("bury pray trick clear hang beg bait blind bluff bribe carve chain chase choke clog coax collect comfort cover crack " +
  "curse dam dare decorate deceive demand divert drain drown dump empty fake flood forge frame gag gather haunt heave herd hoist hold hunt lash " +
  "lure mark melt mend mock mourn nail plant plug poison pour preach pretend rig rob sabotage scare seal shave shove signal smear smoke snap " +
  "soak spill spread stack stage steer stuff surround swap swing tear tempt toss train wash weave wedge wrap wreck").split(" "));

/** Said of doing something to the world, these take almost any object. */
const PHYSICAL = new Set("dig drag push pull build make burn hide set light climb fix repair break smash cut feed fill hang track follow wake tie bind paint".split(" "));
/** Here "to", "from" and "with" are only grammar: "give beans to Kit". */
const EXCHANGE = new Set("give hand offer take get grab put drop buy sell trade talk speak tell attack hit kill shoot stab fight steal pick eat drink wear wield unlock show".split(" "));
/** Looking at something that isn't there is only ever a miss. */
const SENSES = new Set("look l examine x inspect compare read describe help go goto walk mail".split(" "));

const ARTICLES = new Set(["a", "an", "the", "some", "my", "their", "his", "her", "its"]);
/** Words that join an action to a purpose, a place or a condition no command has room for. */
const STRONG = new Set("across around into through against along between beneath until while then so if because unless without as using".split(" "));
const WEAK = new Set("to for from with of off out down up over under".split(" "));
const PLACED = new Set("in on by at near behind".split(" "));

/** Did they say more than a verb and its object? */
export function elaborate(line: string): boolean {
  const words = line.toLowerCase().replace(/[^a-z' ]+/g, " ").split(/\s+/).filter((w) => w && !ARTICLES.has(w));
  const verb = words[0] ?? "";
  const rest = words.slice(1);
  // "Look for", "talk to", "search for": part of the verb.
  const seeking = verb === "look" && rest[0] === "for";
  if (SENSES.has(verb) && !seeking) return false;
  if (rest.length > 1 && (rest[0] === "for" || rest[0] === "to" || rest[0] === "at")) rest.shift();
  if (verb === "dig") return rest.length > 0;
  if (verb === "build" || verb === "make") return rest.length > 1;
  if (rest.length > 1 && rest.some((w) => STRONG.has(w) || (w.length > 3 && w.endsWith("'s")))) return true;
  if (PHYSICAL.has(verb)) return rest.length > 2 && rest.some((w) => w === "and" || WEAK.has(w) || PLACED.has(w)) || (rest.length > 1 && (WEAK.has(rest[0]!) || WEAK.has(rest.at(-1)!)));
  return rest.length >= (EXCHANGE.has(verb) ? 5 : 4) && rest.some((w) => WEAK.has(w));
}

/**
 * Given what a command answered, hand the line to the game master if the command simply had no
 * room for it. `asked` is whether a question was already open before the command ran.
 */
export function beyond(s: AreaState, me: Entity, line: string, said: Out, asked: boolean, now: number): Out {
  if (!s.config.gm.enabled || !isAlive(me) || !isAwake(me, now) || me.conditions?.bound) return said;
  if (said.host.length || said.events.length || said.transfers.length || !said.messages.length) return said;
  if (said.messages.some((m) => m.to.length !== 1 || m.to[0] !== me.id)) return said;
  const text = said.messages.map((m) => plain(m.text)).join("\n");
  // A numbered choice is a better answer than a guess, unless it only asks "whom?" of a line that said more.
  if (/^\s*1\)/m.test(text) && !me.attrs?.pending) return said;
  const verb = line.trim().toLowerCase().split(/\s+/)[0] ?? "";
  const unknown = text.startsWith("I don't know '") && REAL_VERBS.has(verb) && line.trim().includes(" ");
  if (!unknown && !(NOT_UNDERSTOOD.test(text) && elaborate(line))) return said;
  // The command may have asked "whom?"; their next line isn't an answer to that.
  if (!asked && me.attrs?.pending) { delete me.attrs.pending; delete me.attrs.menu; s.touch(me); }
  const out = new Out();
  out.host.push({ type: "gm", player: me.name, text: line.trim(), attempt: true, fallback: said.messages.map((m) => m.text).join("\n") });
  return out;
}
