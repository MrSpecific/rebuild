# Carrying above capacity

Carrying capacity is a comfortable load. Players can take, buy, receive, or recover items above that amount. Extra weight slows movement and recovery between combat actions instead of refusing the item. The inventory, weight indicator, and overburdened status show the current penalties. A message reports entering or leaving a burden tier, rather than repeating on every command.

| Load / capacity | Movement duration | Attack recovery |
| --- | ---: | ---: |
| Up to 100% | Normal | Normal |
| 150% | 1.5× | 1.25× |
| 200% | 2× | 1.5× |
| 300% and above | 3× | 2× |

Penalties increase continuously above capacity, up to these caps. A very large load never makes movement impossible by weight alone. Hunger, exhaustion, restraints, and other existing movement restrictions still apply. Existing stealth penalties for excess weight remain in effect.

The calculation includes worn items and all nested contents. Dropping or storing items, handing them to someone else, or wearing a larger pack changes the penalty immediately. Removing a pack loses its carrying bonus. Nothing needs to be migrated or cleared on login: burden is derived from inventory and current capacity.

Movement uses the existing real-time trip system: ordinary steps, indoor moves while burdened, roads, journeys, and overloaded escape attempts. Walking groups use their most burdened member's multiplier; riding with heavy personal inventory also incurs the penalty, so storing cargo in the vehicle helps. Trip duration is set when departing. As with existing trips, direct engine calls without a trip context remain instantaneous.

Attack recovery uses the same calculation for command enforcement, queued actions, weapon-switch recovery, and the cooldown bar. It does not change damage or NPC attack rates. Unloading can shorten an ongoing swing recovery.

Containers still have physical storage limits and item restrictions. Fixed scenery stays fixed. Equipment that explicitly requires multiple people to lift still needs helpers. Dragging and throwing keep their own strength checks. Courier jobs prefer available vehicle storage when the comfortable load would be exceeded, but otherwise allow the player to carry the cargo.

Tuning lives in `config.carry`: `movePenalty` and `attackPenalty` are added duration multipliers per full extra capacity; `maxExcess` caps the excess ratio used for penalties. Defaults are 1, 0.5, and 2. Shared calculations are in `src/engine/carry.ts`.
