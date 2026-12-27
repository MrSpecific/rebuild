/**
 * Friends: two players who have both agreed to it. Friends see whether the other is online and
 * where they are, and can travel to them; nobody else can (except their own party).
 *
 * Like parties, the book lives in the World object. This module is the pure rulebook. Players
 * are kept by account, which never changes, so renames need nothing here.
 */
import { HOUR, MINUTE } from "./config";
import type { Whereabouts } from "./guide";
import { t } from "./markup";

export interface FriendLink {
  /** The two accounts, in alphabetical order. */
  a: string;
  b: string;
  /** Who asked last. */
  by: string;
  at: number;
  /** Turned down, it still looks "asked" to whoever asked; "withdrawn" is when they then took it back. */
  state: "asked" | "friends" | "declined" | "withdrawn";
}

export interface FriendRules {
  maxFriends: number;
  /** Real days before someone who was turned down can ask again. They aren't told they were. */
  askAgainDays: number;
}

export const FRIEND_RULES: FriendRules = { maxFriends: 100, askAgainDays: 7 };

/** Gone for less than this and it was only a dropped connection: their friends aren't told they're back. */
export const BACK_AFTER_MS = 5 * MINUTE;

/** One person in the Friends panel: a friend, or someone in your party. */
export interface FriendView {
  name: string;
  online: boolean;
  /** Where they are, when online. */
  place?: string;
  region?: string;
  /** In the same place as you. */
  here?: boolean;
  /** When they were last online (real ms), when they aren't. */
  since?: number;
  party?: boolean;
  /** An open invitation to your current party, including one sent by another member. Real ms. */
  partyInvite?: { by: string; expiresAt: number };
  /** Only in your party, not a friend. */
  partyOnly?: boolean;
}

export interface FriendsView {
  people: FriendView[];
  /** People who've asked you. */
  asking: string[];
  /** People you've asked, who haven't said yes. */
  asked: string[];
}

/** What the World object tells an area: the panel, and for its own use where everyone on it who's online is (by name). */
export interface FriendsNews extends FriendsView {
  whereabouts: Record<string, Whereabouts>;
}

export interface FriendWorld {
  /** The account and display name for a name or a former name. */
  account(name: string): { id: string; name: string } | undefined;
  /** An account's display name. */
  name(id: string): string;
  view(id: string): FriendsView;
}

export interface FriendResult {
  /** The answer to whoever gave the command. */
  reply: string;
  /** A line for the other person, if they're online. */
  note?: { to: string; text: string };
  /** The link to save, or to delete. */
  save?: FriendLink;
  drop?: FriendLink;
}

const other = (l: FriendLink, id: string) => (l.a === id ? l.b : l.a);

/** A real person's list for 'friends'. */
export function friendList(v: FriendsView): string {
  const lines: string[] = [];
  for (const n of v.asking) lines.push(`${n} wants to be friends: ${t("cmd", `friend accept ${n}`)} or ${t("cmd", `friend decline ${n}`)}`);
  const friends = v.people.filter((p) => !p.partyOnly);
  if (friends.length) {
    lines.push(t("head", "Friends"));
    for (const p of friends) {
      const where = p.here ? "right here" : [p.place, p.region].filter(Boolean).join(", ");
      lines.push(`  ${p.name}: ${p.online ? t("good", "online") : t("note", "offline")}${p.online && where ? `, ${where}` : ""}${p.online && !p.here ? `  ${t("dir", `visit ${p.name}`)}` : ""}`);
    }
  }
  if (v.asked.length) lines.push(`Asked: ${v.asked.join(", ")}`);
  return lines.length ? lines.join("\n") : "You haven't made any friends yet. 'friend <name>' to ask someone.";
}

/** Run one 'friend' command for the account `me`. `links` are the ones they're part of. */
export function friendCommand(links: FriendLink[], me: string, args: string, now: number, world: FriendWorld, rules: FriendRules = FRIEND_RULES): FriendResult {
  const m = /^(add|ask|invite|accept|yes|decline|refuse|reject|no|remove|delete|unfriend|cancel|list)(?:\s+(.*))?$/i.exec(args.trim());
  const verb = (m?.[1] ?? (args.trim() ? "add" : "list")).toLowerCase();
  let who = (m ? m[2] ?? "" : args).trim();
  if (verb === "list") return { reply: friendList(world.view(me)) };

  const asking = links.filter((l) => l.state === "asked" && l.by !== me);
  const answering = ["accept", "yes", "decline", "refuse", "reject", "no"].includes(verb);
  if (!who && answering) {
    if (asking.length !== 1) return { reply: asking.length ? `Who? ${asking.map((l) => world.name(other(l, me))).join(", ")} asked.` : "Nobody's asked to be friends." };
    who = world.name(other(asking[0]!, me));
  }
  if (!who) return { reply: "Who?" };
  const them = world.account(who);
  if (!them) return { reply: `There's no survivor called ${who}.` };
  if (them.id === me) return { reply: "You're on good terms with yourself already." };
  const link = links.find((l) => other(l, me) === them.id);
  const mine = world.name(me);
  const theyAsked = link?.state === "asked" && link.by !== me;

  if (["decline", "refuse", "reject", "no"].includes(verb)) {
    if (!theyAsked) return { reply: `${them.name} hasn't asked.` };
    return { reply: `You turn ${them.name} down. They won't be told.`, save: { ...link, state: "declined", at: now } };
  }
  if (["remove", "delete", "unfriend", "cancel"].includes(verb)) {
    if (link?.state === "friends") return { reply: `You and ${them.name} aren't friends any more.`, drop: link };
    // Being turned down looks the same as not being answered, and taking it back doesn't undo it.
    if (link?.by === me && link.state !== "withdrawn") return { reply: `You take back the question to ${them.name}.`, ...(link.state === "asked" ? { drop: link } : { save: { ...link, state: "withdrawn" } }) };
    return { reply: `${them.name} isn't one of your friends.` };
  }
  if (link?.state === "friends") return { reply: `You and ${them.name} are friends already.` };
  if (theyAsked) {
    if (links.filter((l) => l.state === "friends").length >= rules.maxFriends) return { reply: `You can have ${rules.maxFriends} friends at most.` };
    return {
      reply: `You and ${them.name} are friends now.`,
      note: { to: them.id, text: t("good", `${mine} is your friend now.`) },
      save: { ...link, state: "friends", at: now },
    };
  }
  if (answering) return { reply: `${them.name} hasn't asked.` };
  if (link?.by === me && (link.state === "asked" || now - link.at < rules.askAgainDays * 24 * HOUR)) {
    if (link.state === "withdrawn") return { reply: `You ask ${them.name} to be friends.`, save: { ...link, state: "declined" } };
    return { reply: `You've asked ${them.name}. It's up to them.` };
  }
  if (links.filter((l) => l.state === "friends" || (l.state === "asked" && l.by === me)).length >= rules.maxFriends) return { reply: `You can have ${rules.maxFriends} friends at most.` };
  const [a, b] = [me, them.id].sort() as [string, string];
  return {
    reply: `You ask ${them.name} to be friends.`,
    note: { to: them.id, text: `${mine} wants to be friends. ${t("cmd", `friend accept ${mine}`)} or ${t("cmd", `friend decline ${mine}`)}` },
    save: { a, b, by: me, at: now, state: "asked" },
  };
}
