/** Administration projections. Never return credentials, sessions, recovery email, or raw entity attrs. */
export interface AdminEvent {
  id: number; at: number | null; type: string; actor: string | null; target?: string | null; text: string; area?: string;
}
export interface AdminBan { account: string; reason: string; by: string; created: number; until: number | null }
export interface AdminPlayer {
  account: string; display: string; created: number; area: string | null; zone: string | null;
  online: boolean; lastConnected: number | null; lastDisconnected: number | null; lastSeen: number | null;
  ban: AdminBan | null;
}
export const adminCursor = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;

export class AdminData {
  constructor(private sql: SqlStorage) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS player_connections (account TEXT PRIMARY KEY, connected INTEGER NOT NULL, last_connected INTEGER, last_disconnected INTEGER);
      CREATE TABLE IF NOT EXISTS account_bans (account TEXT PRIMARY KEY, reason TEXT NOT NULL, moderator TEXT NOT NULL, created INTEGER NOT NULL, until INTEGER);
      CREATE TABLE IF NOT EXISTS admin_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, type TEXT NOT NULL, actor TEXT, target TEXT, text TEXT NOT NULL);
    `);
  }
  ban(account: string): AdminBan | null {
    return this.sql.exec<AdminBan & Record<string, SqlStorageValue>>(
      "SELECT account, reason, moderator AS 'by', created, until FROM account_bans WHERE account = ? AND (until IS NULL OR until > ?)", account, Date.now(),
    ).toArray()[0] ?? null;
  }
  event(type: string, actor: string | null, target: string | null, text: string): void {
    this.sql.exec("INSERT INTO admin_activity (at, type, actor, target, text) VALUES (?, ?, ?, ?, ?)", Date.now(), type, actor, target, text.slice(0, 1000));
    // Moderation decisions remain auditable; routine connection history is bounded.
    this.sql.exec("DELETE FROM admin_activity WHERE id <= (SELECT MAX(id) FROM admin_activity) - 2000 AND type NOT IN ('ban', 'unban')");
  }
  connection(account: string, connected: boolean): void {
    const now = Date.now();
    this.sql.exec(`INSERT INTO player_connections VALUES (?, ?, ?, ?) ON CONFLICT(account) DO UPDATE SET
      connected = excluded.connected,
      last_connected = COALESCE(excluded.last_connected, last_connected),
      last_disconnected = COALESCE(excluded.last_disconnected, last_disconnected)`, account, Number(connected), connected ? now : null, connected ? null : now);
    this.event(connected ? "connected" : "disconnected", account, null, `${account} ${connected ? "connected" : "disconnected"}.`);
  }
  players(query = "", filter = "all", after = "", exact = false) {
    const search = `%${query.slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`, now = Date.now();
    const where = `WHERE ${exact ? "(a.name = ? OR a.name = ?)" : "(a.name LIKE ? ESCAPE '\\' OR a.display LIKE ? ESCAPE '\\')"}
      AND (? != 'online' OR COALESCE(c.connected, l.online, 0) = 1) AND (? != 'banned' OR b.account IS NOT NULL)`;
    const term = exact ? query : search;
    const joins = `FROM accounts a LEFT JOIN locations l ON l.name = a.name
      LEFT JOIN player_connections c ON c.account = a.name
      LEFT JOIN account_bans b ON b.account = a.name AND (b.until IS NULL OR b.until > ?)`;
    const rows = this.sql.exec<Record<string, SqlStorageValue>>(`SELECT a.name AS account, a.display, a.created, l.area, l.zone,
      COALESCE(c.connected, l.online, 0) AS connected, c.last_connected, c.last_disconnected, l.updated,
      b.reason, b.moderator, b.created AS banned_at, b.until ${joins} ${where} AND a.name > ? ORDER BY a.name LIMIT 101`,
      now, term, term, filter, filter, after.slice(0, 100)).toArray();
    const total = this.sql.exec<{ n: number }>(`SELECT COUNT(*) AS n ${joins} ${where}`, now, term, term, filter, filter).one().n;
    const players: AdminPlayer[] = rows.slice(0, 100).map(r => ({
      account: String(r.account), display: String(r.display), created: Number(r.created), area: r.area as string | null, zone: r.zone as string | null,
      online: r.connected === 1, lastConnected: r.last_connected as number | null, lastDisconnected: r.last_disconnected as number | null,
      lastSeen: r.updated as number | null,
      ban: r.reason === null ? null : { account: String(r.account), reason: String(r.reason), by: String(r.moderator), created: Number(r.banned_at), until: r.until as number | null },
    }));
    const counts = this.sql.exec<{ total: number; online: number; banned: number }>(`SELECT COUNT(*) AS total,
      COALESCE(SUM(COALESCE(c.connected, l.online, 0) = 1), 0) AS online, COUNT(b.account) AS banned ${joins}`, now).one();
    return { players, total, counts, next: rows.length > 100 ? players.at(-1)!.account : null };
  }
  player(account: string): AdminPlayer | undefined {
    // Account keys are normalized and immutable. The list also searches display names; require an exact key here.
    return this.players(account, "all", "", true).players[0];
  }
  feed(after: number, account = "") {
    after = adminCursor(after);
    const rows = this.sql.exec<AdminEvent & Record<string, SqlStorageValue>>(`SELECT id, at, type, actor, target, text FROM admin_activity
      WHERE id > ? AND (? = '' OR actor = ? OR target = ?) ORDER BY id ${after ? "ASC" : "DESC"} LIMIT 51`, after, account, account, account).toArray();
    const events = rows.slice(0, 50);
    if (!after) events.reverse();
    return { events, cursor: events.at(-1)?.id ?? after, more: !!after && rows.length > 50 };
  }
}
