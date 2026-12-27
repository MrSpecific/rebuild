import { accountEmail, emailReady, randomToken, sendEmail, tokenDigest, type EmailConfig, type EmailMessage } from "./email";

export const RESET_RESPONSE = { ok: true, message: "If that name and verified email match an account, a reset link will arrive shortly." };
export const LINK_ERROR = { ok: false, error: "That link is invalid or has expired. Please request a new one." };
type Kind = "welcome" | "reset";
type Job = { id: string; payload: string; attempts: number; expires: number };
export class AccountEmail {
  constructor(private storage: DurableObjectStorage, private env: EmailConfig) {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS account_emails (account TEXT PRIMARY KEY, email TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS account_links (digest TEXT PRIMARY KEY, account TEXT NOT NULL, kind TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS account_links_account ON account_links(account, kind);
      CREATE TABLE IF NOT EXISTS email_outbox (id TEXT PRIMARY KEY, account TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS account_security (account TEXT PRIMARY KEY, reset_at INTEGER NOT NULL);
    `);
  }
  private get sql() { return this.storage.sql; }
  address(account: string) { return this.sql.exec<{ email: string; verified: number }>("SELECT email, verified FROM account_emails WHERE account = ?", account).toArray()[0]; }
  limit(key: string, max = 5, duration = 3600_000): boolean {
    const now = Date.now();
    this.sql.exec("DELETE FROM auth_limits WHERE until <= ?", now);
    const row = this.sql.exec<{ count: number }>("SELECT count FROM auth_limits WHERE key = ?", key).toArray()[0];
    if (row && row.count >= max) return false;
    this.sql.exec("INSERT INTO auth_limits VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1", key, now + duration);
    return true;
  }
  async prepare(kind: Kind, account: string, name: string, email: string) {
    const token = randomToken(), digest = await tokenDigest(token), expires = Date.now() + (kind === "welcome" ? 24 * 3600_000 : 30 * 60_000);
    return { kind, account, digest, expires, id: crypto.randomUUID(), payload: JSON.stringify(accountEmail(this.env, kind, name, email, token)) };
  }
  save(job: Awaited<ReturnType<AccountEmail["prepare"]>>): void {
    this.sql.exec("DELETE FROM account_links WHERE account = ? AND kind = ?", job.account, job.kind);
    this.sql.exec("DELETE FROM email_outbox WHERE account = ? AND kind = ?", job.account, job.kind);
    this.sql.exec("INSERT INTO account_links VALUES (?, ?, ?, ?)", job.digest, job.account, job.kind, job.expires);
    this.sql.exec("INSERT INTO email_outbox (id, account, kind, payload, due, expires) VALUES (?, ?, ?, ?, ?, ?)", job.id, job.account, job.kind, job.payload, Date.now(), job.expires);
  }
  async schedule(): Promise<void> {
    const row = this.sql.exec<{ due: number | null }>("SELECT MIN(due) AS due FROM email_outbox").one();
    if (row.due === null) return;
    const due = Math.max(Date.now() + 100, row.due), current = await this.storage.getAlarm();
    if (current === null || due < current) await this.storage.setAlarm(due);
  }
  async request(account: string, name: string, email: string): Promise<typeof RESET_RESPONSE> {
    // Rate-limit even nonexistent accounts, and return the same response for every match outcome.
    if (!this.limit(`reset:${account}`, 3)) return RESET_RESPONSE;
    const job = await this.prepare("reset", account, name, email);
    this.storage.transactionSync(() => {
      const address = this.address(account);
      if (!address?.verified || address.email !== email) return;
      this.save(job);
    });
    await this.schedule();
    return RESET_RESPONSE;
  }
  async digest(token: string): Promise<string | undefined> { return /^[a-f0-9]{64}$/.test(token) ? tokenDigest(token) : undefined; }
  link(digest: string, kind: Kind) { return this.sql.exec<{ account: string }>("SELECT account FROM account_links WHERE digest = ? AND kind = ? AND expires > ?", digest, kind, Date.now()).toArray()[0]; }
  async verify(token: string) {
    const digest = await this.digest(token);
    if (!digest) return LINK_ERROR;
    return this.storage.transactionSync(() => {
      const link = this.link(digest, "welcome");
      if (!link) return LINK_ERROR;
      this.sql.exec("UPDATE account_emails SET verified = 1 WHERE account = ?", link.account);
      this.sql.exec("DELETE FROM account_links WHERE digest = ?", digest);
      this.sql.exec("DELETE FROM email_outbox WHERE account = ? AND kind = 'welcome'", link.account);
      return { ok: true, message: "Email confirmed. You can now use it to reset your password." };
    });
  }
  async flush(): Promise<void> {
    const now = Date.now();
    this.sql.exec("DELETE FROM account_links WHERE expires <= ?", now);
    this.sql.exec("DELETE FROM email_outbox WHERE expires <= ?", now);
    // Sequential, bounded sends keep each alarm short. Stable keys make retries safe.
    const jobs = this.sql.exec<Job>("SELECT id, payload, attempts, expires FROM email_outbox WHERE due <= ? ORDER BY due LIMIT 2", now).toArray();
    for (const job of jobs) {
      const result = emailReady(this.env) ? await sendEmail(this.env, job.id, JSON.parse(job.payload) as EmailMessage) : "retry";
      if (result === "sent" || result === "failed" || job.attempts >= 7) {
        this.sql.exec("DELETE FROM email_outbox WHERE id = ?", job.id);
        if (result !== "sent") console.warn(JSON.stringify({ event: "account_email_abandoned" }));
      } else this.sql.exec("UPDATE email_outbox SET attempts = attempts + 1, due = ? WHERE id = ?", now + Math.min(15 * 60_000, 30_000 * 2 ** job.attempts), job.id);
    }
    await this.schedule();
  }
}
