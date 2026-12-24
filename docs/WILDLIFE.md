# Wildlife behavior

All twenty authored animal types have species profiles for food, daily activity,
tracks, and territorial behavior. These include rabbits, deer, elk, chickens,
feral dogs, coyotes, foxes, raccoons, boars, rats, beavers, black bears, herons,
river otters, crows, gray squirrels, Canada geese, great horned owls, muskrats,
and belted kingfishers.
They act during occupied-area ticks, with saved timers that survive reloads.

Find crows in the School Yard, squirrels in Ditchside Orchard, geese in the Reeds,
and an owl at the Foot of the Water Tower. Each new spawner allows one animal at
a time and uses the existing population recovery rules. Existing Portland bears,
beavers, herons, and otters gain their behavior profiles without a respawn.
Reedbank Reach adds muskrats in its reed beds and kingfishers at the sheltered
fishing bank, with the same population and tracking rules.

## Watching and tracking

- `observe` points out when animal signs may be worth examining.
- `inspect <animal>` describes its diet, activity period, herd behavior, and
  whether it is resting, feeding, or warning someone away.
- `tracks` or `track <animal>` examines evidence without attacking, moving, or
  creating an animal. Tracking costs one energy and has a five-game-minute
  cooldown. It requires light.
- Survival level 2 identifies species from prints; level 3 also reads recorded
  travel directions. Earlier levels still distinguish print shapes and age.
- `stalk <animal>` remains the quiet approach command; `hunt` attacks visible
  game or searches the local population when nothing is in sight.

Departures, arrivals, and feeding leave saved signs. Ordinary signs last up to
eight game hours; current rain reduces this to one hour, storms to thirty
minutes, and snow to two hours. Reading or recording signs removes expired ones.
Storage keeps at most 24 records. Signs describe past activity, so they do not
guarantee that an animal is still nearby. Tracking does not reveal an individual
concealed animal; use normal observation and detection for that.

Hunting now counts hidden animals and animals recorded as away against the
spawner's population and maximum, and respects disabled spawners. Food and
tracking never spawn additional animals.

## Food and scavenging

Drop suitable food to attract animals already present. Animals notice the scent
and approach on one turn, then eat on a later turn. They consume a real serving,
leaving the rest of a stack or partial container. Feeding occupies them for ten
game minutes; another observer or a reload does not reset the timer.

| Diet | Examples | Suitable loose food |
| --- | --- | --- |
| Plant food | Rabbits, deer, elk, chickens, beavers, squirrels, geese, muskrats | Grain, potatoes, baked potatoes, dried apples, watercress |
| Meat | Feral dogs, coyotes, owls | Raw/cooked meat, fish, cooked fish, jerky, eggs |
| Mixed | Foxes, raccoons, boars, rats, bears, crows | Both groups above |
| Fish | Herons, river otters, kingfishers | Fish, cooked fish, reed-smoked fish |

These are authored game rules. Animals cannot open packaged cans, steal from
player inventories or bags, or consume drinks and medicine through this system.
They can eat suitable food already in their own inventory. Grazers also feed on
outdoor growth during their active periods.

Meat-eating and mixed-diet animals can scavenge fresh animal carcasses. Each
mouthful removes one unit from the carcass's remaining meat yield. Hides, bones,
and belongings stay in place. Human corpses and spoiled carcasses are excluded.
Hungry active predators can still hunt actual small prey, excluding owned animals.
Owls hunt at night and leave larger animals alone. Fish-preferring animals do not
hunt land animals or consume their carcasses. Foraging narration does not create
fish, food items, or additional animals.

Food can distract a territorial animal, but does not tame it or automatically
improve its opinion. Feeding cannot erase a recent assault or replace an active
retaliation response. Ordinary petting, gifts, and taming retain their existing
rules.

## Warnings, activity, and herd flight

Dogs, coyotes, boars, elk, raccoons, bears, and geese may warn a visible stranger away. A warning
gives at least ten real seconds before a charge, and attacks still use the normal
combat cooldown. Leaving, successfully hiding, or distracting the animal with
suitable food can end the warning. Safe areas do not start territorial fights.
Detection uses the existing perception/hearing and concealment systems.

Night-active animals spend more daylight turns resting in cover; twilight species
are more active around dawn and dusk. Inactive animals remain responsive, and
injuring or provoking them still uses the ordinary combat rules. Owned animals
and explicitly imposed NPC goals retain the existing mind system.

Shouts can startle nearby animals. Deer, elk, chickens, boars, crows, and geese can
spread that alarm through a same-species herd or flock. Members flee through the same legal exit,
respecting closed routes and barricades; blocked animals remain present and
show distress. Owned animals and animals friendly toward the shouter are excluded.
Surviving skittish animals hit or struck by thrown items also use this escape
system, leaving travel signs rather than silently disappearing.

The expanded profiles have separate species-specific foraging and resting
actions: beavers strip bark, otters groom their coats, herons wait motionless,
and owls listen for rustling prey. Ambient actions use the existing repetition limits. Wildlife does not feed or
make autonomous territorial decisions while nobody is online in the area.

## Implementation

`src/engine/wildlife.ts` defines profiles, behavior, evidence, tracking, and herd
flight. Entity `attrs.wildlife` stores behavior timers; area `wildlifeSigns` stores
bounded evidence through the normal metadata save path. Old saves default to an
empty evidence list and initialize behavior on the next eligible tick. No storage
migration or NPC respawn is required.
