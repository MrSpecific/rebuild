# Paid work

`work` at a bar, farm, kitchen, dock, workshop, clinic, market stall, stable, timber camp, school, guard post
or camp starts a shift. Rules: `src/engine/shifts.ts`.
What there is to do: `src/engine/shift-catalog.ts` (where each kind is listed), `shift-trades.ts` (stall,
stable, timber, school and watch), and `shift-drinks.ts` for what's poured behind a bar.
Numbers: `work` in `config.ts`. Tests: `test/shifts.test.ts`.

## How it works

- A shift is five tasks. Each is a situation and three ways to deal with it (four, for a drink). Each way uses a skill,
  and practises it. The sensible way is easier, and only a sensible way can go very well.
- Each task takes 2.5 real seconds, on the same bar as travel (`trips.ts`, goal `shift`). Nothing is rolled until it's
  up, so stopping costs nothing.
- Pay is the wage, times how well it went, how often you've worked there, and how many are on the shift with you. Bars
  pay less and add tips, which are better in the evening. A good shift anywhere else ends with something to take home.
- Whoever runs the place (`bosses`) thinks better of you after a good shift, and so does their faction. If they can't
  stand you, you don't get one.
- The same place wants you again after 4 game hours; you're up to a shift somewhere else after 1.
- Leaving early (`work done`, `stop`, or walking out) pays for what's done.

## Bars

Each bar has its own card of six drinks, one of each sort, always the same. A customer either orders by name, and you
pick what goes in it, or says how they feel, and you pick the drink. `work card` shows the card again, but halves that
customer's tip. The fourth customer is always trouble, from the bar's `tasks`. Survivors and traders in the room order too.

## Adding to it

- **Work somewhere new:** add the room's id to the kind's `areas`. Pubs built from the street data are matched by name.
- **A task:** add a `task` to a kind. One way at least has to suit (`1`). `when` limits it to an hour or weather, in the
  words of `scenes.ts` ("wet", "cold night"). A last argument to `way` names a tool that helps.
- **A drink:** add it to `DRINKS`. This changes which drinks some bars have on their cards.
- **The boss:** `{boss}` in a start, an end, a task or a way becomes whoever runs the place.
- **A kind of work:** add a `ShiftKind` and list it in `SHIFT_KINDS`. It needs five tasks that can come up at any time, which the tests check.
