// The World Durable Object: one instance for the whole game. It holds the
// things that span areas: accounts and sessions, where each player is, mail,
// world plots and world flags. With few players, one object is plenty; it can
// be split (accounts, mail, plots) later without changing the areas.

import { DurableObject } from "cloudflare:workers";
import { HOUR } from "../engine/config";
import { JOURNEY_MEMORY_MS, journeyRoute } from "../engine/journeys";
import { prosePick } from "../engine/surfaces";
import { FACTION_POSTS, TERRITORY, hostileFactions, type Position, type IntelReport } from "../engine/territory";
import { positionKey, intelKey, positionsIn, readIntel, roadRoute } from "../engine/territory-orders";
import { planDeployment, tippedPlace, reserveUntil, type OperationMode } from "../engine/territory-director";
import type { Deployment } from "../engine/territory-groups";
import { RADIO_SCAN_WINDOW_MS, scanSignals, type RadioActivity } from "../engine/radio-signals";
import { radioLink } from "../engine/radio";
import type { RadioBand, WeatherReport, AreaDef } from "../engine/types";
import { AccountEmail, LINK_ERROR } from "./account-email";
import { emailReady, normalizeEmail, tokenDigest } from "./email";
import { backing } from "../engine/power";
import { PLOTS, advancePlot, plotFlags, plotNews, plotReaches, startPlot, type PlotStage, type PlotState } from "../engine/quests";
import { storyView, type StoryView } from "../engine/journal-view";
import type { GameEvent, RadioTransmission } from "../engine/types";
import { areaDistanceKm } from "../engine/environment";
import { BACK_AFTER_MS, friendCommand, type FriendLink, type FriendsNews } from "../engine/friends";
import type { FriendOverviewResult } from "../engine/friend-overview";
import type { Heading } from "../engine/bookmarks";
import { partyCommand, partyOf, type Party, type PartyBook } from "../engine/parties";
import { CHARACTERS } from "../engine/characters";
import { FIRST_STARTS, ZONES, getArea, allAreas, checkBuildOp, loadBuilds, regionOf } from "../world/world";
import { created, describe as describeBuild, type BuildOp, type BuildRecord } from "../world/builder";
import { areaStub, gameNow, isAdmin, setup, type Env } from "./shared";
import { AdminData, adminCursor } from "./admin-data";
import { t } from "../engine/markup";
import { emptyBook, gmAllow, type GmBook } from "../engine/gm-prompt";
import { characterNameProblem, nameAtStart, nameDirectory, normalizeCharacterName, plainName, updateNameFlags, updateNameReferences, type CharacterIdentity } from "../engine/character-names";
import { CHARACTER_RECOVERIES } from "./character-recoveries";

const PASSWORD_MIN = 4;
/** Far past any real passphrase or password manager; only there so nobody posts a novel to be hashed. */
const PASSWORD_MAX = 4096;
/** How many places a new player chooses from, and how lately someone must have played there to count. */
const STARTS = 4;
const RECENT_MS = 7 * 86_400_000;

function b64(buf: ArrayBuffer | Uint8Array): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100_000 },
    key,
    256,
  );
  return b64(bits);
}

export interface LoginResult {
  emailNotice?: string;
  ok: boolean;
  error?: string;
  /** Which box the error is about. */
  field?: "name" | "password";
  /** "taken": signing up with somebody's name. "unknown": signing in with a name nobody has. */
  why?: "taken" | "unknown";
  token?: string;
  name?: string;
  /** True if the player still needs to pick a starting region. */
  needsRegion?: boolean;
  regions?: RegionInfo[];
  /** Their party, so the login screen can offer to join a member where they are. */
  party?: PartyLogin;
}

export interface PartyLogin {
  name: string;
  mates: { name: string; area: string; place: string; online: boolean }[];
}

export interface RegionInfo {
  id: string;
  name: string;
  desc: string;
  online: number;
  /** Other players who were there in the last week but aren't now. */
  recent: number;
}

export const SESSION_DAYS = 30;

export class WorldDO extends DurableObject<Env> {
  private sql: SqlStorage;
  private emails: AccountEmail;
  private administration: AdminData;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    setup(env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS accounts (name TEXT PRIMARY KEY, display TEXT, salt TEXT, hash TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS character_names (alias TEXT PRIMARY KEY, account TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS character_names_account ON character_names(account);
      CREATE TABLE IF NOT EXISTS character_name_state (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL);
      INSERT OR IGNORE INTO character_name_state VALUES (1, 0);
      INSERT OR IGNORE INTO character_names SELECT name, name FROM accounts;
      INSERT OR IGNORE INTO character_names SELECT LOWER(display), name FROM accounts WHERE display NOT GLOB '*[^ -~]*';
      CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, name TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS locations (name TEXT PRIMARY KEY, area TEXT, zone TEXT, online INTEGER, updated INTEGER);
      CREATE TABLE IF NOT EXISTS character_starts (name TEXT PRIMARY KEY, area TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS character_recoveries (id TEXT PRIMARY KEY, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS headings (name TEXT PRIMARY KEY, area TEXT, label TEXT);
      CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY AUTOINCREMENT, recipient TEXT, sender TEXT, subject TEXT, body TEXT, at INTEGER, read INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS mail_recipient ON mail(recipient);
      CREATE TABLE IF NOT EXISTS plots (id TEXT PRIMARY KEY, state TEXT);
      CREATE TABLE IF NOT EXISTS flags (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS radio_receivers (area TEXT PRIMARY KEY, channels TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS radio_traffic (id TEXT PRIMARY KEY, transmission TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS journey_stops (area TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS journey_routes (area TEXT PRIMARY KEY, route TEXT NOT NULL, position REAL NOT NULL, expires INTEGER, reserved INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS journey_route_lookup ON journey_routes(route, position);
      CREATE TABLE IF NOT EXISTS parties (id TEXT PRIMARY KEY, data TEXT);
      CREATE TABLE IF NOT EXISTS friends (a TEXT, b TEXT, asker TEXT, at INTEGER, state TEXT, PRIMARY KEY (a, b));
      CREATE INDEX IF NOT EXISTS friends_b ON friends(b);
      CREATE TABLE IF NOT EXISTS gm (key TEXT PRIMARY KEY, data TEXT);
      CREATE TABLE IF NOT EXISTS builds (seq INTEGER PRIMARY KEY AUTOINCREMENT, by TEXT, at INTEGER, op TEXT);
      CREATE TABLE IF NOT EXISTS build_meta (key TEXT PRIMARY KEY, value INTEGER);
    `);
    this.syncBuilds();
    this.emails = new AccountEmail(ctx.storage, env);
    this.administration = new AdminData(this.sql);
    // Approved repairs must also reach offline characters. Do not block World initialization:
    // loading the area calls back here to verify that it holds the authoritative character.
    ctx.waitUntil(Promise.resolve().then(() => this.resumeCharacterRecoveries()));
  }

  private async resumeCharacterRecoveries(): Promise<void> {
    for (const recovery of CHARACTER_RECOVERIES) {
      if (this.sql.exec("SELECT 1 FROM character_recoveries WHERE id = ?", recovery.id).toArray().length) continue;
      const location = this.sql.exec<{ area: string }>("SELECT area FROM locations WHERE name = ?", recovery.before.id.slice(2)).toArray()[0];
      if (!location) continue;
      try {
        if (await areaStub(this.env, location.area).characterRecoveryApplied(location.area, recovery.before.id, recovery.id)) {
          this.sql.exec("INSERT OR IGNORE INTO character_recoveries VALUES (?, ?)", recovery.id, Date.now());
        }
      } catch (error) {
        // Keep it pending for the next wake; an RPC failure must never mark a repair complete.
        console.warn("character recovery pending", { recovery: recovery.id, error: String(error) });
      }
    }
  }

  private cfg() {
    return setup(this.env);
  }

  // ---------- Accounts ----------
  // A login lasts SESSION_DAYS from its last use (the web client keeps it in an HttpOnly cookie).

  /**
   * Sign in or sign up. `mode` is what the player meant to do, so a mistyped name doesn't quietly become a
   * new character; without it (scripts, bridges), a new name makes one.
   */
  async login(name: string, password: string, mode?: "new" | "existing", emailInput = ""): Promise<LoginResult> {
    const email = emailInput ? normalizeEmail(emailInput) : undefined;
    if (emailInput && !email) return { ok: false, error: "Enter a valid email address." };
    if (email && !emailReady(this.env)) return { ok: false, error: "Email delivery isn't configured yet. Leave the email field blank to continue." };
    const display = normalizeCharacterName(name ?? "");
    const no = (field: "name" | "password", error: string, why?: LoginResult["why"]): LoginResult => ({ ok: false, field, error, ...(why ? { why } : {}) });
    if (!display) return no("name", mode === "existing" ? "Enter your name." : "Choose a name.");
    const key = this.accountKey(display);
    let row = this.sql.exec<{ salt: string; hash: string; display: string }>("SELECT salt, hash, display FROM accounts WHERE name = ?", key).toArray()[0];
    if (!row) {
      if (mode === "existing") return no("name", `There's no survivor called ${display}.`, "unknown");
      const problem = characterNameProblem(display) ?? this.someoneElse(display);
      if (problem) return no("name", problem);
    }
    if (!password) return no("password", row ? "Enter your password." : "Choose a password.");
    if (password.length > PASSWORD_MAX) return no("password", `That's too long. Passwords can have up to ${PASSWORD_MAX} characters.`);
    if (row) {
      // Someone signing up with their own name and password is just signing in.
      if ((await hashPassword(password, row.salt)) !== row.hash) {
        return mode === "new" ? no("name", `Someone's already called ${row.display}.`, "taken") : no("password", "Wrong password for that name.");
      }
    } else {
      if (password.length < PASSWORD_MIN) return no("password", `Passwords need at least ${PASSWORD_MIN} characters.`);
      const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await hashPassword(password, salt);
      const created = this.ctx.storage.transactionSync(() => {
        if (this.sql.exec("SELECT 1 FROM character_names WHERE alias = ?", key).toArray().length) return false;
        this.sql.exec("INSERT INTO accounts VALUES (?, ?, ?, ?, ?)", key, display, salt, hash, Date.now());
        for (const alias of new Set([key, display.toLowerCase()])) this.sql.exec("INSERT INTO character_names VALUES (?, ?)", alias, key);
        return true;
      });
      if (!created) return { ok: false, field: "name", why: "taken", error: "Someone just took that name." };
      row = { salt, hash, display };
    }
    const address = this.emails.address(key);
    if (email && address && email !== address.email) return { ok: false, error: "This character already has a recovery address. Leave the email field blank to sign in." };
    const welcome = email && !address ? await this.emails.prepare("welcome", key, this.displayName(key), email) : undefined;
    if (this.sql.exec<{ hash: string }>("SELECT hash FROM accounts WHERE name = ?", key).one().hash !== row!.hash) return { ok: false, error: "Your password changed. Please sign in again." };
    let emailNotice: string | undefined;
    if (welcome && !this.emails.address(key)) {
      this.ctx.storage.transactionSync(() => {
        this.sql.exec("INSERT INTO account_emails (account, email) VALUES (?, ?)", key, email!);
        this.emails.save(welcome);
      });
      emailNotice = "Check your inbox to confirm your recovery email.";
    } else if (email && !address?.verified) emailNotice = "Confirm your recovery email using the welcome link. Use 'Resend confirmation' if you need another.";
    const ban = this.administration.ban(key);
    if (ban) return { ok: false, error: `Account access suspended${ban.until ? ` until ${new Date(ban.until).toISOString()}` : " indefinitely"}. ${ban.reason}` };
    const token = b64(crypto.getRandomValues(new Uint8Array(24))).replace(/[^A-Za-z0-9]/g, "");
    this.sql.exec("INSERT INTO sessions VALUES (?, ?, ?)", token, key, Date.now());
    if (welcome) await this.emails.schedule();
    const loc = this.sql.exec("SELECT area FROM locations WHERE name = ?", key).toArray()[0];
    return { ok: true, token, emailNotice, name: this.displayName(key), needsRegion: !loc, regions: loc ? undefined : this.startingRegions(), party: this.partyLogin(key) };
  }

  async authLimit(ip: string, action: string): Promise<boolean> {
    return this.emails.limit(`ip:${action}:${await tokenDigest(ip)}`, action === "login" ? 30 : 10);
  }
  async requestPasswordReset(name: string, emailInput: string) {
    if (!emailReady(this.env)) return { ok: false, error: "Email recovery is temporarily unavailable. Please try again later." };
    const key = this.accountKey(name);
    return this.emails.request(key, this.displayName(key), normalizeEmail(emailInput) ?? "");
  }
  async resendEmailConfirmation(name: string, emailInput: string) {
    const response = { ok: true, message: "If that name and email match an unconfirmed account, a confirmation link will arrive shortly." };
    if (!emailReady(this.env)) return { ok: false, error: "Email delivery is temporarily unavailable." };
    const key = this.accountKey(name), email = normalizeEmail(emailInput) ?? "";
    if (!this.emails.limit(`verify:${key}`, 3)) return response;
    const job = await this.emails.prepare("welcome", key, this.displayName(key), email);
    this.ctx.storage.transactionSync(() => {
      const address = this.emails.address(key);
      if (address && !address.verified && address.email === email) this.emails.save(job);
    });
    await this.emails.schedule();
    return response;
  }
  verifyEmail(token: string) { return this.emails.verify(token); }
  async resetPassword(token: string, password: string) {
    if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return { ok: false, error: `Use ${PASSWORD_MIN}–${PASSWORD_MAX} characters for your password.` };
    const digest = await this.emails.digest(token);
    const link = digest && this.emails.link(digest, "reset");
    if (!link) return LINK_ERROR;
    const salt = b64(crypto.getRandomValues(new Uint8Array(16))), hash = await hashPassword(password, salt);
    const account = this.ctx.storage.transactionSync(() => {
      // Recheck after hashing: concurrent submissions cannot consume a token twice.
      const current = this.emails.link(digest!, "reset");
      if (!current) return undefined;
      this.sql.exec("UPDATE accounts SET salt = ?, hash = ? WHERE name = ?", salt, hash, current.account);
      this.sql.exec("DELETE FROM account_links WHERE account = ?", current.account);
      this.sql.exec("DELETE FROM email_outbox WHERE account = ?", current.account);
      this.sql.exec("DELETE FROM sessions WHERE name = ?", current.account);
      this.sql.exec("INSERT INTO account_security VALUES (?, ?) ON CONFLICT(account) DO UPDATE SET reset_at = excluded.reset_at", current.account, Date.now());
      return current.account;
    });
    if (!account) return LINK_ERROR;
    const loc = this.loc(account);
    if (loc?.area) {
      try { await areaStub(this.env, loc.area).disconnectAccount(account); }
      catch { console.warn(JSON.stringify({ event: "password_reset_disconnect_pending" })); }
    }
    return { ok: true, message: "Password changed. Sign in with your new password." };
  }
  socketAuthorized(name: string, token?: string): boolean {
    if (this.administration.ban(this.accountKey(name))) return false;
    return token ? this.sessionName(token) === this.accountKey(name)
      : !this.sql.exec("SELECT 1 FROM account_security WHERE account = ?", this.accountKey(name)).toArray().length;
  }

  /** A name may change; the account key used by sessions, mail and entity IDs cannot. */
  private accountKey(name: string): string {
    const plain = plainName(name);
    for (const alias of [name.toLowerCase(), plain]) {
      const row = this.sql.exec<{ account: string }>("SELECT account FROM character_names WHERE alias = ?", alias).toArray()[0];
      if (row) return row.account;
    }
    return plain;
  }

  private known(name: string): boolean {
    return this.sql.exec("SELECT 1 FROM accounts WHERE name = ?", this.accountKey(name)).toArray().length > 0;
  }

  /** People written into the world keep their full names ("Old Tom"); a first name alone is anyone's. */
  private someoneElse(name: string): string | undefined {
    const plain = plainName(name);
    return plain.includes("_") && Object.values(CHARACTERS).some((c) => plainName(c.name) === plain) ? `${name} is already out there somewhere. Try another name.` : undefined;
  }

  private displayName(name: string): string {
    return this.sql.exec<{ display: string }>("SELECT display FROM accounts WHERE name = ?", this.accountKey(name)).toArray()[0]?.display ?? name;
  }

  characterNames(): { revision: number; identities: CharacterIdentity[] } {
    const identities = new Map<string, CharacterIdentity>();
    for (const row of this.sql.exec<{ account: string; display: string; alias: string }>(
      "SELECT a.name AS account, a.display AS display, n.alias AS alias FROM accounts a JOIN character_names n ON n.account = a.name ORDER BY a.name, n.alias")) {
      const identity = identities.get(row.account) ?? { account: row.account, display: row.display, aliases: [] };
      identity.aliases.push(row.alias); identities.set(row.account, identity);
    }
    const revision = this.sql.exec<{ revision: number }>("SELECT revision FROM character_name_state WHERE id = 1").one().revision;
    return { revision, identities: [...identities.values()].filter(i => i.aliases.length > 1 || i.display.toLowerCase() !== i.account) };
  }

  /** Called only by an authenticated area's rename command, with its stable player ID. */
  renameCharacter(playerId: string, requested: string): { ok: boolean; error?: string; name?: string } {
    if (!playerId.startsWith("p:")) return { ok: false, error: "No such character." };
    const account = playerId.slice(2);
    const row = this.sql.exec<{ display: string }>("SELECT display FROM accounts WHERE name = ?", account).toArray()[0];
    if (!row) return { ok: false, error: "No such character." };
    const problem = characterNameProblem(requested) ?? this.someoneElse(requested);
    if (problem) return { ok: false, error: problem };
    const display = normalizeCharacterName(requested), key = plainName(display);
    const reserved = (this.env.ADMINS ?? "").split(",").map(n => n.trim().toLowerCase());
    if (reserved.includes(key) && key !== account) return { ok: false, error: "That name is reserved." };
    const renamed = this.ctx.storage.transactionSync(() => {
      const owner = this.sql.exec<{ account: string }>("SELECT account FROM character_names WHERE alias = ?", key).toArray()[0];
      if (owner && owner.account !== account) return { ok: false, error: "That name is already taken." };
      for (const alias of new Set([key, display.toLowerCase()])) this.sql.exec("INSERT OR IGNORE INTO character_names VALUES (?, ?)", alias, account);
      this.sql.exec("UPDATE accounts SET display = ? WHERE name = ?", display, account);
      this.sql.exec("UPDATE character_name_state SET revision = revision + 1 WHERE id = 1");
      const directory = nameDirectory(this.characterNames().identities);
      const book = this.partyBook();
      if (updateNameReferences(book, directory)) {
        for (const p of Object.values(book.parties)) this.sql.exec("UPDATE parties SET data = ? WHERE id = ?", JSON.stringify(p), p.id);
      }
      const flags: Record<string, string | number | boolean> = {};
      for (const f of this.sql.exec<{ key: string; value: string }>("SELECT key, value FROM flags")) flags[f.key] = JSON.parse(f.value);
      if (updateNameFlags(flags, directory)) {
        this.sql.exec("DELETE FROM flags");
        for (const [key, value] of Object.entries(flags)) this.sql.exec("INSERT INTO flags VALUES (?, ?)", key, JSON.stringify(value));
      }
      return { ok: true, name: display };
    });
    if (renamed.ok) this.showFriends(this.knownBy(account));
    return renamed;
  }

  /** Every region, with who's there now and who was lately. */
  regions(): RegionInfo[] {
    const counts = new Map<string, { online: number; recent: number }>();
    for (const r of this.sql.exec<{ zone: string; online: number; recent: number }>(
      "SELECT zone, SUM(online = 1) AS online, SUM(online = 0 AND updated > ?) AS recent FROM locations GROUP BY zone", Date.now() - RECENT_MS)) {
      counts.set(r.zone, { online: r.online, recent: r.recent });
    }
    return ZONES.map((z) => ({ id: z.id, name: z.name, desc: z.desc, online: 0, recent: 0, ...counts.get(z.id) }));
  }

  /** The few a new player chooses from: where people are, then where they've been lately, then good places to begin. */
  startingRegions(): RegionInfo[] {
    const first = (r: RegionInfo) => { const i = FIRST_STARTS.indexOf(r.id); return i < 0 ? FIRST_STARTS.length : i; };
    return this.regions().filter((r) => r.online || r.recent || FIRST_STARTS.includes(r.id))
      .sort((a, b) => b.online - a.online || b.recent - a.recent || first(a) - first(b)).slice(0, STARTS);
  }

  /** First-time region choice. */
  chooseRegion(token: string, zoneId: string): { ok: boolean; error?: string; expired?: boolean } {
    const s = this.sessionName(token);
    if (!s) return { ok: false, expired: true, error: "Your login ran out. Sign in again." };
    const zone = ZONES.find((z) => z.id === zoneId);
    if (!zone) return { ok: false, error: "No such region." };
    const has = this.sql.exec("SELECT 1 FROM locations WHERE name = ?", s).toArray()[0];
    if (has) return { ok: true };
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("INSERT INTO locations VALUES (?, ?, ?, 0, ?)", s, zone.hub, zone.id, Date.now());
      this.sql.exec("INSERT INTO character_starts VALUES (?, ?)", s, zone.hub);
    });
    return { ok: true };
  }

  /** Only an explicit first-time region choice permits constructing a character. */
  characterEntry(name: string, area: string): { allowed: boolean; create: boolean } {
    const account = this.accountKey(name);
    const location = this.sql.exec<{ area: string }>("SELECT area FROM locations WHERE name = ?", account).toArray()[0];
    const start = this.sql.exec<{ area: string }>("SELECT area FROM character_starts WHERE name = ?", account).toArray()[0];
    return { allowed: location?.area === area, create: location?.area === area && start?.area === area };
  }

  /** Called only after the initial character has been durably saved. */
  characterCreated(name: string): void {
    this.sql.exec("DELETE FROM character_starts WHERE name = ?", this.accountKey(name));
  }

  private sessionName(token: string): string | undefined {
    const row = this.sql.exec<{ name: string; created: number }>("SELECT name, created FROM sessions WHERE token = ?", token ?? "").toArray()[0];
    if (!row) return undefined;
    if (Date.now() - row.created > SESSION_DAYS * 86_400_000) {
      this.sql.exec("DELETE FROM sessions WHERE token = ?", token);
      return undefined;
    }
    return this.administration.ban(row.name) ? undefined : row.name;
  }

  /** Pick up a saved login (the session cookie): who, and whether they still need a region. Renews it. */
  resume(token: string): LoginResult {
    const name = this.sessionName(token);
    if (!name) return { ok: false, error: "Not logged in." };
    this.sql.exec("UPDATE sessions SET created = ? WHERE token = ?", Date.now(), token);
    const acct = this.sql.exec<{ display: string }>("SELECT display FROM accounts WHERE name = ?", name).toArray()[0];
    const loc = this.sql.exec("SELECT area FROM locations WHERE name = ?", name).toArray()[0];
    return { ok: true, token, name: acct?.display ?? name, needsRegion: !loc, regions: loc ? undefined : this.startingRegions(), party: this.partyLogin(name) };
  }

  logout(token: string): void {
    this.sql.exec("DELETE FROM sessions WHERE token = ?", token ?? "");
  }

  /** Resolve a session token to a player and the area they are in. */
  session(token: string): { name: string; display: string; area: string } | undefined {
    const name = this.sessionName(token);
    if (!name) return undefined;
    const row = this.sql.exec<{ area: string; display: string }>(
      "SELECT l.area AS area, a.display AS display FROM locations l JOIN accounts a ON a.name = l.name WHERE l.name = ?", name,
    ).toArray()[0];
    if (!row) return undefined;
    // An unavailable/renamed location is a recovery problem, never a reason to start over elsewhere.
    return { name, display: row.display, area: row.area };
  }

  /** Where a player is now. `heading` is where they're navigating to (null: nowhere), when the area knows. */
  setLocation(name: string, area: string, online: boolean, heading?: Heading | null, expectedArea?: string): boolean {
    const zone = getArea(area)?.zone ?? "";
    const account = this.accountKey(name);
    if (this.administration.ban(account)) online = false;
    const was = this.sql.exec<{ area: string; online: number; updated: number }>("SELECT area, online, updated FROM locations WHERE name = ?", account).toArray()[0];
    if (expectedArea !== undefined && was?.area !== expectedArea) return false;
    this.sql.exec(
      "INSERT INTO locations VALUES (?, ?, ?, ?, ?) ON CONFLICT(name) DO UPDATE SET area = excluded.area, zone = excluded.zone, online = excluded.online, updated = CASE WHEN online = 0 AND excluded.online = 0 THEN updated ELSE excluded.updated END",
      account, area, zone, online ? 1 : 0, Date.now(),
    );
    const turned = heading !== undefined && this.keepHeading(account, heading);
    if (was?.area !== area) this.characterCreated(account);
    if (was && was.area !== area) this.administration.event("travel", account, null, `${this.displayName(account)} arrived at ${getArea(area)?.name ?? area}.`);
    if (!turned && was && !!was.online === online && (!online || was.area === area)) return true;
    this.showFriends(this.knownBy(account));
    // Say so when a friend turns up, but not each time their connection drops.
    if (online && !was?.online && Date.now() - (was?.updated ?? 0) > BACK_AFTER_MS) {
      const line = t("note", `${this.displayName(account)} is online, at ${getArea(area)?.name ?? "somewhere"}.`);
      this.later(this.linksOf(account).filter((l) => l.state === "friends").map((l) => this.tellAccount(l.a === account ? l.b : l.a, line)));
    }
    return true;
  }

  /** They've come into this area: note it, and hand over all the World knows that they'll want, in one go. */
  cameIn(name: string, area: string, heading: Heading | null): { group: string | null; news: FriendsNews; unread: number } {
    this.setLocation(name, area, true, heading, area);
    this.connectionChanged(name, area, true);
    return { group: this.partyIdOf(name) ?? null, news: this.friendsOf(name), unread: this.unreadCount(name) };
  }

  /** Actual socket transitions, separate from the game's reconnect grace period and offline travel. */
  connectionChanged(name: string, area: string, connected: boolean): void {
    const account = this.accountKey(name), location = this.loc(account);
    if (!location || location.area !== area || connected && this.administration.ban(account)) return;
    this.administration.connection(account, connected);
  }

  adminSession(token: string) {
    const account = this.sessionName(token);
    return account ? { account, display: this.displayName(account), admin: isAdmin(this.env, account) } : null;
  }
  private requireAdmin(token: string): string {
    const viewer = this.adminSession(token);
    if (!viewer?.admin) throw new Error("Admin access required.");
    return viewer.account;
  }
  adminPlayers(token: string, query = "", filter = "all", after = "") {
    this.requireAdmin(token);
    const result = this.administration.players(query, filter, after);
    return { ...result, players: result.players.map(p => ({ ...p, place: p.area ? getArea(p.area)?.name ?? p.area : null, admin: isAdmin(this.env, p.account) })) };
  }
  async adminPlayer(token: string, name: string) {
    this.requireAdmin(token);
    const account = this.accountKey(name), player = this.administration.player(account);
    if (!player) return null;
    let character: Awaited<ReturnType<import("./area-do").AreaDO["adminCharacter"]>> | null = null;
    let warning: string | undefined;
    if (player.area) {
      try { character = await areaStub(this.env, player.area).adminCharacter(account); }
      catch { warning = "Character details are temporarily unavailable. The account record is still available."; }
      if (!character && !warning) warning = "No character snapshot here; the player may be travelling. Refresh shortly.";
    }
    this.requireAdmin(token);
    return { player: { ...player, place: player.area ? getArea(player.area)?.name ?? player.area : null, admin: isAdmin(this.env, account) }, character, warning };
  }
  async adminBan(token: string, name: string, reason: string, durationHours: number | null, revoke = false) {
    const moderator = this.requireAdmin(token), account = this.accountKey(name);
    if (!this.known(account)) return { ok: false, error: "No such player." };
    if (isAdmin(this.env, account)) return { ok: false, error: "Admin accounts cannot be banned here. Change the admin allowlist first." };
    reason = reason.trim();
    if (!reason || reason.length > 500) return { ok: false, error: "Give a reason of 1–500 characters." };
    if (!revoke && durationHours !== null && (!Number.isFinite(durationHours) || durationHours < 1 || durationHours > 8760)) return { ok: false, error: "Choose a duration from 1 hour to 1 year, or permanent." };
    const until = durationHours === null ? null : Date.now() + durationHours * 3_600_000;
    this.ctx.storage.transactionSync(() => {
      if (revoke) this.sql.exec("DELETE FROM account_bans WHERE account = ?", account);
      else {
        this.sql.exec("INSERT INTO account_bans VALUES (?, ?, ?, ?, ?) ON CONFLICT(account) DO UPDATE SET reason = excluded.reason, moderator = excluded.moderator, created = excluded.created, until = excluded.until", account, reason, moderator, Date.now(), until);
        this.sql.exec("DELETE FROM sessions WHERE name = ?", account);
        // Legacy sockets without session tokens must not become valid again after a ban expires.
        this.sql.exec("INSERT INTO account_security VALUES (?, ?) ON CONFLICT(account) DO UPDATE SET reset_at = excluded.reset_at", account, Date.now());
        this.sql.exec("UPDATE player_connections SET connected = 0, last_disconnected = CASE WHEN connected = 1 THEN ? ELSE last_disconnected END WHERE account = ?", Date.now(), account);
        this.sql.exec("UPDATE locations SET online = 0 WHERE name = ?", account);
      }
      this.administration.event(revoke ? "unban" : "ban", moderator, account,
        `${moderator} ${revoke ? "lifted the ban for" : "banned"} ${this.displayName(account)}${revoke ? "" : until ? ` until ${new Date(until).toISOString()}` : " permanently"}: ${reason}`);
    });
    let disconnectPending = false;
    if (!revoke) this.showFriends(this.knownBy(account));
    const location = this.loc(account);
    if (!revoke && location) {
      try { await areaStub(this.env, location.area).disconnectAccount(account, "Account access suspended. Please sign in for details."); }
      catch { disconnectPending = true; }
    }
    return { ok: true, ban: this.administration.ban(account), disconnectPending };
  }
  async adminFeed(token: string, cursors: Record<string, number> = {}, name = "") {
    this.requireAdmin(token);
    const account = name ? this.accountKey(name) : "";
    const global = this.administration.feed(adminCursor(cursors.world), account);
    const locations = account ? [this.loc(account)].filter((v): v is NonNullable<typeof v> => !!v)
      : this.sql.exec<{ area: string }>("SELECT DISTINCT area FROM locations WHERE online = 1 ORDER BY area LIMIT 17").toArray();
    const cursor: Record<string, number> = Object.fromEntries(Object.entries(cursors).slice(-64).map(([k, v]) => [k, adminCursor(v)]));
    cursor.world = global.cursor;
    const events = global.events.map(e => ({ ...e, key: `world:${e.id}` }));
    const unavailable: string[] = [];
    let more = global.more;
    await Promise.all(locations.slice(0, 16).map(async ({ area }) => {
      try {
        const batch = await areaStub(this.env, area).adminEvents(adminCursor(cursors[`area:${area}`]), account);
        delete cursor[`area:${area}`];
        cursor[`area:${area}`] = batch.cursor;
        more ||= batch.more;
        events.push(...batch.events.map(e => ({ ...e, area, place: getArea(area)?.name ?? area, key: `area:${area}:${e.id}` })));
      } catch { unavailable.push(area); }
    }));
    this.requireAdmin(token);
    const next = Object.fromEntries([["world", global.cursor], ...Object.entries(cursor).filter(([key]) => key !== "world").slice(-63)]);
    return { events: events.sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || a.key.localeCompare(b.key)), cursor: next, more, unavailable, limited: locations.length > 16 };
  }

  /** Somewhere new to navigate to, or nowhere: whoever may know where they are is told. */
  setHeading(account: string, heading: Heading | null): void {
    if (this.keepHeading(account, heading)) this.showFriends(this.knownBy(account));
  }

  /** True when it's news. */
  private keepHeading(account: string, heading: Heading | null): boolean {
    if (this.headingOf(account)?.area === heading?.area) return false;
    if (heading) this.sql.exec("INSERT INTO headings VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET area = excluded.area, label = excluded.label", account, heading.area, heading.label);
    else this.sql.exec("DELETE FROM headings WHERE name = ?", account);
    return true;
  }

  private headingOf(account: string): Heading | undefined {
    const row = this.sql.exec<{ area: string; label: string }>("SELECT area, label FROM headings WHERE name = ?", account).toArray()[0];
    return row && { area: row.area, label: row.label };
  }

  // ---------- Friends ----------
  // Who has agreed to be friends (friends.ts has the rules). Only friends and party members are
  // told where someone is.

  private linksOf(account: string): FriendLink[] {
    return this.sql.exec<{ a: string; b: string; asker: string; at: number; state: string }>("SELECT a, b, asker, at, state FROM friends WHERE a = ? OR b = ?", account, account)
      .toArray().map((r) => ({ a: r.a, b: r.b, by: r.asker, at: r.at, state: r.state as FriendLink["state"] }));
  }

  /** Accounts that may know where this one is: friends, and their party. */
  private knownBy(account: string): Set<string> {
    const out = new Set(this.linksOf(account).filter((l) => l.state === "friends").map((l) => (l.a === account ? l.b : l.a)));
    for (const m of partyOf(this.partyBook(), this.displayName(account))?.members ?? []) out.add(this.accountKey(m));
    out.delete(account);
    return out;
  }

  /** What one player's Friends panel shows, and where those people are and are heading. */
  friendsOf(name: string): FriendsNews {
    const me = this.accountKey(name);
    const links = this.linksOf(me);
    const friends = new Set(links.filter((l) => l.state === "friends").map((l) => (l.a === me ? l.b : l.a)));
    const myParty = partyOf(this.partyBook(), this.displayName(me));
    const party = new Set((myParty?.members ?? []).map((m) => this.accountKey(m)));
    const now = Date.now(), inviteMs = this.cfg().party.inviteHours * HOUR;
    const row = (id: string) => this.sql.exec<{ area: string; online: number; updated: number }>("SELECT area, online, updated FROM locations WHERE name = ?", id).toArray()[0];
    const mine = row(me)?.area;
    const whereabouts: FriendsNews["whereabouts"] = {};
    const people = [...new Set([...friends, ...party])].filter((id) => id !== me).map((id) => {
      const invite = myParty?.invites[this.displayName(id).toLowerCase()];
      const partyInvite = !party.has(id) && invite && now <= invite.at + inviteMs
        ? { by: invite.by, expiresAt: invite.at + inviteMs } : undefined;
      const l = row(id);
      const area = l?.online ? getArea(l.area) : undefined;
      if (area) {
        const heading = this.headingOf(id);
        whereabouts[this.displayName(id)] = { area: area.id, ...(heading ? { heading } : {}) };
      }
      return {
        name: this.displayName(id), online: !!l?.online,
        ...(area ? { place: area.name, region: ZONES.find((z) => z.id === area.zone)?.name, here: area.id === mine || undefined } : {}),
        ...(l && !l.online ? { since: l.updated } : {}),
        party: party.has(id) || undefined, partyOnly: !friends.has(id) || undefined,
        ...(partyInvite ? { partyInvite } : {}),
      };
    }).sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
    const names = (list: FriendLink[]) => list.map((l) => this.displayName(l.a === me ? l.b : l.a)).sort();
    return {
      people, whereabouts,
      asking: names(links.filter((l) => l.state === "asked" && l.by !== me)),
      asked: names(links.filter((l) => (l.state === "asked" || l.state === "declined") && l.by === me)),
    };
  }

  /** Send these accounts their Friends panel as it stands, where they're online. */
  private showFriends(accounts: Iterable<string>): void {
    const byArea = new Map<string, Record<string, FriendsNews>>();
    for (const id of accounts) {
      const l = this.loc(id);
      if (!l?.online || !l.area) continue;
      byArea.set(l.area, { ...byArea.get(l.area), [id]: this.friendsOf(id) });
    }
    this.later([...byArea].map(([area, views]) => areaStub(this.env, area).friendsChanged(views)));
  }

  private async tellAccount(account: string, text: string): Promise<void> {
    const l = this.loc(account);
    if (l?.online && l.area) await areaStub(this.env, l.area).deliver([l.display], text);
  }

  /** News for other areas that nothing here waits for (they may be waiting on us). */
  private later(work: Promise<unknown>[]): void {
    if (work.length) this.ctx.waitUntil(Promise.allSettled(work).then((all) => { for (const r of all) if (r.status === "rejected") console.warn("friends not told", r.reason); }));
  }

  /** A 'friend' command from a player, by account. Returns the answer. */
  friend(account: string, args: string): string {
    const res = friendCommand(this.linksOf(account), account, args, Date.now(), {
      account: (n) => { const id = this.accountKey(n); return this.loc(id) ? { id, name: this.displayName(id) } : undefined; },
      name: (id) => this.displayName(id),
      view: (id) => this.friendsOf(id),
    });
    const link = res.save ?? res.drop;
    if (res.drop) this.sql.exec("DELETE FROM friends WHERE a = ? AND b = ?", res.drop.a, res.drop.b);
    if (res.save) {
      const l = res.save;
      this.sql.exec("INSERT INTO friends VALUES (?, ?, ?, ?, ?) ON CONFLICT(a, b) DO UPDATE SET asker = excluded.asker, at = excluded.at, state = excluded.state", l.a, l.b, l.by, l.at, l.state);
    }
    if (link) this.showFriends([link.a, link.b]);
    if (res.note) this.later([this.tellAccount(res.note.to, res.note.text)]);
    return res.reply;
  }

  /** Where a friend or party member is, for going to them. `stranger` when they're neither. */
  findFriend(account: string, name: string): { ok: true; name: string; area: string; place: string } | { ok: false; error: string; stranger?: boolean } {
    const id = this.accountKey(name);
    const l = this.loc(id);
    if (id === account) return { ok: false, error: "You're already with yourself.", stranger: true };
    if (!l) return { ok: false, error: `There's no survivor called ${name}.`, stranger: true };
    if (!this.knownBy(account).has(id)) return { ok: false, error: `You and ${l.display} aren't friends. ${t("cmd", `friend ${l.display}`)} to ask.`, stranger: true };
    const area = l.area ? getArea(l.area) : undefined;
    if (l.online && this.journeyArea(l.area)) return { ok: false, error: `${l.display} is at a temporary journey stop. Wait until they rejoin the route or reach a permanent location.` };
    if (!l.online || !area) return { ok: false, error: `${l.display} isn't online.` };
    return { ok: true, name: l.display, area: area.id, place: area.name };
  }

  /** Direct contact for the Friends panel, with durable mail for an offline recipient. */
  async messageFriend(account: string, name: string, message: string): Promise<{ ok: boolean; text: string }> {
    account = this.accountKey(account);
    const id = this.accountKey(name);
    if (!this.knownBy(account).has(id)) return { ok: false, text: "You can message only accepted friends or members of your party from this menu." };
    const loc = this.loc(id), body = message.trim();
    if (!loc || !body || body.length > 360) return { ok: false, text: "Write a message of 1–360 characters." };
    const from = this.displayName(account);
    // Notes are durable even when the recipient reconnects during delivery.
    if (!loc.online) return { ok: true, text: await this.sendMail(from, loc.display, `A note from ${from}`, body) };
    const text = await this.tell(from, loc.display, body);
    return { ok: true, text };
  }

  /** A remote inspection is available only to accepted friends and current party members. */
  async inspectFriend(account: string, name: string, probe?: RadioTransmission): Promise<FriendOverviewResult> {
    account = this.accountKey(account);
    const id = this.accountKey(name);
    const denied = (): FriendOverviewResult => ({ ok: false, error: "You can inspect only accepted friends or members of your party." });
    if (!this.knownBy(account).has(id)) return denied();
    const loc = this.loc(id);
    if (!loc?.area) return { ok: false, error: "Their overview isn't available yet." };
    // The probe comes from the sender's area, never from a client-supplied radio configuration.
    if (probe && (probe.sender !== `p:${account}` || probe.origin !== this.loc(account)?.area)) return { ok: false, error: "Your location changed. Check radio contact again." };
    const result = await areaStub(this.env, loc.area).inspectFriend(loc.area, id, probe);
    // Relationships and whereabouts can change while the area's RPC is in flight.
    if (!this.knownBy(account).has(id)) return denied();
    const current = this.loc(id);
    if (current?.area !== loc.area || current.online !== loc.online) return { ok: false, error: "They just moved or disconnected. Refresh their overview." };
    if (result.ok) {
      result.view.name = current.display;
      result.view.online = !!current.online;
      if (!current.online) result.view.radio = { available: false, reason: "Offline — leave a message instead." };
    }
    return result;
  }

  // ---------- Parties ----------
  // The party book is small (a few rows), so it's read whole and written back on change.

  private partyBook(): PartyBook {
    const parties: Record<string, Party> = {};
    for (const r of this.sql.exec<{ id: string; data: string }>("SELECT id, data FROM parties")) parties[r.id] = JSON.parse(r.data) as Party;
    return { parties };
  }

  private savePartyBook(book: PartyBook): void {
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("DELETE FROM parties");
      for (const p of Object.values(book.parties)) this.sql.exec("INSERT INTO parties VALUES (?, ?)", p.id, JSON.stringify(p));
    });
  }

  private loc(name: string): { area: string; online: number; display: string } | undefined {
    return this.sql.exec<{ area: string; online: number; display: string }>(
      "SELECT l.area AS area, l.online AS online, a.display AS display FROM accounts a LEFT JOIN locations l ON a.name = l.name WHERE a.name = ?", this.accountKey(name),
    ).toArray()[0];
  }

  /** The party id a player belongs to (areas keep it on the player, for teamwork perks). */
  partyIdOf(name: string): string | null {
    return partyOf(this.partyBook(), this.displayName(name))?.id ?? null;
  }

  /** Someone in a party is out cold: tell the others who are online. How many of them are somewhere else, and could come? */
  async partyDown(account: string, area: string, place?: string): Promise<number> {
    const name = this.displayName(account);
    const mates = (partyOf(this.partyBook(), name)?.members ?? []).map((m) => this.loc(this.accountKey(m)))
      .filter((l) => !!l?.online && !!l.area && l.area !== area && l.display !== name);
    const text = t("bad", place ? `${name} is down, out cold, at ${place}.` : `${name} is down, out cold, somewhere on the road.`) + (place ? ` ${t("cmd", `visit ${name}`)}` : "");
    await Promise.all(mates.map((l) => areaStub(this.env, l!.area!).deliver([l!.display], text).catch(() => undefined)));
    return mates.length;
  }

  /** A party command from a player, wherever they are. */
  async party(player: string, args: string): Promise<void> {
    player = this.displayName(player);
    const book = this.partyBook();
    const before = structuredClone(book.parties);
    const res = partyCommand(book, player, args, Date.now(), {
      account: (n) => this.loc(n)?.display,
      online: (n) => !!this.loc(n)?.online,
      where: (n) => { const a = this.loc(n)?.area; return a ? getArea(a)?.name : undefined; },
    }, this.cfg().party);
    if (res.changed) this.savePartyBook(book);
    // Tell people, grouped by the area they're in.
    const byArea = new Map<string, { names: string[]; text: string }[]>();
    for (const n of res.notes) {
      for (const who of n.to) {
        const l = this.loc(who);
        if (!l?.online || !l.area) continue;
        const list = byArea.get(l.area) ?? [];
        list.push({ names: [who], text: n.text });
        byArea.set(l.area, list);
      }
    }
    await Promise.all([...byArea].flatMap(([area, list]) => list.map((x) => areaStub(this.env, area).deliver(x.names, x.text))));
    // Keep each player's cached party id in step, online or not.
    await Promise.all(Object.entries(res.groups).map(async ([name, g]) => {
      const l = this.loc(name);
      if (l?.area) await areaStub(this.env, l.area).setGroup(l.area, name, g);
    }));
    if (res.changed) {
      // Invite-only changes (including declines and expiry in another party) need a panel update too.
      const affected = new Set(Object.keys(res.groups).map(n => this.accountKey(n)));
      for (const id of new Set([...Object.keys(before), ...Object.keys(book.parties)])) {
        if (JSON.stringify(before[id]) === JSON.stringify(book.parties[id])) continue;
        for (const name of [...(before[id]?.members ?? []), ...(book.parties[id]?.members ?? [])]) affected.add(this.accountKey(name));
      }
      this.showFriends(affected);
    }
  }

  private partyLogin(name: string): PartyLogin | undefined {
    name = this.displayName(name);
    const book = this.partyBook();
    const p = partyOf(book, name);
    if (!p) return undefined;
    const mates = p.members.filter((m) => m.toLowerCase() !== name.toLowerCase()).map((m) => {
      const l = this.loc(m);
      return { name: m, area: l?.area ?? "", place: (l?.area && getArea(l.area)?.name) || "somewhere", online: !!l?.online };
    }).filter((m) => m.area);
    return { name: p.name, mates };
  }

  /**
   * At login, go to a party member instead of where you logged out. Only before you're in the
   * game (not connected), only to someone in your party, and only if the game allows it.
   */
  async joinMember(token: string, member: string): Promise<{ ok: boolean; error?: string; place?: string }> {
    const name = this.sessionName(token);
    if (!name) return { ok: false, error: "Session expired. Log in again." };
    if (!this.cfg().party.joinOnLogin) return { ok: false, error: "Joining your party at login is turned off." };
    const p = partyOf(this.partyBook(), this.displayName(name));
    const mate = p?.members.find((m) => m.toLowerCase() === this.displayName(member).toLowerCase() && m.toLowerCase() !== this.displayName(name).toLowerCase());
    if (!p || !mate) return { ok: false, error: "They're not in your party." };
    const me = this.loc(name);
    const them = this.loc(mate);
    if (!me?.area || !them?.area || !getArea(them.area)) return { ok: false, error: "Can't find them right now." };
    if (me.online) return { ok: false, error: "You're already in the game (another tab?)." };
    if (me.area === them.area) return { ok: true, place: getArea(them.area)?.name };
    const moved = await areaStub(this.env, me.area).relocate(me.area, name, them.area);
    if (!moved) return { ok: false, error: "Couldn't move you there. Try again in a moment." };
    this.setLocation(name, them.area, false, undefined, me.area);
    return { ok: true, place: getArea(them.area)?.name };
  }

  // ---------- Messaging ----------

  /** Who's online. Where they are is only for their friends and party. */
  who(asker: string): string {
    const me = this.accountKey(asker), known = this.knownBy(me);
    const rows = this.sql.exec<{ name: string; display: string; area: string }>(
      "SELECT a.name AS name, a.display AS display, l.area AS area FROM locations l JOIN accounts a ON a.name = l.name WHERE l.online = 1 ORDER BY a.display",
    ).toArray();
    if (!rows.length) return "Nobody else is around.";
    const lines = rows.map((r) => (r.name === me || known.has(r.name) ? `  ${r.display.padEnd(24)} ${getArea(r.area)?.name ?? "somewhere"}` : `  ${r.display}`));
    return `Survivors online (${rows.length}):\n${lines.join("\n")}`;
  }

  async tell(from: string, to: string, text: string, places: string[] = []): Promise<string> {
    // "tell Old Bear hello": the command only knew the first word was a name.
    const whole = nameAtStart(`${to} ${text}`, (n) => this.known(n));
    if (whole) ({ name: to, rest: text } = whole);
    const key = this.accountKey(to);
    const row = this.sql.exec<{ area: string; online: number; display: string }>(
      "SELECT l.area AS area, l.online AS online, a.display AS display FROM locations l JOIN accounts a ON a.name = l.name WHERE l.name = ?", key,
    ).toArray()[0];
    if (!row) return `Nobody called ${to} has ever been seen.`;
    if (!row.online) return `${row.display} isn't around. Send them mail instead: 'mail send ${row.display} <subject>: <message>'.`;
    await areaStub(this.env, row.area).deliver([key], `${from} tells you, "${text}"`, { by: from, rooms: places });
    return `You tell ${row.display}, "${text}"`;
  }

  /** Private route index: player-facing maps still use only the permanent catalog. */
  registerJourneyStop(area: AreaDef, occupied?: boolean): number | undefined {
    if (!area.id.startsWith("journey:") || !area.journeyStop) throw new Error("Not a journey stop");
    if (area.journeyStop.closed) {
      this.sql.exec("DELETE FROM journey_stops WHERE area = ?", area.id);
      this.sql.exec("DELETE FROM journey_routes WHERE area = ?", area.id);
      this.sql.exec("DELETE FROM radio_receivers WHERE area = ?", area.id);
      return;
    }
    const old = this.sql.exec<{ expires: number | null; reserved: number }>("SELECT expires, reserved FROM journey_routes WHERE area = ?", area.id).toArray()[0];
    const expires = occupied === true ? null : occupied === false ? old?.expires ?? Date.now() + JOURNEY_MEMORY_MS : old ? old.expires : Date.now() + JOURNEY_MEMORY_MS;
    const { origin, destination, fraction } = area.journeyStop, point = journeyRoute(origin, destination, fraction ?? 0.5);
    this.sql.exec("INSERT INTO journey_stops VALUES (?, ?) ON CONFLICT(area) DO UPDATE SET data = excluded.data", area.id, JSON.stringify(area));
    this.sql.exec("INSERT INTO journey_routes VALUES (?, ?, ?, ?, 0) ON CONFLICT(area) DO UPDATE SET route = excluded.route, position = excluded.position, expires = excluded.expires", area.id, point.route, point.position, expires);
    return expires === null ? undefined : Math.max(expires, old?.reserved ?? 0);
  }
  findJourneyStop(origin: string, destination: string, fraction: number, seed: string, seen: string[] = []): AreaDef | undefined {
    // Stable per journey: repeated stop commands cannot reroll the discovery chance.
    if (!prosePick(`${seed}:shared`, [true, true, true, false])) return;
    const point = journeyRoute(origin, destination, fraction);
    const rows = this.sql.exec<{ area: string }>("SELECT area FROM journey_routes WHERE route = ? AND ABS(position - ?) <= 0.2 AND (expires IS NULL OR expires > ?) ORDER BY ABS(position - ?), area LIMIT 12", point.route, point.position, Date.now(), point.position).toArray();
    return rows.filter(row => !seen.includes(row.area)).map(row => this.journeyArea(row.area)).find(area => area && !area.journeyStop?.closed);
  }
  /** A short lease keeps an empty scene alive between selecting it and completing the transfer. */
  claimJourneyStop(id: string): AreaDef | undefined {
    const row = this.sql.exec<{ expires: number | null }>("SELECT expires FROM journey_routes WHERE area = ?", id).toArray()[0];
    if (!row || row.expires !== null && row.expires <= Date.now()) return;
    const area = this.journeyArea(id); if (!area || area.journeyStop?.closed) return;
    this.sql.exec("UPDATE journey_routes SET reserved = MAX(reserved, ?) WHERE area = ?", Date.now() + 120_000, id);
    return area;
  }
  resolveJourneyStop(proposed: AreaDef, seed: string, seen: string[] = []): AreaDef {
    const stop = proposed.journeyStop;
    if (!stop || !proposed.id.startsWith("journey:")) throw new Error("Not a journey stop");
    const prior = this.claimJourneyStop(proposed.id); if (prior) return prior;
    // Authored sightings keep their promised feature. A spontaneous rest can discover any existing scene.
    const shared = stop.kind === "rest" ? this.findJourneyStop(stop.origin, stop.destination, stop.fraction ?? 0.5, seed, seen) : undefined;
    if (shared) return this.claimJourneyStop(shared.id)!;
    this.registerJourneyStop(proposed, false);
    return this.claimJourneyStop(proposed.id)!;
  }
  retireJourneyStop(id: string): { retired: boolean; at?: number } {
    const row = this.sql.exec<{ expires: number | null; reserved: number }>("SELECT expires, reserved FROM journey_routes WHERE area = ?", id).toArray()[0];
    if (row?.expires === null) return { retired: false };
    const at = Math.max(row?.expires ?? 0, row?.reserved ?? 0);
    if (at > Date.now()) return { retired: false, at };
    this.sql.exec("DELETE FROM journey_stops WHERE area = ?", id);
    this.sql.exec("DELETE FROM journey_routes WHERE area = ?", id);
    this.sql.exec("DELETE FROM radio_receivers WHERE area = ?", id);
    return { retired: true };
  }
  journeyArea(id: string): AreaDef | undefined {
    if (!id.startsWith("journey:")) return;
    const row = this.sql.exec<{ data: string }>("SELECT data FROM journey_stops WHERE area = ?", id).toArray()[0];
    return row && JSON.parse(row.data) as AreaDef;
  }
  private signalAreas(): AreaDef[] {
    return [...allAreas(), ...this.sql.exec<{ data: string }>("SELECT data FROM journey_stops").toArray().map(r => JSON.parse(r.data) as AreaDef)];
  }
  registerRadioReceivers(area: string, channels: { band: RadioBand; channel: number }[]): void {
    if (!getArea(area) && !this.journeyArea(area)) return;
    if (!channels.length) { this.sql.exec("DELETE FROM radio_receivers WHERE area = ?", area); return; }
    this.sql.exec("INSERT INTO radio_receivers VALUES (?, ?, ?) ON CONFLICT(area) DO UPDATE SET channels = excluded.channels, at = excluded.at", area, JSON.stringify(channels), Date.now());
    this.sql.exec("DELETE FROM radio_receivers WHERE at < ?", Date.now() - 24 * 60 * 60_000);
  }

  scanRadio(area: string, band: RadioBand, channels: number, weather?: WeatherReport, sender?: string) {
    const destination = getArea(area) ?? this.journeyArea(area), now = Date.now();
    if (!destination) return [];
    const activity: RadioActivity[] = this.sql.exec<{ transmission: string; at: number }>("SELECT transmission, at FROM radio_traffic WHERE at >= ? ORDER BY at DESC LIMIT 256", now - RADIO_SCAN_WINDOW_MS).toArray().map(r => ({ tx: JSON.parse(r.transmission), at: r.at }));
    return scanSignals(activity, destination, band, channels, weather, now, this.signalAreas(), sender);
  }

  /** Occupied areas and registered NPC receivers; every destination applies its own losses. */
  async relayRadio(tx: RadioTransmission): Promise<void> {
    const origin = getArea(tx.origin) ?? this.journeyArea(tx.origin);
    if (!origin || !Number.isFinite(tx.rangeKm) || tx.rangeKm <= 0) return;
    this.sql.exec("INSERT INTO radio_traffic VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET transmission = excluded.transmission, at = excluded.at", `${tx.sender}:${tx.band}:${tx.channel}`, JSON.stringify(tx), Date.now());
    this.sql.exec("DELETE FROM radio_traffic WHERE at < ? OR id NOT IN (SELECT id FROM radio_traffic ORDER BY at DESC LIMIT 256)", Date.now() - RADIO_SCAN_WINDOW_MS);
    const areas = this.signalAreas();
    const npcAreas = this.sql.exec<{ area: string; channels: string }>("SELECT area, channels FROM radio_receivers WHERE at >= ?", Date.now() - 24 * 60 * 60_000).toArray()
      .filter(r => (JSON.parse(r.channels) as { band: RadioBand; channel: number }[]).some(c => c.band === tx.band && c.channel === tx.channel)).map(r => r.area);
    const destinations = [...new Set([...npcAreas, ...this.sql.exec<{ area: string }>("SELECT DISTINCT area FROM locations WHERE online = 1 AND area != ?", tx.origin).toArray().map(r => r.area)])].filter(area => area !== tx.origin).map(area => ({ area }))
      .filter(row => {
        const target = getArea(row.area) ?? this.journeyArea(row.area);
        const km = target && areaDistanceKm(origin, target, areas);
        // Optimistic receiver weather here; the destination applies its actual local weather.
        return !!target && km !== undefined && radioLink(tx, origin, target, km).quality !== "lost";
      });
    // Everyone can listen, but only one remote NPC station gets the conversational turn.
    const replyArea = destinations.find(row => npcAreas.includes(row.area))?.area;
    // A failed destination should not prevent the other receivers hearing the transmission.
    for (let i = 0; i < destinations.length; i += 8) {
      const batch = destinations.slice(i, i + 8);
      const results = await Promise.allSettled(batch.map(row => areaStub(this.env, row.area).hearRadio(row.area, tx, !tx.npc || row.area === replyArea)));
      results.forEach((result, n) => { if (result.status === "rejected") console.error("radio delivery failed", batch[n]!.area, result.reason); });
    }
  }

  async sendMail(from: string, to: string, subject: string, body: string): Promise<string> {
    const whole = nameAtStart(`${to} ${subject}`, (n) => this.known(n));
    if (whole) {
      // A note without a subject carries its first words as one, name and all.
      if (body.startsWith(subject) && (body === subject || subject.length >= 80)) body = nameAtStart(`${to} ${body}`, (n) => n === whole.name)?.rest ?? body;
      ({ name: to, rest: subject } = whole);
    }
    const key = this.accountKey(to);
    const acct = this.sql.exec<{ display: string }>("SELECT display FROM accounts WHERE name = ?", key).toArray()[0];
    if (!acct) return `There's no survivor called ${to}.`;
    this.sql.exec("INSERT INTO mail (recipient, sender, subject, body, at) VALUES (?, ?, ?, ?, ?)", key, from, subject, body, Date.now());
    const loc = this.sql.exec<{ area: string; online: number }>("SELECT area, online FROM locations WHERE name = ?", key).toArray()[0];
    if (loc?.online) await areaStub(this.env, loc.area).deliver([key], `A runner hands you a note from ${from}. ('mail' to read)`);
    return `Your note to ${acct.display} is on its way.`;
  }

  listMail(player: string): string {
    const rows = this.sql.exec<{ id: number; sender: string; subject: string; at: number; read: number }>(
      "SELECT id, sender, subject, at, read FROM mail WHERE recipient = ? ORDER BY id DESC LIMIT 30", this.accountKey(player),
    ).toArray();
    if (!rows.length) return "Your mailbox is empty.";
    const lines = rows.map((r) => `  ${String(r.id).padStart(4)} ${r.read ? " " : "*"} ${r.sender.padEnd(14)} ${r.subject}`);
    return `Mail (* = unread):\n${lines.join("\n")}\n'mail read <n>' to read, 'mail delete <n>' to delete.`;
  }

  readMail(player: string, id: number): string {
    const r = this.sql.exec<{ sender: string; subject: string; body: string; at: number }>(
      "SELECT sender, subject, body, at FROM mail WHERE id = ? AND recipient = ?", id, this.accountKey(player),
    ).toArray()[0];
    if (!r) return "No such letter.";
    this.sql.exec("UPDATE mail SET read = 1 WHERE id = ?", id);
    return `From: ${r.sender}\nSubject: ${r.subject}\nSent: ${new Date(r.at).toUTCString()}\n\n${r.body}`;
  }

  deleteMail(player: string, id: number): string {
    const n = this.sql.exec("DELETE FROM mail WHERE id = ? AND recipient = ?", id, this.accountKey(player)).rowsWritten;
    return n ? "Deleted." : "No such letter.";
  }

  unreadCount(player: string): number {
    return this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM mail WHERE recipient = ? AND read = 0", this.accountKey(player)).one().n;
  }

  // ---------- World plots and flags ----------

  private plotState(id: string): PlotState {
    const row = this.sql.exec<{ state: string }>("SELECT state FROM plots WHERE id = ?", id).toArray()[0];
    const saved = row && (JSON.parse(row.state) as PlotState);
    if (saved && PLOTS[id]!.stages[saved.stage]) return saved; // else new, or its stage was since written out
    const st = startPlot(PLOTS[id]!, gameNow(this.cfg()));
    this.savePlot(id, st);
    return st;
  }

  private plotStates(): Record<string, PlotState> {
    return Object.fromEntries(Object.keys(PLOTS).map((id) => [id, this.plotState(id)]));
  }

  private savePlot(id: string, st: PlotState): void {
    this.sql.exec("INSERT INTO plots VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET state = excluded.state", id, JSON.stringify(st));
  }

  setFlag(key: string, value: string | number | boolean): void {
    const flags = { [key]: value };
    updateNameFlags(flags, nameDirectory(this.characterNames().identities));
    for (const [key, value] of Object.entries(flags)) this.sql.exec("INSERT INTO flags VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, JSON.stringify(value));
  }

  recordPresence(position: Position): void {
    if (!getArea(position.area)) return;
    const previous = positionsIn(this.flags()).find(p => p.area === position.area);
    if (previous && (previous.at > position.at || previous.at === position.at && previous.revision >= position.revision)) return;
    this.setFlag(positionKey(position.area), JSON.stringify(position));
  }

  recordFactionIntel(faction: string, report: IntelReport): void {
    if (!getArea(report.area) || !report.observerId || report.hops > TERRITORY.maxHops) return;
    const reports = readIntel(this.flags(), faction), previous = reports[report.area];
    if (previous && (previous.at > report.at || previous.at === report.at && previous.revision >= report.revision)) return;
    reports[report.area] = report;
    this.setFlag(intelKey(faction), JSON.stringify(Object.fromEntries(Object.entries(reports).sort((a, b) => b[1].at - a[1].at).slice(0, TERRITORY.maxReports))));
  }

  async orderPresence(home: string, target: string, mode: OperationMode, knownTarget?: IntelReport | null): Promise<string> {
    const now = gameNow(this.cfg()), flags = this.flags();
    // Officer requests use the target report they know, even when it is out of date.
    const positions = positionsIn(flags).filter(p => knownTarget === undefined || p.area !== target);
    if (knownTarget?.area === target) positions.push(knownTarget);
    const order = planDeployment(home, target, mode, positions, getArea, now, flags);
    if (typeof order === "string") return order;
    // Reserve before yielding: concurrent requests cannot spend the same reserve.
    this.setFlag(`presence:reserve:${order.faction}`, reserveUntil(now));
    this.setFlag(`presence:pending:${order.faction}`, JSON.stringify(order));
    const deployed = await this.deliverDeployment(order);
    if (deployed === undefined) return "The order is recorded, but the post has not confirmed it. The world clock will retry the same deployment.";
    if (!deployed) return "The situation at the post changed; the deployment was stood down.";
    return `A ${mode} group is preparing to leave for ${getArea(target)!.name}. Its reports must be brought back before they enter your briefing.`;
  }

  private async deliverDeployment(order: Deployment): Promise<boolean | undefined> {
    try {
      const deployed = await areaStub(this.env, order.home).deployPresence(order.home, order);
      this.setFlag(`presence:pending:${order.faction}`, "");
      if (!deployed) this.setFlag(`presence:reserve:${order.faction}`, 0);
      return deployed;
    } catch (error) { console.error("faction deployment awaiting retry", order.id, error); }
  }

  private async advancePresence(): Promise<void> {
    for (const [key, value] of Object.entries(this.flags())) if (key.startsWith("presence:pending:") && value) {
      const order = JSON.parse(String(value)) as Deployment;
      if (gameNow(this.cfg()) - order.at < 8 * HOUR) await this.deliverDeployment(order);
      else this.setFlag(key, "");
    }
    // Wake regional anchors, not every room in the world. Moving groups keep their own clocks.
    const stepped = await Promise.allSettled(Object.keys(FACTION_POSTS).filter(id => getArea(id)).map(id => areaStub(this.env, id).stepPresence(id)));
    for (const r of stepped) if (r.status === "rejected") console.error("faction post tick failed", r.reason);
    const now = gameNow(this.cfg()), flags = this.flags(), positions = positionsIn(flags);
    for (const home of Object.keys(FACTION_POSTS)) {
      const controller = positions.find(p => p.area === home)?.controller;
      const post = Object.values(FACTION_POSTS).find(p => p.faction === controller);
      if (!post) continue;
      if (Number(this.flags()[`presence:reserve:${post.faction}`] ?? 0) > now) continue;
      const candidates = positions.filter(p => p.area !== home && now - p.at <= 12 * HOUR && roadRoute(home, p.area, getArea)?.length && !getArea(p.area)?.safe && !flags[`base:room:${p.area}`]);
      const vacant = candidates.find(p => p.state === "cleared" && p.vacantUntil !== undefined && p.vacantUntil <= now);
      // Places a player told them about come first (tip-offs.ts).
      const tip = tippedPlace(home, readIntel(this.flags(), post.faction), getArea, now);
      const foes = candidates.filter(p => p.controller && hostileFactions(post.faction, p.controller));
      const enemy = foes.find(p => p.area === tip) ?? foes[0];
      const routes = (getArea(home)?.exits ?? []).filter(x => roadRoute(home, x.to, getArea)?.length && roadRoute(x.to, home, getArea)?.length);
      const index = Math.floor(now / (6 * HOUR));
      const target = vacant?.area ?? enemy?.area ?? tip ?? routes[index % Math.max(1, routes.length)]?.to;
      if (target) await this.orderPresence(home, target, vacant ? "reinforce" : enemy ? "raid" : tip || index % 2 ? "scout" : "patrol");
    }
  }

  // ---------- The world's additions (src/world/builder.ts) ----------
  // Places, rooms and links added by admins and the game master, for everyone. Every area
  // loads this log (by version) before it looks up a room.

  private buildVersion(): number {
    return this.sql.exec<{ value: number }>("SELECT value FROM build_meta WHERE key = 'version'").toArray()[0]?.value ?? 0;
  }

  private buildRecords(): BuildRecord[] {
    return this.sql.exec<{ seq: number; by: string; at: number; op: string }>("SELECT seq, by, at, op FROM builds ORDER BY seq")
      .toArray().map((r) => ({ seq: r.seq, by: r.by, at: r.at, op: JSON.parse(r.op) as BuildOp }));
  }

  private syncBuilds(): void {
    loadBuilds(this.buildRecords(), this.buildVersion());
  }

  private bumpBuilds(): number {
    const v = this.buildVersion() + 1;
    this.sql.exec("INSERT INTO build_meta VALUES ('version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", v);
    this.syncBuilds();
    return v;
  }

  /** The build log, if it changed since the caller's version. */
  builds(since = -1): { version: number; records?: BuildRecord[] } {
    const version = this.buildVersion();
    return version === since ? { version } : { version, records: this.buildRecords() };
  }

  /** Check and store one addition. Returns what it made, or why not. */
  build(op: BuildOp, by: string): { ok: boolean; error?: string; made?: string; version?: number; op?: BuildOp } {
    this.syncBuilds();
    const res = checkBuildOp(op);
    if (!res.ok) return { ok: false, error: res.error };
    this.sql.exec("INSERT INTO builds (by, at, op) VALUES (?, ?, ?)", by, Date.now(), JSON.stringify(res.op));
    return { ok: true, made: describeBuild(res.op), version: this.bumpBuilds(), op: res.op };
  }

  /** Remove an addition: the given one, or the latest by this builder. Refuses if later additions build on it. */
  unbuild(by: string, seq?: number): { ok: boolean; error?: string; removed?: string; version?: number } {
    const all = this.buildRecords();
    const rec = seq !== undefined ? all.find((r) => r.seq === seq) : [...all].reverse().find((r) => r.by === by);
    if (!rec) return { ok: false, error: seq !== undefined ? `No build #${seq}.` : "Nothing of yours to remove." };
    const ids = new Set(created(rec.op));
    const dependent = all.find((r) => r.seq > rec.seq && [r.op.from, "to" in r.op ? r.op.to : undefined, "place" in r.op ? r.op.place : undefined].some((x) => x && ids.has(x)));
    if (dependent) return { ok: false, error: `Build #${dependent.seq} (${describeBuild(dependent.op)}) builds on it; remove that first.` };
    const here = this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM locations WHERE area IN (" + [...ids].map(() => "?").join(",") + ")", ...ids).toArray()[0]?.n ?? 0;
    if (ids.size && here) return { ok: false, error: "Someone is standing in it. Move them out first." };
    this.sql.exec("DELETE FROM builds WHERE seq = ?", rec.seq);
    return { ok: true, removed: `#${rec.seq}: ${describeBuild(rec.op)}`, version: this.bumpBuilds() };
  }

  /** Recent additions, newest first, for '@builds'. */
  buildLog(limit = 20): string[] {
    return this.buildRecords().slice(-limit).reverse().map((r) => `#${r.seq} ${new Date(r.at).toISOString().slice(0, 16)} ${r.by}: ${describeBuild(r.op)}`);
  }

  /** World flags as they stand in this room's region. */
  flags(area?: string): Record<string, number | string | boolean> {
    const out: Record<string, number | string | boolean> = {};
    for (const r of this.sql.exec<{ key: string; value: string }>("SELECT key, value FROM flags")) out[r.key] = JSON.parse(r.value);
    // What the plots say wins over anything stored, and goes when the stage does.
    return { ...out, ...plotFlags(PLOTS, this.plotStates(), area ? regionOf(area) : undefined) };
  }

  // ---------- Game master budget ----------
  // One book for the whole game: this month's spend against the cap, and each player's call rate.

  private gmBook(): GmBook {
    const row = this.sql.exec<{ data: string }>("SELECT data FROM gm WHERE key = 'book'").toArray()[0];
    return row ? (JSON.parse(row.data) as GmBook) : emptyBook(Date.now());
  }

  private saveGmBook(book: GmBook): void {
    this.sql.exec("INSERT INTO gm VALUES ('book', ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data", JSON.stringify(book));
  }

  /** May this player use the game master now? Counts the call if so. */
  gmAllow(player: string): ReturnType<typeof gmAllow> {
    const book = this.gmBook();
    const quiet = player.endsWith(" (quiet)");
    const account = this.accountKey(quiet ? player.slice(0, -8) : player);
    const res = gmAllow(book, account + (quiet ? " (quiet)" : ""), Date.now(), this.cfg().gm);
    this.saveGmBook(book);
    return res;
  }

  /** Add a finished call's cost to this month's spend. */
  gmCharge(usd: number): { month: string; spentUsd: number; capUsd: number } {
    const book = this.gmBook();
    const month = new Date().toISOString().slice(0, 7);
    if (book.month !== month) Object.assign(book, emptyBook(Date.now()));
    book.spentUsd += Math.max(0, usd);
    this.saveGmBook(book);
    return { month: book.month, spentUsd: book.spentUsd, capUsd: this.cfg().gm.monthlyUsd };
  }

  /** Remember what went wrong with a call, so @gm can show it. */
  gmTrouble(why: string): void {
    const book = this.gmBook();
    book.trouble = { at: Date.now(), why: why.slice(0, 300) };
    this.saveGmBook(book);
  }

  gmStatus(): { month: string; spentUsd: number; capUsd: number; calls: number; overBudget: number; trouble?: { at: number; why: string } } {
    const b = this.gmBook();
    return { month: b.month, spentUsd: b.spentUsd, capUsd: this.cfg().gm.monthlyUsd, calls: b.calls, overBudget: b.overBudget, trouble: b.trouble };
  }

  async plotEvent(ev: GameEvent): Promise<void> {
    if ((ev.type === "aid" || ev.type === "power") && ev.actor?.startsWith("p:")) ev = { ...ev, data: { ...ev.data, name: ev.actor.slice(2) } };
    await this.runPlots(ev);
  }

  news(area?: string): string {
    const region = area ? regionOf(area) : undefined;
    const lines = Object.values(PLOTS).filter((p) => plotReaches(p, region)).flatMap((p) => plotNews(p, this.plotState(p.id)) ?? []);
    return lines.length ? `News from the wasteland:\n${lines.join("\n")}` : "No news. Out here, that's good news.";
  }

  /** The same for one player's journal, with the ones they've had a hand in first. */
  stories(area: string, name: string): StoryView[] {
    const region = regionOf(area), who = [name.toLowerCase(), this.accountKey(name)];
    return Object.values(PLOTS).filter((p) => plotReaches(p, region))
      .flatMap((p) => { const st = this.plotState(p.id); return storyView(p, st, who) ?? []; })
      .sort((a, b) => Number(!!b.helped) - Number(!!a.helped));
  }

  private async runPlots(ev?: GameEvent): Promise<void> {
    const now = gameNow(this.cfg());
    const back = backing(PLOTS, this.plotStates());
    for (const def of Object.values(PLOTS)) {
      const before = this.plotState(def.id);
      const ch = advancePlot(def, before, now, ev, def.power ? back[def.power] : 0);
      if (!ch.changed) continue;
      this.savePlot(def.id, ch.state);
      if (ch.state.stage === before.stage) continue;
      await this.spreadFlags([def.stages[before.stage], def.stages[ch.state.stage]]);
      if (ch.credit) await this.sayTo(ch.credit.names, ch.credit.how, "Thank you", (stub, area, name) => stub.credit(area, name, ch.credit!.how));
      if (ch.loss) await this.sayTo(ch.loss.names, ch.loss.how, "Bad news", (stub, area, name) => stub.regret(area, name, ch.loss!.how));
      if (ch.announce) await this.broadcast(`[World] ${ch.announce}`, (area) => plotReaches(def, regionOf(area)), ch.announce);
    }
    // Time-based stages need a clock even when nothing happens.
    const next = await this.ctx.storage.getAlarm();
    if (!next) await this.ctx.storage.setAlarm(Date.now() + 15 * 60_000);
  }

  /** A plot moved on: tell every area with someone in it, and those the old and new stages change. */
  private async spreadFlags(stages: (PlotStage | undefined)[]): Promise<void> {
    const areas = new Set(this.sql.exec<{ area: string }>("SELECT DISTINCT area FROM locations WHERE online = 1").toArray().map((r) => r.area));
    for (const st of stages) for (const part of [st?.signs, st?.props, st?.spawns]) for (const id of Object.keys(part ?? {})) areas.add(id);
    const told = await Promise.allSettled([...areas].filter((id) => getArea(id)).map((id) => areaStub(this.env, id).takeFlags(id, this.flags(id))));
    for (const r of told) if (r.status === "rejected") console.error("plot flags not delivered", r.reason);
  }

  /** Thank everyone who helped, or tell them it's come undone, where they are; people who are away get a letter too. */
  private async sayTo(names: string[], how: { from: string; line: string }, subject: string, say: (stub: ReturnType<typeof areaStub>, area: string, name: string) => Promise<void>): Promise<void> {
    for (const name of names) {
      const l = this.loc(name);
      if (!l?.area) continue;
      try {
        await say(areaStub(this.env, l.area), l.area, name);
        if (!l.online) await this.sendMail(how.from, name, subject, how.line);
      } catch (err) {
        console.error("plot letter failed", name, err);
      }
    }
  }

  async alarm(): Promise<void> {
    try { await this.emails.flush(); await this.advancePresence(); } finally { await this.runPlots(); }
  }

  /** Send a line to every online player (or those in some rooms), area by area. */
  async broadcast(text: string, reaches: (area: string) => boolean = () => true, news?: string): Promise<void> {
    const byArea = new Map<string, string[]>();
    for (const r of this.sql.exec<{ name: string; area: string }>("SELECT name, area FROM locations WHERE online = 1")) {
      byArea.set(r.area, [...(byArea.get(r.area) ?? []), r.name]);
    }
    await Promise.all([...byArea].filter(([area]) => reaches(area)).map(([area, names]) => areaStub(this.env, area).deliver(names, text, undefined, news)));
  }
}
