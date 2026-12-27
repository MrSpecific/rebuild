# Time to choose discoveries

New pickup choices receive a hidden two-minute grace period before autonomous NPC scavenging or wildlife feeding can use them. The pickup panel shows no countdown or reservation badge. NPCs still decide whether to take available items using their normal behavior.

Each choice records its own deadline. A new discovery can join an existing offer without refreshing older deadlines. Inspecting or reopening that pending offer does not extend it. Partial pickup keeps the original numbering and deadlines for the remainder.

The existing **Take none** and **Done** buttons both dismiss the offer and release the remaining items immediately. Typed `collect none`, `take none`, `collect done`, and contextual `done` also work. Stale offer IDs cannot dismiss a newer offer.

Protection applies only while the offering player remains in the area and the item remains in its original location. Other players can still take it. Successful pickup clears all pending grace entries for that item, so dropping it does not revive the search timer. Leaving the area releases the finds; disconnecting retains only the remaining time. Save/reload preserves deadlines. Older saves without deadlines remain valid, with no retroactive grace period.

If several players have active choices for the same item, an NPC waits until all applicable grace periods have expired or been dismissed. Dismissing one player's offer does not dismiss another's. A new offer after explicit dismissal starts a new opportunity to choose.

`config.loot.pickupGraceSeconds` defaults to 120 real seconds. Deadlines use the game clock, multiplying that duration by the configured time scale when the choice is created. This keeps the existing deterministic simulation and saved timestamps without adding a host timer. `protectedPickup` in `src/engine/loot.ts` is the shared guard for NPC scavenging and wildlife food selection; it changes neither item ownership nor player pickup rules.

## Items deliberately set down or used

Dropped gear, locally thrown items, recoverable arrows, deployed camp stoves, and disarmed field traps receive separate protection for the player's uninterrupted stay. NPC scavenging and wildlife feeding leave them alone until the player leaves, regardless of elapsed time or dismissing search choices. Disconnecting or reloading a saved area preserves this protection while the character remains there.

A saved visit identity links each placed item to its player. Area transfers end that stay, so returning cannot revive an abandoned item's protection. Other players may still take the item; taking clears its old claim, and dropping it again creates a claim for the new holder. Existing ground items from older saves remain available.

Recovered arrows stack only with arrows protected for the same player during the same stay. Different players' arrows and ambient supplies remain separate, so one player leaving releases only their own ammunition. Shots from another location do not reserve arrows where the shooter is absent.
