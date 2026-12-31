// What moving things between bags, or dropping them, will leave in the pack, drawn before the server answers.
// The same sums as moveItems in src/engine/bags.ts; test/pack-guess.test.ts plays the two side by side.
import { Unanswered } from "./instant.js";

const LOOSE = "Loose items";
const oneDecimal = n => Math.max(0, Math.round(n * 10 + 1e-7) / 10); // sums of halves come out a hair short
/** A bag with this much more in it. */
const fill = (bag, weight) => {
  const free = Math.max(0, bag.storage.free - weight);
  return { ...bag, storage: { ...bag.storage, free, used: oneDecimal(bag.storage.capacity - free) } };
};

/** Items after some of them go into a bag, or loose. `picks` is [id, how many] in the order they're sent. */
export function afterMove(items, picks, to) {
  let now = [...items];
  const at = id => now.findIndex(i => i.id === id);
  const put = (id, changes) => { now[at(id)] = { ...now[at(id)], ...changes }; };
  const pour = (id, weight) => { const n = at(id); if (n >= 0 && now[n].storage) now[n] = fill(now[n], weight); };
  for (const [id, wanted] of picks) {
    const item = now[at(id)], bag = to === "loose" ? undefined : now[at(to)];
    // A bag inside a bag is left for the server to work out.
    if (!item?.movable || item.storage || to !== "loose" && !bag?.storage) continue;
    const here = to === "loose" ? item.location.name === LOOSE : item.location.id === to;
    if (here) continue;
    const each = item.weight / item.count, room = bag ? bag.storage.free + 1e-9 : Infinity;
    const n = each > 0 ? Math.min(wanted, item.count, Math.floor(room / each)) : Math.min(wanted, item.count);
    if (n < 1) continue;
    const from = item.location, loose = now.find(i => i.location.name === LOOSE)?.location ?? { id: "loose", name: LOOSE };
    const location = bag ? { id: bag.id, name: bag.name } : loose;
    const pile = item.pile && now.find(i => i.pile === item.pile && i.id !== id && i.location.id === location.id);
    const fits = [...item.fits.filter(b => b !== to), ...(from.name === LOOSE ? [] : [from.id])];
    if (pile) put(pile.id, { count: pile.count + n, weight: pile.weight + each * n });
    if (n < item.count) {
      put(id, { count: item.count - n, weight: item.weight - each * n });
      // The new pile has no id until the server gives it one, so nothing can be done with it yet.
      if (!pile) now.splice(at(id) + 1, 0, { ...item, id: `${id}+`, count: n, weight: each * n, location, slot: undefined, movable: undefined, fits: [], actions: [] });
    } else if (pile) now.splice(at(id), 1);
    else put(id, { location, slot: undefined, wielded: undefined, fits });
    pour(from.id, -each * n); pour(to, each * n);
  }
  return now;
}

/** Items after one is put down. A bag keeps what's in it. */
export function afterDrop(items, id) {
  const gone = items.find(i => i.id === id);
  if (!gone) return items;
  return items.filter(i => i.id !== id && i.location.id !== id).map(i => {
    const kept = i.fits.includes(id) ? { ...i, fits: i.fits.filter(b => b !== id) } : i;
    return kept.id === gone.location.id && kept.storage ? fill(kept, -gone.weight) : kept;
  });
}

/** The pack as it will be once what's been pressed is done. */
export class PackGuesses {
  constructor() { this.unanswered = new Unanswered(); this.base = undefined; }
  /** `about`: `move` {picks, to}, `drop` an id, or only `busy`, an id whose outcome waits for the server. */
  add(about, now) { return this.unanswered.add(about, now); }
  forget(guess) { this.unanswered.list = this.unanswered.list.filter(g => g !== guess); }
  clear() { this.unanswered.clear(); }
  update(base, did) { this.base = base; this.unanswered.heard(did); }
  busy(id) { return this.unanswered.list.some(g => g.busy === id); }
  get view() {
    const p = this.base, guesses = this.unanswered.list.filter(g => g.move || g.drop);
    if (!p || !guesses.length) return p;
    let items = p.items;
    for (const g of guesses) items = g.move ? afterMove(items, g.move.picks, g.move.to) : afterDrop(items, g.drop);
    const weighs = list => list.reduce((n, i) => n + i.weight, 0);
    return { ...p, items, weight: oneDecimal(p.weight - weighs(p.items) + weighs(items)),
      kinds: p.kinds.map(k => ({ ...k, count: items.filter(i => i.kind === k.id).length })).filter(k => k.count) };
  }
}
