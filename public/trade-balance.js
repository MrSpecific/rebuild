const moneyText = (money, n) => money.symbol ? `${money.symbol}${n}` : `${n} ${money.name}`;

/** An explicit lower payout, never a silent clamp on the player's sale proceeds. */
export function reducedPayout(view, payment, payout) {
  if (!view?.sellCount || view.buyCount && payment === "auto") return;
  const get = view.money.find(m => m.id === payout), pay = view.money.find(m => m.id === payment) ?? get;
  if (!get?.amounts || !pay?.amounts || get.amounts.npcFunds === undefined) return;
  const same = !view.buyCount || pay.id === get.id;
  if (!same && pay.amounts.buy > pay.amounts.have) return;
  const owed = Math.max(0, get.amounts.sell - (same ? get.amounts.buy : 0));
  const available = same || view.personal ? get.amounts.npcFunds
    : Math.floor(((get.amounts.npcBudget ?? get.amounts.npcFunds * get.amounts.rate) + pay.amounts.buy * pay.amounts.rate) / get.amounts.rate + 1e-8);
  if (!Number.isSafeInteger(available) || owed <= available) return;
  return { amount: available, owed, forgone: owed - available,
    label: `Accept ${moneyText(get, available)} instead of ${moneyText(get, owed)}`,
    detail: `You give up ${moneyText(get, owed - available)} of the balance. All selected goods still change hands.` };
}

/** Use server quotes, including bulk pricing; never treat unacknowledged quantity edits as settled. */
export function tradeBalance(view, payment, payout, pending = false, preview) {
  if (!view?.money?.length) return;
  if (pending) return { buying: "Updating…", offering: "Updating…", balance: "Updating balance…", detail: "Waiting for the new quantities.", warning: "" };
  const fallback = view.money.find(m => m.id === preview) ?? view.money[0];
  const pay = view.money.find(m => m.id === payment) ?? fallback;
  const get = view.money.find(m => m.id === payout) ?? pay;
  const buying = pay.buy, offering = get.sell;
  if (!pay.amounts || !get.amounts) return { buying, offering, balance: view.total, detail: "", warning: "" };
  if (payment === "auto" && view.buyCount) return { buying, offering, balance: "Automatic payment · currencies may be combined",
    detail: `Buying value shown in ${pay.name}. Exact payment depends on your available currencies.`, warning: "" };
  if (view.buyCount && view.sellCount && pay.id !== get.id) {
    const short = Math.max(0, pay.amounts.buy - pay.amounts.have);
    return { buying, offering, balance: `Pay ${buying} · receive ${offering}`, detail: "Different currencies are paid separately.",
      warning: [short ? `You need ${moneyText(pay, short)} more to pay.` : "",
        !(view.personal ? get.amounts.npcCanCoverSales : get.amounts.npcCanCoverNet) ? "They can't cover this payment. You can accept less or change the trade." : ""].filter(Boolean).join(" ") };
  }
  const m = view.buyCount ? pay : get, amounts = m.amounts, net = amounts.buy - amounts.sell;
  const short = Math.max(0, net - amounts.have);
  return { buying: m.buy, offering: m.sell,
    balance: net > 0 ? `You pay ${moneyText(m, net)}` : net < 0 ? `You receive ${moneyText(m, -net)}` : "Even trade · no payment needed",
    detail: short ? "Add to your offer, negotiate a discount, or reduce your purchase." : !amounts.npcCanCoverNet ? "Review a reduced payout or change your trade before confirming." : `After trade: ${moneyText(m, amounts.have - net)} in your wallet.`,
    warning: [short ? `You need ${moneyText(m, short)} more.` : "", !amounts.npcCanCoverNet ? "They can't cover this offer. You can accept less or buy something too." : ""].filter(Boolean).join(" ") };
}

/** Values of the next `n` units with this [unit, stock, normal, each, odd], as the shelf empties (-1) or fills (1). As in economy.ts. */
function* unitValues([unit, stock, normal, each, odd], n, step, [low, high]) {
  for (let left = stock; n > 0; n--) {
    yield Math.round(unit * Math.min(high, Math.max(low, 1 + (normal - left) * each)) * 100) / 100;
    left = step > 0 && odd && left < 1 ? 1.9 : Math.round((left + step) * 100) / 100;
  }
}
const sum = list => list.reduce((n, x) => n + x, 0);

/**
 * The view as it will be with these quantities, worked out here so the totals keep up with the taps. The server
 * has the last word, at checkout as well. Undefined when it can't be told exactly.
 */
export function cartTotals(view, rows, value) {
  const range = view?.scarcity, chosen = rows.map(row => ({ row, n: value(row) })).filter(x => x.n > 0);
  if (!range || !view.money.every(m => m.amounts?.rate) || chosen.some(({ row }) => !row.worth)) return;
  const selling = chosen.filter(x => !x.row.buying);
  // Two grades of one thing fill the same shelf, so what each fetches hangs on which goes over the counter first.
  const shelves = selling.filter(x => x.row.worth[3]).map(x => x.row.tpl);
  if (new Set(shelves).size < shelves.length) return;
  // Changing what's in the cart ends a discount.
  const off = rows.some(row => value(row) !== Number(row.inCart)) ? 0 : (view.discount ?? 0) / 100;
  const buys = chosen.filter(x => x.row.buying).map(({ row, n }) => [...unitValues(row.worth, n, -1, range)]);
  const sells = selling.map(({ row, n }) => {
    // The server keeps the copies already chosen, then takes the next ones along.
    const copies = [...row.copies].sort((a, b) => Number(b.inCart > 0) - Number(a.inCart > 0)), prices = [];
    let [, stock, ...rest] = row.worth;
    for (const copy of copies) {
      const k = Math.min(copy.count, n - prices.length);
      prices.push(...unitValues([copy.worth[0], stock, ...rest], k, 1, range));
      for (let i = 0; i < k; i++) stock = rest[2] && stock < 1 ? 1.9 : Math.round((stock + 1) * 100) / 100;
    }
    return prices;
  });
  const pay = (v, rate) => (v > 0 ? Math.max(1, Math.ceil(v / rate - 0.05)) : 0), get = (v, rate) => (v > 0 ? Math.max(1, Math.floor(v / rate + 0.05)) : 0);
  const money = view.money.map(m => {
    const { rate, npcFunds } = m.amounts;
    // A shop rounds each thing; a person trading their own rounds the lot.
    const buy = view.personal ? pay(sum(buys.flat()) * (1 - off), rate) : sum(buys.flat().map(v => pay(v * (1 - off), rate)));
    const sell = view.personal ? get(sum(sells.flat()), rate) : sum(sells.flat().map(v => get(v, rate)));
    return { ...m, buy: moneyText(m, buy), sell: moneyText(m, sell),
      amounts: { ...m.amounts, buy, sell, npcCanCoverNet: sell - buy <= npcFunds, ...(view.personal ? { npcCanCoverSales: sell <= npcFunds } : {}) } };
  });
  return { ...view, discount: off * 100, money, buyCount: sum(chosen.filter(x => x.row.buying).map(x => x.n)), sellCount: sum(selling.map(x => x.n)) };
}
