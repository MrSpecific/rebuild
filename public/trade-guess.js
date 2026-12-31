// A trade with another player with your own last presses already on the table, drawn before the server answers.
// The same steps as playerTrade in src/engine/trade.ts; test/trade-guess.test.ts plays the two side by side.
import { Unanswered } from "./instant.js";

const moneyText = (coin, n) => coin.symbol ? `${coin.symbol}${n}` : `${n} ${n === 1 ? coin.one : coin.name}`;
/** Back into the pack, beside its like, or else with things of its kind. */
function packed(view, thing) {
  const pack = [...view.pack], rank = i => view.kinds.findIndex(k => k.id === i.kind);
  let at = pack.findLastIndex(i => i.stack.key === thing.stack.key);
  if (at < 0) at = pack.findLastIndex(i => rank(i) <= rank(thing));
  pack.splice(at + 1, 0, thing);
  return pack;
}

/** `offer` or `back` name a thing by id, `pay` is [currency, how many], `unpay` a currency, `accept` which of their offers. */
export function afterStep(view, step) {
  // Any change to the table takes back both nods.
  const changed = to => ({ ...view, youAccepted: false, theyAccepted: false, ...to });
  if (step.offer) {
    const thing = view.pack.find(i => i.id === step.offer);
    return thing ? changed({ pack: view.pack.filter(i => i !== thing), mine: [...view.mine, thing] }) : view;
  }
  if (step.back) {
    const thing = view.mine.find(i => i.id === step.back);
    return thing ? changed({ mine: view.mine.filter(i => i !== thing), pack: packed(view, thing) }) : view;
  }
  if (step.pay) {
    const [id, n] = step.pay, coin = view.wallet.find(w => w.id === id), there = view.myMoney.find(m => m.id === id);
    if (!coin || coin.have < n) return view;
    const sum = { ...(there ?? { id, name: coin.name }), n: (there?.n ?? 0) + n }; sum.text = moneyText(coin, sum.n);
    return changed({ myMoney: there ? view.myMoney.map(m => m === there ? sum : m) : [...view.myMoney, sum],
      wallet: view.wallet.map(w => w === coin ? { ...w, have: w.have - n } : w).filter(w => w.have > 0) });
  }
  if (step.unpay) {
    const there = view.myMoney.find(m => m.id === step.unpay);
    if (!there) return view;
    // With all of it on the table, the wallet's row comes back with the answer.
    return changed({ myMoney: view.myMoney.filter(m => m !== there), wallet: view.wallet.map(w => w.id === there.id ? { ...w, have: w.have + there.n } : w) });
  }
  // A nod is for what they were offering when it was given.
  if (step.accept !== undefined) return step.accept === view.rev ? { ...view, youAccepted: true } : view;
  if (step.show !== undefined) return { ...view, showEquipped: step.show };
  return view;
}

export class TradeGuesses {
  constructor() { this.unanswered = new Unanswered(); this.base = undefined; }
  get waiting() { return this.unanswered.size > 0; }
  add(step, now) { return this.unanswered.add({ ...step, trade: this.base?.id }, now); }
  forget(guess) { this.unanswered.list = this.unanswered.list.filter(g => g !== guess); }
  clear() { this.unanswered.clear(); }
  update(base, did) { this.base = base; this.unanswered.heard(did); }
  /** Undefined when there's no trade, or you've just called it off. */
  get view() {
    const mine = this.unanswered.list.filter(g => g.trade === this.base?.id);
    if (!this.base || mine.some(g => g.cancel)) return;
    return mine.reduce(afterStep, this.base);
  }
}
