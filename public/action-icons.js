/**
 * The picture on a button, chosen by the command it sends, so the same action looks the same wherever
 * it's offered. A new command needs a row here; one without is drawn as words alone.
 */
const VERBS = {
  // Things
  inspect: "search", examine: "search", search: "search", look: "eye", eat: "eat", drink: "glass", light: "flame", douse: "douse", refill: "fuel", fill: "drop",
  wield: "fist", wear: "shirt", remove: "undress", stow: "stow", get: "take-out", take: "take-out", open: "pack", drop: "drop-item", value: "price",
  modify: "tune", sharpen: "whetstone", clean: "cloth", wax: "jar", reload: "ammo", repair: "wrench", improve: "star", read: "book", radio: "radio",
  use: "hand-one", bandage: "bandage", set: "trap", pitch: "tent", plant: "sprout", harvest: "basket", gather: "basket", forage: "basket", split: "axe", chop: "axe", saw: "saw",
  play: "music", craft: "hammer", build: "hammer", cook: "pot", brew: "barrel", distill: "vial", preserve: "jar", dig: "shovel", fish: "rod",
  // Fighting
  attack: "sword", stab: "knife", slash: "slash", bash: "club", club: "club", shoot: "shoot", punch: "fist", unarmed: "fist", throw: "throw", grapple: "hands-two",
  choke: "choke", subdue: "star", struggle: "break-free", flee: "run", advance: "advance", retreat: "retreat", cover: "shield", aim: "locate",
  // Yourself, and getting about
  wait: "wait", wake: "wake", stand: "stand", rest: "bench", sleep: "bedroll", sneak: "sneak", exercise: "weight", train: "weight", meditate: "stand",
  visit: "walk", travel: "walk", auto: "walk", navigate: "route", pause: "pause", resume: "play", journey: "play", stop: "stop",
  // People
  talk: "message", message: "message", party: "friend-add", share: "share", bookmark: "bookmark",
};
/** Where the first word isn't enough to tell. Looked at in order, before the verbs. */
const PHRASES = [
  [/^fish bait\b/, "worm"], [/^recipes medicine\b/, "mortar"], [/^(?:brew|preserve) collect\b/, "take-out"], [/^preserve status\b/, "wait"],
  [/^look in\b/, "pack"], [/^stop sneaking\b/, "walk"], [/^turn back\b/, "u-turn"], [/^carry on\b/, "walk"], [/^turn off\b/, "fork"],
  [/^friend (?:add|accept)\b/, "friend-add"], [/^friend (?:remove|decline|cancel)\b/, "friend-remove"],
];
/** The same command can mean two things, told apart by what the button says. */
const LABELS = { "Put away": "stow", Bandage: "bandage", "Batch status": "wait", Retrieve: "take-out" };

export function actionIcon(cmd = "", label = "") {
  const said = cmd.trim().toLowerCase();
  return LABELS[label] ?? PHRASES.find(([words]) => words.test(said))?.[1] ?? (Object.hasOwn(VERBS, said.split(/\s/)[0]) ? VERBS[said.split(/\s/)[0]] : undefined);
}
/** Every picture used here, for checking that each one is drawn. */
export const ACTION_ICONS = [...new Set([...Object.values(VERBS), ...PHRASES.map(([, name]) => name), ...Object.values(LABELS)])];
