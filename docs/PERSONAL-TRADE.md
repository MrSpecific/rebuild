# Trading with ordinary NPCs

Survivors, guards, and other people can offer personal trades in conversations and through `trade <name>` or `trade with <name>`. Availability is stable for each NPC/player pair, increases with sociability and opinion, and respects aggression, grudges, theft, faction refusal, incapacitation, and hiding. Roughly 60% of neutral encounters allow trading; friendship raises that toward 95%. Authors can use `attrs.personalTrade: false` to opt out or `true` to opt in, subject to those safety and relationship checks.

These exchanges use the existing trade window and quantity controls. Ordinary NPCs have no generated stock or replenishing purse. Goods and currency are moved between real inventories, and split stacks retain their original attributes. Equipped gear, occupied containers, and delivery cargo are excluded; NPCs retain basic provisions and ammunition for their equipped weapon. The Sell tab lists only supplies the NPC could use, capped by their existing supplies and personal interests.

An entire personal trade is validated before any items or money move. Changed inventories, changed interest, changed willingness, and insufficient funds leave the deal untouched. Purchases and sales in the same currency offset each other, so only the difference changes hands. Different payment and payout currencies use actual balances in each currency. Stock and funds remain depleted through time, saves, and travel until the NPC actually acquires more.

Shopkeepers keep their existing stock, pricing, restocking, and purse mechanics. Personal trades do not convert NPCs into shopkeepers or change their role.
