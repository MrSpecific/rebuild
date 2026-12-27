# Travel

Timed steps, roads, region travel and visits continue while the player is idle
or disconnected. The departure area saves the deadline and progress, keeps a
durable alarm, and completes the transfer even with no connected players or
after the area object restarts. Offline arrivals remain offline.

Each journey saves a needs budget for its travellers. Hunger, thirst and energy
change with the elapsed fraction of real travel time, with no second bill at
arrival. Idle recovery does not apply while travelling. Eating and drinking
change the actual needs, so their benefits survive arrival. Recovery stops
bridge an energy deficit without resetting energy gained from provisions.
Stopping retains the costs already paid and ends the journey at its departure
location. Repeating the same direction preserves the deadline.

Food, drink, radio, looking and checking the pack do not interrupt travel.
Long journeys also allow:

- Handcrafts with output weight at most 1, at most six material units, and no
  fire, workbench, placed structure, batch apparatus or additional workers.
- Known meals with at most four ingredient units and three servings, or basic
  roasting. Each batch needs carried firewood and a carried ignition tool.
  Preservation and elaborate meals require stopping first.

Travel crafting and cooking use carried supplies, including accessible bags.
They never draw from the departure area's ground items or fire. Unsupported
cooking/crafting attempts explain the restriction and leave the journey running.
Other activities may stop travel as before. Long-travel quick actions are
**Stop, Look, Pack, Help**; pack actions and typed commands remain available.

Default short steps remain 0.8 seconds. Roads take 15 seconds plus 15 seconds
times the square root of route hours, capped at two minutes before burden.
Region travel and visits start at one minute, adjusted for transport and burden.
Recovery adds at least 30 seconds, two seconds per missing energy point,
and at most ten minutes. These are configurable real-time durations.
