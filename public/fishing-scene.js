// The picture in the fishing panel: whoever is fishing, what they fish with, the water and whatever is on the hook.
// It only follows what it's shown. Everything eases or swings toward where it should be, so nothing jumps.

import { bodyAt, hourOf } from "./sky.js";
import { blend, clamp, drawBackdrop, paletteAt, rgb, scatter } from "./fishing-scenery.js";
import { drawFish, fishKind } from "./fishing-fish.js";

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Length in picture heights, the angle it's held at, how far it gives, thickness at the grip. */
const RODS = { pole: { long: .92, rest: .5, flex: .8, thick: 3 }, rod: { long: .74, rest: .56, flex: 1, thick: 2.6 }, fly: { long: .9, rest: .5, flex: 1.35, thick: 2 } };
/** How fast the surface drifts, by water. */
const FLOW = { river: 15, stream: 24, estuary: 8, surf: -5, rocky: -6, lake: 3, pond: 1.5 };
const LINE_OUT = ["casting", "waiting", "bite", "hooked", "reeling"];
const INK = [9, 10, 8], LANDING_MS = .55, LEAVING_MS = .5;

export function mountFishingScene(canvas) {
  const g = canvas.getContext?.("2d");
  if (!g) return { show() {}, sky() {}, pause() {} };
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const back = document.createElement("canvas"), bg = back.getContext("2d");
  let v = {}, sky, skyAt = 0, frame = 0, last = 0, W = 0, H = 0, dpr = 1, t = 0, drawnFor;
  let rings = [], drops = [], castAt = -9, landedFrom = -9, stageAt = 0, nextDart = 0, nextFlash = 20;
  /** A fish clear of the water for a moment, one getting away, and the one being looked at or put away. */
  let leap, flee, plate;
  /** What's on screen now: x and depth of the float or fish (0 near, 1 far), how taut, how far out of the water. */
  const at = { x: .3, far: .5, taut: .2, dip: 0, fish: 0, air: 0, out: 0, side: 1, angle: .5, lean: 0 };
  /** Things with a swing of their own: the give in the rod, and the belly of the line. */
  const bend = { at: 0, v: 0 }, belly = { x: 0, y: 0, vx: 0, vy: 0, set: false };
  new ResizeObserver(() => { size(); draw(0); }).observe(canvas);

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, devicePixelRatio || 1); W = w; H = h; drawnFor = undefined; belly.set = false;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const horizon = () => Math.round(H * .45);
  const place = (x, far) => [W * x, mix(H * .86, horizon() + H * .09, far)];
  const splash = (x, y, n, power = 1) => {
    rings.push({ x, y, at: t, r: 16 * power }); if (power > .7) rings.push({ x, y, at: t + .16, r: 11 * power });
    for (let i = 0; i < n && !still.matches; i++) drops.push({ x, y, y0: y, vx: (Math.random() - .5) * 80 * power, vy: -(45 + Math.random() * 85) * power, at: t });
  };
  const spearing = () => v.kind === "spear";
  const homeOf = ({ kind, cast }) => kind === "spear" ? { x: .47, far: .3 } : cast === "deep" ? { x: .8, far: .74 } : { x: .57, far: .34 };
  const castFor = () => v.kind === "fly" ? 1.5 : v.kind === "line" ? .8 : .95;
  const feet = () => W * (W < 500 ? .075 : .085);

  /** Where a cast has got to: 0 before, 1 once it's down. The rod goes back, then over, then the line follows. */
  function casting() {
    const k = (t - castAt) / castFor();
    if (still.matches || k >= 1 || k < 0 || !["casting", "waiting"].includes(v.stage)) return;
    return k;
  }

  function step(dt) {
    t += dt;
    const calm = still.matches, ease = (now, to, rate) => calm ? to : now + (to - now) * (1 - Math.exp(-rate * dt));
    const s = v.stage, home = homeOf(v), rod = RODS[v.kind], line = LINE_OUT.includes(s), k = casting();
    let angle = rod?.rest ?? 0, lean = 0, pulled = 0;
    if (k !== undefined && !spearing()) {
      const go = smooth((k - .5) / .5), fly = v.kind === "fly";
      // A fly line goes back and forth once in the air before it's let down.
      angle = fly ? mix(rod.rest, 2.1, smooth(k / .2)) - 1.5 * smooth((k - .2) / .12) + 1.5 * smooth((k - .36) / .1) - 1.55 * smooth((k - .5) / .1) + .3 * smooth((k - .75) / .25)
        : mix(angle, 2.2, smooth(k / .32)) - (2.2 - .28) * smooth((k - .36) / .16) + (angle - .28) * smooth((k - .7) / .3);
      lean = -.1 * smooth(k / .3) + .2 * smooth((k - .36) / .14) - .1 * smooth((k - .65) / .35);
      pulled = k < .36 ? .25 : k < .55 ? .7 : 0;
      at.out = k > .5 ? 1 : 0; at.x = home.x; at.far = home.far; at.air = 0;
      at.taut = .35; at.dip = 0; at.fish = 0; at.down = false; at.angle = angle;
    } else {
      if (!at.down && line) { at.down = true; if (!spearing()) splash(...place(home.x, home.far), 5, v.kind === "fly" ? .35 : .7); }
      at.air = ease(at.air, 0, 14); at.out = ease(at.out, line ? 1 : 0, line ? 12 : 4);
      at.fish = ease(at.fish, s === "hooked" ? 1 : s === "bite" ? .75 : 0, 5);
      if (s === "hooked") {
        const p = clamp(v.progress / 100), run = v.pull === "running" ? 1 : v.pull === "turning" ? .55 : .2;
        const sway = Math.sin(t * (1.3 + run * 1.5)) * (spearing() ? .012 : .07) * run + Math.sin(t * .7) * .015;
        const to = mix(home.x, spearing() ? home.x - .02 : .36, p) + sway + (v.pull === "running" && !spearing() ? .05 : 0);
        at.side = ease(at.side, to < at.x - .002 ? -1 : 1, 6);
        at.x = ease(at.x, to, 3.2); at.far = ease(at.far, mix(home.far, .16, p) + Math.cos(t * 1.1) * .05 * run, 3);
        at.taut = ease(at.taut, clamp(v.tension / 100), 7); at.dip = ease(at.dip, 1, 8);
        angle += .22 + Math.sin(t * 1.9) * .05; lean = -.05 - .14 * at.taut; pulled = at.taut;
        if (!leap && t > nextDart) {
          nextDart = t + mix(1.7, .45, run);
          // Now and then a running fish comes right out of the water.
          if (!calm && run === 1 && !spearing() && t - stageAt > 1 && Math.random() < .3) { leap = { at: t, for: .75, high: .3 }; splash(...place(at.x, at.far), 8, .9); }
          else splash(...place(at.x, at.far), Math.round(run * 5), .35 + run * .45);
        }
      } else {
        at.x = ease(at.x, s === "reeling" ? .3 : line ? home.x : at.x, s === "reeling" ? 5 : 3); at.far = ease(at.far, s === "reeling" ? .2 : line ? home.far : at.far, 4);
        at.taut = ease(at.taut, s === "bite" ? .5 : s === "reeling" ? .45 : .12, 8); pulled = s === "bite" ? .3 : s === "reeling" ? .25 : 0;
        at.dip = ease(at.dip, s === "bite" ? .75 + Math.sin(t * 9) * .35 : 0, 10);
        if (s === "bite" && t > nextDart) { nextDart = t + .65; splash(...place(at.x, at.far), 3, .6); }
        if (s === "landed") angle += .35;
      }
      at.angle = ease(at.angle, angle, 9);
    }
    at.lean = ease(at.lean, lean, 9);
    if (calm) { bend.at = pulled; bend.v = 0; } else { bend.v += ((pulled - bend.at) * 260 - bend.v * 13) * dt; bend.at += bend.v * dt; }
    if (leap && t - leap.at > leap.for) { leap = undefined; splash(...place(at.x, at.far), 9, 1); nextDart = t + .8; }
    if (flee && t - flee.at > .9) flee = undefined;
    if (plate?.gone && t - plate.gone > (calm ? 0 : LEAVING_MS)) { if (!plate.kept) { const [x, y] = place(.5, .3); flee = { at: t, x, y, name: plate.fish.name, len: 30 }; } plate = undefined; }
    rings = rings.filter(r => t - r.at < 1.8); drops = drops.filter(d => t - d.at < .2 || d.y < d.y0);
    for (const d of drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 340 * dt; }
  }

  /** Somebody in a hooded coat with a pack on, cut out flat. Gives back where their hands are. */
  function figure(x, y, tall, lean, reach, ink, edge, wading) {
    const X = (k) => k * tall, hip = [0, -X(.46)];
    const limb = (w, ...pts) => { g.lineWidth = X(w); g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); };
    g.save(); g.translate(x, y); g.lineCap = g.lineJoin = "round"; g.fillStyle = g.strokeStyle = ink;
    if (wading) { g.beginPath(); g.rect(-tall, -tall * 3, tall * 3, tall * 3); g.clip(); g.translate(0, X(.2)); }
    limb(.12, [X(-.02), hip[1]], [X(-.1), -X(.24)], [X(-.13), 0], [X(-.06), 0]); limb(.12, [X(.03), hip[1]], [X(.1), -X(.25)], [X(.1), 0], [X(.18), 0]);
    g.translate(...hip); g.rotate(lean);
    g.beginPath(); g.moveTo(X(-.15), X(.1)); g.quadraticCurveTo(X(-.15), -X(.2), X(-.09), -X(.36)); g.lineTo(X(.07), -X(.37)); g.quadraticCurveTo(X(.13), -X(.16), X(.14), X(.1)); g.fill();
    g.beginPath(); g.roundRect(X(-.3), -X(.36), X(.19), X(.32), X(.05)); g.fill(); g.beginPath(); g.roundRect(X(-.31), -X(.44), X(.21), X(.085), X(.04)); g.fill(); // pack and bedroll
    g.beginPath(); g.arc(X(.015), -X(.45), X(.087), 0, 7); g.fill(); g.beginPath(); g.moveTo(X(-.1), -X(.36)); g.quadraticCurveTo(X(-.13), -X(.55), X(.02), -X(.56)); g.lineTo(X(.02), -X(.36)); g.fill();
    // A little of the sky along their back, and one strap the colour of the lamps in town.
    g.strokeStyle = edge; g.lineWidth = Math.max(.7, X(.016)); g.beginPath(); g.moveTo(X(-.1), -X(.45)); g.quadraticCurveTo(X(-.1), -X(.55), X(.02), -X(.555)); g.moveTo(X(-.3), -X(.1)); g.lineTo(X(-.3), -X(.33)); g.stroke();
    g.fillStyle = "#b5813a"; g.fillRect(X(-.27), -X(.25), X(.12), Math.max(1, X(.025)));
    g.strokeStyle = ink;
    const hand = [X(.07 + .24 * Math.cos(reach)), -X(.28 + .24 * Math.sin(reach))], elbow = [X(.14), -X(.17) + Math.min(0, hand[1] + X(.28)) * .4];
    limb(.085, [X(.03), -X(.31)], elbow, hand); limb(.075, [X(-.02), -X(.29)], [X(.06), -X(.14)], [hand[0] - X(.07), hand[1] + X(.05)]);
    g.restore();
    const c = Math.cos(lean), s = Math.sin(lean);
    return [x + hand[0] * c - hand[1] * s, y + (wading ? X(.2) : 0) + hip[1] + hand[0] * s + hand[1] * c];
  }

  function ground(colours, habitat) {
    const ink = rgb(blend(colours[4], INK, .35)), y = H * .84, x = feet(), edge = x + H * .28;
    g.fillStyle = ink; g.beginPath();
    if (["river", "lake", "estuary"].includes(habitat ?? "river")) {
      // What's left of a landing stage.
      g.rect(0, y, edge, H * .035); g.fill();
      for (let i = 0; i < 4; i++) { const px = edge - H * (.06 + i * .24); if (px > -4) { g.fillRect(px, y - (i === 0 ? H * .1 : 0), H * .035, H); } }
      for (let px = edge - H * .02, i = 0; px > 0; px -= H * .075, i++) { g.fillStyle = rgb(blend(colours[4], colours[1], .22)); if (scatter(i, 61) > .2) g.fillRect(px - H * .06, y, H * .055, Math.max(1, H * .012)); }
      return;
    }
    if (habitat === "rocky") { g.moveTo(0, H); g.lineTo(0, y - H * .02); g.lineTo(x * .6, y - H * .02); g.lineTo(x + H * .12, y); g.lineTo(x + H * .2, y + H * .05); g.lineTo(edge + H * .06, y + H * .06); g.lineTo(edge + H * .18, H); }
    else { g.moveTo(0, H); g.lineTo(0, y - H * .03); g.quadraticCurveTo(x, y - H * .03, edge, y + H * .04); g.quadraticCurveTo(edge + H * .25, y + H * .1, edge + H * (habitat === "surf" ? 1.3 : .5), H); }
    g.fill();
  }
  function reeds(x, n, tall, ink, seed) {
    g.strokeStyle = g.fillStyle = ink; g.lineWidth = 1.3;
    for (let i = 0; i < n; i++) {
      const bx = x + (scatter(i, seed) - .5) * n * H * .035, h = tall * (.5 + scatter(i, seed + 1) * .5), sway = (still.matches ? 0 : Math.sin(t * 1.1 + i * .7) * 2.2) + (scatter(i, seed + 2) - .5) * h * .4;
      g.beginPath(); g.moveTo(bx, H + 2); g.quadraticCurveTo(bx, H - h * .6, bx + sway, H - h); g.stroke();
      if (scatter(i, seed + 3) > .55) { g.beginPath(); g.ellipse(bx + sway * .93, H - h * .93, 1.7, H * .04, sway * .02, 0, 7); g.fill(); }
    }
  }

  function water(colours, body, clear, habitat, kind) {
    const [, low, , , , wet, sun] = colours, y0 = horizon(), deep = H - y0, flow = FLOW[habitat] ?? 8, rough = kind === "storm" ? 2.2 : ["surf", "rocky"].includes(habitat) ? 1.6 : habitat === "pond" ? .5 : 1, T = still.matches ? 0 : t;
    // The far bank upside down, a strip at a time, each slid along a little.
    for (let y = y0; y < H; y += 2) {
      const d = (y - y0) / deep, from = Math.max(0, y0 * (1 - d * 1.06) - 2), slide = (Math.sin(y * .55 + T * 1.5) + Math.sin(y * .23 - T * .9) * .7) * (.3 + d * 3.2) * rough;
      g.drawImage(back, 0, from * dpr, back.width, Math.max(1, 1.5 * dpr), slide - 9, y, W + 18, 2.2);
    }
    for (let i = 0; i < 6; i++) { const a = y0 + deep * (i / 6) ** 1.25, b = y0 + deep * ((i + 1) / 6) ** 1.25; g.fillStyle = rgb(blend(wet, [wet[0] * .5, wet[1] * .56, wet[2] * .56], i / 5), .42 + i * .09); g.fillRect(0, a, W, b - a + .5); }
    g.fillStyle = rgb(low, .35); g.fillRect(0, y0, W, 1);
    // The surface: short flat dashes that come and go, longer and further apart toward us.
    const light = blend(low, sun, .3);
    for (let r = 0; r < 11; r++) {
      const k = (r + .5) / 11, y = y0 + 2 + deep * k ** 1.5, gap = mix(26, 120, k), n = Math.ceil(W / gap) + 2, span = n * gap, off = T * flow * (.3 + k) + scatter(r, 71) * gap;
      for (let i = 0; i < n; i++) {
        const show = Math.sin(T * (.5 + scatter(i + r * 31, 72) * .7) + scatter(i + r * 31, 73) * 7); if (show < -.25) continue;
        const x = (((i + scatter(i + r * 31, 74) * .7) * gap + off) % span + span) % span - gap, w = mix(5, 30, k) * (.4 + scatter(i + r * 31, 75)) * (.5 + show * .5), dark = scatter(i + r * 31, 76) > .55;
        g.fillStyle = dark ? rgb(INK, mix(.14, .24, k)) : rgb(light, mix(.34, .16, k)); g.fillRect(x - w / 2, y + Math.sin(T * 1.1 + x * .02 + r) * rough * k * 1.5, w, mix(.9, 1.6, k));
      }
    }
    if (clear) for (let i = 0; i < 9; i++) { // the sun's road, or the moon's
      const k = (i + .3) / 9, w = H * mix(.1, .05, k) * (.6 + .5 * Math.sin(T * 1.7 + i * 2.1)) + 3; g.fillStyle = rgb(sun, body.sun ? .6 - k * .4 : .34 - k * .22); g.fillRect(body.x * W - w + Math.sin(T * .9 + i * 1.7) * (1 + k * 5), y0 + 1 + deep * k * .8, w * 2, mix(1, 2, k));
    }
    // Breakers, rolling in and flattening out.
    if (habitat === "surf" || habitat === "rocky") for (let i = 0; i < 3; i++) {
      const k = ((T * .055 + i / 3) % 1), y = y0 + 3 + deep * k ** 1.7 * .95, a = Math.sin(Math.PI * k) * .62, from = W * (.28 + scatter(i, 81) * .2); g.fillStyle = rgb(blend(light, [236, 232, 214], .55), a); g.beginPath(); g.moveTo(from, y);
      for (let x = from; x <= W + 12; x += 12) g.lineTo(x, y - mix(.8, 4.5, k) * (.35 + .65 * Math.abs(Math.sin(x * .021 + i * 2 + T * .3))) * Math.min(1, (x - from) / 50));
      g.lineTo(W + 12, y + 1); g.lineTo(from, y + 1); g.fill();
    }
  }

  function ring(r) {
    const k = (t - r.at) / 1.8; if (k < 0) return;
    g.strokeStyle = `rgba(232,230,212,${.6 * (1 - k)})`; g.lineWidth = 1.2 * (1 - k) + .5; g.beginPath(); g.ellipse(r.x, r.y, 3 + r.r * k * 1.9, 1 + r.r * k * .5, 0, 0, 7); g.stroke();
  }

  function float(x, y, scale) {
    g.save(); g.translate(x, y); g.scale(scale, scale); g.rotate(.12 + Math.sin(t * 1.4) * .07 + at.dip * .2);
    if (v.kind === "fly") { g.strokeStyle = "#d9c9a0"; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-4, .5); g.lineTo(3, 0); g.moveTo(0, 0); g.lineTo(-3.5, -5); g.moveTo(.5, 0); g.lineTo(2.5, -5.5); g.stroke(); g.fillStyle = "#b5813a"; g.fillRect(-3, -.8, 5, 1.8); }
    else { g.fillStyle = "#16160f"; g.fillRect(-.6, -10.5, 1.2, 6); g.fillStyle = "#e9dfc2"; g.beginPath(); g.ellipse(0, 0, 3.8, 5.4, 0, 0, 7); g.fill(); g.fillStyle = "#d9654b"; g.beginPath(); g.ellipse(0, 0, 3.8, 5.4, 0, Math.PI, 0); g.fill(); g.fillStyle = "#e0a84a"; g.fillRect(-1, -11.5, 2, 3); }
    g.restore();
  }

  function rodAndLine(ink, edge, colours, fx, fy, size0, dt) {
    const rod = RODS[v.kind], k = casting(), tall = H * .47, [hx, hy] = figure(feet(), H * .84, tall, at.lean, rod ? .05 + clamp(at.angle - .5, 0, 1.7) * .75 : k === undefined ? .1 : clamp(at.angle + 2.2 * smooth(k / .32) * (1 - smooth((k - .36) / .16)), 0, 2.3), ink, edge);
    const night = colours[1][0] < 60, wood = night ? "#8c7c5c" : "#2a2117";
    let tx = hx, ty = hy;
    if (rod) {
      const shake = v.stage === "hooked" && at.taut > .78 && !still.matches ? Math.sin(t * 46) * .012 : 0, a = at.angle + shake, give = clamp(bend.at, -.5, 1.15) * rod.flex, L = rod.long * H * (W < 500 ? .86 : 1);
      const mx = hx + Math.cos(a) * L * .55, my = hy - Math.sin(a) * L * .55, b = a - give * 1.15; tx = mx + Math.cos(b) * L * .47; ty = my - Math.sin(b) * L * .47;
      const bx = hx - Math.cos(a) * L * .13, by = hy + Math.sin(a) * L * .13, n = 14; let px = bx, py = by;
      g.strokeStyle = wood; g.lineCap = "round";
      for (let i = 1; i <= n; i++) { const u = i / n, q = 1 - u, x = q * q * bx + 2 * q * u * mx + u * u * tx, y = q * q * by + 2 * q * u * my + u * u * ty; g.lineWidth = mix(rod.thick, .8, u); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y; }
      if (v.kind !== "pole") { const turn = v.stage === "reeling" || v.stage === "hooked" && v.pull === "tiring" ? t * 9 : 0, rx = hx + Math.cos(a) * 5 + 1.5, ry = hy - Math.sin(a) * 5 + 4; g.fillStyle = wood; g.beginPath(); g.arc(rx, ry, 3.2, 0, 7); g.fill(); g.fillStyle = night ? "#d8d2b8" : "#b5a67e"; g.beginPath(); g.arc(rx + Math.cos(turn) * 1.5, ry + Math.sin(turn) * 1.5, 1, 0, 7); g.fill(); }
    }
    const strained = v.stage === "hooked" && (v.tension >= 80 || v.tension <= 15), hi = [244, 240, 220];
    // Thrown, it leaves from the tip.
    const go = k === undefined ? 1 : clamp((k - .5) / .5), from = k === undefined ? undefined : [tx, Math.max(ty, H * .04)];
    const ex = from ? mix(from[0], fx, go) : mix(tx + 3, fx, at.out), ey = from ? mix(from[1], fy, go * go) - Math.sin(Math.PI * go) * H * .1 : mix(ty + H * .2, fy, at.out), slack = (1 - at.taut) ** 1.7 * (1 - at.air);
    // The belly of the line has weight: it lags behind and swings back.
    const wantX = mix(tx, ex, .5) - (k === undefined ? 0 : W * .03), wantY = Math.min(H - 4, mix(ty, ey, .5) + slack * H * .36 * at.out);
    if (!belly.set || still.matches || !dt) { if (!belly.set || still.matches) Object.assign(belly, { x: wantX, y: wantY, vx: 0, vy: 0, set: true }); }
    else { const pull = mix(90, 420, at.taut); belly.vx += ((wantX - belly.x) * pull - belly.vx * 15) * dt; belly.vy += ((wantY - belly.y) * pull - belly.vy * 15) * dt; belly.x += belly.vx * dt; belly.y += belly.vy * dt; }
    g.lineCap = "round"; g.lineWidth = strained ? 1.4 : v.kind === "fly" ? 1.25 : .9; g.strokeStyle = strained ? "#e8745a" : v.kind === "fly" ? "rgba(224,190,120,.9)" : rgb(hi, night ? .55 : .8);
    g.beginPath(); g.moveTo(tx, ty);
    if (v.kind === "fly" && k !== undefined && k > .12 && k < .62) { // the loop in the air
      const fwd = k > .2 && k < .36 || k > .5 ? 1 : -1, open = k < .2 ? (k - .12) / .08 : k < .36 ? (k - .2) / .16 : k < .5 ? (k - .36) / .14 : (k - .5) / .12, far = tx + fwd * (W * .06 + Math.min(W * .22, H * 1.5) * smooth(open)), y = H * .2 + H * .06 * open; g.bezierCurveTo(mix(tx, far, .4), y - H * .2, far + fwd * H * .1, y - H * .17, far + fwd * H * .09, y - H * .02); g.quadraticCurveTo(far + fwd * H * .07, y + H * .08, far - fwd * H * .12 * (1 - open * .8), y + H * .06); g.stroke(); return;
    }
    if (at.out < .04 && k === undefined) { g.lineTo(tx + Math.sin(t * 1.7) * 2, ty + H * .16); g.stroke(); return; }
    if (k !== undefined && k < .5) { g.lineTo(tx - Math.sin(at.angle) * 6, ty + H * .1); g.stroke(); return; }
    g.quadraticCurveTo(belly.x, belly.y, ex, ey); g.stroke();
    if (!LINE_OUT.includes(v.stage)) return;
    if (v.stage === "hooked" && at.fish > .5) return;
    const bob = still.matches ? 0 : Math.sin(t * 2.1) * 1.1, cut = k === undefined;
    g.save(); if (cut) { g.beginPath(); g.rect(0, 0, W, fy + 2.5); g.clip(); } float(ex, ey - 1 + bob + at.dip * 10 * size0, mix(1, .85, 1 - size0) * Math.max(.8, H / 130)); g.restore();
    if (cut) { g.fillStyle = rgb(hi, .35); g.fillRect(ex - 7 * size0, fy + 2.5, 14 * size0, 1); }
  }

  /** In the shallows with a spear held ready, then through the water. */
  function spearAndHunter(ink, edge, colours, fx, fy) {
    const out = at.out, since = t - stageAt, struck = v.stage === "hooked", tall = H * .56, strain = clamp(v.tension / 100);
    const hunterX = mix(feet(), fx - H * .5, out), hunterY = mix(H * .84, fy + H * .03, out), stab = struck ? still.matches ? 1 : smooth(since / .11) : 0;
    const shake = struck && !still.matches ? Math.sin(t * mix(13, 40, strain)) * mix(.3, 2, strain) : 0;
    if (out > .5) { g.strokeStyle = "rgba(232,230,212,.35)"; g.lineWidth = 1; g.beginPath(); g.ellipse(hunterX, hunterY, tall * (.26 + Math.sin(t * 1.3) * .02), tall * .05, 0, 0, 7); g.stroke(); }
    const [hx, hy] = figure(hunterX, hunterY, tall, mix(.06, .3, stab) * out, out < .5 ? .1 : mix(v.stage === "bite" ? 1.25 : .95, .1, stab), ink, edge, out > .5);
    const L = H * .95, goal = [fx + shake, fy + 5], a = out < .5 ? -1.42 : Math.atan2(goal[1] - hy, goal[0] - hx), gap = Math.hypot(goal[0] - hx, goal[1] - hy), ahead = out < .5 ? L * .4 : mix(Math.min(gap * .62, L * .55), gap, stab) + Math.sin(t * 1.5) * (struck ? 0 : 1.5);
    const tipX = hx + Math.cos(a) * ahead, tipY = hy + Math.sin(a) * ahead, night = colours[1][0] < 60;
    const draw = (alpha) => {
      g.save(); g.globalAlpha = alpha; g.translate(tipX, tipY); g.rotate(a); g.lineCap = "round"; g.strokeStyle = night ? "#8c7c5c" : "#2a2117"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-9, 0); g.lineTo(-L, 0); g.stroke();
      g.strokeStyle = night ? "#c6c8b8" : "#4b4f48"; g.lineWidth = 1.4; g.beginPath(); for (const s of [-3.4, 0, 3.4]) { g.moveTo(-10, s * .3); g.lineTo(-6, s); g.lineTo(2, s); } g.stroke(); g.restore();
    };
    const part = (y, h, alpha) => { g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip(); draw(alpha); g.restore(); };
    if (out < .5) { draw(1); return; } // ashore, it's in hand, butt down
    part(-H, H + fy, 1); part(fy, H, .4);
  }

  /** The catch, held up to look at, over a rule marked off in centimetres. */
  function showCatch(dt) {
    const calm = still.matches, { fish, kept } = plate, into = calm ? 1 : smooth((t - plate.at) / LANDING_MS), off = plate.gone ? calm ? 1 : smooth((t - plate.gone) / LEAVING_MS) : 0;
    const cm = fish.lengthCm ?? 30, room = Math.min(W * .74, H * 2.5), px = Math.min(room / 60, room / cm, H * .5 / (cm * fishKind(fish.name).deep)), len = cm * px, x0 = W / 2 - len / 2, base = H * .87;
    g.fillStyle = rgb(INK, .68 * into * (1 - off)); g.fillRect(0, 0, W, H);
    const rule = smooth(calm ? 1 : (t - plate.at - .3) / .5) * (1 - off), labels = H >= 84;
    g.globalAlpha = 1 - off; g.fillStyle = "#e0a84a"; g.font = `${Math.round(Math.max(8, H * .068))}px ui-monospace, Menlo, Consolas, monospace`; g.textAlign = "center"; g.textBaseline = "bottom";
    const end = Math.ceil(cm / 5) * 5, ruleY = labels ? base - H * .075 : base;
    g.fillRect(x0, ruleY, end * px * rule, 1);
    for (let c = 0; c <= end * rule + .001; c++) { const tick = c % 10 === 0 ? H * .05 : c % 5 === 0 ? H * .036 : H * .02; if (px < 2.4 && c % 5) continue; g.globalAlpha = (1 - off) * (c % 5 ? .55 : 1); g.fillRect(x0 + c * px - .5, ruleY - tick, 1, tick); if (labels && c % 10 === 0) g.fillText(String(c), x0 + c * px, base + H * .035); }
    if (rule > .9) { g.globalAlpha = 1 - off; g.fillStyle = "#d9654b"; g.fillRect(x0 + len - .75, ruleY - H * .09, 1.5, H * .09); }
    const [sx, sy] = place(.4, .16), away = plate.gone ? off : 0;
    const cx = mix(mix(sx, W / 2, into), kept ? feet() : W / 2, away), cy = mix(mix(sy, H * .41, into) - Math.sin(Math.PI * into) * H * .2, kept ? H * .58 : H * .95, away), size = mix(mix(.35, 1, into), kept ? .12 : .5, away);
    g.globalAlpha = 1 - off ** 3; g.save(); g.translate(cx, cy); g.rotate((1 - into) * -1.1 + Math.sin(t * 2.1) * .012 + (kept ? -.5 : .9) * away); g.scale(size, size);
    // A flap or two when it first comes up.
    drawFish(g, fish.name, len, { wag: calm ? 0 : Math.sin(t * 15) * Math.exp(-(t - plate.at) * 1.7) + Math.sin(t * 2.2) * .12 }); g.restore(); g.globalAlpha = 1;
  }

  function draw(dt) {
    if (!W) size();
    if (!W) return;
    if (dt) step(dt);
    const now = sky ? sky.at + (Date.now() - skyAt) * (sky.scale ?? 1) : 12 * 3_600_000, hour = hourOf(now), kind = sky?.kind ?? "clear", clear = ["clear", "heatwave"].includes(kind), night = hour < 5.5 || hour >= 20;
    const colours = paletteAt(hour, kind), y0 = horizon(), b = bodyAt(now), body = { sun: b.sun, x: .34 + (b.x - 5) / 26 * .6, y: (b.y - 6) / 18 }, habitat = v.habitat;
    // The far bank is kept, and drawn again when the light has moved on.
    const key = [W, H, dpr, kind, habitat, v.place, sky?.moon, Math.round(hour * 30)].join();
    if (key !== drawnFor) {
      drawnFor = key; back.width = Math.round(W * dpr); back.height = Math.round(y0 * dpr); bg.setTransform(dpr, 0, 0, dpr, 0, 0);
      let seed = 1; for (const c of v.place ?? "") seed = (seed * 31 + c.charCodeAt(0)) % 97;
      drawBackdrop(bg, W, y0, { habitat, seed, colours, body, clear, night, moon: sky?.moon, kind });
    }
    g.drawImage(back, 0, 0, W, y0);
    water(colours, body, clear, habitat, kind);

    const [fx, sea] = place(at.x, at.far), size0 = mix(1, .66, at.far), fy = sea - at.air * H * .5, hop = leap ? (t - leap.at) / leap.for : 0, shade = rgb(INK, .62 * at.fish);
    const hopY = leap ? sea - Math.sin(Math.PI * hop) * H * leap.high : sea;
    for (const r of rings) ring(r);
    const name = v.caught?.name, long = H * .3 * size0;
    if (at.fish > .02 && !leap) { g.save(); g.translate(fx + long * .45 * at.side, sea + 7 * size0); g.scale(at.side < 0 ? -1 : 1, .72); drawFish(g, name, long, { wag: Math.sin(t * 13), shade }); g.restore(); }
    if (flee) { const k = (t - flee.at) / .9; g.save(); g.translate(flee.x + k * W * .22, flee.y + 8 - k * H * .08); g.scale(1, .7); drawFish(g, flee.name, flee.len * (1 - k * .3), { wag: Math.sin(t * 26), shade: rgb(INK, .6 * (1 - k)) }); g.restore(); }

    const ink = rgb(blend(colours[4], INK, .35)), edge = rgb(blend(colours[1], colours[6], .4), night ? .4 : .55);
    ground(colours, habitat);
    if (spearing()) spearAndHunter(ink, edge, colours, fx, sea);
    else rodAndLine(ink, edge, colours, fx, leap ? hopY : fy, size0, dt);
    if (leap) { g.save(); g.translate(fx + long * .3, hopY); g.rotate(mix(-1, 1, hop)); drawFish(g, name, long * 1.1, { wag: Math.sin(t * 22), shade: rgb(blend(colours[4], INK, .2)) }); g.restore(); }
    g.fillStyle = "rgba(236,232,212,.85)"; for (const d of drops) g.fillRect(d.x, d.y, 1.7, 1.7);
    if (["river", "lake", "pond", "stream", "estuary", undefined].includes(habitat)) { reeds(W * .965, habitat === "pond" ? 14 : 8, H * (habitat === "pond" ? .42 : .3), ink, 91); if (habitat === "pond") reeds(W * .02, 6, H * .24, ink, 95); }
    weather(kind, colours);
    if (plate) showCatch(dt);
  }

  // The weather in front of it all.
  function weather(kind, colours) {
    const T = still.matches ? 3 : t;
    if (["drizzle", "rain", "storm"].includes(kind)) {
      const heavy = kind === "drizzle" ? .5 : kind === "rain" ? 1 : 1.5, slant = kind === "storm" ? .5 : .2, n = Math.round(W / 11 * heavy), y0 = horizon(); g.lineWidth = 1;
      for (const [near, a] of [[.6, .16], [1, .3]]) { g.strokeStyle = `rgba(214,218,204,${a})`; g.beginPath(); for (let i = 0; i < n; i++) { const fall = T * 330 * near * (.85 + scatter(i, 5) * .3), y = (scatter(i, 4 + near) * H + fall) % (H + 16) - 14, long = 11 * near, x = ((scatter(i, 6 + near) * W - y * slant) % W + W) % W; g.moveTo(x, y); g.lineTo(x - long * slant, y + long); } g.stroke(); }
      g.strokeStyle = "rgba(226,228,212,.3)"; g.lineWidth = .8;
      for (let i = 0; i < n * .7; i++) { const k = (T * .9 + scatter(i, 7)) % 1, round = Math.floor(T * .9 + scatter(i, 7)), x = scatter(i + round * 7, 8) * W, d = scatter(i + round * 5, 9); g.globalAlpha = 1 - k; g.beginPath(); g.ellipse(x, y0 + 3 + d * (H - y0), (1 + k * 5) * (.4 + d), (.4 + k * 1.5) * (.4 + d), 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
      // Far lightning, seldom: the sky goes pale and fades.
      if (kind === "storm" && !still.matches) { if (t > nextFlash + .5) nextFlash = t + 9 + Math.random() * 14; else if (t > nextFlash) { g.fillStyle = `rgba(226,226,206,${.2 * (1 - (t - nextFlash) / .5)})`; g.fillRect(0, 0, W, y0); } }
    } else if (kind === "snow") {
      g.fillStyle = "rgba(238,236,224,.8)"; for (let i = 0; i < W / 9; i++) { const near = .5 + scatter(i, 5), y = (scatter(i, 4) * H + T * 20 * near) % (H + 4) - 2, x = ((scatter(i, 6) * W + Math.sin(T * .8 + i) * 6 - T * 5) % W + W) % W; g.fillRect(x, y, 1.1 + near * .8, 1.1 + near * .8); }
    } else if (kind === "fog") {
      const y0 = horizon(); // in long flat banks, thickest over the far side
      for (let i = 0; i < 9; i++) { const y = y0 * (.25 + i * .17), h = H * (.07 + scatter(i, 11) * .07), x = Math.sin(T * .05 + i * 2) * W * .12; g.fillStyle = rgb(blend(colours[1], colours[6], .12), i < 6 ? .4 : .2); g.beginPath(); g.roundRect(x - W * .4 + scatter(i, 12) * W * .7, y, W * (.7 + scatter(i, 13) * .5), h, h / 2); g.fill(); }
      g.fillStyle = rgb(colours[1], .22); g.fillRect(0, 0, W, H * .7);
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
        if (v.stage === "casting") { castAt = t; at.down = false; plate = undefined; flee = undefined; }
        if (v.stage === "hooked") { nextDart = t; bend.v += 5; }
        if (v.stage !== "hooked") leap = undefined;
        // Straight in from a reload or another place: already out there.
        if (before.stage === undefined && ["waiting", "bite", "hooked"].includes(v.stage)) { Object.assign(at, homeOf(v), { out: 1, down: true }); belly.set = false; }
        if (v.stage === "landed" || v.lost) splash(...place(at.x, at.far), 12, 1.1);
        // It's off: the rod springs back, and a shadow goes the other way.
        if (v.lost && before.stage === "hooked") { const [x, y] = place(at.x, at.far); flee = { at: t, x, y, len: H * .28 }; bend.v -= 9; belly.vy -= H * 5; }
        if (plate && !plate.gone && !["landed"].includes(v.stage)) { plate.gone = t; plate.kept = v.stage === "keeping"; }
      }
      if (v.stage === "landed" && v.caught && !plate) plate = { at: t, fish: v.caught };
      if (still.matches) { cancelAnimationFrame(frame); frame = 0; if (changed || v.caught !== before.caught || v.tension !== before.tension || v.progress !== before.progress || v.kind !== before.kind) draw(1); else if (!W) draw(0); }
      else if (!frame) { last = 0; frame = requestAnimationFrame(loop); }
    },
    pause() { cancelAnimationFrame(frame); frame = 0; last = 0; v = {}; plate = leap = flee = undefined; at.out = 0; },
  };
}
