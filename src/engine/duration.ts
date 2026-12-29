/** Readable elapsed time on the world clock; actual deadlines stay unchanged. */
export function durationWords(minutes: number): string {
  let left = Math.max(0, Math.ceil(minutes));
  const parts: string[] = [];
  for (const [size, unit] of [[1440, "day"], [60, "hour"], [1, "minute"]] as const) {
    const n = Math.floor(left / size);
    if (n) parts.push(`${n} ${unit}${n === 1 ? "" : "s"}`);
    left %= size;
  }
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "less than a minute";
}
