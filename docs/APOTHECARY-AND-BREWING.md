# Apothecary, brewing, and distillation

These systems use fictional game recipes, servings, effects, and accelerated game time.

The supplies are real-world materials: lemon balm, licorice root, dried peppermint,
and herbal hydrosol (aromatic distilled water). Remedy effects remain game abstractions.
Saved items retain their IDs, portions, ownership, and custom names. The old supply
names remain command aliases, including `distill herbal essence`; menus use the new names.

## Remedies

Craft or buy an **apothecary kit** and keep it carried. `recipes medicine` lists
remedies; `recipes all` gives ingredient descriptions. `craft mending salve` makes
a two-serving jar, and `use mending salve` consumes one serving. Ingredients can
be carried, in any bag you have, or loose in the area. The kit stays intact. Draughts and
tonics need a fire; salves and balm do not. Crafting remedies practices medicine.

| Remedy | Effect | Side effect |
|---|---|---|
| Mending salve | +2 HP per game hour for two hours | None; does not stop bleeding |
| Cooling salve | Clears burns; soothed for one hour (+2 energy/hour) | None |
| Clearing draught | Clears poison; +1 endurance for 90 minutes | None |
| Recovery tonic | Clears sickness; +2 HP/hour for two hours | None |
| Focus draught | +2 search, +1 wits for one hour | Tunnel vision: −1 defense for one hour |
| Trail tonic | +2 endurance, +4 energy/hour for two hours | Dry mouth: +6 thirst/hour for two hours |
| Guard balm | +2 defense for one hour | Stiffness: −1 agility for one hour |
| Calming draught | Clears caffeine jitters; soothed for one hour | Drowsiness: −1 attack and search for 90 minutes |

Durations are game time. Matching effects do not stack. A redundant use preserves
the serving; a remedy can still cure a new occurrence of its targeted debuff while
its buff is active. Cures do not remove unrelated statuses. Status chips show the
benefits and penalties, which expire normally and survive saves and travel.

## Brewing

Coffee and tea still use the existing fire-based recipes. `brew recipes` also
lists six fermentation recipes. Craft or buy a **fermentation crock**, and keep
it carried or loose nearby. No fire is needed for fermentation.

| Command | Ingredient servings | Time | Yield |
|---|---|---|---|
| `brew camp ale` | Malt, brewer culture, filtered water | 6 hours | 4 servings |
| `brew orchard cider` | Dried apples, brewer culture, filtered water | 8 hours | 4 servings |
| `brew honey mead` | Honey, brewer culture, filtered water | 10 hours | 4 servings |
| `brew root beer` | Licorice root, honey, brewer culture, filtered water | 4 hours | 4 servings |
| `brew pear perry` | 2 orchard pears, brewer culture, filtered water | 8 hours | 4 servings |
| `brew plum wine` | 2 portions of orchard plums, honey, brewer culture, filtered water | 10 hours | 4 servings |

Each crock holds one batch. `brew status` shows progress; `look crock` shows its
batch and collection command. `brew collect` bottles a finished batch and frees
the crock. If several batches are ready, choose `brew collect #<crock id>` using
the identifiers in the status list or the crock's Collect batch button.

The batch's completion timestamp travels with the crock and continues through
offline time. Finished batches wait until collected and cannot be collected
twice. Shared crocks loose on the ground can be used by anyone; a crock in another
character's inventory is inaccessible.

Ale, cider, and mead cause the existing alcohol debuff. Camp root beer is
nonalcoholic and grants soothed. It is a separate item from scavenged root-beer soda.

## Distillation

Craft or buy a **camp still**, carry it or put it on the ground beside a fire,
then use `distill recipes`. Each recipe finishes immediately, like cooking.

| Command | Ingredient servings | Yield |
|---|---|---|
| `distill camp spirit` | 4 camp ale | 2 camp spirit |
| `distill orchard spirit` | 4 orchard cider | 2 orchard spirit |
| `distill herbal hydrosol` | Lemon balm, dried peppermint, filtered water | 2 herbal hydrosol |
| `distill pear spirit` | 4 pear perry | 2 pear spirit |

Spirits add two intoxication stacks per serving, capped by the existing three-stack
limit, and increase thirst. Herbal hydrosol is a crafting ingredient for focus
draughts and trail tonics, not a drink.

Recipes can combine portions across partly used bottles. Missing ingredients,
equipment, or heat consume nothing. Empty beverage bottles remain, and equipment
is reusable. Fermentation and distillation practice cooking when a batch finishes.

## Finding supplies

Herbalists carry lemon balm, licorice root, dried peppermint, remedies, and apothecary kits. Camp cooks
carry brewing supplies and crocks; toolsmiths carry all three tools. Wandering
traders outside starter areas carry the full expansion. Saved merchants gain the
new wares once while retaining stock counts and custom wares.

Wild and medical searches can find herbs; medical locations can yield remedies
and kits. Searching food locations can find malt, honey, and brewer culture, while tool
locations can yield crocks and stills. Equipment can also be crafted through the
ordinary recipe catalog.
