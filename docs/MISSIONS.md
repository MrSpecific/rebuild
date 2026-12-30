# Missions

Jobs in steps, with more than one way to end them. The engine half is in `src/engine/quests.ts` and
`src/engine/escorts.ts`. The missions are in `src/world/missions/`: `plateau.ts`, `rivers.ts` and `errands.ts`
(the short ones), all written with the small kit in `kit.ts`. `test/missions.test.ts` plays every ending of every
mission the way a player would, so a new one is tested as soon as it's in the list.

## What a mission can do

- **Unfold.** `steps` are pairs of an objective and a hint. A player sees the step they're on and what's behind
  them. Finishing one prints what's next. A later step done early still counts.
- **Be about finding out.** `learn()` waits for a clue. Clues come from `words` (somebody tells you) or from
  `find()` (something you do to a thing in a room, offered only while you're on the job). A clue with `after`
  needs another one first. Party members beside you, on the same job, learn it too.
- **Have you walk somebody somewhere.** An `escort` step, and `joins` on the reply or action that starts it. They
  follow through every door and along every road. Left behind for three game hours (`ESCORT.patience`), they go
  back, and can be fetched again. If they're killed the job is lost, and `lost` is what's said.
- **Bring trouble.** `brings` on an action spawns somebody. Not in a safe room: nobody fights there.
- **End differently.** `ends` lists the endings. The first has no name, is said to whoever asked, and is always
  open. Others can be said to somebody else (`who`), or need an optional clue (`when: { flag: clue(...) }`), such
  as having mended the thing yourself.
- **Leave a mark.** `rewards.world` sets a world flag to the ending's name, and `states` on scenery reads it, so
  the place looks different for everyone. The last player to finish decides. `rewards.later` is a note that finds
  the player some game hours on, saying what came of it. `since` is what people say about it afterwards.

## Writing one

1. Every ending should cost somebody something, and nobody should be simply in the wrong. Say what it cost in
   `complete`, in `later`, or both.
2. Plain speech. Start a line with what somebody does or says, not with a joke about it.
3. Everybody who asks for a thing is told where to look: each hint names a place or a person.
4. Two actions on one thing need different first verbs, or the game has to ask which was meant. The verbs can't
   be commands that already mean something else (`look`, `write`, `ask`, `help`, `wake`, `read`).
5. New people are written as in `src/world/people/soul.ts` and go in `people`. Anybody or anything that only
   exists to be walked somewhere goes in `walkers`.
6. An ending that betrays somebody carries a `misdeed`; one done quietly has `deed: ""`, so nobody hears of it.

## The missions

| Mission | From | About |
|---|---|---|
| Heavy Going Out | Wren Colby, Hanford gate | where the night trucks go |
| Beds and Pay | Vic Amato, Pendleton | a crew that can't afford to leave (escort) |
| A Hair as Long as Your Arm | Gil Ferreira, Reedbank | the crack in McNary's lock gate |
| The Same Sum | Norma Dietz, Boardman | forged grain receipts, and a short silo |
| Eleven Minutes | Kass Oyelaran, Arlington | who gets a turbine's power |
| The List in the Boot | Ada Whitlock, Hangar One | the people marked "transferred" |
| Knocking | Lupe Salazar, the Floating Homes | what's inside the bridge pier |
| Somebody Left a Light On | Moth, Stilt Village | the light in the drowned mall |
| Tell Somebody | Hester Lyle, Cedar Vale | the last page of the weir notebook |
| Do Not Disturb | Dot Fairweather, the Starlite | room 14 |
| One Tin | Constance Ibarra, Sellwood | giving back a christening cup |
| Beatrice at Large | Casimir Bright, the Pearl | a goat (escort) |
| Still Signed In | Bartholomew Crane, Big Pink | Miss Osterberg's desk |
| Five Toes | Duncan Abernathy, Laurelhurst | the tracks by the duck pond |
| The Spring Slipped | Rogelio Méndez, Pasco | a scale that reads short |
| A Lamp for the Road | Ephraim Stone, Vista House | who else is using the light |
