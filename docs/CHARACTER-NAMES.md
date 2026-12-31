# Changing character names

Type `rename <new name>` in the command box. `rename` without an argument shows
your current name and the naming rules. On the web, the button
with your name in the top bar opens a menu with "Change username", which asks for
the new name and sends the same command. `help rename` also explains it.

Names are 2–24 characters: letters (accents included), numbers, spaces, and
`. _ - '`. They start and end with a letter, number or underscore and need at least one letter. Names
are shown as typed, except that an all-lowercase one gets a capital. A few words
commands already use ("me", "everyone") and the full names of written characters
("Old Tom") aren't available. Two names that differ only by capitals, accents, or
a space for an underscore count as the same name. A name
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

New accounts are keyed by `plainName(name)`: "José Bear" is `jose_bear`, so entity
IDs never contain spaces. Accounts made before that keep their keys, which are the
same thing for the names allowed then.

Most commands take one word for a person, so `joinNames` rewrites the full name of a
player in the room to that one word ("give knife to old_bear") before the command is
read. `tell` and `mail` can go to anyone, so the World finds the name at the front.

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
