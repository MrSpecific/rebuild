# Inventory and shop controls

Text commands remain available. The web panels send those same commands, with
stable item IDs so two similar items cannot be mistaken for each other.

## Pack

The mobile **Pack** shortcut opens the inventory sheet directly. Items are grouped
into equipped gear, loose items, and individual bags. Equipment shows its slot;
bags show used and total storage weight. Search or filter by equipped gear, loose
items, or a particular bag. Duplicate bags have numbered labels.

- **Wear / Wield / Take off / Put away** act immediately on the selected item.
- **Stow** chooses suitable worn storage. **Move to…** lets you choose a particular
  carried bag that accepts the item and has room.
- **Retrieve** moves the selected contents back to loose inventory. Contents remain
  visible after taking a bag off. A closed bag offers **Open bag** first.
- **Stow loose items** packs eligible loose items while leaving equipment in use
  alone. Individual storage controls remain available.
- Expand an item for its properties, condition, and additional actions such as
  inspect, eat, drink, use, or drop. These buttons execute directly; they no longer
  require pressing Enter in the command box.

Retrieving your own item does not increase your total carried weight. Retrieving
a stack cannot silently merge it back into another bag. Items that look identical
stay separate unless they are already an actual stack in the game.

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
