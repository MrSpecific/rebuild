/** Fictional identities; independent of professions, faction, ability and temperament. */
import { CHARACTERS } from "./characters";
import { PRONOUNS, personText, voicePronouns } from "./pronouns";
import type { Entity } from "./types";

export type Heritage = "Black" | "White" | "Latino" | "East Asian" | "South Asian" | "Middle Eastern or North African" | "Indigenous" | "Pacific Islander" | "mixed heritage";
export interface NpcIdentity {
  gender: "woman" | "man" | "nonbinary" | "unspecified";
  /** Background, not something a stranger can infer by looking. */
  transgender?: boolean;
  heritage?: Heritage;
  /** A modest physical detail, only shown during a closer look. */
  appearance?: string;
}

/** Explicit additions to these fictional characters' biographies, preserving established pronouns. */
export const AUTHORED_IDENTITIES: Record<string, NpcIdentity> = {
  mara: { gender: "woman", heritage: "Black", appearance: "Mara has deep brown skin and tightly curled hair pinned clear of her face." },
  old_tom: { gender: "man", heritage: "White" },
  who_mavis_chen: { gender: "woman", heritage: "East Asian", appearance: "Mavis has light brown skin and straight black hair going silver at the temples." },
  who_leon_saye: { gender: "man", transgender: true, heritage: "Black", appearance: "Leon has dark brown skin and close-cropped curls." },
  who_oren_pike: { gender: "man", heritage: "White" },
  who_nell_mercer: { gender: "woman", transgender: true, heritage: "White", appearance: "Nell has fair, freckled skin and a loose braid tucked into her cardigan." },
  who_rosa_bellamy: { gender: "woman", heritage: "Latino", appearance: "Rosa has warm brown skin and thick, wavy hair tied back with a scrap of blue cloth." },
  who_dev_okafor: { gender: "man", heritage: "Black", appearance: "Dev has deep brown skin and a short beard threaded with grey." },
  who_kit_rowan: { gender: "nonbinary", heritage: "mixed heritage", appearance: "Kit has brown skin, scattered freckles, and short dark curls." },
  who_mina_solis: { gender: "woman", heritage: "Latino" },
  who_cal_danner: { gender: "man", heritage: "South Asian", appearance: "Cal has medium-brown skin and dark hair cropped short at the sides." },
  who_ellis_venn: { gender: "nonbinary", heritage: "Pacific Islander", appearance: "Ellis has brown skin and thick black hair tied at the nape." },
  who_ruth_belden: { gender: "woman", heritage: "Indigenous" },
  who_juniper_vale: { gender: "nonbinary", transgender: true, heritage: "mixed heritage" },
  who_skye_halloran: { gender: "nonbinary", heritage: "White" },
};

/** A cast-design mix, not census claims. Each roll is independent of role and game mechanics. */
const HERITAGES: [Heritage, number, string[]][] = [
  ["White", 30, ["fair", "light", "olive"]], ["Black", 18, ["deep brown", "dark brown", "medium-brown"]],
  ["Latino", 16, ["light brown", "warm brown", "olive"]], ["East Asian", 10, ["fair", "light brown", "olive"]],
  ["South Asian", 8, ["medium-brown", "deep brown", "olive"]], ["Middle Eastern or North African", 6, ["olive", "light brown", "brown"]],
  ["Indigenous", 5, ["light brown", "brown", "medium-brown"]], ["Pacific Islander", 3, ["brown", "medium-brown", "deep brown"]],
  ["mixed heritage", 4, ["fair", "olive", "light brown", "deep brown"]],
];
function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}
export function generatedIdentity(seed: string): NpcIdentity {
  const g = hash(`${seed}:gender`) % 100;
  const gender = g < 44 ? "woman" : g < 88 ? "man" : "nonbinary";
  let r = hash(`${seed}:heritage`) % 100;
  const row = HERITAGES.find(([, weight]) => (r -= weight) < 0)!;
  const skin = row[2][hash(`${seed}:skin`) % row[2].length]!;
  // Hair and build already come from the variety tables; don't contradict their details.
  const appearance = `{Subject} {have} ${skin} skin.`;
  return { gender, transgender: hash(`${seed}:trans`) % 100 < 6, heritage: row[0], appearance };
}

/** Called on spawn and save migration. Never rerolls an existing identity or player preference. */
export function ensureNpcIdentity(e: Entity, template?: Pick<Entity, "name" | "npc" | "pronouns">): boolean {
  if (!e.npc || !["survivor", "trader", "guard", "raider"].includes(e.npc.role ?? "")) return false;
  if (e.npc.identity && e.pronouns) return false;
  const authored = Object.values(CHARACTERS).find(c => c.appliesTo.templates?.includes(e.template ?? ""));
  const authoredIdentity = AUTHORED_IDENTITIES[e.template ?? ""];
  const generic = !authored && /^(?:an?|the|some)\s/i.test(template?.name ?? e.name);
  e.npc.identity ??= structuredClone(authoredIdentity ?? template?.npc?.identity ?? (generic ? generatedIdentity(e.id) : { gender: "unspecified" }));
  e.pronouns ??= template?.pronouns ? structuredClone(template.pronouns) : authored && voicePronouns(authored.voice) || { ...PRONOUNS[
    e.npc.identity.gender === "woman" ? "she/her" : e.npc.identity.gender === "man" ? "he/him" : "they/them"]! };
  return true;
}

export const identityAppearance = (e: Entity): string => personText(e, e.npc?.identity?.appearance ?? "");
