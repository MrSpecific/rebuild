# Changing character names

Type `rename <new name>` in the command box. `rename` without an argument shows
your current name and the naming rules. The person button in the web header
shows your current name; tapping it starts the rename command. `help rename`
also explains it.

Names are 2–16 characters, start with a letter, and contain letters, apostrophes,
or hyphens. They use the same capitalization convention as signup. A name
belonging to another account, including a former name, cannot be taken.

The change takes effect without logging out. People in the room see the old
and new names. The header, chat, online directory, and party membership use the
new name. You can sign in with the new name or any previous name, using your
existing password. Tells and mail sent to a previous name still reach you.
You may change back to one of your own previous names.

Progress, equipment, inventory, quest credit, personal relationships, pets,
followers, gardens, structures, locked containers, base permissions, and party
invitations remain attached to the character. Written notes, custom names and
descriptions, and historical chat are not rewritten.

## Persistence

The account key, `p:<account>` entity ID, sessions, and mailbox recipient key
remain stable. `accounts.display` stores the current name. The World's
`character_names` table reserves current and previous names and resolves them
to that account. Existing accounts are registered automatically on startup.
Admin access continues to use the original account key.

The rename command sends a host request with the authenticated player's entity
ID. The World validates and reserves the name, changes the display name, and
updates global party and base references in one SQLite transaction. The engine
does not change the character before this succeeds.

Areas refresh the name directory before handling commands or RPC work, including
when loading from storage. A revision number prevents delayed responses from
undoing a newer rename. `character-names.ts` updates structured name references
in possessions, crops, pets, followers, writing ownership, pending work, and
base/PvP flags. Incoming transfers are normalized as well. This also covers
possessions left in areas that were asleep when their owner renamed.

Entity IDs and relationship keys never change. Name normalization is idempotent;
reloading an area or applying the same directory again does not duplicate items
or reset progress. World mail, location, party, and game-master limits resolve
names through the stable account. World-plot contribution credit uses that
account ID too.

Tests cover engine validation, saved-area normalization, ownership and progress,
account upgrades, alias collisions, login/session continuity, mail, parties,
base flags, request limits, the authenticated socket command, delivery to a
renamed player, incoming possessions, and hibernation reloads.
