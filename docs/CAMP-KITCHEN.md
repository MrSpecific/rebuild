# Camp kitchen

The pantry now supports 24 additional cooked dishes and four timed preserves.
`cook recipes [filter]` lists ingredients, missing supplies, servings, nutrition,
hydration, energy and temporary effects. Try `cook recipes raw meat`,
`cook recipes fish` or `cook recipes trail fuel`. `recipes cooking [filter]`
opens the same list. Cooking consumes one batch, including individual servings
from spice and pantry packets; missing ingredients leave all supplies untouched.

Raw meat still roasts with `cook meat`. At a fire it also makes meat barley stew,
camp meat chili, hunter skewers, meat cabbage rolls, shepherd's skillet and
apricot game pot. The new recipes also use fish, preserved meat, canned legumes,
garden vegetables, grains, milk, nuts, seeds and orchard fruit. Bone broth uses
butchering leftovers for a light, hydrating food.

`cook jerky` (or `preserve dried jerky`) starts a drying-rack batch: two raw meat
and one serving of preserving salt yield three light jerky packets after twelve
game hours. No fire is needed. This leaves the existing smoker's game jerky and
legacy dog jerky intact. Dried jerky can become pea soup or bean rolls; smoked
jerky makes hash. The rack also dries blackberries and plums, and the pickling
vat can pickle beets. Use `preserve recipes`, `preserve status`, then
`preserve collect`. Finished packages placed on the ground are protected from
NPC pickup until the collecting player leaves.

Meals differ in weight, nutrition, hydration and energy. Some provide one of
three modest benefits, shown in descriptions and the recipe list:

| Benefit | Duration (game time) | Effect per game hour |
| --- | --- | --- |
| Hearty meal | 2 hours | +1 endurance while active; 2 less hunger |
| Comfort food | 90 minutes | Recover 1 HP and 2 energy; does not stop bleeding |
| Trail fuel | 3 hours | Recover 3 energy, gain 2 thirst |

These three benefits replace each other. Repeating one refreshes its timer;
it never multiplies its strength. Ordinary food effects still apply. Dry trail
food saves carrying weight but costs water; soups and broth provide hydration.
