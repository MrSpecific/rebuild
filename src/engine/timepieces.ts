/** Watches, clocks and a pocket sundial. What they tell you, and when, is in telling-time.ts. */
import type { Template } from "./content";

/**
 * How a timepiece is read. "worn": on your wrist. "carried": on you, not buried in a bag, or standing in the room.
 * "sun": carried, outdoors, while there's a shadow.
 */
export type Reading = "worn" | "carried" | "sun";

const piece = (name: string, keywords: string[], desc: string, weight: number, value: number, read: Reading, extra: Record<string, unknown> = {}): Template => ({
  kind: "item", name, keywords, desc, item: { weight, value },
  ...(read === "worn" ? { wearable: { slot: "wrist" as const, carry: 0 } } : {}),
  attrs: { tags: ["clock"], category: "tools", reading: read, ...extra },
});

export const TIMEPIECES: Record<string, Template> = {
  digital_watch: piece("a digital wristwatch", ["digital watch", "digital wristwatch", "wristwatch", "watch"],
    "Black plastic, a scratched face, and a tiny light for the dark. The alarm still goes off at 6:10 for somebody.", 0.05, 16, "worn", { glows: true }),
  wind_up_watch: piece("a wind-up wristwatch", ["wind-up watch", "wind-up wristwatch", "wristwatch", "watch"],
    "Steel, on a cracked leather strap. Engraved on the back: FOR 25 YEARS. It wants winding every morning, and it's never been wrong.", 0.06, 24, "worn"),
  dive_watch: piece("a dive watch", ["dive watch", "diving watch", "wristwatch", "watch"],
    "Heavy steel, thick glass, and hands that glow a soft green. The bezel clicks round like a safe.", 0.15, 48, "worn", { glows: true }),
  pocket_watch: piece("a silver pocket watch", ["pocket watch", "silver watch", "watch"],
    "It opens with a click. Inside the lid is a photograph worn down to two pale ovals.", 0.12, 34, "carried"),
  alarm_clock: piece("a wind-up alarm clock", ["alarm clock", "wind-up clock", "clock"],
    "Two brass bells on top and a tick you can hear across a room. The kind of thing that makes a shelf into a home.", 0.4, 14, "carried"),
  pocket_sundial: piece("a brass pocket sundial", ["pocket sundial", "sundial"],
    "A folding brass plate with a compass set in it and a little gnomon that stands up on a hinge. Never needs winding.", 0.1, 20, "sun"),
};

export const TIMEPIECE_STOCK = Object.keys(TIMEPIECES);
export const TIMEPIECE_STARTER_STOCK = ["digital_watch"];
