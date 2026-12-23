# Bases and stashes

Code: `src/engine/bases.ts` (claims, base commands, stash locks, caches), with doors and caches built
through `src/engine/building.ts`. Tests: `test/bases.test.ts`.

## Bases

A base is a room that a player claims for themselves (`base claim [name]`) or for their party
(`base claim for party [name]`). It fits the world model (regions > areas > places > rooms): a base
is made of rooms in one place, and can grow one room at a time inside that place.

- **What can be claimed**: an indoor room, or an outdoor room with a lean-to up. Rooms that are
  safe or hubs (shared ground) and rooms where an NPC lives (a trader, a quest giver, anyone
  who doesn't roam) can't be claimed. Each player can have one base of their own, and each
  party can have one too.
- **Claiming** bookmarks the room as `home`, so `goto home` and `navigate home` find the way back.
  The base counts as shelter for resting and sleeping, like a lean-to.
- **Doors**: `build door <way>` (2 planks, nails, a hammer) works only in a base. A door is a
  sturdier barricade (`building.doorHp`, 60, against 30) that asks the base who may pass: the
  owner, the party for a party base, and anyone named with `base allow <name>` (`base deny` takes
  them off the list). `base open` lets anyone through until `base lock`. Outsiders can still
  break a door down, as with a barricade, and the attack event carries `{ base, breakIn }`.
- **Growing**: `base build <way> <room name> [: description]` costs 4 planks, 2 nails and a
  hammer, and adds a room to the base's place through the same build log admins and the game
  master use (a `build` host request; the World object checks the place's room cap). A base
  can have up to `BASES.maxRooms` rooms (6), and never more than its place allows. If the World
  object refuses the room, the player is told why.
- `base` shows what's here and where your bases are. `base name <name>` renames it, and
  `base abandon` gives it up. Doors, built rooms and stashes stay when a base is given up.

Claims are world flags, so every area sees them, including the area on the far side of a door:

| flag | value |
|---|---|
| `base:<id>` | the claim as JSON: `{ id, name, owner, group?, since, rooms, allow, open? }` (id is the first room's id) |
| `base:room:<room>` | the base id this room belongs to |
| `base:of:<name>` | a player's own base id |
| `base:group:<party id>` | a party's base id |

Writing a claim sends flag requests to the base's rooms and their neighbours, so doors take
effect at once. Other areas pick up the change at their next refresh.

## Stashes

- `claim <crate>` locks a fixed container (a crate, a locker, a cache) to your party if you have
  one, otherwise to you alone. `claim crate for me` and `claim crate for party` choose
  explicitly. The lock lives on the container (`container.owner`, a lower-case name, and/or
  `container.group`, a party id); when both are set, either one opens it. `unclaim <crate>`
  takes the lock off.
- `force <crate>` pries a locked stash open with a prying tool. Each try does 1d6 + strength
  bonus + 2 against the lock (`BASES.stashLockHp`, 18), so it takes a few goes and everyone
  here sees it. Every try records an attack event with `{ theft: true }`.
- Breaking into somebody else's stash (forcing it, or burning it) follows the PvP rules: PvP on for both the
  person doing it and whoever put the lock on, and never on safe ground (`breakInProblem`). For a party's stash,
  that's the member who claimed it. It works while they're offline: each player's choice is kept in the world
  flag `pvp:<name>`, set by `pvp on`/`off` and at login. Areas away from their bases can take ten real minutes to hear.
- **Caches**: `build cache` (a plank and something to dig with) makes a small hidden stash
  (capacity 25), locked to its maker and their party. Anyone else can't see it or find it by
  name until a search turns it up (d20 + wits bonus, +5 searching carefully, against 15). After
  that they know it's there, but it is still locked.
