/** Copies with the same condition, offer and equipment status share one sale quantity. */
export function stackSales(yours) {
  const rows = new Map();
  for (const item of yours) {
    const key = JSON.stringify([item.stack, item.offer, item.equipped]), row = rows.get(key);
    if (row) { row.copies.push(item); row.count += item.count; row.inCart += Number(item.inCart); }
    else rows.set(key, { ...item, copies: [item], inCart: Number(item.inCart) });
  }
  return [...rows.values()];
}
const rowKey = row => `${row.buying ? "buy" : "sell"}:${row.id}`;
let serial = 0;

/** Local quantities stay editable during a request; only its explicit server acknowledgement settles it. */
export class ShopQuantities {
  constructor({ send, ready, changed, error, delay = 250 }) {
    Object.assign(this, { send, ready, changed, error, delay });
    this.drafts = new Map(); this.sending = false; this.emptied = false;
  }
  rows() {
    if (!this.view) return [];
    return [...this.view.stock.map(i => ({ ...i, buying: true })), ...stackSales(this.view.yours).map(i => ({ ...i, buying: false }))];
  }
  limit(row) { return Math.max(0, Math.min(this.view?.quantityLimit ?? 1000, row.buying ? row.left : row.count)); }
  value(row) { return this.drafts.get(rowKey(row))?.qty ?? (this.emptied ? 0 : Number(row.inCart)); }
  /** Show the cart as empty until the server's next word on it. */
  empty() { clearTimeout(this.timer); this.drafts.clear(); this.emptied = true; }
  pending() { return !!this.flight || this.drafts.size > 0; }
  counts() {
    return this.rows().reduce((counts, row) => { counts[row.buying ? "buy" : "sell"] += this.value(row); return counts; }, { buy: 0, sell: 0 });
  }
  set(row, quantity) {
    if (!Number.isSafeInteger(quantity)) return;
    const qty = Math.max(0, Math.min(this.limit(row), quantity));
    const key = rowKey(row);
    this.drafts.set(key, { qty, name: row.name });
    if (this.flight?.key !== key && !this.emptied && qty === Number(row.inCart)) this.drafts.delete(key);
    clearTimeout(this.timer);
    this.due = Date.now() + this.delay;
    this.timer = setTimeout(() => this.flush(), this.delay);
    this.changed();
  }
  update(view) {
    if (this.view?.npc !== view?.npc) this.cancel();
    this.view = view;
    if (!view) { this.cancel(); return; }
    if (!this.flight) this.emptied = false; // otherwise this answers the last change of quantity, not the clearing
    if (this.flight && view.quantityAck?.id === this.flight.id) {
      clearTimeout(this.ackTimer);
      const { key, qty } = this.flight;
      if (view.quantityAck.error || this.drafts.get(key)?.qty === qty) this.drafts.delete(key);
      if (view.quantityAck.error) this.error(view.quantityAck.error);
      this.flight = undefined;
    }
    const rows = new Map(this.rows().map(row => [rowKey(row), row]));
    for (const [key, draft] of this.drafts) {
      const row = rows.get(key);
      if (!row) this.drafts.delete(key);
      else {
        draft.qty = Math.min(draft.qty, this.limit(row));
        if (this.flight?.key !== key && draft.qty === Number(row.inCart)) this.drafts.delete(key);
      }
    }
    clearTimeout(this.timer);
    if (this.drafts.size && !this.flight) this.timer = setTimeout(() => this.flush(), Math.max(0, (this.due ?? 0) - Date.now()));
  }
  flush() {
    if (this.flight || !this.view || !this.ready()) return;
    const next = this.drafts.entries().next().value;
    if (!next) return;
    const [key, draft] = next, row = this.rows().find(row => rowKey(row) === key);
    if (!row) { this.drafts.delete(key); this.changed(); return; }
    const id = `${Date.now().toString(36)}-${++serial}`;
    this.flight = { id, key, qty: draft.qty };
    this.sending = true;
    const sent = this.send(`trade quantity #${this.view.npc} ${id} ${row.buying ? "buy" : "sell"} #${row.id} ${draft.qty}`,
      `${row.buying ? "Buy" : "Sell"} ${draft.qty} × ${draft.name}`);
    this.sending = false;
    if (sent === false) { this.cancel(); this.error("Quantity changes weren't sent. Please try again when connected."); }
    else this.ackTimer = setTimeout(() => {
      this.cancel(); this.error("Couldn't confirm the quantity changes. Check your cart before trying again."); this.changed();
    }, 10_000);
    this.changed();
  }
  cancel() {
    clearTimeout(this.timer); clearTimeout(this.ackTimer); this.timer = undefined;
    this.flight = undefined; this.drafts.clear(); this.emptied = false;
  }
}
