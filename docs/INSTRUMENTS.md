# Portable instruments

Eight instruments join the harmonica. Each can be carried, found, traded, and
played, with six paired descriptions for the performer and everyone in the room.
The fiddle includes its bow; none requires electricity or an extra accessory.
Item weights and prices are game balance values.

| Instrument | Other commands | Places to look |
| --- | --- | --- |
| Acoustic guitar | `strum guitar`, `pluck guitar` | Old Music Hall, Bagdad Theater, general salvage |
| Banjo | `pluck banjo`, `strum banjo` | Old Music Hall, Oaks Park Roller Rink |
| Fiddle and bow | `bow fiddle`, `play violin` | Sellwood Antique Row, Bagdad Theater |
| Mandolin | `pluck mandolin`, `strum mandolin` | Old Music Hall, Sellwood Antique Row |
| Tin whistle | `blow whistle` | School Gym music basket, Sellwood Antique Row, general salvage |
| Concertina | `squeeze concertina` | Oaks Park Roller Rink, Sellwood Antique Row |
| Tambourine | `shake tambourine`, `tap tambourine` | School Gym music basket, Old Music Hall, Bagdad Theater, general salvage |
| Hand drum | `tap drum`, `beat drum` | School Gym music basket, Old Music Hall |

Every instrument also accepts `play <instrument>`, `use <instrument>`, and
`play a tune on <instrument>`; `play a rhythm on drum` works too. The inventory
panel provides a Play button targeting that exact item. Instruments must be
carried to use this interaction. Extra verbs are instrument-specific: blowing
a guitar does not count as a performance.

All eight can appear as hard finds in curiosity salvage pools and in the stock
of non-starter scavenger traders. Named venues have their own instrument finds,
so their custom search tables do not hide the additions. The School Gym basket
is a finite shared discovery, with one whistle, tambourine, and drum total.
Starter traders retain their usual essentials.

NPCs respond using their individual taste, mood, and relationship with the
performer. Enjoyment improves mood and regard; an irritated wanderer may leave
through a valid exit. Neutral listeners carry on. Reactions and memories name
the instrument being played. Duties, combat, barriers, and the ordinary movement
rules still apply.

The existing three-game-hour cooldown is shared across instruments, on both
the performer and each NPC listener. Switching instruments or handing one to a
second player cannot repeatedly boost or move the same NPC. Performance text
continues to vary during cooldown, with a separate recent-history channel for
each instrument.

Item and performance data: `src/engine/instruments.ts`. Reactions:
`src/engine/music.ts`. Commands and inventory actions:
`src/engine/gear-uses.ts`.
