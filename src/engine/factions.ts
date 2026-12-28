/**
 * Factions: who holds power out here, what each of them wants, and where a player stands with them.
 *
 * There is no good or evil score. Each player has a standing with each faction (-100..100), moved
 * by what they do:
 * - to its people: hurting, robbing, helping and giving (relationships.ts, missions.ts);
 * - in its interests: jobs (QuestDef.rewards.standing), shared efforts (PlotDef.sides), choices in
 *   conversation ({ standing }) and work on scenery (SceneryAction.standing);
 * - to its friends and enemies, who hear about it (`ties`), and to people in general, judged by
 *   what the faction cares about (`values`). Hearsay only goes so far either way (HEARSAY).
 *
 * Nobody announces it. It shows in who nods, who sells to you, which gates open, who steps in when
 * you're attacked, and who comes looking for you. Grudges cool slowly; friendship doesn't.
 *
 * Every faction is trying to live through the same thing. `wants` and `because` are for writers and
 * the game master: whatever a faction does, it should follow from those.
 */
import { lookupArea } from "./bookmarks";
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { varyLine } from "./narration";
import type { DeedKind } from "./reputation";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { expected } from "./runs";
import { canSee } from "./stealth";
import type { Entity, Exit } from "./types";

export interface FactionDef {
  id: string;
  /** As people say it, mid-sentence: "the Continuity". */
  name: string;
  /** Words that mean them, when asked about. */
  keywords: string[];
  /** Where they are (atlas.ts regions). Deeds elsewhere don't reach them. */
  regions: string[];
  wants: string;
  /** Why they do the hard things they do. */
  because: string;
  /** How much they care how a player treats people in general, -1..1. */
  values: Partial<Record<DeedKind, number>>;
  /** How they feel about others, -1..1. Help or harm to those others counts with them too. */
  ties: Record<string, number>;
  /** Their fighters go for a player on sight at this standing or below. */
  strikesAt: number;
  /** Who they send after somebody they badly want, if anyone. */
  hunts?: { templates: string[]; line: string };
  /** What everybody else says about them. */
  outsiders: string[];
  /** What their own people say about themselves. */
  members: string[];
  /** What one of them does as somebody they've heard of walks in, after their name. */
  notices: { good: string[]; bad: string[] };
  /** What one of them says to somebody they've heard of. */
  says: { good: string[]; bad: string[] };
  /** 'reputation': where you stand, from trusted to hunted. */
  stands: { trusted: string; liked: string; disliked: string; enemy: string };
}

export const FACTIONS: Record<string, FactionDef> = {
  continuity: {
    id: "continuity", name: "the Continuity", keywords: ["continuity", "feds", "fed", "federals", "government", "army", "regulars", "administrator"],
    regions: ["pacific_northwest", "heartland"],
    wants: "Everyone counted, carded and working, under the last of the United States government, until there is a country to hand back.",
    because: "They hold the last cold stores of vaccine and the last working chain of command, and three hundred mouths of their own. They saw what the first winter did to places nobody was in charge of. They believe that if the chain breaks once it never comes back, so every cruelty is temporary, and has been for years.",
    values: { violence: 0.1, protection: 0.4, kindness: 0, word: 0.4, theft: 0.6 },
    ties: { canada: -0.4, mexico: -0.5, commons: -0.8, council: -0.7, redoubt: -0.5, rust_gang: -0.6, vancouver: -0.3 },
    strikesAt: -45,
    hunts: { templates: ["cont_regular", "cont_regular"], line: "An engine idles somewhere close, then cuts out. Two Continuity soldiers come round the corner, comparing you with a sheet of paper." },
    outsiders: [
      "They'll register you and give you a work assignment. Ask what you're agreeing to before you take the card.",
      "A relative of mine went to ask about supplies and ended up staying. I hear from her, but not often enough to know how she's doing.",
      "The roads they patrol have been easier to travel. I still don't like having to explain every trip.",
      "They have medicine in cold storage. Getting permission to use it can take longer than people can afford to wait.",
    ],
    members: [
      "We keep the records and supplies together. If we lose those, starting again gets harder.",
      "I know people resent the rules. I still think we need a way to account for what comes in and where it goes.",
      "The restrictions were meant to be temporary. I'd like a clearer answer about when they'll end.",
    ],
    notices: { good: ["checks a list, finds you on it, and stands a little straighter.", "nods, the way you'd nod to somebody's nephew."], bad: ["looks at you, then at a sheet of paper, then at you.", "unclips something from their belt, in no hurry."] },
    says: { good: ["I've heard good reports about your work. Thank you.", "People here know you've helped us. It's good to see you again."], bad: ["There are concerns about you in the reports. I need you to keep your distance.", "I know your name. If you have business here, say what it is."] },
    stands: { trusted: "The Continuity has you down as one of its own.", liked: "The Continuity has you on its good list.", disliked: "The Continuity has started a file on you.", enemy: "The Continuity wants you, and has a sheet of paper that says so." },
  },
  canada: {
    id: "canada", name: "the Canadians", keywords: ["canadians", "canadian", "canada", "ship", "navy"],
    regions: ["pacific_northwest"],
    wants: "The rivers open, the sick treated, and nobody shooting, for as long as Ottawa, or whoever answers for it now, lets them stay.",
    because: "They were sent to stop disease coming north and found they couldn't do that from behind a border. Their orders forbid them to take sides, and the ship is the only one they have. So they'll treat anyone, and stand and watch things they'll dream about.",
    values: { violence: 1, protection: 0.4, kindness: 1, word: 0.6, theft: 0.5 },
    ties: { mexico: 0.6, commons: 0.3, council: 0.3, continuity: -0.2, rust_gang: -0.5, vancouver: 0.4 },
    strikesAt: -75,
    outsiders: [
      "They treated my brother and didn't ask us for payment. We were relieved to find someone who could help.",
      "Their orders limit when they'll intervene. That's hard to accept when you're the one asking for protection.",
      "I don't know how long the ship will stay. A lot of people depend on the help they're giving.",
    ],
    members: [
      "We're here to provide relief. We aren't taking over the settlements we visit.",
      "We treat whoever needs help. We also need people to keep weapons out of the treatment area.",
      "Some of us want to go home. Some want to stay until there's someone to take over. It's a difficult conversation.",
    ],
    notices: { good: ["looks up, and is plainly pleased to see you.", "raises a mug at you."], bad: ["quietly moves to stand between you and the beds.", "stops smiling, and it seems to cost them something."] },
    says: { good: ["People aboard have spoken well of you. I appreciate what you've done.", "It's good to see you again. Your help hasn't been forgotten."], bad: ["We'll still help if you need treatment. That doesn't mean people here trust you.", "I've heard the reports about you. Please keep your distance while we talk."] },
    stands: { trusted: "There's always a bunk for you with the Canadians.", liked: "The Canadians think you're decent.", disliked: "The Canadians are polite to you, and count the scalpels after.", enemy: "The Canadians would put you off the ship, if you ever got on it." },
  },
  mexico: {
    id: "mexico", name: "the Mexican relief column", keywords: ["mexicans", "mexican", "mexico", "column", "captain", "convoy"],
    regions: ["heartland"],
    wants: "To feed whoever is hungry along the road, and take home whoever wants to go.",
    because: "They were sent north to bring back their own people from the fields and packing sheds, with fuel for one journey. They stopped to feed a town on the way. Every town they feed costs them miles, and there are families in the trucks who were promised home.",
    values: { violence: 0.8, protection: 0.7, kindness: 1, word: 0.8, theft: 0.6 },
    ties: { canada: 0.6, continuity: -0.6, council: 0.4, commons: 0.4, rust_gang: -0.6, ash_circle: -0.4 },
    strikesAt: -65,
    outsiders: [
      "Their mechanic helped repair our water truck. Asked us to keep a record of what we'd changed, for whoever fixes it next.",
      "They took diesel from our store and left a signed receipt. We needed that fuel too. I'd like to know who can make that right.",
      "There's a passenger list at the camp. If you're looking for someone, they check the names with you.",
      "The scouts came back to correct their directions. The road was open when they'd passed, but a crossing had washed out.",
      "They're staying longer than they planned. Some of the passengers want to help here; others just want to leave.",
    ],
    members: [
      "We came to find people and arrange transport south. Some have decided to stay. We record that too, so nobody keeps searching for them.",
      "We check the passenger count and the fuel together. Having room in a truck isn't the same as being able to get it home.",
      "The work changes with the stop. Guard duty here, repairs tomorrow, helping at the kitchen when they need hands.",
      "I want to keep helping here. I also want us to set a departure date we can actually keep.",
      "If you know a road, tell the scouts when you last used it. An old report can be worse than no report.",
      "We don't all agree with the captain. We still have to give people a clear answer about what happens next.",
    ],
    notices: { good: ["recognizes you and waves you over.", "sets their work aside to hear what you have to say."], bad: ["keeps a little distance while watching your hands.", "asks another soldier to stay nearby." ] },
    says: { good: ["Your help made a difference. I've put it in the handover notes so the next shift knows.", "Good to see you. Do you have news from the road?", "We've had a difficult week. I appreciate you coming back."], bad: ["You can use the kitchen. Stay out of the vehicles and stores.", "I know what happened. If you need something, ask me from there.", "We'll hear you out, but someone will stay with you while you're here."] },
    stands: { trusted: "The Mexican relief column trusts you with its people and supplies.", liked: "The Mexican relief column welcomes your help.", disliked: "The Mexican relief column keeps you under watch.", enemy: "The Mexican relief column considers you a threat to the convoy." },
  },
  redoubt: {
    id: "redoubt", name: "the Redoubt", keywords: ["redoubt", "preppers", "prepper", "marshal", "patriots"],
    regions: ["pacific_northwest"],
    wants: "Their own people fed, armed and left alone, behind their own gate, whatever becomes of everybody else.",
    because: "They spent twenty years being laughed at for the cellar. The first winter they opened the gate to two hundred strangers, and by March they had buried thirty-one of their own, most of them children. They have a rule now, and a good many old hatreds have found it comfortable to live in.",
    values: { violence: 0, protection: 1, kindness: -0.1, word: 1, theft: 1 },
    ties: { continuity: -1, commons: -0.6, council: -0.8, canada: -0.5, rust_gang: -0.7, vancouver: 0.3 },
    strikesAt: -40,
    hunts: { templates: ["redoubt_rifle", "redoubt_rifle"], line: "A twig goes, up the slope, and then another. Two people with rifles step out of the trees, and neither of them is lost." },
    outsiders: [
      "They had supplies when most of us didn't. Getting them to share was another matter.",
      "They trade at the gate, but they're very careful about who they deal with.",
      "My sister lives there. Visiting her takes more asking than it used to.",
      "They sent food when children here were sick. I wish they'd talk to us more often, instead of only when things get desperate.",
    ],
    members: [
      "We prepared because we thought something like this could happen. I wish more of the supplies had lasted.",
      "We lost people after opening the gates that first winter. I can't forget that when someone asks us to do it again.",
      "I want our own people fed first. I know what that means for someone waiting outside.",
    ],
    notices: { good: ["touches the brim of their hat.", "lets the rifle hang, which up here is a hug."], bad: ["works the bolt, slowly, so you'll hear it.", "watches you the way you'd watch weather."] },
    says: { good: ["You've kept your word with us. That matters here.", "People here know you. We're glad to see you back."], bad: ["You're not welcome this close. Keep your distance.", "I haven't forgotten what's happened. Tell me what you want from there."] },
    stands: { trusted: "The Redoubt has cut you a key.", liked: "The Redoubt reckons you're sound.", disliked: "The Redoubt keeps you on the far side of the gate.", enemy: "The Redoubt shoots at people who look like you, to save time." },
  },
  commons: {
    id: "commons", name: "the Commons", keywords: ["commons", "anarchists", "anarchist", "kitchen"],
    regions: ["pacific_northwest"],
    wants: "Everybody fed, nobody in charge, and no locked door between a hungry person and a full shelf.",
    because: "In the first year the kitchens that asked no questions kept more people alive than anyone with a plan. They've never forgotten it. It also means that nobody can promise anything on behalf of anybody, a decision takes all night, and what they 'free' from somebody's locked store was sometimes somebody's winter.",
    values: { violence: 0.9, protection: 0.5, kindness: 1, word: 0.7, theft: 0.2 },
    ties: { continuity: -1, council: 0.4, redoubt: -0.6, canada: 0.3, mexico: 0.5, rust_gang: -0.4 },
    strikesAt: -60,
    outsiders: [
      "They'll feed you without asking where you've come from. I've seen people arrive too tired to explain.",
      "They opened a locked store to feed the neighborhood. The owner had been keeping it for winter. People still argue about that.",
      "There isn't one person who can answer for all of them. It can take a while to work out who's handling something.",
    ],
    members: [
      "We don't ask people to earn a meal before they eat. That's important to me.",
      "We try to make decisions together. It can take too long, but I want people to have a say.",
      "If you want to help, ask what needs doing. There are usually more jobs than hands.",
    ],
    notices: { good: ["shoves up to make room on the bench.", "throws you an apple without looking to see if you're ready."], bad: ["says your name, not to you.", "stops talking, and then everybody does, one at a time."] },
    says: { good: ["I'm glad you came back. People appreciate your help.", "It's good to see someone we can count on."], bad: ["You can still eat here. People may not want your company afterward.", "We haven't forgotten the trouble. Please give people some space."] },
    stands: { trusted: "The Commons would argue about anything but you.", liked: "You've a hook by the door at the Commons.", disliked: "The Commons feeds you, and doesn't sit with you.", enemy: "The Commons has your face chalked up on the wall, and not as decoration." },
  },
  council: {
    id: "council", name: "the Workers' Council", keywords: ["council", "communists", "communist", "workers", "union", "shipyard"],
    regions: ["pacific_northwest"],
    wants: "The yards, the kilns and the mills running again, owned by the people who run them, with the same plate for everyone who works.",
    because: "They came out of the dockers' union, which already knew how to feed a strike. Rations by the hour worked is how they got through two winters without losing anybody to hunger. It has made them proud, fond of minutes and motions, and hard on anyone who can't show what they did today.",
    values: { violence: 0.6, protection: 0.7, kindness: 0.6, word: 1, theft: 1 },
    ties: { continuity: -0.8, commons: 0.4, redoubt: -0.7, canada: 0.3, mexico: 0.4, rust_gang: -0.7, vancouver: 0.2 },
    strikesAt: -55,
    outsiders: [
      "The people running the meetings queue for food with everyone else. I respect that.",
      "They need skilled workers, and they're willing to teach. They do expect you to keep showing up.",
      "They helped us with repairs. It took a meeting first, but the crew arrived when they said it would.",
    ],
    members: [
      "The people doing the work should have a say in how the yards are run. That's what we're trying to keep.",
      "Sharing the supplies means we need a fair account of the work. We don't always agree about how to keep it.",
      "I've lost plenty of votes. I stay because I still get to speak at the next meeting.",
    ],
    notices: { good: ["gives you the nod they give each other.", "says, \"All right,\" which from them is a speech."], bad: ["folds their arms.", "writes something down, and underlines it."] },
    says: { good: ["Your help came up at the meeting. People were grateful.", "Some of the crew asked how you were getting on. It's good to see you."], bad: ["People here have concerns about you. We need to talk before you go any farther.", "We've had enough trouble. Tell me what you need, and keep clear of the work."] },
    stands: { trusted: "The Workers' Council would strike for you.", liked: "The Workers' Council has you in the minutes, favourably.", disliked: "There's been a motion about you at the Workers' Council.", enemy: "The Workers' Council has voted on you, and it wasn't close." },
  },
  vancouver: {
    id: "vancouver", name: "the Vancouver militia", keywords: ["militia", "vancouver"],
    regions: ["pacific_northwest"],
    wants: "The bridge shut and the town behind it fed.",
    because: "They shut the bridge to keep trouble out and found they'd shut themselves in with too little to eat. Saying so feels like opening the door.",
    values: { violence: 0.6, protection: 0.6, kindness: 0.4, word: 0.6, theft: 0.8 },
    ties: { continuity: -0.4, redoubt: 0.3, rust_gang: -0.7, canada: 0.3 },
    strikesAt: -50,
    outsiders: [
      "Most of the militia lived nearby before all this. Guarding the bridge became their work.",
      "They've kept the crossing closed so long that even ordinary deliveries are difficult.",
    ],
    members: [
      "We're responsible for the bridge. I know people on both sides are tired of being stopped.",
      "I want the town safe. I also want food to get through. Those shouldn't be impossible things to ask for together.",
    ],
    notices: { good: ["lifts two fingers off the rifle."], bad: ["shifts the rifle so you can see all of it."] },
    says: { good: ["We know you've helped. Thank you for coming back.", "Good to see a familiar face. How was the road?"], bad: ["Stay back. You're not welcome at the crossing.", "I know who you are. Don't come any closer."] },
    stands: { trusted: "The Vancouver militia would open the door for you.", liked: "The Vancouver militia knows you as a friend.", disliked: "The Vancouver militia has your description.", enemy: "The Vancouver militia will shoot before it shouts." },
  },
  rust_gang: {
    id: "rust_gang", name: "the Rust Gang", keywords: ["rust gang", "rust"],
    regions: ["pacific_northwest", "heartland"],
    wants: "Whatever you've got.",
    because: "Most of them were turned away from somebody's gate first. The gang takes anyone, feeds them that night, and asks what they'll do for it in the morning.",
    values: { violence: -0.3, protection: -0.4, kindness: 0, word: 0.2, theft: -0.3 },
    ties: { continuity: -0.5, redoubt: -0.4, council: -0.4, vancouver: -0.4 },
    strikesAt: -40,
    outsiders: [
      "Some of them joined because they had nowhere else to go. That doesn't make traveling past them any safer.",
      "They take supplies from travelers. I try to find out where they've been seen before I set out.",
    ],
    members: [
      "They took me in when I needed food. I know that isn't the whole story, but it's why I stayed at first.",
      "Everyone brings something back. You don't want to be the one who keeps arriving empty-handed.",
    ],
    notices: { good: ["jerks their chin at you, and looks for somebody else to rob."], bad: ["grins, with nothing behind it."] },
    says: { good: ["You're all right with us. Keep it that way.", "I've heard you've been useful. Good to put a face to the name."], bad: ["We know what you've done. Don't expect a welcome here.", "I'd be careful about coming back this way if I were you."] },
    stands: { trusted: "The Rust Gang counts you as family, God help you.", liked: "The Rust Gang lets you by.", disliked: "The Rust Gang knows your face.", enemy: "The Rust Gang has put a price on you, in tyres." },
  },
  ash_circle: {
    id: "ash_circle", name: "the Ash Circle", keywords: ["ash circle", "circle", "zealots"],
    regions: ["heartland"],
    wants: "The old world burned down to the ground, so that nobody goes back to living in it.",
    because: "They have each lost everything once and found that the fear stopped. They think they're offering you that.",
    values: { violence: 0, protection: -0.2, kindness: 0.2, word: 0.2, theft: 0 },
    ties: { continuity: -0.6, mexico: -0.2 },
    strikesAt: -40,
    outsiders: [
      "They talk about letting go of the past, but they burn things other people still need. That's what frightens me.",
      "Some joined after losing their homes. I understand wanting company. I don't understand wanting to burn what remains.",
    ],
    members: [
      "I thought giving things up would make me less afraid of losing them. Some days it has helped.",
      "We believe trying to rebuild the old world will bring its troubles back. I know you may not see it that way.",
    ],
    notices: { good: ["smiles at you as if you'd come home."], bad: ["looks sorry for you."] },
    says: { good: ["I'm glad you've come back. There's more I'd like to talk about.", "People here have spoken well of you. I hope you'll stay a while."], bad: ["We know you've opposed us. What have you come here for?", "I don't think we understand each other. Keep your distance for now."] },
    stands: { trusted: "The Ash Circle thinks you understand.", liked: "The Ash Circle has hopes of you.", disliked: "The Ash Circle prays for you, and it isn't a kindness.", enemy: "The Ash Circle has a fire with your name on it." },
  },
};

export const STANDING = {
  liked: 20,
  trusted: 50,
  /** How much of a standing shows in what one member thinks of you. */
  opinion: 0.6,
  /** Hearsay about friends, enemies and strangers: how much of it counts, and how far it alone can take you. */
  tieShare: 0.4,
  deedShare: 0.15,
  hearsayMax: 25,
  hearsayMin: -35,
  /** What their own people's hurts cost. */
  struck: -5,
  killed: -20,
  killedUnseen: 0,
  robbed: -8,
  /** A job done for one of them, when the job doesn't say. */
  job: 10,
  /** Grudges cool this much a game day, down to being merely disliked. */
  coolsPerDay: 1.5,
  coolsTo: -20,
  /** Their fighters stand beside you from here up. */
  allyAt: 35,
  /** How far below strikesAt before they send somebody, how often at most, and how likely on any arrival. */
  huntBelow: 15,
  huntGap: 60 * HOUR,
  huntChance: 0.2,
  huntStays: 3 * HOUR,
  /** How long before one of a faction's people brings your standing up again. */
  saidGap: 24 * HOUR,
};

export type Standings = Record<string, { n: number; at: number }>;
const round = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number) => Math.max(-100, Math.min(100, n));

/** The faction someone belongs to, if it's one that keeps track of people. */
export function factionOf(e: Entity | undefined): FactionDef | undefined {
  const id = e?.kind === "npc" ? e.attrs?.faction ?? TEMPLATES[e.template ?? ""]?.attrs?.faction : undefined;
  return typeof id === "string" ? FACTIONS[id] : undefined;
}

/** Someone who'd fight for their faction. */
function fights(npc: Entity): boolean {
  return (npc.npc?.role === "guard" || npc.npc?.role === "raider") && npc.npc.temper !== "passive";
}

export function standingOf(p: Entity, id: string, now?: number): number {
  const st = p.player?.standing?.[id];
  if (!st) return 0;
  if (st.n >= STANDING.coolsTo || now === undefined) return st.n;
  return round(Math.min(STANDING.coolsTo, st.n + Math.max(0, now - st.at) / (24 * HOUR) * STANDING.coolsPerDay));
}

export function regionHere(s: AreaState): string | undefined {
  const zone = s.area.zone ?? lookupArea(s.area.id)?.zone;
  return s.zones.find((z) => z.id === zone)?.region;
}

function set(p: Entity, id: string, n: number, now: number): void {
  (p.player!.standing ??= {})[id] = { n: round(clamp(n)), at: now };
}

/** Hearsay moves a standing only so far: they'd need to deal with you themselves for more. */
function hearsay(p: Entity, id: string, delta: number, now: number): void {
  const n = standingOf(p, id, now);
  const to = delta > 0 ? Math.max(n, Math.min(STANDING.hearsayMax, n + delta)) : Math.min(n, Math.max(STANDING.hearsayMin, n + delta));
  if (round(to) !== n) set(p, id, to, now);
}

/** Move a player's standing with a faction, and with those who love or hate it. */
export function shiftStanding(s: AreaState, p: Entity, id: string, delta: number, now: number, heard = true): void {
  if (!p.player || !FACTIONS[id] || !delta) return;
  set(p, id, standingOf(p, id, now) + delta, now);
  if (heard) for (const f of Object.values(FACTIONS)) {
    const tie = f.ties[id];
    if (tie) hearsay(p, f.id, delta * tie * STANDING.tieShare, now);
  }
  s.touch(p);
}

export function shiftAll(s: AreaState, p: Entity, by: Record<string, number> | undefined, now: number, times = 1): void {
  // What the job says is the whole of it: whoever isn't named doesn't hear.
  for (const [id, n] of Object.entries(by ?? {})) shiftStanding(s, p, id, n * times, now, false);
}

/** Factions hereabouts judge how a player treats people. `about` is the faction of whoever it was done to. */
export function judgeDeed(s: AreaState, p: Entity, kind: DeedKind, delta: number, now: number, about?: string): void {
  if (!p.player) return;
  const region = regionHere(s);
  for (const f of Object.values(FACTIONS)) {
    if (f.id === about || (region && !f.regions.includes(region))) continue;
    // Nobody grieves for their enemies.
    if (delta < 0 && about && (f.ties[about] ?? 0) < 0) continue;
    const v = f.values[kind];
    if (v) hearsay(p, f.id, delta * v * STANDING.deedShare, now);
  }
  s.touch(p);
}

/** A player struck, robbed or killed one of theirs. Self-defence costs half. */
export function wronged(s: AreaState, victim: Entity, by: Entity, how: "struck" | "killed" | "killedUnseen" | "robbed", now: number, theyStarted = false): void {
  if (how === "killedUnseen") return;
  const f = factionOf(victim);
  if (f && by.player) shiftStanding(s, by, f.id, STANDING[how] * (theyStarted ? 0.5 : 1), now);
}

/** How a faction's standing colours one member's opinion of a player. */
export function factionPull(npc: Entity, p: Entity, now?: number): number {
  const f = p.player?.standing ? factionOf(npc) : undefined;
  return f ? Math.round(standingOf(p, f.id, now) * STANDING.opinion) : 0;
}

/** Would this one go for that player on sight, on their faction's account? */
export function wants(npc: Entity, p: Entity, now: number): boolean {
  const f = factionOf(npc);
  return !!f && !!p.player && fights(npc) && standingOf(p, f.id, now) <= f.strikesAt;
}

/** Somebody going for a player this one would stand up for. */
export function defends(s: AreaState, npc: Entity, now: number): { foe: Entity; friend: Entity } | undefined {
  const f = factionOf(npc);
  if (!f || !fights(npc)) return undefined;
  for (const friend of s.onlinePlayers()) {
    if (standingOf(friend, f.id, now) < STANDING.allyAt) continue;
    const foe = s.here().find((e) => e.kind === "npc" && e.id !== npc.id && e.attrs?.target === friend.id && isAlive(e) && isAwake(e, now)
      && !e.conditions?.bound && factionOf(e)?.id !== f.id && canSee(s, npc, e, now));
    if (foe) return { foe, friend };
  }
  return undefined;
}

/** Will they do business with this player at all? */
export function shuns(npc: Entity, p: Entity, now: number): boolean {
  const f = factionOf(npc);
  return !!f && standingOf(p, f.id, now) < STANDING.coolsTo;
}

/** Whoever is keeping this player from a guarded way, if anyone is there to. */
export function guardAt(s: AreaState, p: Entity, x: Exit, now: number): Entity | undefined {
  const g = x.guarded;
  if (!g || standingOf(p, g.faction, now) >= g.atLeast) return undefined;
  if (g.flag && ((p.attrs?.flags as string[] | undefined) ?? []).includes(g.flag)) return undefined;
  if (expected(s, p, g.faction)) return undefined;
  return s.here().find((e) => factionOf(e)?.id === g.faction && fights(e) && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && canSee(s, e, p, now));
}

type Band = "good" | "bad" | undefined;
const bandOf = (n: number): Band => (n >= STANDING.liked ? "good" : n <= -STANDING.liked ? "bad" : undefined);

/** How one of them shows they know your name, as you walk in. */
export function factionNotice(s: AreaState, npc: Entity, p: Entity, now: number): string | undefined {
  const f = factionOf(npc), band = f && bandOf(standingOf(p, f.id, now));
  return f && band ? varyLine(s, p, `faction-notice:${f.id}:${band}`, f.notices[band]) : undefined;
}

/** Once in a while one of them says where you stand, in their own way. */
export function factionSays(s: AreaState, npc: Entity, p: Entity, now: number): string | undefined {
  const f = factionOf(npc), band = f && bandOf(standingOf(p, f.id, now));
  if (!f || !band) return undefined;
  const said = ((p.attrs ??= {}).factionSaid as Record<string, number> | undefined) ?? {};
  if (said[f.id] !== undefined && now - said[f.id]! < STANDING.saidGap) return undefined;
  p.attrs.factionSaid = { ...said, [f.id]: now };
  s.touch(p);
  return varyLine(s, p, `faction-says:${f.id}:${band}`, f.says[band]);
}

/** "Ask them about the Canadians": what this person has to say about a faction around here. */
export function factionTalk(s: AreaState, npc: Entity, p: Entity, topic: string): { id: string; line: string } | undefined {
  const text = ` ${topic.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  const region = regionHere(s), own = factionOf(npc);
  const f = Object.values(FACTIONS).find((x) => (!region || x.regions.includes(region)) && x.keywords.some((k) => text.includes(` ${k} `)));
  if (!f) return undefined;
  return { id: `faction:${f.id}`, line: varyLine(s, p, `faction-talk:${f.id}:${own?.id === f.id}`, own?.id === f.id ? f.members : f.outsiders) };
}

/** Where a player stands with everybody who has a view, strongest first. */
export function standingLines(p: Entity, now: number): string[] {
  return Object.values(FACTIONS).map((f) => ({ f, n: standingOf(p, f.id, now) }))
    .filter(({ n }) => Math.abs(n) >= STANDING.liked).sort((a, b) => Math.abs(b.n) - Math.abs(a.n))
    .map(({ f, n }) => f.stands[n >= STANDING.trusted ? "trusted" : n > 0 ? "liked" : n > f.strikesAt ? "disliked" : "enemy"]);
}

/** For the game master: the factions present, and those with a view of this player. */
export function factionBrief(s: AreaState, p: Entity, now: number): { name: string; wants: string; because: string; player: string }[] {
  const here = new Set(s.here().flatMap((e) => factionOf(e)?.id ?? []));
  return Object.values(FACTIONS).filter((f) => here.has(f.id)).map((f) => {
    const n = standingOf(p, f.id, now);
    return { name: f.name, wants: f.wants, because: f.because, player: n >= STANDING.trusted ? "trusted" : n >= STANDING.liked ? "liked" : n <= f.strikesAt ? "an enemy" : n <= -STANDING.liked ? "disliked" : "unknown to them" };
  });
}

/** Somebody a faction badly wants gets found, now and then, out in the open. */
export function manhunt(s: AreaState, p: Entity, now: number): Out {
  const out = new Out();
  if (!p.player?.online || s.area.safe || !s.area.outdoor || s.here().some((e) => e.attrs?.target === p.id)) return out;
  const region = regionHere(s);
  const f = Object.values(FACTIONS).find((x) => x.hunts && !!region && x.regions.includes(region) && standingOf(p, x.id, now) <= x.strikesAt - STANDING.huntBelow);
  if (!f?.hunts) return out;
  const attrs = (p.attrs ??= {});
  // The first time, they have to work out where you are.
  if (typeof attrs.huntedAt !== "number") attrs.huntedAt = now - STANDING.huntGap / 2;
  else if (now - attrs.huntedAt >= STANDING.huntGap && s.rng.next() < STANDING.huntChance) {
    attrs.huntedAt = now;
    out.to(p.id, f.hunts.line);
    for (const id of f.hunts.templates) {
      const e = s.spawn(id, { area: s.area.id }, now);
      e.attrs = { ...e.attrs, target: p.id, leavesAt: now + STANDING.huntStays };
    }
  }
  s.touch(p);
  return out;
}

/** People who only came looking for somebody go home when they've had enough. */
export function moveOn(s: AreaState, now: number): Out {
  const out = new Out();
  for (const e of s.here()) {
    const until = e.kind === "npc" ? e.attrs?.leavesAt : undefined;
    if (typeof until !== "number" || now < until || !isAlive(e) || !isAwake(e, now) || e.conditions?.bound) continue;
    if (e.attrs?.target && s.get(e.attrs.target as string)?.loc.area === s.area.id) continue;
    out.room(`${capitalize(e.name)} gives it up and heads back the way they came.`);
    out.event({ type: "despawn", at: now, target: e.id, text: `${e.name} moved on` });
    s.remove(e.id);
  }
  return out;
}
