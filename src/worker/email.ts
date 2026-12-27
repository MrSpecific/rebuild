export interface EmailConfig {
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  PUBLIC_APP_URL?: string;
}
export interface EmailMessage { from: string; to: string[]; subject: string; text: string; html: string }
export function emailReady(env: EmailConfig): boolean {
  try {
    const url = new URL(env.PUBLIC_APP_URL ?? "");
    return !!env.RESEND_API_KEY && !!env.EMAIL_FROM && !/[\r\n]/.test(env.EMAIL_FROM)
      && !url.username && !url.password && (url.protocol === "https:" || url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname));
  } catch { return false; }
}
export function normalizeEmail(value: string): string | undefined {
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email) ? email : undefined;
}
export const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
export async function tokenDigest(token: string): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))), b => b.toString(16).padStart(2, "0")).join("");
}
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export function accountEmail(env: EmailConfig, kind: "welcome" | "reset", name: string, email: string, token: string): EmailMessage {
  const url = new URL(env.PUBLIC_APP_URL!);
  url.pathname = "/"; url.search = ""; url.hash = `${kind === "welcome" ? "verify-email" : "reset-password"}=${token}`;
  const subject = kind === "welcome" ? "Welcome to Rebuild — confirm your email" : "Reset your Rebuild password";
  const intro = kind === "welcome" ? `Welcome to Rebuild, ${name}. Confirm this email address so you can recover your character if you forget your password.`
    : `A password reset was requested for your Rebuild character, ${name}.`;
  const action = kind === "welcome" ? "Confirm email" : "Choose a new password";
  const expiry = kind === "welcome" ? "This link expires in 24 hours." : "This link expires in 30 minutes and can be used once. Your password won't change until you submit a new one.";
  const footer = "If you didn't request this, you can ignore this email.";
  return { from: env.EMAIL_FROM!, to: [email], subject,
    text: `${intro}\n\n${action}: ${url.href}\n\n${expiry}\n\n${footer}`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;line-height:1.6"><h1>Rebuild</h1><p>${escape(intro)}</p><p><a href="${escape(url.href)}">${action}</a></p><p>${expiry}</p><p>${footer}</p></div>` };
}
/** No provider bodies, addresses, credentials or links go into logs. */
export async function sendEmail(env: EmailConfig, id: string, message: EmailMessage): Promise<"sent" | "retry" | "failed"> {
  try {
    const response = await fetch("https://api.resend.com/emails", { method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify(message), signal: AbortSignal.timeout(10_000) });
    await response.body?.cancel();
    if (response.ok) return "sent";
    const retry = response.status === 429 || response.status === 408 || response.status >= 500;
    console.warn(JSON.stringify({ event: "account_email_send_failed", status: response.status, retry }));
    return retry ? "retry" : "failed";
  } catch {
    console.warn(JSON.stringify({ event: "account_email_send_failed", retry: true }));
    return "retry";
  }
}
