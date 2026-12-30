# Account email with Resend

Rebuild can send a welcome/confirmation email and password-reset links. Email is optional. Existing characters can enroll by entering an email alongside their name and password on the sign-in form; sign out first if the game resumes automatically. A character's email is never included in public game data.

## Setup

1. Verify a sending domain in Resend, then create an API key with permission to send emails from that domain.
2. Set `EMAIL_FROM` in `cloudflare.config.ts`, for example `Rebuild <hello@your-verified-domain.com>`.
3. Check `PUBLIC_APP_URL`. It is the trusted origin for all links; production requires HTTPS. The default is `https://rebuild.willchristenson.com`.
4. Store the production key with `npx cf workers secrets update RESEND_API_KEY --worker rebuild --type secret_text`. Enter it at the prompt; do not commit it or put it in `cloudflare.config.ts`.
5. Run `npm run check`, then deploy when ready. This code change does not deploy or send live test emails.

For local development, copy `.dev.vars.example` to `.dev.vars`, fill in the key and verified sender, and run `npm run dev`. Localhost HTTP is allowed for links. A real key sends real emails even during local development. Automated tests mock Resend and send nothing.

When any email setting is missing, the optional enrollment field is hidden and recovery reports that email is unavailable. Normal password sign-in still works.

## Player flow

- Enter an optional recovery email when creating a character or signing in to an existing character that has no email. The welcome email includes a confirmation link lasting 24 hours.
- Open that link and press **Confirm email**. Merely opening the URL doesn't consume it. **Resend confirmation** on the sign-in page replaces an expired link.
- **Forgot password?** asks for the character name and confirmed email. Current and previous character names resolve to the same account. The response is the same for matching, unknown, and unconfirmed addresses.
- The reset link lasts 30 minutes. Submit a new password twice in the form. A successful reset consumes all recovery links and signs out existing sessions, including connected game sockets. Sign in again with the new password.

An unconfirmed address cannot reset a password. Accounts without an enrolled address must sign in normally before enrolling. Changing an already enrolled email is not supported in this first version.

## Delivery and storage

The World Durable Object stores email enrollment separately from game characters. Its durable outbox is processed by alarms alongside the existing world clock. Provider timeouts, rate limits, and server failures retry with exponential backoff (up to eight attempts or link expiry). Permanent provider errors stop retrying. Resend receives the same idempotency key and message for each retry. No emails are sent during the sign-in request itself.

Recovery tokens are random, single-use, and checked through stored SHA-256 digests. The queued email necessarily contains the raw link until delivery, abandonment, or expiry; it is then removed. Links use URL fragments, which aren't sent in HTTP requests, and the browser clears them from its address bar. API responses aren't cached. Logs include only delivery event names, HTTP status codes, and retry flags, not addresses, links, passwords, or provider response bodies.

Durable rate limits apply per IP (30 login attempts/hour; 10/hour for each recovery, confirmation, or reset action) and per account (three reset emails/hour and three confirmation resends/hour). Reset and confirmation requests share the IP recovery allowance. A newly issued link replaces the previous link of the same kind. All tables are added automatically without changing existing passwords, progress, or sessions.

Before going live, use an address you control to verify delivery, confirmation, reset, and old-session rejection. Check spam and the Resend dashboard if a message doesn't arrive. Disabling email click tracking for these transactional messages avoids routing sensitive recovery links through tracking redirects.

Provider references: [sending emails](https://resend.com/docs/api-reference/emails/send-email), [idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys).
