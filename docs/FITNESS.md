# Recovery, fitness, meditation and diet

How fast energy and health come back, and what a player can do about it. The numbers are in `config.ts`
(`energy`, `health`, `idle`, `fitness`, `exercise`, `meditation`, `diet`). `recovery.ts` puts them together, for both
the simulation and the progress rings.

## Healing takes time

On your feet, 3 HP a game hour. Resting 12, asleep 18, idle or logged out 5. A bandage or a medic leaves the wound
**dressed** for 4 game hours, worth another 3 an hour. Medicines and healing food work as they always did. NPCs heal at
6, as before.

## Fitness

0 to 100, in `player.fitness`. Everybody starts at 20, where it changes nothing, and it never falls below that. At 100,
energy comes back 50% faster, wounds heal 40% faster and food gives 25% more energy. It shows in `skills`, and in words
when you're inspected.

- **Up:** energy spent on getting about (walking, fighting, work), slowly, as far as 60. Exercise goes all the way.
- **Down:** 1 a game hour, after 8 game hours in the world without exertion. Not while logged out, and no more once
  somebody's been idle for 12.

## Exercise

`exercise` lists what can be done here; `do push-ups`, `go for a run` and so on do it. A set is 8 seconds on the bar and
some energy. Three full sets, two smaller ones, then a break; a set's worth of muscle recovers every 3 game hours. A gym
helps, and so does company. To add one, add it to `EXERCISES` in `exercise.ts`.

## Meditation

The quickest way to get energy back, 130 a game hour. Seven people can teach it (`src/world/people/lessons.ts`, which
says how to write another). It needs quiet: no fight, fire, enemies or storm overhead, no gunshots or alarms in the last
few minutes, not a lively place, and no more than three other people up and about (six in a quiet place). Noise turns
it into resting. So does talking. Getting all the way to full leaves you focused.

## Diet

Good food builds **eating well**, up to three stacks for 8 game hours. Each gives 8% on energy and healing, and makes
exercise count for 10% more. Fresh and wholesome food is worth one, a cooked meal or a better grade of something two. The
same thing again only keeps it going. Junk food does what it always did and takes nothing away.

`GOOD` in `diet.ts` lists what counts; anything from `COOKING_RECIPES` is a meal without being listed. An item can say
for itself with `attrs.wholesome` (0, 1 or 2).
