# Character persistence and recovery

A player's entity holds map discoveries, mission progress, experience, skills, and equipment assignments. Inventory items are separate entities whose `loc.in` points to the player or a carried container. Replacing the player entity can therefore erase progress and unequip items while leaving much of their inventory intact.

## Login and travel safeguards

- Only a first-time region choice creates a `character_starts` permission in WorldDO. AreaDO saves the initial character before retiring that permission. Existing accounts without a permission must never be treated as new characters because their entity is absent.
- Login rechecks the authoritative area after loading. Stale routes return HTTP 409 and reconnect without modifying the character. Unknown location IDs remain intact for investigation rather than falling back to a starting room.
- Arrival and disconnect presence updates compare their area with the current location. A delayed notification from the previous room cannot undo a completed move.
- The source records a complete character/inventory checkpoint before departure. It retains eight checkpoints per character per area in `character_checkpoints`, independently of normal entity deletion.
- After destination acceptance, the source durably records `character_departures` and deletes its live copy before publishing the new location and sending the client its next room. If publishing the location fails, a later login checks the recorded destination and repairs the stale route only if that destination still holds the character.
- An incoming transfer cannot overwrite an existing character. It checkpoints the incumbent and reports a conflict. Secondary notification failures after a committed arrival are logged rather than asking the source to recreate a duplicate.

These are safeguards against silent resets, not a distributed transaction across objects. An ambiguous RPC failure, unavailable destination, or conflicting copies can still require investigation. Preserve the checkpoints and historical snapshots; never choose a copy solely by which one logged in most recently.

## Investigating a loss

Use read-only Cloudflare exports first. Resolve a display name through WorldDO's `character_names` to the immutable account key; renamed characters retain their original entity ID (`p:<account>`). Do not dump credentials or sessions into logs or commit database exports.

1. Export WorldDO `world`, then read the affected account's `locations` row.
2. Export that AreaDO and inspect only the affected entity, its inventory tree, and relevant events. Compare the first journal entry, home, XP, visited locations, missions, and equipment with the reported history.
3. Correlate source `leave`, destination `enter`, and subsequent `login` events. A new home and restarted journal immediately after departure are evidence of accidental recreation.
4. Export historical WorldDO and AreaDO snapshots around the event using `cf durable-objects export --timestamp`. If a newly created area cannot supply that timestamp, inspect the preceding location. An export is read-only; a whole-area restore would roll back other entities too.
5. Save a private recovery bundle containing the affected character and its owned inventory tree. Keep the current live snapshot as well.

## Applying a recovery

Prepare and review a targeted merge against a fresh live snapshot. Restore missing discoveries, active and completed mission records, prior experience and skill practice, and other persistent character progress. Preserve gains since the reset, current inventory, current location, and current player choices. Restore equipment assignments only for items still owned, without replacing deliberate newer selections. Do not replay quest rewards, recreate consumed/sold items, revive old travel/combat timers, or restore the entire area's database.

Take a pre-recovery checkpoint, apply the correction once with a persistent recovery identifier, then verify the result after a save/reload and reconnect. No production recovery is performed by this document or by exporting a snapshot.

Approved, incident-specific recoveries are registered in `src/worker/character-recoveries.ts`. Each seed contains only persistent character progress. On wake, AreaDO checks the immutable account ID, the reset home, the journal boundary, compatible XP accounting, and the current authoritative location. It checkpoints the live inventory tree and saves the merged character and recovery marker in one transaction. Repeat wakes skip the marker. An intact veteran or a stale copy in another area is not modified. These seeds are private Worker code and are never included in public assets.

WorldDO also dispatches pending approved recoveries to each account's current area after initialization, so an offline character does not need to log in to receive a repair. Its completion ledger is written only after the area confirms the persisted marker. Failed calls remain pending for a later wake; the area marker still prevents duplicate application if an acknowledgement is lost.

Regression coverage: `test/character-persistence.test.ts`, `test/travel-host.test.ts`, and `test/faster-host.test.ts` exercise stale login routing, genuine onboarding, renamed accounts, delayed presence updates, destination conflicts, failed location publication, and restart recovery against SQLite-backed test storage.
