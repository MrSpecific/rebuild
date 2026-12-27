# Long travel

An overland road, regional `travel`, or friend `visit` no longer requires enough energy to pay its entire cost at once. If it would leave less than the normal movement reserve, the player takes recovery stops. This also makes roads costing more than maximum energy reachable.

Recovery adds real waiting time to the existing travel bar. The shortfall determines the delay, with defaults of 1.2 seconds per missing energy, at least 15 extra seconds and at most five extra minutes. Carrying excess weight also slows recovery travel. These values live in `trips.longTravel` in the game configuration.

Exit descriptions show when recovery is needed and the estimated total real duration. Setting off explains the wait, exhaustion and food/water needs. Players who needed recovery arrive with 8 energy by default; other travellers pay their ordinary energy costs. A following party waits for its largest shortfall. Companions joining after departure do not inherit recovery credit.

Food, water, tools, fares, fuel, transport stamina and combat restrictions still apply. Recovery supplies energy only. Ordinary short steps still require the normal minimum energy, and sneaking/rushing still require their additional energy. Regional travel retains its cooldown, starting on arrival.

The saved player trip contains its deadline, destination and recovery plan. Arrival rechecks the route and requirements, and never occurs before the real deadline. No journey costs or recovery energy are applied before completion. Repeating the same direction preserves the deadline. `stop`, other interrupting actions, or logging out cancel travel under the existing trip rules; cancelled journeys grant no recovery. Visits recheck a friend's location rather than reusing the wait to reach a different destination.
