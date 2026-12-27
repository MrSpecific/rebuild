const moneyText = (money, n) => money.symbol ? `${money.symbol}${n}` : `${n} ${money.name}`;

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
        !(view.personal ? get.amounts.npcCanCoverSales : get.amounts.npcCanCoverNet) ? "They can't cover this payment. Reduce your offer or choose another currency." : ""].filter(Boolean).join(" ") };
  }
  const m = view.buyCount ? pay : get, amounts = m.amounts, net = amounts.buy - amounts.sell;
  const short = Math.max(0, net - amounts.have);
  return { buying: m.buy, offering: m.sell,
    balance: net > 0 ? `You pay ${moneyText(m, net)}` : net < 0 ? `You receive ${moneyText(m, -net)}` : "Even trade · no payment needed",
    detail: short ? "Add to your offer or reduce your purchase." : `After trade: ${moneyText(m, amounts.have - net)} in your wallet.`,
    warning: [short ? `You need ${moneyText(m, short)} more.` : "", !amounts.npcCanCoverNet ? "They can't cover this offer. Sell less or buy something too." : ""].filter(Boolean).join(" ") };
}
