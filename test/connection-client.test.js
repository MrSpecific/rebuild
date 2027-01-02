import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";

// Run the actual page connection controller with browser events and controllable timers.
const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const controller = page.slice(page.indexOf("  // ---------- Connection state ----------"), page.indexOf("  /** A line of the game's text. */"));
afterEach(() => { vi.useRealTimers(); });
function setup() {
  vi.useFakeTimers(); vi.setSystemTime(100000);
  const sockets = [], nodes = new Map(), windowEvents = {}, documentEvents = {};
  const node = id => {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, { classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c), toggle: (c, on) => on ? classes.add(c) : classes.delete(c) },
        lastElementChild: {}, lastChild: {}, events: {}, addEventListener(k, f) { this.events[k] = f; } });
    }
    return nodes.get(id);
  };
  class Socket {
    static OPEN = 1; static CONNECTING = 0; static CLOSING = 2; static CLOSED = 3;
    readyState = 0; sent = []; close = vi.fn(() => { this.readyState = 2; });
    constructor(url) { this.url = url; sockets.push(this); }
    open() { this.readyState = 1; this.onopen?.(); }
    message(m) { this.onmessage?.({ data: typeof m === "string" ? m : JSON.stringify(m) }); }
    drop(code = 1006) { this.readyState = 3; this.onclose?.({ code }); }
    send(data) { if (this.failSend) throw new Error("Network unavailable"); this.sent.push(data); }
  }
  const env = { WebSocket: Socket, Date, Math, setTimeout, clearTimeout, setInterval, clearInterval,
    ws: undefined, retry: 0, closing: false, moving: false, blip: false, held: [], sentAt: 100000, HOLD_MS: 8000,
    waitingFor: 0, pending: null, coolWhy: "", coolUntil: 0,
    navigator: { onLine: true }, input: {}, adminReady: false, lastEcho: "", $: node, window: { addEventListener: (k, f) => windowEvents[k] = f },
    document: { hidden: false, addEventListener: (k, f) => documentEvents[k] = f },
    location: { protocol: "https:", host: "game.test", reload: vi.fn() }, sessionStorage: { setItem: vi.fn() },
    fetch: vi.fn(async () => ({ ok: true, json: async () => ({ ok: true }) })),
    print: vi.fn(), settle: vi.fn(), renderActionButtons: vi.fn(), disableOldWays: vi.fn(), heard: vi.fn(), standing: vi.fn(), tell: vi.fn(),
    journalPanel: { lost: vi.fn() }, mapPanel: undefined, inventoryPanel: undefined, shopPanel: undefined, lootPicker: undefined,
    radioControls: undefined, fishingControls: undefined, actionControls: undefined, friendsPanel: undefined,
  };
  env.online = () => env.ws?.readyState === 1;
  const api = runInNewContext(`${controller}\n({ connect, wake, ping, scheduleReconnect, tell });`, env);
  api.connect(); sockets[0].open();
  return { ...api, env, sockets, node, first: sockets[0], focus: () => documentEvents.visibilitychange() };
}

describe("browser connection recovery", () => {
  it("says why it can't get in, waits longer each time, and passes that on once it's back", async () => {
    const h = setup(); h.first.drop();
    // Each try goes unanswered: the site is up, the place isn't letting anybody in.
    await vi.advanceTimersByTimeAsync(45000);
    expect(h.node("bannerText").textContent).toContain("the place you're in doesn't");
    const tried = h.sockets.length;
    expect(tried).toBeLessThan(6);
    expect(decodeURIComponent(h.sockets.at(-1).url)).toMatch(/trouble=\d+ s, \d failed tries: cut off, code 1006, no answer in 6s, .*no answer in 12s/);
    while (h.sockets.at(-1).readyState !== 0) await vi.advanceTimersByTimeAsync(500);
    h.sockets.at(-1).open();
    h.sockets.at(-1).drop(); await vi.advanceTimersByTimeAsync(8000);
    expect(h.sockets.at(-1).url).not.toContain("trouble=");
  });

  it("opens only one replacement when moved and close arrive in the same turn", () => {
    const h = setup(); h.first.message({ type: "moved" }); h.first.drop(4000);
    vi.advanceTimersByTime(1);
    expect(h.sockets).toHaveLength(2);
    h.sockets[1].open(); h.first.drop(4001);
    expect(h.node("conn").lastElementChild.textContent).toBe("Online");
  });

  it("retires the previous socket when a moved message precedes its close", () => {
    const h = setup(); h.first.message({ type: "moved" }); vi.advanceTimersByTime(1);
    expect(h.sockets).toHaveLength(2); expect(h.first.close).toHaveBeenCalled();
    h.sockets[1].open(); h.first.drop(4000); vi.advanceTimersByTime(1);
    expect(h.sockets).toHaveLength(2);
  });

  it("ignores queued retries and repeated connect calls while the next socket connects", () => {
    const h = setup(); h.first.drop();
    h.wake(); h.connect(); vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(2);
    h.sockets[1].open(); vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(2);
  });

  it("does not let a stale authentication probe reload a recovered session", async () => {
    const h = setup(); let answer;
    h.env.fetch.mockImplementation(() => new Promise(resolve => { answer = resolve; }));
    h.first.drop(); h.wake(); h.sockets[1].drop();
    h.wake(); h.sockets[2].open();
    answer({ ok: true, json: async () => ({ ok: false }) }); await vi.advanceTimersByTimeAsync(0);
    expect(h.env.location.reload).not.toHaveBeenCalled();
  });

  it("does not mistake a temporary API error for an expired login", async () => {
    const h = setup();
    h.env.fetch.mockResolvedValue({ ok: false, status: 503, json: async () => ({ error: "Temporarily unavailable" }) });
    h.first.drop(); h.wake(); h.sockets[1].drop(); await vi.advanceTimersByTimeAsync(0);
    expect(h.env.location.reload).not.toHaveBeenCalled();
  });

  it("recovers if a heartbeat send throws during a network change", () => {
    const h = setup(); h.first.failSend = true;
    expect(() => h.wake()).not.toThrow();
    vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(2);
  });

  it("does not allow foreground events to steal control back from another tab", () => {
    const h = setup(); h.first.drop(); h.wake(); h.sockets[1].open(); h.sockets[1].drop(4001);
    h.focus(); vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(2);
    expect(h.node("conn").lastElementChild.textContent).toBe("Elsewhere");
  });

  it("cancels a queued travel reconnect if another tab takes control", () => {
    const h = setup(); h.first.message({ type: "moved" }); h.first.drop(4001);
    vi.advanceTimersByTime(1000); h.focus();
    expect(h.sockets).toHaveLength(1);
    expect(h.node("conn").lastElementChild.textContent).toBe("Elsewhere");
  });

  it("still returns to sign-in when the current failed attempt has an expired session", async () => {
    const h = setup(); h.env.fetch.mockResolvedValue({ ok: true, json: async () => ({ ok: false }) });
    h.first.drop(); h.wake(); h.sockets[1].drop();
    await vi.advanceTimersByTimeAsync(0);
    expect(h.env.location.reload).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000); expect(h.sockets).toHaveLength(2);
  });

  it("keeps healthy idle sockets alive and replaces a silent socket exactly once", () => {
    const h = setup(); vi.advanceTimersByTime(25000);
    expect(h.first.sent).toEqual(["ping"]);
    h.first.message("pong"); vi.advanceTimersByTime(25000);
    expect(h.first.sent).toEqual(["ping", "ping"]);
    vi.advanceTimersByTime(9000);
    expect(h.sockets).toHaveLength(2); expect(h.first.close).toHaveBeenCalledWith(4005);
    h.sockets[1].open(); h.first.drop(); vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(2);
  });

  it("retries a stalled handshake and ignores its late close after recovery", () => {
    const h = setup(); h.first.drop(); h.wake();
    const stalled = h.sockets[1]; vi.advanceTimersByTime(7000);
    expect(stalled.close).toHaveBeenCalled(); expect(h.sockets).toHaveLength(3);
    h.sockets[2].open(); stalled.drop(); vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(3);
    expect(h.node("conn").lastElementChild.textContent).toBe("Online");
  });

  const lines = (sock) => sock.sent.filter((x) => x !== "ping").map((x) => JSON.parse(x).line);
  const cmd = (h, line, n) => h.tell({ type: "cmd", line, n });

  it("sends again only what has had no answer", () => {
    const h = setup(); cmd(h, "attack #a", 1); cmd(h, "drink water", 2);
    h.first.message({ type: "status", did: 1 });
    h.first.drop(); cmd(h, "say hi", 3); vi.advanceTimersByTime(1000);
    h.sockets[1].open();
    expect(lines(h.sockets[1])).toEqual(["drink water", "say hi"]);
    h.sockets[1].message({ type: "status", did: 3 });
    h.sockets[1].drop(); vi.advanceTimersByTime(1000); h.sockets[2].open();
    expect(lines(h.sockets[2])).toEqual([]);
  });

  it("carries a command on to the next place, but not a way out of the last one", () => {
    const h = setup(); cmd(h, "north", 1); cmd(h, "north", 2); cmd(h, "drink water", 3);
    h.first.message({ type: "room", lines: [], status: { type: "status", did: 1 } });
    cmd(h, "north", 4); // pressed on seeing the new place
    h.first.message({ type: "moved" }); vi.advanceTimersByTime(1);
    h.sockets[1].open();
    expect(lines(h.sockets[1])).toEqual(["drink water", "north"]);
  });

  it("says so when it's too late to send something again, unless it had been done", () => {
    const h = setup(); cmd(h, "attack #a", 1); cmd(h, "attack #b", 2);
    h.first.drop(); vi.advanceTimersByTime(20000);
    while (h.sockets.at(-1).readyState !== 0) vi.advanceTimersByTime(200);
    h.sockets.at(-1).open();
    expect(lines(h.sockets.at(-1))).toEqual([]);
    h.sockets.at(-1).message({ type: "status", did: 1 });
    const told = h.env.print.mock.calls.map((c) => c[0]).filter((t) => /go through/.test(t));
    expect(told).toHaveLength(1);
    expect(told[0]).toContain("attack #b"); expect(told[0]).not.toContain("attack #a");
  });

  it("finds a dead connection within seconds of a command, however fast they go on pressing", () => {
    const h = setup();
    for (let n = 1; n < 24; n++) { cmd(h, `say ${n}`, n); vi.advanceTimersByTime(300); }
    expect(h.sockets.length).toBe(2);
  });
});
