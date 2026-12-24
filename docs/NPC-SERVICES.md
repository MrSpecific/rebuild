# NPC services

Type `services` to find available specialists. Select a person, service, and item
or meal, then choose how to pay. Menu options work as numbered commands and as
tap/click buttons. Larger lists have previous/next pages. `cancel` spends nothing.

You can also use `services mechanic` or `ask mechanic about services`. Talking,
inspecting an NPC, and viewing their shop list show a services hint. Autocomplete
suggests available specialists and eligible work.

| Specialist | Service | Result |
| --- | --- | --- |
| Salvage mechanic or toolsmith | `service repair` | Restore damaged weapons, armor, or durable apparel to full durability |
| Itinerant tailor | `service repair` | Repair damaged apparel and armor |
| Itinerant tailor | `service reinforce` | Add padding: +1 insulation, plus +1 damage absorption on body armor, once per item |
| Caravan cook | `service cook` | Prepare an existing multi-ingredient recipe using your ingredients and the cook's cooking skill |
| Field medic or traveling herbalist | `service treat` | Restore up to 12 HP + twice the provider's medicine skill bonus, and stop bleeding |
| Radio tinker | `service recharge` | Restore a radio or electric light to 100% charge |

## Direct commands

These open a price and payment menu:

```text
service repair pipe
service reinforce winter parka at tailor
service cook bean stew
service treat at medic
service recharge headlamp
```

Add `with cash`, `with scrap`, or another locally accepted currency to authorize
the work directly. For example, `service repair pipe at mechanic with scrap`.
`with auto` permits mixing currencies; an explicitly chosen currency never falls
back to another one. Multiple eligible providers or ambiguous item names require
a selection before work proceeds.

## Materials and effects

Fees include the specialist's tools and supplies. Cooking is the exception for
ingredients: bring everything listed for the recipe in your inventory or worn
bags. The cook provides the fire. Ground items, other players' belongings, and
the cook's possessions are not used as ingredients. A missing ingredient or
insufficient payment leaves the entire batch untouched. Portion-bearing
ingredients consume only the required servings. The cook's skill improves the
meals; paying for work does not train the customer's cooking skill.

Repairs remove durability wear without changing item quality, ammunition,
maintenance effects, or charge. Fuel, tape, repair kits, and other consumable
supplies cannot be replenished through repairs. Padding persists on the item
through saves and transfers; inspection shows the upgrade. It cannot stack and
does not add capacity to bags. Recharging preserves radio channel/power and light
switch settings; it does not refuel flame lamps.

Treatment applies to the requesting player. It stops bleeding but leaves poison,
sickness, and unrelated conditions unchanged. A healthy player is not charged.

## Prices and availability

Service fees depend on the work: repair cost scales with the item's value and
wear, padding with item value, meals with batch size, treatment with healing and
bleeding, and recharging with missing charge. Personal opinion adjusts fees by
0.5% per point, bounded to a 25% discount or surcharge. The existing currency
system converts fees into the money accepted by the provider in that area.

Specialists must be present, visible, alive, awake, unbound, and not stunned or
sleeping. Hostility, a recent assault, or an active fight involving either party
blocks services. The customer must also be awake and free to act.

Quotes expire after two real minutes and belong to the specific player, area,
provider, and item. Paying rechecks availability, eligibility, ingredients,
prices, and funds. A changed price produces a fresh quote. A successful payment
consumes the quote, so replaying it cannot charge again. Cancelling or issuing an
unrelated command discards it. Services are excluded from automatic Repeat and
Recent actions.

## Implementation

`src/engine/npc-services.ts` owns provider selection, menus, quotes, validation,
pricing, and execution. NPC templates declare `attrs.services`; the tailor also
sets `attrs.serviceRepairs: "apparel"`. The template fallback enables services for
existing saved NPCs without respawning them. Costs and eligibility are checked
synchronously before any money or ingredients are consumed.

`serviceReinforced` is an item attribute, and `serviceQuote` is transient player
state persisted through ordinary saves. No database migration is required.
