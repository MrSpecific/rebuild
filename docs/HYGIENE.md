# Hygiene, bathing and grooming

Players retain `hygiene` across saves and area transfers: dirt and blood (0–100), hair length
in millimetres, and a real-time self-care cooldown. Old saves read as clean, with 80 mm hair;
inspection does not initialize or mutate them.

Active play adds 2 dirt per game hour. A completed search attempt adds 5, or 10 for a careful
search; invalid search targets add none. Edged/piercing hits stain the victim and close-range
attacker, butchering adds dirt and blood, and active blood loss leaves further stains. Dirt and
blood persist until cleaned. Hair grows 0.02 mm per active game hour. Offline time and the idle
portion of a connected session do not worsen hygiene or grow hair. Resting does not add dirt.

At 25 dirt the status bar shows “dirty”; at 70 it shows “grimy” and natural/sleep healing is
reduced by 25%. Blood at 10 or more is visibly bloodstained. Bloodstains and the bleeding wound
are independent: washing never stops bleeding, and an untreated wound can stain the player again.
These are game balance rules, not a medical simulation. Hair length is cosmetic.

Commands:

- `wash`, `wash hands`, `wash in the fountain`, or `rinse`: spend 1 energy, remove 35 dirt and
  55 blood. One carried `washing_soap` portion is used automatically to remove all dirt and blood.
- `bathe`: at an authored bathing facility, spend 4 energy, remove 70 dirt and all blood
  (all dirt with soap), and become wet.
- `swim`: at an authored swimming spot, swim a short circuit and return to the same place.
  Costs 12 energy, removes 70 dirt and all blood, and leaves the player wet. Requires at least
  25 energy, no excess burden, no active bleeding, and no storm or ground ice. Swimming does
  not bypass exits, currents, ferries, locked areas or other travel rules.
- `dry off`: a carried towel or rag removes wetness. Cloth is reusable. Wetness otherwise
  lasts 30 game minutes. Drying does not remove the separate chilled condition.
- `warm up`: at a fire, removes wetness and chills. Chilled lasts up to 45 game minutes and
  gives -1 agility and -4 energy per game hour. A full bath/swim causes chills in explicitly
  cold water or weather below 12°C.
- `cut hair` / `haircut short`: cut to 30 mm with grooming scissors, utility shears or a
  grooming razor. `cut hair cropped` cuts to 8 mm; `shave head` requires the razor and cuts
  to 0. Hair cannot be lengthened by choosing a haircut.

Non-clean sources leave a minimum of 10 dirt (silt). Washing clears smoke, and getting below
25 dirt grants the existing refreshed buff (+2 energy per game hour, one hour). Repeated baths
refresh rather than stack it. Successful self-care has a shared 15-real-second cooldown; it
breaks concealment and compression. It is unavailable asleep, unconscious, bound, in a fight,
while searching, or during a journey. Failed actions spend neither supplies nor energy.

The Pump House Yard has clean communal wash tubs behind a privacy screen. River Landing has
steps into a sheltered inlet and a marked swimming circuit. `AreaDef.bathing` defines the
source name, keywords, cleanliness, coldness, and whether swimming is allowed. Ordinary water
scenery supports a quick wash, but does not implicitly authorize bathing or swimming. Dry
basins remain unusable. Unrelated authored actions such as washing dishes still work.

Soap portions, bath towels, grooming scissors and grooming razors can be scavenged among
supplies/tools and are stocked by wandering traders, including starter shops. `hygieneStockV1` adds them once to existing merchant saves
without discarding other wares. Inspections, including the friend overview, show cleanliness,
bloodstains, hair, wet clothing and shivering. Status chips carry the mechanical details.

Tests: `test/hygiene.test.ts`, plus existing affordance, status, idle, friend and world tests.
