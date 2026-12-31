// The picture in the fishing panel: rod, line, float, water and whatever is on the hook.
// It only follows what it's shown. Everything eases toward where it should be, so nothing jumps.

import { bodyAt, hourOf } from "./sky.js";

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
/** The same scatter every time, for trees and rain. */
const scatter = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Sky top, sky at the horizon, far bank, near water, deep water, by hour. */
const HOURS = [
  [0, [10, 15, 28], [22, 33, 52], [9, 14, 20], [24, 40, 56], [7, 13, 22]],
  [5, [20, 28, 50], [70, 66, 86], [14, 20, 26], [42, 56, 76], [11, 19, 30]],
  [6.5, [84, 104, 142], [236, 170, 128], [38, 46, 50], [134, 128, 136], [26, 46, 60]],
  [9, [104, 152, 190], [198, 216, 214], [58, 80, 66], [112, 152, 160], [28, 66, 80]],
  [16, [98, 146, 184], [204, 214, 204], [56, 78, 60], [108, 148, 152], [26, 62, 74]],
  [18.5, [82, 84, 128], [240, 158, 98], [40, 42, 48], [146, 118, 112], [30, 42, 58]],
  [20, [26, 32, 58], [104, 74, 88], [18, 22, 30], [58, 56, 74], [13, 20, 32]],
  [21.5, [10, 15, 28], [22, 33, 52], [9, 14, 20], [24, 40, 56], [7, 13, 22]],
  [24, [10, 15, 28], [22, 33, 52], [9, 14, 20], [24, 40, 56], [7, 13, 22]],
];
export function paletteAt(hour, dull = 0) {
  const i = Math.max(1, HOURS.findIndex(h => h[0] > hour)), a = HOURS[i - 1], b = HOURS[i], t = (hour - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((c, k) => {
    const x = blend(c, b[k + 1], t), grey = (x[0] + x[1] + x[2]) / 3 * .92;
    return blend(x, [grey, grey + 2, grey + 5], dull);
  });
}
const DULL = { cloudy: .5, overcast: .6, drizzle: .6, rain: .7, storm: .8, snow: .6, fog: .8 };

export function mountFishingScene(canvas) {
  const g = canvas.getContext?.("2d");
  if (!g) return { show() {}, sky() {}, pause() {} };
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let v = {}, sky, skyAt = 0, frame = 0, last = 0, W = 0, H = 0, t = 0;
  let rings = [], drops = [], castAt = -1, stageAt = 0, nextDart = 0;
  /** What's on screen now: x and depth of the float or fish (0 near, 1 far), how taut, how far out of the water. */
  const at = { x: .3, far: .5, taut: .2, dip: 0, fish: 0, air: 0, out: 0, side: 1 };
  new ResizeObserver(() => { size(); draw(0); }).observe(canvas);

  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const horizon = () => H * .36;
  const place = (x, far) => [W * x, mix(H * .8, horizon() + H * .12, far)];
  const splash = (x, y, n, power = 1) => {
    rings.push({ x, y, at: t, r: 16 * power });
    for (let i = 0; i < n && !still.matches; i++) drops.push({ x, y, vx: (Math.random() - .5) * 90 * power, vy: -(40 + Math.random() * 90) * power, at: t });
  };

  function step(dt) {
    t += dt;
    const ease = (now, to, rate) => still.matches ? to : now + (to - now) * (1 - Math.exp(-rate * dt));
    const s = v.stage, deep = v.cast === "deep", home = { x: deep ? .8 : .56, far: deep ? .72 : .3 };
    const line = ["casting", "waiting", "bite", "hooked", "reeling"].includes(s);
    if (s === "casting") {
      const k = still.matches ? 1 : clamp((t - castAt) / .6);
      at.out = 1; at.x = mix(.2, home.x, k); at.far = mix(.2, home.far, k); at.air = Math.sin(Math.PI * k) * .55 * (k < 1 ? 1 : 0); at.taut = .15; at.dip = 0; at.fish = 0;
      if (k >= 1 && !at.down) { at.down = true; splash(...place(at.x, at.far), 5, .6); }
      return;
    }
    at.air = ease(at.air, 0, 12);
    at.out = ease(at.out, line ? 1 : 0, line ? 12 : 5);
    at.fish = ease(at.fish, s === "hooked" ? 1 : s === "bite" ? .6 : 0, 5);
    if (s === "hooked") {
      const p = clamp(v.progress / 100), run = v.pull === "running" ? 1 : v.pull === "turning" ? .55 : .2;
      const sway = Math.sin(t * (1.3 + run * 1.5)) * .07 * run + Math.sin(t * .7) * .02;
      const to = mix(home.x, .27, p) + sway + (v.pull === "running" ? .05 : 0);
      at.side = ease(at.side, to < at.x - .002 ? -1 : 1, 6);
      at.x = ease(at.x, to, 3.2); at.far = ease(at.far, mix(home.far, .08, p) + Math.cos(t * 1.1) * .05 * run, 3);
      at.taut = ease(at.taut, clamp(v.tension / 100), 7); at.dip = ease(at.dip, 1, 8);
      if (t > nextDart) { nextDart = t + mix(1.5, .35, run); splash(...place(at.x, at.far), Math.round(run * 5), .4 + run * .5); }
    } else {
      at.x = ease(at.x, s === "reeling" ? .2 : line ? home.x : at.x, s === "reeling" ? 6 : 3); at.far = ease(at.far, s === "reeling" ? .05 : line ? home.far : at.far, 4);
      at.taut = ease(at.taut, s === "bite" ? .55 : .15, 8);
      at.dip = ease(at.dip, s === "bite" ? .7 + Math.sin(t * 9) * .3 : 0, 10);
      if (s === "bite" && t > nextDart) { nextDart = t + .6; splash(...place(at.x, at.far), 3, .6); }
    }
    rings = rings.filter(r => t - r.at < 1.6);
    drops = drops.filter(d => t - d.at < .7 && d.y < H + 9);
    for (const d of drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 320 * dt; }
  }

  function fishShape(x, y, len, side, wag, fill) {
    g.save(); g.translate(x, y); g.scale(side < 0 ? -1 : 1, 1); g.fillStyle = fill; g.beginPath();
    g.moveTo(len * .5, 0); g.quadraticCurveTo(len * .15, -len * .24, -len * .32, -len * .03);
    g.lineTo(-len * .55, -len * .17 + wag); g.lineTo(-len * .47, wag * .6); g.lineTo(-len * .55, len * .17 + wag); g.lineTo(-len * .32, len * .03);
    g.quadraticCurveTo(len * .15, len * .24, len * .5, 0); g.fill(); g.restore();
  }

  function draw(dt) {
    if (!W) size();
    if (!W) return;
    if (dt) step(dt);
    const now = sky ? sky.at + (Date.now() - skyAt) * (sky.scale ?? 1) : 12 * 3_600_000, hour = hourOf(now);
    const kind = sky?.kind ?? "clear", [top, low, land, near, deep] = paletteAt(hour, DULL[kind] ?? 0), y0 = horizon(), night = hour < 5.5 || hour >= 20;
    let f = g.createLinearGradient(0, 0, 0, y0); f.addColorStop(0, rgb(top)); f.addColorStop(1, rgb(low));
    g.fillStyle = f; g.fillRect(0, 0, W, y0 + 1);
    const body = bodyAt(now), bx = W * (.35 + (body.x - 5) / 26 * .6), by = y0 * (body.y - 7) / 17, clear = ["clear", "heatwave"].includes(kind);
    if (clear) {
      g.fillStyle = body.sun ? "rgba(255,236,190,.95)" : "rgba(226,232,240,.9)"; g.beginPath(); g.arc(bx, by, body.sun ? 6 : 4.5, 0, 7); g.fill();
      if (night) for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(230,236,245,${.25 + scatter(i, 3) * .5})`; g.fillRect(scatter(i) * W, scatter(i, 2) * y0 * .85, 1, 1); }
    }
    // Water, then the far bank standing on it.
    f = g.createLinearGradient(0, y0, 0, H); f.addColorStop(0, rgb(near)); f.addColorStop(.35, rgb(blend(near, deep, .6))); f.addColorStop(1, rgb(deep));
    g.fillStyle = f; g.fillRect(0, y0, W, H - y0);
    if (clear) for (let i = 0; i < 7; i++) {
      const y = y0 + 3 + i * (H - y0) / 9, w = 5 + i * 2 + Math.sin(t * 1.6 + i * 2) * 3;
      g.fillStyle = body.sun ? "rgba(255,232,186,.32)" : "rgba(214,224,238,.2)"; g.fillRect(bx - w + Math.sin(t + i) * 3, y, w * 2, 1.2);
    }
    if (["surf", "rocky"].includes(v.habitat)) {
      if (v.habitat === "rocky") for (const [x, w, h] of [[.62, 26, 11], [.7, 15, 6], [.93, 34, 15]]) { g.fillStyle = rgb(land); g.beginPath(); g.moveTo(W * x - w, y0 + 1); g.lineTo(W * x - w * .4, y0 - h); g.lineTo(W * x + w * .3, y0 - h * .8); g.lineTo(W * x + w, y0 + 1); g.fill(); }
    } else for (const [back, tall] of [[.45, 1], [0, .62]]) {
      g.fillStyle = rgb(blend(land, low, back)); g.beginPath(); g.moveTo(0, y0 + 1);
      for (let x = 0, i = 0; x <= W + 8; x += 7, i++) {
        const hill = (.55 + .35 * Math.sin(x / 90 + back * 9)) * y0 * .5 * tall, tree = scatter(i, back + 5) * 6 * (back ? .5 : 1);
        g.lineTo(x, y0 - hill - tree - 3); g.lineTo(x + 3.5, y0 - hill + 1);
      }
      g.lineTo(W, y0 + 1); g.fill();
      if (!back) { g.fillStyle = rgb(land, .28); g.fillRect(0, y0, W, 5); }
    }
    // Ripples: a drift on moving water, a swell on the coast, a slow shimmer on still water.
    const flow = { river: 16, stream: 24, estuary: 9, surf: -7, rocky: -9 }[v.habitat] ?? 3, swell = ["surf", "rocky"].includes(v.habitat) ? 2.4 : 1;
    g.lineWidth = 1;
    for (let r = 0; r < 9; r++) {
      const k = (r + .6) / 9, y = y0 + (H - y0) * k * k * .95 + 3, gap = mix(38, 120, k), len = mix(9, 40, k), n = Math.ceil(W / gap) + 2, off = t * flow * (.4 + k) + scatter(r) * gap;
      g.strokeStyle = rgb(blend(low, [255, 255, 255], .25), mix(.3, .12, k)); g.beginPath();
      for (let i = -1; i < n; i++) {
        const x = ((i * gap + off + scatter(i + r * 31, 7) * gap * .5) % (n * gap) + n * gap) % (n * gap) - gap, dy = Math.sin(t * 1.2 + x * .03 + r) * swell;
        g.moveTo(x, y + dy); g.quadraticCurveTo(x + len / 2, y + dy - 1.6 * swell, x + len, y + dy);
      }
      g.stroke();
    }
    for (const r of rings) {
      const k = (t - r.at) / 1.6; g.strokeStyle = `rgba(236,244,244,${.55 * (1 - k)})`; g.beginPath(); g.ellipse(r.x, r.y, 3 + r.r * k * 1.6, 1.2 + r.r * k * .5, 0, 0, 7); g.stroke();
    }

    const [fx, fy] = place(at.x, at.far), size0 = mix(1, .62, at.far), dipY = fy - at.air * H * .6;
    if (at.fish > .02) fishShape(fx + 9 * at.side, fy + 6 * size0, 34 * size0, at.side, Math.sin(t * 13) * 2.4, rgb(blend(deep, [0, 0, 0], .45), .62 * at.fish));

    // The near bank and the rod.
    g.fillStyle = rgb(blend(land, [0, 0, 0], .45)); g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * .74); g.quadraticCurveTo(W * .07, H * .72, W * .12, H * .84); g.quadraticCurveTo(W * .16, H * .93, W * .2, H); g.fill();
    const flick = v.stage === "casting" ? -Math.sin(clamp((t - castAt) / .35) * Math.PI) * .5 : v.stage === "bite" ? Math.sin(t * 11) * .05 : 0;
    const bend = clamp(at.taut * at.out + flick, -.5, 1), shake = v.stage === "hooked" && at.taut > .78 ? Math.sin(t * 46) * 1.1 : 0;
    const hx = W * .05, hy = H * .82, reach = Math.min(W * .17, H * 1.25), tx = hx + reach * (1 + bend * .14), ty = H * .13 + bend * H * .24 + shake;
    g.strokeStyle = night ? "#8f7a58" : "#5b4127"; g.lineCap = "round";
    const cx = hx + reach * .42, cy = H * .2 - bend * H * .06;
    for (const [w, k] of [[3, .35], [2, .7], [1.2, 1]]) {
      g.lineWidth = w; g.beginPath(); g.moveTo(hx, hy);
      for (let i = 1; i <= 10; i++) { const u = i / 10 * k, q = 1 - u; g.lineTo(q * q * hx + 2 * q * u * cx + u * u * tx, q * q * hy + 2 * q * u * cy + u * u * ty); }
      g.stroke();
    }
    const strained = v.stage === "hooked" && (v.tension >= 80 || v.tension <= 15);
    g.lineWidth = strained ? 1.3 : .9; g.strokeStyle = strained ? "rgba(255,128,96,.95)" : night ? "rgba(214,222,232,.6)" : "rgba(250,250,244,.8)";
    if (at.out > .03) {
      const ex = mix(tx, fx, at.out), ey = mix(ty + H * .2, dipY, at.out), sag = (1 - at.taut) ** 1.7 * H * .34 * (1 - at.air);
      g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(mix(tx, ex, .55), Math.min(H - 2, mix(ty, ey, .55) + sag), ex, ey); g.stroke();
      const bob = v.stage === "hooked" ? 0 : Math.sin(t * 2.1) * 1.2, under = at.dip * 9 * size0;
      if (v.stage !== "hooked" || at.fish < .5) {
        g.save(); g.beginPath(); g.rect(0, 0, W, fy + 2 + (at.air > .02 ? H : 0)); g.clip(); g.translate(ex, ey + bob + under); g.rotate(.14 + Math.sin(t * 1.4) * .06);
        g.fillStyle = "#f3eee0"; g.beginPath(); g.ellipse(0, 0, 3.4 * size0, 5.4 * size0, 0, 0, 7); g.fill();
        g.fillStyle = "#d8482f"; g.beginPath(); g.ellipse(0, 0, 3.4 * size0, 5.4 * size0, 0, Math.PI, 0); g.fill(); g.fillRect(-.6, -9 * size0, 1.2, 5 * size0); g.restore();
      }
    } else { g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.sin(t * 1.7) * 2, ty + H * .2); g.stroke(); }
    if (["landed", "keeping", "releasing"].includes(v.stage)) {
      // Hanging from the line at the end of the rod, as long as it measured.
      const up = still.matches ? 1 : clamp((t - stageAt) / .45), away = v.stage === "landed" ? 0 : still.matches ? 1 : clamp((t - stageAt) / .5);
      const len = mix(H * .36, H * .66, clamp(((v.caught?.lengthCm ?? 30) - 12) / 50)), swing = Math.sin(t * 2.6) * .1 * (1 - away), alpha = 1 - away;
      const gy = mix(H * .8, ty + 12, up) + (v.stage === "releasing" ? away * H * .6 : 0), gx = tx + (v.stage === "keeping" ? -away * W * .1 : 0);
      g.save(); g.globalAlpha = alpha; g.beginPath(); g.moveTo(tx, ty); g.lineTo(gx, gy); g.stroke();
      g.translate(gx, gy); g.rotate(-Math.PI / 2 + swing);
      const skin = g.createLinearGradient(0, -len * .16, 0, len * .16); skin.addColorStop(0, "#5f7d6c"); skin.addColorStop(.5, "#c3cdbf"); skin.addColorStop(1, "#eef0e4");
      fishShape(-len * .5, 0, len, 1, Math.sin(t * 9) * 1.6, skin);
      g.fillStyle = "#17201c"; g.beginPath(); g.arc(-len * .14, -len * .035, 1.6, 0, 7); g.fill(); g.restore();
    }
    g.fillStyle = "rgba(236,246,248,.8)"; for (const d of drops) g.fillRect(d.x, d.y, 1.6, 1.6);

    // The weather in front of it all.
    if (["drizzle", "rain", "storm"].includes(kind)) {
      g.strokeStyle = "rgba(200,214,226,.3)"; g.lineWidth = 1; g.beginPath();
      const n = Math.round(W / (kind === "drizzle" ? 22 : 11));
      for (let i = 0; i < n; i++) { const y = (scatter(i, 4) * H + t * 230 * (.8 + scatter(i, 5) * .5)) % (H + 12) - 12, x = scatter(i) * W; g.moveTo(x, y); g.lineTo(x - 2, y + 8); }
      g.stroke();
    } else if (kind === "snow") {
      g.fillStyle = "rgba(240,244,250,.75)";
      for (let i = 0; i < W / 14; i++) { const y = (scatter(i, 4) * H + t * 22 * (.7 + scatter(i, 5))) % H, x = scatter(i) * W + Math.sin(t + i) * 5; g.fillRect(x, y, 1.8, 1.8); }
    } else if (kind === "fog") {
      f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, rgb(low, .75)); f.addColorStop(.45, rgb(low, .6)); f.addColorStop(1, rgb(low, .05)); g.fillStyle = f; g.fillRect(0, 0, W, H);
    }
  }

  function loop(ts) {
    const dt = last ? Math.min(.05, (ts - last) / 1000) : .016; last = ts;
    draw(dt);
    frame = requestAnimationFrame(loop);
  }
  return {
    sky(s) { if (s) { sky = s; skyAt = Date.now(); } },
    show(next) {
      const changed = next.stage !== v.stage, before = v; v = next;
      if (changed) {
        stageAt = t;
        if (v.stage === "casting") { castAt = t; at.down = false; }
        if (v.stage === "hooked") nextDart = t;
        // Straight in from a reload or another place: already out there.
        if (before.stage === undefined && ["waiting", "bite", "hooked"].includes(v.stage)) { at.x = v.cast === "deep" ? .8 : .56; at.far = v.cast === "deep" ? .72 : .3; at.out = 1; }
        if (v.stage === "landed" || v.lost || v.stage === "releasing") splash(...place(at.x, at.far), 12, 1.1);
      }
      if (still.matches) { cancelAnimationFrame(frame); frame = 0; if (changed || v.tension !== before.tension || v.progress !== before.progress) draw(1); else if (!W) draw(0); }
      else if (!frame) { last = 0; frame = requestAnimationFrame(loop); }
    },
    pause() { cancelAnimationFrame(frame); frame = 0; last = 0; v = {}; },
  };
}
