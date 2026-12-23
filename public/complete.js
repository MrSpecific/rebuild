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
export function complete(value, cycle, commands, words, verbs = {}) {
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
  const pool = before.trim() ? words : commands;
  if (!stem && !before.trim()) return null;
  const matches = [...new Set(pool)]
    .filter((w) => w.startsWith(stem))
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  if (!matches.length) return null;
  const single = matches.length === 1;
  const shown = before + matches[0] + (single ? " " : "");
  return { value: shown, cycle: single ? null : { before, matches, i: 0, shown } };
}

/** Longest matching verb or phrase, shared by the picker and the Tab fallback guard. */
function targetVerb(value, verbs) {
  const lower = value.toLowerCase();
  let best = null;
  for (const v of Object.keys(verbs)) {
    if (lower.startsWith(v + " ") && (!best || v.length > best.length)) best = v;
  }
  return best;
}

/**
 * The target picker: once the input starts with a verb that acts on something ("talk to ",
 * "take ", "attack "), list the things it could act on, filtered by what's typed after it.
 * verbs maps verb or phrase → target kind; targets maps kind → [{ label, fill }].
 * Returns { prefix, options } or null.
 */
export function pickerFor(value, verbs, targets) {
  const best = targetVerb(value, verbs);
  if (!best) return null;
  const prefix = value.slice(0, best.length + 1);
  const partial = value.toLowerCase().slice(best.length + 1).trim();
  const words = partial.split(/\s+/).filter(Boolean);
  const all = targets[verbs[best]] || [];
  const options = all.filter((o) => {
    if (verbs[best] === "radioChannels") return o.fill.startsWith(partial.replace(/^#/, ""));
    const hay = `${o.label} ${o.fill}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  // Hide the list once what's typed is exactly a choice.
  if (options.length === 1 && options[0].fill.toLowerCase() === partial) return null;
  return options.length ? { prefix, options } : null;
}
