# Friend overview and contact

Expand a person in the Friends panel to inspect them. The overview includes their description,
notable skills/build, visible condition, held and worn equipment, and loose carried items with
quantities. Contents inside bags are not listed. Offline characters use their saved state and
are labeled offline. Inspect refreshes the overview and radio check; it does not simulate an
action, tune a radio, or consume a battery.

Only accepted friends and current party members can request an overview. The World object
checks the account relationship before and after reading the character's area, and rejects
results if their location or online status changed while the request was in flight. Display
name changes retain the same account identity. The browser receives a small display projection,
not the character entity or its private attributes.

The message composer sends a direct message when the friend is online and stores mail when
offline. Messages are limited to 360 characters. Drafts remain while the panel updates or the
connection drops; a matching success acknowledgement clears only the text that was sent,
preserving text typed while waiting. Drafts are held in the current page, not persisted across
a reload. If disconnected during a send, check the game reply before retrying.

Radio uses the sender's selected accessible set and the existing broadcast rules. Both players
must be awake; the sender must be free, have a powered transmitter with enough charge, and be
outside the transmission cooldown. The receiver needs a powered accessible radio on the same
band and channel. Distance, terrain, buildings and weather determine clear, scratchy or lost
reception. A failed channel check lists the friend's listening channels. Inspect again after
changing radio settings. Contact is rechecked when sending, and sender changes during the check
cause a retry instead of a broadcast on unchecked settings.

A radio message includes the friend's name within the normal 280-character limit. It is a
shared-channel broadcast: other eligible listeners hear it, concealment is revealed, and the
normal battery cost and cooldown apply. The check predicts reception at that moment; a recipient
can still move, retune or disconnect after the check. “Transmitted” confirms broadcasting, not
that the recipient read the message.

Commands:

- `friend inspect Old Bear`
- `friend message Old Bear: I left supplies by the landing.`
- `friend radio Old Bear: Are you still by the bridge?`

The existing `tell`, `mail` and `radio` commands remain available. Relevant checks are in
`test/friend-contact.test.ts`, `test/friends-ui.test.js`, `test/friends.test.ts` and `test/radio.test.ts`.
