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
    input: {}, $: node, window: { addEventListener: (k, f) => windowEvents[k] = f },
    document: { hidden: false, addEventListener: (k, f) => documentEvents[k] = f },
    location: { protocol: "https:", host: "game.test", reload: vi.fn() }, sessionStorage: { setItem: vi.fn() },
    fetch: vi.fn(async () => ({ ok: true, json: async () => ({ ok: true }) })),
    print: vi.fn(), settle: vi.fn(), renderActionButtons: vi.fn(), disableOldWays: vi.fn(), heard: vi.fn(), standing: vi.fn(), tell: vi.fn(),
    journalPanel: { lost: vi.fn() }, mapPanel: undefined, inventoryPanel: undefined, shopPanel: undefined, lootPicker: undefined,
    radioControls: undefined, fishingControls: undefined, actionControls: undefined, friendsPanel: undefined,
  };
  env.online = () => env.ws?.readyState === 1;
  const api = runInNewContext(`${controller}\n({ connect, wake, ping, scheduleReconnect });`, env);
  api.connect(); sockets[0].open();
  return { ...api, env, sockets, node, first: sockets[0], focus: () => documentEvents.visibilitychange() };
}

describe("browser connection recovery", () => {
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
    const stalled = h.sockets[1]; vi.advanceTimersByTime(13000);
    expect(stalled.close).toHaveBeenCalled(); expect(h.sockets).toHaveLength(3);
    h.sockets[2].open(); stalled.drop(); vi.advanceTimersByTime(1000);
    expect(h.sockets).toHaveLength(3);
    expect(h.node("conn").lastElementChild.textContent).toBe("Online");
  });
});
