# Carrying things for people

Rules: `src/engine/runs.ts`. What there is to carry: `src/world/runs/` (`supplies.ts`, `contraband.ts`, `post.ts`,
`hauls.ts` for the long ones).
Tests: `test/runs.test.ts`, which takes, carries and hands over every run and every ending.

## How it works

- A run is a `QuestDef` with `run` terms (`RunTerms` in `quests.ts`). Parties, the jobs list, the journal, rewards and
  endings all work as for any job. Dollars are shared between the party.
- Nobody needs a dialogue tree for it. `runReplies` adds the replies to whoever sends it, whoever it's for, and whoever
  else would take it. The replies stand for `courier ...` commands. `deliver`, `give` and "here's the parcel" work too.
- The cargo is one real item marked with `attrs.run`. It can be dropped, stolen, put in a cart or van, opened, or taken
  off you. It can't be sold or bartered. Too heavy for your back, it goes in the ride you came in.
- `road` is the hours of road from sender to receiver. The offer says what it pays, how long the road is and when it's
  wanted by. Post is paid by the hours in `POST_ROADS`. Every run has to pay what `src/engine/pay.ts` thinks it's worth
  (see "What a job should pay" in `MISSIONS.md`), and the deadline has to be at least twice the road.
- Somebody with several things to send offers up to two at a time, besides the post.
- Late pays half (`RUNS.late`). After three times the deadline it's written off, and people hear about it.
- `open <cargo>` shows `inside.text`. If it's `sealed`, a poor Sleight of Hand roll tears it, which costs a quarter of
  the pay. The contents can be kept, which ends the job and is remembered.
- Losses are kept in `attrs.runLost`, with how it was lost, and decide how long before they'd ask you again.
- `after` is a note that finds the player some hours later, saying what came of it. This is where the moral weight goes.

## Being stopped

`wanted` lists the factions who'd take the cargo. Their guards may stop you where they stand, and those with a `patrol`
in `CHECKPOINTS` may turn up in the open. Nobody stops their friends (standing 20 and up), somebody they can't see, or
anybody twice in ten game hours. Being in a vehicle halves the chance. You can let them look (Sleight of Hand), talk
(Persuasion), pay, or walk on (Athletics). Canadians and the Council don't take money. The Rust Gang just want the load.
Whoever's waiting for the cargo has told their own gate to let you by.

## Adding one

1. Add the cargo with `load(name, keywords, weight, description)`. The first keyword is what people call it.
2. Add the run to `SUPPLY_RUNS` or `CONTRABAND_RUNS`. Sender and receiver are NPC templates that stand somewhere already;
   `at` is the receiver's room. `validateWorld` checks all of this.
3. Give it a reason, and a second person with a better or worse one (`others`). `opened: true` hides them until the
   player has looked. Write what happens to somebody in `after`, for each ending, and don't say who was right.
4. Set `road` to the real route and the pay to match. `test/pay.test.ts` says what both should be if they're off.
   Add it to `RISKY_HAULS` in `hauls.ts` if somebody would try to take it.

Another post office is an entry in `POSTS`, and its key in the `to` of the ones near it, with the hours
between them in `POST_ROADS`.
