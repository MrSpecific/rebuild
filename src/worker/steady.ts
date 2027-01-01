/** Cloudflare marks failures that are worth another go (a dropped connection between objects, one restarting). */
const passing = (err: unknown): boolean => {
  const e = err as { retryable?: boolean; overloaded?: boolean } | undefined;
  return !!e?.retryable && !e.overloaded;
};

/** Ask another object, and ask again if it was only a hiccup. Only for questions, and for changes that do no harm twice. `ask` must get a new stub each time. */
export async function steady<T>(ask: () => Promise<T> | T, tries = 3, waitMs = 60): Promise<T> {
  for (let n = 1; ; n++) {
    try { return await ask(); }
    catch (err) {
      if (n >= tries || !passing(err)) throw err;
      await new Promise((r) => setTimeout(r, waitMs * n));
    }
  }
}
