// What stands still behind the fishing: sky, far bank and ruins, cut out flat like the little sky in the top bar.
// Pale haze by day, rust when the sun is low, near black by night, whatever the theme.

const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
export const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
/** The same scatter every time. */
export const scatter = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** High sky, low sky, far hills, far bank, near ground, water, sun. */
const NIGHT = [[17, 23, 28], [54, 68, 72], [41, 52, 56], [24, 31, 33], [7, 9, 9], [24, 35, 39], [214, 214, 196]];
const HOURS = [
  [0, ...NIGHT], [4.6, ...NIGHT],
  [6.2, [74, 62, 58], [196, 146, 104], [132, 98, 76], [66, 54, 46], [18, 17, 15], [66, 60, 56], [240, 206, 150]],
  [8.5, [146, 144, 122], [204, 194, 160], [150, 146, 120], [84, 86, 68], [26, 28, 22], [84, 94, 82], [245, 236, 208]],
  [15.5, [142, 142, 120], [200, 190, 156], [146, 142, 114], [80, 82, 62], [26, 28, 21], [80, 90, 78], [245, 234, 202]],
  [18.3, [98, 54, 38], [206, 124, 68], [132, 74, 46], [66, 38, 28], [20, 13, 11], [76, 46, 36], [238, 180, 104]],
  [20, [36, 29, 32], [96, 58, 46], [56, 40, 38], [28, 23, 24], [9, 9, 9], [34, 31, 34], [220, 190, 150]],
  [21.3, ...NIGHT], [24, ...NIGHT],
];
const DULL = { cloudy: .4, overcast: .5, drizzle: .55, rain: .65, storm: .8, snow: .5, fog: .7 };
export function paletteAt(hour, kind) {
  const i = Math.max(1, HOURS.findIndex(h => h[0] > hour)), a = HOURS[i - 1], b = HOURS[i], t = (hour - a[0]) / (b[0] - a[0]), dull = DULL[kind] ?? 0;
  return a.slice(1).map((c, k) => {
    const x = blend(c, b[k + 1], t), grey = (x[0] + x[1] + x[2]) / 3 * (kind === "storm" ? .72 : kind === "snow" ? 1.06 : .9);
    return blend(x, [grey, grey * 1.02, grey * .97], dull);
  });
}

/** Everything above the waterline, drawn once and kept: `g` is W by y0. */
export function drawBackdrop(g, W, y0, { habitat = "river", seed = 1, colours, body, clear, night, moon = .5, kind }) {
  const [high, low, far, bank, , , sun] = colours, r = (i, k = 1) => scatter(i + seed * 13, k), sea = habitat === "surf" || habitat === "rocky";
  // Scenery is measured in this, so a small picture has small trees.
  const u = y0 / 50;
  const poly = (fill, ...pts) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const box = (x, y, w, h) => g.fillRect(x, y, w, h);
  // The sky in flat bands.
  const bands = 6;
  for (let i = 0; i < bands; i++) { g.fillStyle = rgb(blend(high, low, i / (bands - 1))); box(0, y0 * (i / bands), W, y0 / bands + 1); }
  const bx = body.x * W, by = body.y * y0;
  if (clear) {
    if (night) for (let i = 0; i < 34; i++) { g.fillStyle = rgb([200, 204, 190], .2 + r(i, 3) * .5); const s = r(i, 4) > .86 ? 1.5 : 1; box(r(i) * W, r(i, 2) * y0 * .8, s, s); }
    for (const [k, a] of body.sun ? [[3.6, .1], [2.3, .16]] : [[2.4, .07]]) { g.fillStyle = rgb(sun, a); g.beginPath(); g.arc(bx, by, 6.5 * u * k, 0, 7); g.fill(); }
    if (body.sun) { g.fillStyle = rgb(sun); g.beginPath(); g.arc(bx, by, 6.5 * u, 0, 7); g.fill(); }
    else {
      const R = 5 * u, c = Math.cos(2 * Math.PI * moon), side = moon < .5 ? 1 : -1;
      g.fillStyle = rgb(blend(high, sun, .16)); g.beginPath(); g.arc(bx, by, R, 0, 7); g.fill();
      g.fillStyle = rgb(sun); g.beginPath();
      for (let i = 0; i <= 20; i++) { const a = Math.PI * (i / 20 - .5); g.lineTo(bx + side * R * Math.cos(a), by + R * Math.sin(a)); }
      for (let i = 20; i >= 0; i--) { const a = Math.PI * (i / 20 - .5); g.lineTo(bx + side * c * R * Math.cos(a), by + R * Math.sin(a)); }
      g.fill();
    }
  }
  // Long flat cloud.
  const clouds = clear ? 3 : kind === "fog" ? 0 : 9;
  for (let i = 0; i < clouds; i++) {
    const x = r(i, 21) * W * 1.1 - W * .05, y = y0 * (clear ? .2 + r(i, 22) * .35 : .04 + r(i, 22) * .5), w = (60 + r(i, 23) * 120) * u, tone = rgb(clear ? blend(low, sun, .25) : blend(high, [0, 0, 0], .14 + r(i, 24) * .12), clear ? .3 : .5);
    g.fillStyle = tone; box(x - w / 2, y, w, 2.2 * u); box(x - w * .3, y - 2.2 * u, w * .5, 2.3 * u); box(x - w * .12, y + 2.1 * u, w * .46, 1.6 * u);
  }

  const ridge = (fill, height, rough, k) => {
    g.fillStyle = fill; g.beginPath(); g.moveTo(0, y0 + 1);
    const step = 16 * u;
    for (let i = 0; i * step <= W + step; i++) g.lineTo(i * step, y0 - (height + Math.sin(i * .31 + k + seed) * height * .35 + (r(i, k) - .5) * rough) * u);
    g.lineTo(W, y0 + 1); g.fill();
  };
  const conifer = (x, h, w, fill) => {
    g.fillStyle = fill; g.beginPath(); g.moveTo(x, y0 - h);
    const tiers = 4;
    for (let i = 1; i <= tiers; i++) { const k = i / tiers; g.lineTo(x + w * k * .5, y0 - h * (1 - k * .9)); if (i < tiers) g.lineTo(x + w * k * .24, y0 - h * (1 - k * .9) - h * .02); }
    g.lineTo(x, y0 + 1);
    for (let i = tiers; i >= 1; i--) { const k = i / tiers; if (i < tiers) g.lineTo(x - w * k * .24, y0 - h * (1 - k * .9) - h * .02); g.lineTo(x - w * k * .5, y0 - h * (1 - k * .9)); }
    g.fill(); g.fillRect(x - .5 * u, y0 - h * .15, u, h * .15 + 1);
  };
  /** A wood with gaps in it, taller in some places than others, and a dead trunk here and there. */
  const wood = (from, to, tall, fill, k, thick = 1) => {
    g.fillStyle = fill; box(from * W, y0 - 1.6 * u, (to - from) * W, 1.6 * u + 1);
    let x = from * W;
    for (let i = 0; x < to * W; i++) {
      const clump = .5 + .5 * Math.sin(x / (38 * u) + k + seed * 2), h = tall * (.35 + .5 * clump + r(i, k) * .35) * u, kindOf = r(i, k + 1);
      if (clump < .14 && kindOf < .7) { x += 7 * u; continue; }
      if (kindOf > .93) { g.fillStyle = fill; box(x, y0 - h * .9, .9 * u, h * .9); box(x, y0 - h * .62, 2.6 * u, .7 * u); }
      else if (kindOf > .8) { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y0 - h * .38, h * .34, h * .36, 0, 0, 7); g.fill(); }
      else conifer(x, h, h * (.38 + r(i, k + 2) * .16), fill);
      x += (2.6 + r(i, k + 3) * 4.5) * u / thick;
    }
  };
  /** Broken towers: the sky shows through the windows. A lamp or two after dark, where somebody lives. */
  const ruins = (from, n, tall, fill) => {
    let x = from * W;
    for (let i = 0; i < n; i++) {
      const w = (7 + r(i, 31) * 9) * u, h = tall * (.45 + r(i, 32) * .6) * u, cut = (2 + r(i, 33) * 6) * u, flip = r(i, 34) > .5, top = y0 - h;
      poly(fill, [x, y0 + 1], [x, top + (flip ? cut : 0)], [x + w * .3, top + (flip ? cut * .6 : 0)], [x + w * .36, top + cut * .9], [x + w * .6, top + cut * .5], [x + w * .66, top + (flip ? 0 : cut * 1.1)], [x + w, top + (flip ? 0 : cut * 1.5)], [x + w, y0 + 1]);
      for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) {
        const wx = x + w * (.16 + a * .27), wy = top + cut * 1.7 + b * 3.6 * u, lit = night && r(i * 31 + a * 7 + b, 35) > .955;
        if (wy > y0 - 4 * u || !lit && r(i * 17 + a * 5 + b, 36) < .45) continue;
        g.fillStyle = lit ? "rgba(224,168,74,.95)" : rgb(low, .5); box(wx, wy, w * .13, 1.7 * u);
      }
      if (r(i, 37) > .6) { g.fillStyle = fill; box(x + w * (flip ? .8 : .15), top - 5 * u, .7 * u, 7 * u); }
      x += w + (r(i, 38) * 5 - .5) * u;
    }
  };
  const lines = (fill, width, ...segments) => { g.strokeStyle = fill; g.lineWidth = width * u; g.lineCap = "butt"; g.beginPath(); for (const [a, b, c, d] of segments) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); };
  const pylon = (x, h, lean, fill) => {
    h *= u; g.save(); g.translate(x, y0 + 1); g.rotate(lean);
    const w = h * .13;
    lines(fill, .8, [-w, 0, -w * .2, -h], [w, 0, w * .2, -h], [-w * 1.5, -h * .74, w * 1.5, -h * .74], [-w * 1.15, -h * .9, w * 1.15, -h * .9], [-w, 0, w * .72, -h * .3], [w, 0, -w * .72, -h * .3], [-w * .76, -h * .3, w * .5, -h * .6], [w * .76, -h * .3, -w * .5, -h * .6]);
    g.restore();
  };
  /** Spans that no longer meet. */
  const bridge = (from, to, fill) => {
    const y = y0 - 15 * u, a = from * W, b = to * W, span = 46 * u; g.fillStyle = fill;
    for (let x = b; x > a - 1; x -= span) {
      box(x - 2 * u, y, 4 * u, 15 * u + 1); box(x - 3 * u, y0 - 2 * u, 6 * u, 2 * u + 1);
      if (x - span < a) { poly(fill, [x, y], [x - span * .42, y], [x - span * .5, y + 1.6 * u], [x - span * .46, y + 3 * u], [x, y + 3 * u]); lines(fill, .5, [x - span * .45, y + 2 * u, x - span * .56, y + 8 * u], [x - span * .4, y + 2 * u, x - span * .44, y + 7 * u]); }
      else {
        box(x - span, y, span, 3 * u);
        const t = [], n = 5;
        for (let i = 0; i < n; i++) { const p = x - span + span * i / n, q = p + span / n, m = (p + q) / 2; t.push([p, y, m, y - 8 * u], [m, y - 8 * u, q, y]); }
        lines(fill, .9, ...t, [x - span + span * .1, y - 8 * u, x - span * .1, y - 8 * u]);
      }
    }
  };
  const stack = (x, w, h, fill, k) => { w *= u; h *= u; poly(fill, [x - w, y0 + 1], [x - w * .74, y0 - h * .5], [x - w * .42, y0 - h * (.86 + r(k, 41) * .1)], [x - w * .1, y0 - h], [x + w * .24, y0 - h * .9], [x + w * .46, y0 - h * .55], [x + w * .8, y0 - h * .32], [x + w, y0 + 1]); };
  const F = rgb(far), M = rgb(blend(far, bank, .55)), B = rgb(bank);

  if (sea) {
    g.fillStyle = rgb(blend(low, far, .5)); box(0, y0 - u, W, u + 1);
    if (habitat === "surf") {
      stack(W * .71, 22, 27, M, 1); stack(W * .78, 7, 15, M, 2); stack(W * .645, 5, 11, M, 3);
      // A ship that never got off the bar.
      const x = W * .4; g.save(); g.translate(x, y0 + 1); g.rotate(-.09);
      poly(M, [-34 * u, -8 * u], [30 * u, -7 * u], [25 * u, 3 * u], [-28 * u, 3 * u]); g.fillStyle = M; box(-26 * u, -15 * u, 11 * u, 8 * u); box(-23 * u, -20 * u, 4 * u, 6 * u); box(8 * u, -19 * u, .9 * u, 12 * u); lines(M, .7, [8 * u, -18 * u, 20 * u, -9 * u]);
      g.restore();
    } else {
      stack(W * .9, 42, 30, M, 4); stack(W * .68, 12, 20, M, 5); stack(W * .6, 6, 9, M, 6); stack(W * .36, 9, 7, F, 7);
      // A lighthouse with its lamp room gone.
      const x = W * .885, y = y0 - 28 * u; poly(M, [x - 3.6 * u, y + 3 * u], [x - 2.3 * u, y - 13 * u], [x + 2.3 * u, y - 13 * u], [x + 3.6 * u, y + 3 * u]); g.fillStyle = M; box(x - 3.4 * u, y - 14 * u, 6.8 * u, 1.4 * u); lines(M, .8, [x - 2 * u, y - 14 * u, x - 2 * u, y - 18 * u], [x + 2 * u, y - 14 * u, x + 1.2 * u, y - 16.5 * u]);
    }
  } else if (habitat === "stream") {
    ridge(F, 30, 6, 2); wood(0, 1, 34, M, 5); wood(-.02, .4, 44, B, 9, .8); wood(.6, 1.02, 46, B, 12, .8);
    lines(B, 2.2, [W * .42, y0 - 2 * u, W * .63, y0 - 9 * u]); // a trunk down across it
  } else if (habitat === "lake") {
    const x = W * .66, h = 42 * u, w = 96 * u; poly(F, [x - w, y0 + 1], [x - w * .36, y0 - h * .52], [x - w * .07, y0 - h], [x + w * .06, y0 - h * .97], [x + w * .44, y0 - h * .46], [x + w, y0 + 1]);
    poly(rgb(blend(low, sun, .45), .75), [x - w * .22, y0 - h * .72], [x - w * .07, y0 - h], [x + w * .06, y0 - h * .97], [x + w * .2, y0 - h * .78], [x + w * .1, y0 - h * .7], [x + w * .05, y0 - h * .8], [x - w * .04, y0 - h * .66], [x - w * .12, y0 - h * .76]);
    ridge(M, 9, 4, 3); wood(0, 1, 17, B, 6);
    const c = W * .47; poly(B, [c - 12 * u, y0 + 1], [c - 12 * u, y0 - 9 * u], [c - 4 * u, y0 - 15 * u], [c + 8 * u, y0 - 7 * u], [c + 9 * u, y0 + 1]);
  } else if (habitat === "pond") {
    ridge(F, 12, 5, 4); wood(0, 1, 20, B, 7, 1.1);
    for (const [x, lean] of [[.5, .07], [.68, -.04], [.86, .16]]) { g.save(); g.translate(W * x, y0); g.rotate(lean); g.fillStyle = B; box(-.6 * u, -34 * u, 1.2 * u, 34 * u); box(-5 * u, -31 * u, 10 * u, u); g.restore(); }
    g.strokeStyle = B; g.lineWidth = .5 * u; g.beginPath(); g.moveTo(W * .5 + 2 * u, y0 - 31 * u); g.quadraticCurveTo(W * .59, y0 - 20 * u, W * .68, y0 - 31 * u); g.stroke();
  } else if (habitat === "estuary") {
    ridge(F, 11, 3, 5); g.fillStyle = M; box(0, y0 - 2.5 * u, W, 3.5 * u);
    for (const [x, k] of [[.52, 1], [.6, .9], [.83, 1.1]]) { // cranes, still waiting for a ship
      const X = W * x, h = 30 * u * k; lines(M, 1.3, [X - 5 * u, y0, X - 4 * u, y0 - h], [X + 5 * u, y0, X + 4 * u, y0 - h], [X - 5 * u, y0 - h * .55, X + 5 * u, y0 - h * .55], [X - 14 * u, y0 - h, X + 11 * u, y0 - h]); lines(M, 1.1, [X + 4 * u, y0 - h, X + 24 * u, y0 - h * (k > 1 ? .62 : 1.5)], [X, y0 - h, X + 1 * u, y0 - h * 1.3], [X + u, y0 - h * 1.3, X - 13 * u, y0 - h]);
    }
    wood(0, .36, 12, B, 8); ruins(.66, 4, 14, B); g.fillStyle = B; for (let i = 0; i < 9; i++) box(W * .4 + i * 7 * u, y0 - (3 + r(i, 44) * 7) * u, 1.6 * u, 12 * u);
  } else {
    ridge(F, 17, 5, 1); ruins(.47, 6, 34, M); pylon(W * .4, 33, .05, M); pylon(W * .31, 27, -.02, M);
    wood(0, .62, 16, B, 4); wood(.62, 1, 8, B, 5, .7); bridge(.74, 1.01, B);
  }
}
