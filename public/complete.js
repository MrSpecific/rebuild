// Tab completion for the web terminal. Pure functions, so they're tested in test/complete.test.ts.

/** The command the game suggested ("Did you mean 'stab'?"), or null. */
export function suggestionFrom(text) {
  const m = /Did you mean '([^']+)'\?/.exec(text);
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
export function complete(value, cycle, commands, words) {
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
