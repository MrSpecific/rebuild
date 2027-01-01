# Inventory and shop controls

Text commands remain available. The web panels send those same commands, with
stable item IDs so two similar items cannot be mistaken for each other.

## Pack

The mobile **Pack** shortcut opens the inventory sheet directly. With a bag on you, a row
of buttons at the top picks where to look: **All**, **Loose**, or one bag. Each shows how
many things are in it, with a line for how full it is. **All** lists everything by kind; a
bag shows its own contents, with **Add things**, **Empty it** and **Wear**/**Take off**.

- **Move** on a row opens a bar at the foot of the panel: how many, and every place it can
  go with the room left there. When there is only one place, the button is **Stow** or
  **Take out** and goes straight there with the whole row. The opened row can still split it.
- **Select** chooses several rows to move together. **Add things** in a bag does the same,
  showing only what that bag takes.
- With a mouse, drag a row onto a bag's button or its row.
- A stack in several places is one row in **All**, and moves whole.
- **Wear / Wield / Take off / Put away** act immediately. **Stow loose** packs loose items
  into worn bags and leaves equipment in use alone.
- Expand an item for its properties, condition, and other actions.

Moving your own things never changes what you carry. When a bag can't take everything it
takes what fits and says what was left. Part of a stack joins one already in the bag.
Bags don't go inside bags, and a closed bag has to be opened first.

By command: `look in satchel`, `put 3 rags in satchel`, `get all from backpack`,
`move knife to satchel`, `unpack knife`, `empty satchel [into backpack]`. The panel sends
`put #id,#id:5 in #bag` and `unpack #id,...`, where `:5` means five of that stack. The rules
are in `src/engine/bags.ts`; `InvItem.fits` lists the bags whose rules accept an item.

## Corpse pickup

The pickup list after a kill, `loot`/`search` on a corpse, and butchering or skinning
includes recoverable arrows, bolts and thrown weapons from attacks against that
body. Projectiles lying nearby keep their ground location; items inside a carcass
remain selectable when butchering spills them onto the ground. Pickups use the real
items and preserve their condition. Existing recovery chances still apply.

Projectile piles are kept separate by target and player pickup claim. Taking one
clears its old target association, so dropping or reusing it does not put it back
in an earlier corpse's loot list. Ground projectiles from unrelated targets are
not added, and stale selections are rechecked as usual.

## Item details

Inspect in the pack, and a tap on a name in a shop or trade, opens a window laid out by `public/item-card.js`: what it's
called and is, the numbers, what's been fitted and does, the rest, then the description. The engine makes it from the lines
`inspect` says (`src/engine/item-card.ts`) and sends it with them as `card`, so a new line in `inspect` turns up under
Details by itself. To give it a better place or icon, add it to `FIGHT`, `DETAIL` or `SHOWN` there.

## Better or worse

Gear in the pack, the shop, a player trade and the pick-up list carries a mark:
▲ better, ▼ worse, ◆ a toss-up, = the same, with the one or two differences that
matter most. The opened row and `inspect` give all of them, and `compare <item>
[with <item>]` answers for any two things. The rules are in `src/engine/compare.ts`:

- Things are only weighed against others that do the same job (melee, ranged,
  armor, each clothing slot, lamps, radios, and tools by what they're for).
- Something you carry is weighed against what you're using. Anything else is
  weighed against the best you own.
- The numbers are the ones fights roll with, so grime, grades and skill count.
- When it's better in one way and worse in another, expected damage (or overall
  protection) decides; within 10% it's a toss-up.
- Food and medicine get no mark, but `compare` works on them.

## Shops

Use `list`, `shop`, or `trade`, or tap **Shop** in the Pack panel when an available
shopkeeper is nearby. The shop window has **Buy**, **Sell**, and **Cart** views,
with a search field. Names, prices, stock, and controls occupy separate lines;
buttons are at least 44 pixels high.

Where several traders share a place, a row of tabs picks the stall. What you've picked at
one stays there while you look at another, until you close the window. The list shows what
the trader has, and what they've run out of but usually carry; **Just in** names the day's
new arrivals, and the **Sell** tab says what they're out of and will pay more for.

Add purchases or mark individual items for sale, review the cart, choose **Pay
with** and/or **Receive in**, then confirm. Multiple accepted currencies require
a choice. Automatic payment is an explicit option and can combine currencies.
Use **−**/**+** or type a quantity directly on either side of the counter. Counts
change immediately; quick edits are combined after a 250 ms pause, and you can
keep editing while a request is in flight. **−** removes one unit; zero removes
that row's selection. Identical copies and stack units can be sold together;
different grades and equipped items stay separate. Filled containers must be
emptied before selling them. The plain `trade sell` command still selects one unit.

Checkout waits for confirmed quantities and fresh prices. While quantities are
updating, old price totals are hidden and **Confirm** says **Updating…**. A rejected
edit restores the server's quantity and explains why. Disconnected or closed
panels discard unsent edits; they do not replay them later.

The cart uses the selected item's grade and condition when quoting and selling.
It rechecks ownership, quantities, and contents at checkout. Sales happen before purchases,
so the proceeds can fund your purchases, and what you spend can fund more sales. Traders
have limited money: the **Sell** tab says how much and what they pay best for, and rows they
can't cover say so. Copies of the same thing are reported on one line. Checkout can complete partially when
stock or funds run out: unfulfilled purchases remain in the cart and the game
reports what happened. Displayed totals are estimates; current stock prices apply
at confirmation.

Text equivalents include:

```text
stow knife
put knife in satchel
get knife from satchel
wear jacket
remove jacket
trade buy bandage
trade sell knife
trade confirm with scrap for usd
trade clear
trade close
```

Both panels preserve filters and search during updates and avoid opening the mobile
keyboard for action buttons. Inventory actions and checkout block repeated taps
until a fresh server update; shop quantity controls stay responsive.
Actions are disabled while disconnected and until fresh state arrives after
reconnection. Shop purchases remain subject to an explicit cart confirmation.

## Implementation

`public/item-panels.js` renders inventory and NPC shops; `public/item-panels.css`
provides their responsive layouts. `PanelView` and `NpcTradeView` supply identity,
location, capacity, equipment, currency, and cart metadata. Player-to-player
trading retains its existing controls with more flexible wrapping.

`public/shop-quantities.js` keeps local quantity drafts and sends absolute,
trader-bound edits one request at a time. Explicit acknowledgements distinguish
their replies from background status pushes, preserving newer edits made during
a slow response. Missing acknowledgements time out without automatic retry.
`trade.quantityLimit` bounds each edit (default 1,000); stock, ownership, and the
trader's funds are still checked by the server. Saved sale selections remain an
array of item IDs, with one entry per unit, so existing one-unit carts still work.

Exact `#item-id` lookup is limited to the handler's eligible candidate set. A stale
ID fails rather than falling back to another similarly named item. The original
text parsers and command execution still enforce ownership and game rules.

## Icons

Every picture is a `<symbol id="i-…">` in `public/index.html`. An item gets one from the words in its name (`ICON_WORDS`
in `src/engine/listing.ts`, first match within its kind). An action gets one from the command its button sends
(`public/action-icons.js`), so it looks the same in the pack, the quick bar and the repeat list. Ways of fighting carry
theirs in `src/engine/ways.ts`. Anything taken from an open set is named in `public/icon-licenses.txt`.
