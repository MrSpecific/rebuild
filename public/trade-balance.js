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
