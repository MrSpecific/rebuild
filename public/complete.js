// Tab completion for the web terminal. Pure functions, so they're tested in test/complete.test.ts.

/** The command the game suggested ("Did you mean 'stab'?"), or null. */
export function suggestionFrom(text) {
  const m = /Did you mean '(?:⟦cmd\|)?([^'⟧\s]+)[^⟧]*?⟧?'\?/.exec(text);
  return m ? m[1] : null;
}

/** Put the suggested verb in place of the one that failed, keeping the rest: "stbb dog" → "stab dog". */
export function applySuggestion(lastSent, suggestion) {
  const rest = lastSent.trim().split(/\s+/).slice(1).join(" ");
  return rest ? `${suggestion} ${rest}` : suggestion;
}

/**
 * Complete the last word of the input. The first word completes from commands, later words from
 * the names of things here and in your pack. Pressing Tab again (with the input unchanged) cycles.
 * Returns { value, cycle } or null when nothing matches.
 */
export function complete(value, cycle, commands, words, verbs = {}, targets = {}) {
  // Structured targets are handled by the picker. No matches (or an exact selection)
  // must not fall back to unrelated names from the room or inventory.
  if (targetVerb(value, verbs)) return null;
  if (cycle && value === cycle.shown && cycle.matches.length > 1) {
    const i = (cycle.i + 1) % cycle.matches.length;
    const shown = cycle.before + cycle.matches[i];
    return { value: shown, cycle: { ...cycle, i, shown } };
  }
  const m = /^(.*?)(\S*)$/s.exec(value);
  const before = m[1];
  const stem = m[2].toLowerCase();
  const pool = before.trim() ? words : usable(commands, targets);
  if (!stem && !before.trim()) return null;
  const matches = [...new Set(pool)]
    .filter((w) => w.startsWith(stem))
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  if (!matches.length) return null;
  const single = matches.length === 1;
  const shown = before + matches[0] + (single ? " " : "");
  return { value: shown, cycle: single ? null : { before, matches, i: 0, shown } };
}

/** The commands that have something to work on just now. */
function usable(commands, targets) {
  const idle = new Set((targets.idle || []).map((o) => o.fill));
  return idle.size ? commands.filter((c) => !idle.has(c)) : commands;
}

const prefixPatterns = new Map();
/** Match command words as the server does, retaining offsets in the user's original input. */
function prefixEnd(value, phrase) {
  if (!prefixPatterns.has(phrase)) {
    const escaped = phrase.trim().split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    prefixPatterns.set(phrase, new RegExp(`^\\s*${escaped.join("\\s+")}\\s+`, "i"));
  }
  return prefixPatterns.get(phrase).exec(value)?.[0].length;
}

/** Longest matching verb or phrase, shared by the picker and the Tab fallback guard. */
function targetVerb(value, verbs) {
  let best = null;
  for (const v of Object.keys(verbs)) {
    const at = prefixEnd(value, v);
    if (at !== undefined && (!best || at > best.at)) best = { verb: v, at };
  }
  return best;
}

const hit = (o, words) => {
  const hay = `${o.label} ${o.fill}`.toLowerCase();
  return words.every((w) => hay.includes(w));
};
const split = (text) => text.toLowerCase().trim().split(/\s+/).filter(Boolean);

/**
 * The second half of a command: once "give beans to " is typed, what comes next is a person.
 * Returns how much of `rest` the first half takes up and the kind to pick from now, or null.
 */
function secondHalf(rest, options) {
  const lower = rest.toLowerCase();
  const more = options.filter((o) => o.then);
  const exact = more.map(o => ({ at: prefixEnd(rest, o.fill), kind: o.then })).filter(o => o.at !== undefined).sort((a, b) => b.at - a.at)[0];
  if (exact) return exact;
  // Typed loosely: "give the beans to ".
  for (const join of new Set(more.map((o) => /\s(to|in|at|for)\s$/.exec(o.fill)?.[1]).filter(Boolean))) {
    const match = new RegExp(`\\s+${join}\\s+`).exec(lower), i = match?.index;
    if (i === undefined || i < 1) continue;
    const words = split(lower.slice(0, i)).filter((w) => !/^(the|a|an|my|some|\d+)$/.test(w));
    const o = words.length && more.find((x) => x.fill.endsWith(` ${join} `) && hit(x, words));
    if (o) return { at: i + match[0].length, kind: o.then };
  }
  return null;
}

/**
 * The target picker: once the input starts with a verb that acts on something ("talk to ",
 * "take ", "attack "), list the things it could act on, filtered by what's typed after it.
 * verbs maps verb or phrase → target kind; targets maps kind → [{ label, fill, then? }].
 * With `commands`, the start of a word lists the commands it could be.
 * Returns { prefix, options } or null.
 */
export function pickerFor(value, verbs, targets, commands = []) {
  const best = targetVerb(value, verbs);
  if (!best) return commandsFor(value, targets, commands, verbs);
  let kind = verbs[best.verb], at = best.at;
  for (let next; (next = secondHalf(value.slice(at), targets[kind] || [])); ) { at += next.at; kind = next.kind; }
  const prefix = value.slice(0, at);
  const partial = value.toLowerCase().slice(at).trim();
  const words = split(partial.replace(/^(?:the|a|an|some)\s+/, ""));
  const options = (targets[kind] || []).filter((o) => (kind === "radioChannels" ? o.fill.startsWith(partial.replace(/^#/, "")) : hit(o, words)));
  // Hide the list once what's typed is exactly a choice.
  if (options.length === 1 && options[0].fill.toLowerCase().trim() === partial) return null;
  return options.length ? { prefix, options } : null;
}

const MOST_COMMANDS = 6;

/** "tr" → trade, track, trip: whichever of them would do something here. */
function commandsFor(value, targets, commands, verbs) {
  const prefix = /^\s*/.exec(value)[0], stem = value.slice(prefix.length).toLowerCase();
  if (!/^[a-z]{2,}$/.test(stem) || commands.includes(stem) || verbs[stem]) return null;
  const options = usable(commands, targets).filter((c) => c.startsWith(stem))
    .sort((a, b) => a.length - b.length || a.localeCompare(b)).slice(0, MOST_COMMANDS)
    .map((c) => ({ label: c, fill: verbs[c] && targets[verbs[c]]?.length ? `${c} ` : c }));
  return options.length ? { prefix, options } : null;
}
