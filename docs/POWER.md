# Factions gaining and losing ground

The middle-sized story between a single job and a world plot. What people do for a group adds up, for the whole
world: it wins the group places, the places keep it strong, and a strong group changes what's around it. Two groups
want every place, so players can pull together or against each other. Where two groups are at odds, their people
sometimes fight, and a player can walk into the middle of it.

None of it needs the LLM, none of it waits for players, and no number is ever shown.

| Piece | Rules | Words |
|---|---|---|
| Contested places | `PlotDef.contest` in `src/engine/quests.ts`, `src/engine/story.ts` | `src/world/factions/contests.ts` |
| Strength | `src/engine/power.ts` (`POWER`) | `src/world/factions/strength.ts` |
| The people who hand out the work | ordinary characters and quests | `src/world/factions/delegates.ts` |
| Battles | `src/engine/battles.ts` (`BATTLE`) | `src/world/factions/battles.ts` |

## Contested places

| Place | Who wants it |
|---|---|
| The water on Mount Tabor | the Commons, the Continuity |
| Union Station | the Workers' Council, the Rust Gang |
| The hospital on the hill | the Canadians, the Continuity |
| The Bridge of the Gods | the Redoubt, the Commons |
| The turbine hall | the Workers' Council, the Commons |
| The Starlite Motel (Heartland) | the relief column, the Continuity |

A place is open, held, or held firmly. It moves when one side is far enough ahead of the other (`aid` triggers with
`over`: their points less the other side's), so two people on opposite sides cancel out. Each new person on a side adds
one more point. Left alone it goes to whoever would have moved in, then slips away again.

Ways to push: work on something in the room and gifts (up to `STORY.contestDay` points a game day for each player), jobs
(always count), and battles that are `over` it. Every job has a second ending: hand it to the person on the other side
and it helps them instead.

Whoever helped win a place is thanked, by letter if they're away, and hears about it when it's lost. The journal shows
who's ahead and who is working for each side.

## Strength

One number for each faction, 0 to 100, shared by everyone. This isn't standing, which is what a faction thinks of you.

- Up: jobs, shifts, deliveries and shared efforts for them. Down: work for their enemies, and killing their people.
- One player can move one faction by 12 a game day at most.
- It drifts toward what the faction can keep up: 30, plus what it holds (`PlotStage.holds`), plus roots. Three tenths of
  all help becomes roots and stays, up to 25.
- `power:<faction>` is the world flag for it: 0 hard up, 1 getting by, 2 strong, 3 at its height. Each has its own
  signs, people, prices and talk.

## Battles

There are nine, each in a few outdoor rooms (`at`). Coming into one of those there's a chance of finding a battle starting, half
over, or finished. It's likelier if the place it's about is up for grabs, or either side is strong.

- Stay out and nobody touches you. Residents are left alone too.
- Hit somebody and you've picked a side. Your side thanks you, and winning beside them counts for standing, strength
  and the place. Their enemies hold it against you, but it isn't a crime unless you kill somebody who's down.
- Talk to a fighter to hear why, offer to help, or ask them to stop. "Cease fire" and the like work out loud. It's a
  Persuasion roll, easier with friends beside you and as more people fall.
- Afterwards the winners pack up and go, and the wounded stay a while. They'll talk.
- `fists: true` is for a fight where nobody would dare shoot: guns are only swung, and nobody dies.
- With nobody interfering a battle takes about one to four real minutes.

## Adding to it

- **A place**: an entry in `LIST` in `contests.ts`, two people in `delegates.ts` with a job each, and a home for them.
- **A battle**: an entry in `FACTION_BATTLES`. The two factions must be at odds (`ties`), and the rooms outdoors and not
  safe; the world check says so if not.
- Both sides need a good reason and a real cost.
- Signs mustn't mention a thing (a gate, a list, a pump) that nothing in the room answers to, and scenery verbs mustn't be
  commands. Tests check both.
- Tests: `test/power.test.ts`, `test/battles.test.ts`.
