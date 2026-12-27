/**
 * Parties: persistent groups of players that survive logging out and span areas.
 *
 * The party book lives in the World object (one for the whole game). This module is the pure
 * rulebook: it takes the book and a command, changes the book, and says who to tell what and
 * whose party changed. Players carry their party id in `player.group` (a cache the host keeps
 * in step), so in-area perks (teamwork, heavy lifting, shared lockers) work without asking
 * the world.
 */
import { HOUR } from "./config";
import { plainName } from "./character-names";
import { t } from "./markup";

export interface Party {
  id: string;
  name: string;
  /** Display names. The leader is also in members. */
  leader: string;
  members: string[];
  created: number;
  /** Pending invites: lower-case name → when (real ms) and who sent it. */
  invites: Record<string, { at: number; by: string }>;
}

export interface PartyBook {
  parties: Record<string, Party>;
}

export interface PartyRules {
  maxSize: number;
  /** Real hours an invite stays open. */
  inviteHours: number;
}

export const DEFAULT_PARTY_RULES: PartyRules = { maxSize: 6, inviteHours: 24 };

/** What the host needs to do after a party command. */
export interface PartyResult {
  /** Lines to deliver: `to` are display names (each gets it wherever they are, if online). */
  notes: { to: string[]; text: string }[];
  /** Players whose party changed: lower-case name → party id, or null for none. */
  groups: Record<string, string | null>;
  /** Did the book change (save it)? */
  changed: boolean;
}

export interface PartyWorld {
  /** The display name of an account, if it exists. */
  account(name: string): string | undefined;
  /** Is this player connected right now? */
  online(name: string): boolean;
  /** Where they are, for 'party' (an area name), if known. */
  where?(name: string): string | undefined;
}

const key = (n: string) => n.toLowerCase();

export function partyOf(book: PartyBook, name: string): Party | undefined {
  const k = key(name);
  return Object.values(book.parties).find((p) => p.members.some((m) => key(m) === k));
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "party";
}

function uniqueId(book: PartyBook, name: string): string {
  const base = slug(name);
  let id = base;
  for (let i = 2; book.parties[id]; i++) id = `${base}-${i}`;
  return id;
}

export const PARTY_HELP = [
  "Parties stay together across logouts and areas:",
  "  party                      who's in your party and where they are",
  "  party create [name]        start a party (you lead it)",
  "  party invite <name>        invite someone (they don't need to be here)",
  "  party accept [party]       join a party you were invited to; party decline to say no",
  "  party leave                leave your party",
  "  party kick <name>          (leader) remove someone",
  "  party lead <name>          (leader) hand over the lead",
  "  party rename <name>        (leader) rename it",
  "  party disband              (leader) end the party",
  "  psay <message>             talk to your whole party, wherever they are (also 'party say')",
  "When you log in, you can choose to join a party member where they are.",
].join("\n");

/**
 * Run one party command for `actor` (display name). `args` is everything after "party".
 * `now` is real ms (invites expire in real time).
 */
export function partyCommand(book: PartyBook, actor: string, args: string, now: number, world: PartyWorld, rules: PartyRules = DEFAULT_PARTY_RULES): PartyResult {
  const res: PartyResult = { notes: [], groups: {}, changed: false };
  const me = (text: string) => res.notes.push({ to: [actor], text });
  const all = (p: Party, text: string, except?: string) =>
    res.notes.push({ to: p.members.filter((m) => !except || key(m) !== key(except)), text });
  const [sub = "", ...restWords] = args.trim().split(/\s+/);
  const rest = restWords.join(" ").trim();
  const mine = partyOf(book, actor);
  const isLeader = !!mine && key(mine.leader) === key(actor);

  // Expire old invites.
  for (const p of Object.values(book.parties)) {
    for (const [k, inv] of Object.entries(p.invites)) {
      if (now - inv.at > rules.inviteHours * HOUR) { delete p.invites[k]; res.changed = true; }
    }
  }

  const leave = (p: Party, who: string, why: "left" | "kicked") => {
    p.members = p.members.filter((m) => key(m) !== key(who));
    res.groups[key(who)] = null;
    res.changed = true;
    if (!p.members.length) {
      delete book.parties[p.id];
      return;
    }
    if (key(p.leader) === key(who)) {
      p.leader = p.members[0]!;
      all(p, `${who} ${why === "left" ? "left" : "is gone"}. ${p.leader} now leads "${p.name}".`);
    } else {
      all(p, why === "left" ? `${who} has left the party.` : `${who} was removed from the party.`);
    }
  };

  switch (sub.toLowerCase()) {
    case "":
    case "info":
    case "list":
    case "who": {
      if (!mine) {
        const invited = Object.values(book.parties).filter((p) => p.invites[key(actor)]);
        me(invited.length
          ? `You're not in a party. You're invited to: ${invited.map((p) => `"${p.name}" (by ${p.invites[key(actor)]!.by})`).join(", ")}. 'party accept' to join.`
          : `You're not in a party. 'party create' to start one, then 'party invite <name>'.\n${PARTY_HELP}`);
        return res;
      }
      const lines = mine.members.map((m) => {
        const on = world.online(m);
        const where = world.where?.(m);
        return `  ${m}${key(m) === key(mine.leader) ? " (leader)" : ""}: ${on ? t("good", "online") : t("note", "offline")}${where ? `, ${where}` : ""}`;
      });
      const pending = Object.keys(mine.invites);
      me(`${t("head", `Party "${mine.name}"`)} (${mine.members.length}/${rules.maxSize})\n${lines.join("\n")}${pending.length ? `\n  Invited: ${pending.join(", ")}` : ""}`);
      return res;
    }

    case "create":
    case "form":
    case "start":
    case "new": {
      if (mine) { me(`You're already in "${mine.name}". 'party leave' first.`); return res; }
      const name = rest.slice(0, 32) || `${actor}'s party`;
      const id = uniqueId(book, name);
      book.parties[id] = { id, name, leader: actor, members: [actor], created: now, invites: {} };
      res.groups[key(actor)] = id;
      res.changed = true;
      me(`You start a party: "${name}". 'party invite <name>' to bring people in.`);
      return res;
    }

    case "invite":
    case "add": {
      if (!rest) { me("Invite whom? 'party invite <name>'."); return res; }
      const who = world.account(rest);
      if (!who) { me(`Nobody called ${rest} has ever been seen.`); return res; }
      if (key(who) === key(actor)) { me("You're already with yourself."); return res; }
      let p = mine;
      if (!p) {
        // Inviting without a party starts one.
        const id = uniqueId(book, `${actor}'s party`);
        p = book.parties[id] = { id, name: `${actor}'s party`, leader: actor, members: [actor], created: now, invites: {} };
        res.groups[key(actor)] = id;
        me(`You start a party: "${p.name}".`);
      }
      if (p.members.some((m) => key(m) === key(who))) { me(`${who} is already in your party.`); return res; }
      if (p.invites[key(who)]) { me(`${who} already has an open invitation to "${p.name}". Waiting for their response.`); return res; }
      if (p.members.length + Object.keys(p.invites).length >= rules.maxSize) { me(`Your party is full (${rules.maxSize} at most, counting open invites).`); return res; }
      const theirs = partyOf(book, who);
      p.invites[key(who)] = { at: now, by: actor };
      res.changed = true;
      me(`You invite ${who} to "${p.name}".${world.online(who) ? "" : " They're not around; they'll see it when they log in."}${theirs ? ` (They're in "${theirs.name}" now; they'd have to leave it.)` : ""}`);
      res.notes.push({ to: [who], text: `${actor} invites you to their party, "${p.name}". ${t("cmd", "party accept")} or ${t("cmd", "party decline")}.` });
      all(p, `${actor} invited ${who} to the party.`, actor);
      return res;
    }

    case "accept":
    case "join": {
      const offers = Object.values(book.parties).filter((p) => p.invites[key(actor)]);
      const p = rest ? offers.find((x) => key(x.name) === key(rest) || x.id === slug(rest) || x.members.some((m) => plainName(m) === plainName(rest))) : offers[0];
      if (!p) { me(offers.length ? `You're invited to: ${offers.map((x) => `"${x.name}"`).join(", ")}. Which one?` : "Nothing to accept: no job on offer and no party invites."); return res; }
      if (mine && mine.id !== p.id) { me(`You're in "${mine.name}". 'party leave' first.`); return res; }
      if (p.members.length >= rules.maxSize) { me(`"${p.name}" is full.`); return res; }
      delete p.invites[key(actor)];
      p.members.push(actor);
      res.groups[key(actor)] = p.id;
      res.changed = true;
      me(`You join "${p.name}". 'party' shows who's where; 'psay' talks to them all.`);
      all(p, `${actor} has joined the party.`, actor);
      return res;
    }

    case "decline":
    case "refuse":
    case "reject": {
      const offers = Object.values(book.parties).filter((p) => p.invites[key(actor)]);
      if (!offers.length) { me("You have no party invites."); return res; }
      for (const p of offers) {
        const by = p.invites[key(actor)]!.by;
        delete p.invites[key(actor)];
        res.notes.push({ to: [by], text: `${actor} declined the invite to "${p.name}".` });
      }
      res.changed = true;
      me("You decline.");
      return res;
    }

    case "leave":
    case "quit": {
      if (!mine) { me("You're not in a party."); return res; }
      me(`You leave "${mine.name}".`);
      leave(mine, actor, "left");
      return res;
    }

    case "kick":
    case "remove":
    case "boot": {
      if (!mine) { me("You're not in a party."); return res; }
      if (!isLeader) { me(`Only the leader (${mine.leader}) can do that.`); return res; }
      const who = mine.members.find((m) => plainName(m) === plainName(rest)) ?? Object.keys(mine.invites).find((k) => plainName(k) === plainName(rest));
      if (!who) { me(`${rest || "Who"}? They're not in your party.`); return res; }
      if (key(who) === key(actor)) { me("Use 'party leave' (or 'party disband')."); return res; }
      if (mine.invites[key(who)]) { delete mine.invites[key(who)]; res.changed = true; me(`You withdraw the invite to ${who}.`); return res; }
      res.notes.push({ to: [who], text: `${actor} removed you from "${mine.name}".` });
      me(`You remove ${who} from the party.`);
      leave(mine, who, "kicked");
      return res;
    }

    case "lead":
    case "leader":
    case "promote": {
      if (!mine) { me("You're not in a party."); return res; }
      if (!isLeader) { me(`Only the leader (${mine.leader}) can hand over the lead.`); return res; }
      const who = mine.members.find((m) => plainName(m) === plainName(rest));
      if (!who) { me(`${rest || "Who"}? They're not in your party.`); return res; }
      mine.leader = who;
      res.changed = true;
      all(mine, `${who} now leads "${mine.name}".`);
      return res;
    }

    case "rename":
    case "name": {
      if (!mine) { me("You're not in a party."); return res; }
      if (!isLeader) { me(`Only the leader (${mine.leader}) can rename the party.`); return res; }
      if (!rest) { me("Rename it to what?"); return res; }
      mine.name = rest.slice(0, 32);
      res.changed = true;
      all(mine, `${actor} renamed the party "${mine.name}".`);
      return res;
    }

    case "disband": {
      if (!mine) { me("You're not in a party."); return res; }
      if (!isLeader) { me(`Only the leader (${mine.leader}) can disband the party.`); return res; }
      all(mine, `${actor} has disbanded "${mine.name}".`);
      for (const m of mine.members) res.groups[key(m)] = null;
      delete book.parties[mine.id];
      res.changed = true;
      return res;
    }

    case "say":
    case "chat":
    case "tell": {
      if (!mine) { me("You're not in a party."); return res; }
      if (!rest) { me("Say what to your party?"); return res; }
      const text = rest.slice(0, 400);
      res.notes.push({ to: mine.members.filter((m) => key(m) !== key(actor)), text: `${t("say", `[${mine.name}] ${actor}: ${text}`)}` });
      me(t("say", `[${mine.name}] You: ${text}`));
      return res;
    }

    case "help":
      me(PARTY_HELP);
      return res;

    default:
      me(`Party commands:\n${PARTY_HELP}`);
      return res;
  }
}

/** Party members other than `name`, for the login choice ("join Bo at the Rail Yard"). */
export function partyMates(book: PartyBook, name: string): string[] {
  const p = partyOf(book, name);
  return p ? p.members.filter((m) => key(m) !== key(name)) : [];
}
