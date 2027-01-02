# Administration

Open `/admin/` on the game's host. This is a separate interface, with its own
sign-in screen, using the same account and HttpOnly session cookie as the game.
An existing signed-in administrator can open it directly. No region selection
or connected game character is required. Signing out also signs out the game.

Access is controlled by the server's `ADMINS` binding: comma-separated immutable
account names, matched without case sensitivity. Renaming a character does not
grant or remove admin access. Configure local overrides in `.dev.vars`, and
deployed accounts in `cloudflare.config.ts`. Only list trusted accounts; these
accounts also have in-game admin powers. The current configuration lists
`ash`, the original account ID of the character now named MrSpecific. Use `ash`
in `ADMINS`; `MrSpecific` remains a valid sign-in name but is not the account ID.
Access-denied messages show the signed-in user's account ID to help diagnose
allowlist mismatches. The public sign-in page contains no player data; every admin API
request and World RPC checks the session and allowlist.

## Player directory

Search by account or display name, filter online or banned accounts, and page
through all accounts. The directory refreshes every 15 seconds while visible.
Select a player for their location, appearance, pronouns, level, XP, vitals,
skills, and carried/equipped inventory (including contents of containers).
Details have a manual refresh button. Inspection reads saved state without
advancing the simulation or creating a character. Unavailable areas leave the
account record and moderation controls accessible.

Actual connection/disconnection timestamps start being recorded with this
release. Earlier timestamps display “Not recorded”; location updates are not
presented as historical logins. Older sessions can initially fall back to the
existing online flag until a socket transition is recorded. Inventory previews
are limited to 500 entities. Credentials, session tokens, recovery addresses,
and arbitrary internal entity attributes are not exposed.

## Activity

The feed polls every five seconds while the page is visible and can be paused.
It combines connections, arrivals, moderation decisions, and existing gameplay
events involving players. It is not a transcript of every command, private
message, or engine action. No extra World RPC is added to individual gameplay
actions for this feed; area event logs provide the gameplay data.

The overview reads up to 16 currently active areas per refresh and reports when
that limit applies. Select a player and choose “Selected player” to inspect
events involving them in their current area, including offline players. This
is not a complete historical cross-area activity archive. Initial reads show
the latest 50 account events and 25 events per area; later reads use cursors.
The browser retains the latest 400 events. Area failures are reported and
retried without advancing their cursors. Old area events without a real-world
timestamp appear as “Earlier activity.” Routine account activity is bounded to
the latest 2,000 event IDs; ban/unban audit entries are retained. Existing area
event-log retention remains in effect.

## Bans

Enter a reason, select a duration, and review the named account before confirming.
The UI offers one hour, 24 hours, seven days, 30 days, or permanent. Bans target
immutable account IDs, revoke all saved sessions, and close active game sockets.
Login, session resume, WebSocket connections, and periodic socket authorization
reject banned accounts. Queued commands on revoked sockets are rejected.
An action already executing before the ban is not rolled back.

If the area cannot confirm a disconnect, the dashboard reports it; the durable
ban and session revocation still apply and subsequent socket checks deny access.
Temporary bans expire automatically. Lifting a ban requires a reason and allows
a fresh login, without restoring revoked sessions. Each ban or lift records its
moderator, target account, time, reason, and expiry in the activity log.
Administrator accounts cannot be banned through the panel; remove their admin
allowlist entry first. These are account bans, not IP/device bans.

## Verification

`test/admin-panel.test.ts` covers API authorization, safe projections, pagination,
request validation, durable bans and expiry, renamed characters, session and
queued-command revocation, audit history, offline inspection, schema migration,
and incremental feeds with partial failures. Run `npm run check` for the full
type check and test suite. Deployment uses the existing Worker and assets;
SQLite tables/columns are added in place without resetting saved characters.
