/**
 * The player's map, drawn like one: streets, rivers, parks and bridges, with a mark for every place
 * they know. Drawn on a canvas because a well-travelled map has a couple of thousand things on it.
 *
 * The server (src/world/map.ts) sends only what the player knows, in metres. Three kinds of mark:
 * been there (solid), seen from a height (outline), heard about (dashed), gone past (outline). A street runs wherever two
 * corners that share a name are joined, so the names come from the corners themselves.
 */

import { mountMapNavigation } from "./map-navigation.js";

// ---------- Working out what to draw (pure, tested in test/map-client.test.ts) ----------

const COMPASS_PREFIX = /^(?:[NS]?[EW]|[NS]) /;

/** The street two corners are both on: "SW 3rd & Washington" and "SW 3rd & Alder" share "SW 3rd". */
export function streetBetween(a, b) {
  const [x, y] = [a, b].map((n) => n.split(" & "));
  if (x.length !== 2 || y.length !== 2) return undefined;
  const bare = (s) => s.replace(COMPASS_PREFIX, "");
  const same = x.find((s) => y.some((t) => bare(s) === bare(t)));
  return same && bare(same);
}

/** The marks shown for a filter and a search, nearest (in moves, then metres) first. */
export function intelText(intel) {
  if (!intel) return "";
  const age = intel.ageHours < 1 ? "less than an hour old" : `${intel.ageHours} hour${intel.ageHours === 1 ? "" : "s"} old`;
  return `${intel.label} · ${intel.disposition} · ${intel.state}${intel.stale ? " · needs checking" : ""}. ${intel.report}. ${intel.source}; ${age}.`;
}
const INTEL_COLOURS = { hostile: "#d45c51", friendly: "#398777", neutral: "#ba8a34", clear: "#7c8996" };

export function findPlaces(view, query = "", how = "all") {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const here = view.nodes.find((n) => n.id === view.current) ?? { x: 0, y: 0 };
  const far = (n) => Math.hypot(n.x - here.x, n.y - here.y);
  return view.nodes.filter((n) => {
    if (how !== "all" && (how === "marked" ? !n.bookmark : (n.how ?? "been") !== how)) return false;
    // Street corners only when they're asked for: there are hundreds.
    if (!words.length) return !n.minor || !!n.bookmark;
    const text = `${n.name} ${n.bookmark ?? ""} ${view.zones[n.zone]} ${n.kind}`.toLowerCase();
    return words.every((w) => text.includes(w));
  }).sort((a, b) => Number(!!b.bookmark) - Number(!!a.bookmark) || Number(!!a.minor) - Number(!!b.minor) || far(a) - far(b));
}

/** Known ways from here to a place, as a list of node positions, or undefined if they don't join up. */
export function routeTo(view, id) {
  const from = view.nodes.findIndex((n) => n.id === view.current), to = view.nodes.findIndex((n) => n.id === id);
  if (from < 0 || to < 0) return undefined;
  const next = new Map();
  for (const e of view.edges) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) next.set(a, [...(next.get(a) ?? []), b]);
  const came = new Map([[from, -1]]), queue = [from];
  for (const at of queue) {
    if (at === to) break;
    for (const b of next.get(at) ?? []) if (!came.has(b)) { came.set(b, at); queue.push(b); }
  }
  if (!came.has(to)) return undefined;
  const path = [];
  for (let i = to; i >= 0; i = came.get(i)) path.unshift(i);
  return path;
}

/** A round number of feet or miles that comes to at most `room` pixels. */
export function scaleBar(perMetre, room) {
  const feet = [50, 100, 200, 500, 1000], miles = [0.25, 0.5, 1, 2, 5, 10, 20, 50];
  const all = [...feet.map((f) => ({ m: f * 0.3048, label: `${f} ft` })), ...miles.map((mi) => ({ m: mi * 1609.34, label: `${mi === 0.25 ? "¼" : mi === 0.5 ? "½" : mi} mi` }))];
  const best = all.filter((s) => s.m * perMetre <= room).at(-1) ?? all[0];
  return { px: best.m * perMetre, label: best.label };
}

/** A channel's two banks as one closed outline, from its middle line and widths (metres). */
export function banks(line) {
  const pts = [];
  // Rivers bend: a curve through the points, not corners at them.
  for (let i = 0; i < line.length - 1; i++) {
    const [p0, p1, p2, p3] = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(line.length - 1, i + 2)]];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, c = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t);
      pts.push([c(0), c(1), p1[2] + (p2[2] - p1[2]) * t]);
    }
  }
  pts.push(line.at(-1));
  const left = [], right = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = p[2] / 2;
    left.push([p[0] - (dy / d) * w, p[1] + (dx / d) * w]);
    right.unshift([p[0] + (dy / d) * w, p[1] - (dx / d) * w]);
  });
  return { middle: pts, outline: [...left, ...right] };
}

// ---------- How it looks ----------

const THEMES = {
  light: { highway: "#d9a85b", shield: "#fffdf4", unknown: "#e0d9c4", land: "#f5f0e1", park: "#cfdfb4", water: "#a8cbd9", waterText: "#2f6580", casing: "#c3b795", road: "#fffefa", fade: "#c3b795", path: "#a08f66", block: "#ddd3ba", blockEdge: "#b9ac8b",
    text: "#2d3326", quiet: "#5d5a45", halo: "#f5f0e1", disc: "#fffdf4", ink: "#4c4a35", here: "#b3400f", onHere: "#ffffff", route: "#b3400f", safe: "#33661f", zone: "#6b6448" },
  dark: { highway: "#7a6236", shield: "#1b211a", unknown: "#0c0f0b", land: "#1b211a", park: "#22361f", water: "#17374a", waterText: "#7fb2cc", casing: "#0f130e", road: "#4b5545", fade: "#5d6a55", path: "#6c7760", block: "#2a3128", blockEdge: "#414a3b",
    text: "#dfe6d3", quiet: "#a4ae95", halo: "#141812", disc: "#2b3327", ink: "#d6dcc8", here: "#e0a84a", onHere: "#111111", route: "#e0a84a", safe: "#8fbf6a", zone: "#95a084" },
};

const TREE = "M12 3 6 11h3l-4 6h14l-4-6h3zM12 17v4", BUILDING = "M6 21V4h12v17M3 21h18M10 8h.01M14 8h.01M10 12h.01M14 12h.01M10 16h4v5";
const SHAPES = {
  tree: TREE,
  building: BUILDING,
  bridge: "M2 17h20M4 17v3M20 17v3M4 17c0-8 16-8 16 0M8.5 12.5V17M12 11v6M15.5 12.5V17",
  boat: "M4 14h16l-3 5H7zM12 14V4l6 7h-6",
  train: "M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M8 21l2-4M16 21l-2-4",
  shop: "M4 9l2-5h12l2 5zM5 9v11h14V9M10 20v-6h4v6",
  tower: "M9 21 10.5 8h3L15 21M8 8h8M12 8V3M7 21h10",
  works: "M3 21V10l6 4v-4l6 4V5h4v16zM3 21h18",
  tent: "M12 4 3 20h18zM12 11l-4 9M12 11l4 9",
  star: "M12 3.5l2.6 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z",
  post: "M12 21V3M12 5h7l2 2.500-2 2.500h-7M12 11H6l-2 2.500L6 16h6",
  water: "M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0",
  house: "M3 12 12 4l9 8M5.5 10v10.5h13V10M10 20.5V15h4v5.5",
  hall: "M3 9.5 12 4l9 5.5zM3 20.5h18M6 10v10M12 10v10M18 10v10",
  stadium: "M3 9c0-5 18-5 18 0v6c0 5-18 5-18 0zM3 9c0 5 18 5 18 0M8.5 12.5v6M15.5 12.5v6",
  grave: "M6 20.5V10a6 6 0 0 1 12 0v10.5M3 20.5h18M12 8v7M9.5 10.5h5",
  farm: "M3 20.5V11l3-5 6-3 6 3 3 5v9.5zM8 20.5V13h8v7.5M8 13l8 7.5M16 13l-8 7.5",
  music: "M9 18V6l10-2.5V16M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
};
const SHAPE_OF = {
  park: "tree", garden: "tree", trail: "tree", farm: "farm", cemetery: "grave", house: "house", campus: "hall", stadium: "stadium", venue: "music", wetland: "water", shore: "water", dock: "boat", bridge: "bridge", station: "train", tunnel: "train",
  shop: "shop", mall: "shop", tower: "tower", warehouse: "works", industrial: "works", camp: "tent", landmark: "star", plaza: "star", street: "post", corner: "post",
};
const shapeOf = (n) => SHAPE_OF[n.kind] ?? "building";
const GREEN = { park: 1, garden: 1, trail: 1, cemetery: 1, farm: 1 };
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const HOW = { been: "Been", seen: "Seen", heard: "Heard of", passed: "Passed" };

/** A small round mark, for the list and the filters: the same three kinds as on the map. */
function badge(n) {
  const how = n.how ?? "been";
  return `<svg class="mark ${how}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="${SHAPES[shapeOf(n)]}" transform="translate(5 5) scale(.583)"/></svg>`;
}
/** Advance from a server snapshot using elapsed local time, avoiding client/server clock differences. */
export function travelProgress(travel, elapsedMs = 0) {
  if (!travel) return;
  const remaining = Math.max(0, travel.remainingMs - (travel.paused ? 0 : Math.max(0, elapsedMs)));
  const fraction = travel.paused ? travel.fraction : Math.max(travel.fraction, Math.min(1, 1 - remaining / Math.max(1, travel.totalMs)));
  const position = travel.from + (travel.to - travel.from) * fraction;
  const completion = travel.returning ? 1 - position / Math.max(Number.EPSILON, travel.returnFrom ?? travel.from) : position;
  return { fraction, remaining, position, completion: Math.max(0, Math.min(1, completion)) };
}

/** Use the same map projection for both endpoints; unrelated schematic sheets never share coordinates. */
export function travelPosition(view, travel, elapsedMs = 0) {
  if (!view || !travel) return;
  if (view.region !== travel.origin.region && view.region !== travel.destination.region) return;
  const point = endpoint => {
    const node = view.nodes.find(n => n.id === endpoint.id || n.room === endpoint.id);
    if (node) return node;
    const p = view.projection, c = endpoint.coords;
    return view.surveyed && p && c ? { x: (c.lon - p.lon) * p.xPerLon, y: (c.lat - p.lat) * p.yPerLat } : undefined;
  };
  if (!view.surveyed && (travel.origin.region !== view.region || travel.destination.region !== view.region)) return;
  const origin = point(travel.origin), destination = point(travel.destination);
  if (!origin || !destination) return;
  const progress = travelProgress(travel, elapsedMs), t = progress.position;
  return { ...progress, origin, destination, x: origin.x + (destination.x - origin.x) * t, y: origin.y + (destination.y - origin.y) * t };
}

export function travelLabel(travel, elapsedMs = 0) {
  if (!travel) return "";
  const p = travelProgress(travel, elapsedMs), name = travel.returning ? travel.origin.name : travel.destination.name;
  const seconds = Math.ceil(p.remaining / 1000), time = seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`;
  return `${travel.paused ? "Paused" : travel.returning ? "Returning" : "Travelling"} · ${name} · ${Math.floor(p.completion * 100)}%${travel.paused ? "" : ` · ${time} left`}`;
}

const icon = (id, cls = "") => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/**
 * `ask` sends a question about the map (no command is echoed); `run` plays a command; `others`
 * names the players standing here; `beforeMove` runs before anything that means moving.
 */
export function mountMap(root, { run, ask, others = () => [], beforeMove = () => {}, titled = () => {} }) {
  root.innerHTML = `
    <canvas tabindex="0" role="application" aria-label="Map. Arrow keys move it, plus and minus zoom. The list has every place on it."></canvas>
    <div class="map-top">
      <button type="button" class="map-btn" data-do="list" aria-label="Places you know" title="Places you know">${icon("search")}</button>
      <select class="map-region" aria-label="Part of the world" hidden></select>
      <button type="button" class="map-btn map-grow" data-do="grow" aria-label="Bigger map" title="Bigger map">${icon("fit")}</button>
    </div>
    <div class="map-side">
      <button type="button" class="map-btn fine" data-do="in" aria-label="Zoom in" title="Zoom in">${icon("plus")}</button>
      <button type="button" class="map-btn fine" data-do="out" aria-label="Zoom out" title="Zoom out">${icon("minus")}</button>
      <button type="button" class="map-btn" data-do="here" aria-label="Where you are" title="Where you are">${icon("locate")}</button>
    </div>
    <div class="map-bottom" hidden>
    <div class="map-travel" hidden>
      <span class="map-travel-label"></span>
      <progress max="1" value="0" aria-label="Journey progress"></progress>
      <button type="button" data-do="back">Turn back</button>
    </div>
    <section class="map-navigation" aria-label="Navigation controls" hidden></section>
    </div>
    <section class="map-card" aria-live="polite" hidden></section>
    <section class="map-list" aria-label="Places you know" hidden>
      <div class="map-find"><input type="search" placeholder="Find a place" aria-label="Find a place" autocomplete="off" spellcheck="false">
        <button type="button" class="map-btn" data-do="unlist" aria-label="Back to the map">${icon("plus", "x")}</button></div>
      <div class="map-kinds" role="group" aria-label="Show"></div>
      <div class="map-rows"></div>
    </section>
    <div class="map-wait"><span class="spin" aria-hidden="true"></span></div>`;
  const $ = (s) => root.querySelector(s);
  const canvas = $("canvas"), ctx = canvas.getContext("2d"), card = $(".map-card"), listing = $(".map-list"), find = $(".map-find input"), regionSel = $(".map-region");
  const syncBottom = () => { $(".map-bottom").hidden = $(".map-navigation").hidden && $(".map-travel").hidden; };
  const navigation = mountMapNavigation($(".map-navigation"), run, ({ canSend }) => { $('[data-do="back"]').disabled = !canSend; syncBottom(); }, () => actions.list());
  new ResizeObserver(() => root.style.setProperty("--map-bottom-height", `${$(".map-bottom").offsetHeight}px`)).observe($(".map-bottom"));

  let view, W = 0, H = 0;
  /** What's in the middle, and pixels to the metre. */
  let cx = 0, cy = 0, k = 0.4;
  let picked, route, rivers = [], bodies = [], works = [], roads = [], spacing = [], filter = "all", framed = false, theme = THEMES.dark;
  let hits = [];
  let travelling, travelAt = 0, travelTimer, followTravel = true;
  const positionNow = () => travelPosition(view, travelling, Date.now() - travelAt);
  function travel(next) {
    if (!travelling && next) followTravel = true;
    travelling = next; travelAt = Date.now();
    clearTimeout(travelTimer);
    refreshTravel();
  }
  function refreshTravel() {
    const banner = $(".map-travel"), elapsed = Date.now() - travelAt;
    banner.hidden = !travelling;
    syncBottom();
    if (travelling) {
      $(".map-travel-label").textContent = travelLabel(travelling, elapsed);
      $(".map-travel progress").value = travelProgress(travelling, elapsed).completion;
      $('[data-do="back"]').hidden = !travelling.canTurnBack;
      if (!travelling.paused && travelProgress(travelling, elapsed).remaining > 0) travelTimer = setTimeout(refreshTravel, 250);
    }
    if (root.getClientRects().length) {
      const point = positionNow();
      if (followTravel && point) { cx = point.x; cy = point.y; }
      draw();
    }
  }

  // ---------- Taking a new map ----------

  function update(next) {
    root.classList.remove("loading");
    const same = view && view.region === next.region, was = view?.current;
    view = next;
    titled(view.regionName);
    rivers = view.water.map((w) => ({ name: w.name, ...banks(w.line), islands: w.islands ?? [] }));
    bodies = view.bodies ?? [];
    works = view.works ?? [];
    // Room round each place for its park or marsh, from how close the next one is.
    spacing = view.nodes.map((n, i) => {
      let best = 420;
      if (GREEN[n.kind] || n.kind === "wetland") view.nodes.forEach((o, j) => { if (j !== i) best = Math.min(best, Math.hypot(o.x - n.x, o.y - n.y)); });
      return Math.max(45, Math.min(260, best * 0.62));
    });
    // Where there are streets, a landmark's own short cuts across them are footpaths, not streets.
    const onGrid = new Set(view.edges.flatMap((e) => (view.nodes[e.a].kind === "corner" ? [e.b] : view.nodes[e.b].kind === "corner" ? [e.a] : [])));
    const corner = (i) => view.nodes[i].kind === "corner";
    roads = view.edges.map((e) => { const a = view.nodes[e.a], b = view.nodes[e.b]; return { ...e, p: a, q: b, name: streetBetween(a.name, b.name), quiet: !!(a.how && b.how), lane: !(corner(e.a) && corner(e.b)) && (!!a.minor || !!b.minor || (onGrid.has(e.a) && onGrid.has(e.b))) }; });
    route = view.heading ? routeTo(view, view.heading) : undefined;
    regionSel.hidden = view.regions.length < 2;
    regionSel.replaceChildren(...view.regions.map((r) => new Option(r.name.replace(/^The /, ""), r.id, false, r.id === view.region)));
    if (picked && !view.nodes.some((n) => n.id === picked)) closeCard();
    if (!same || !framed) frame();
    else if (view.current !== was) glide(centre());
    if (!listing.hidden) rows();
    draw();
  }

  const nodeById = (id) => view?.nodes.find((n) => n.id === id);
  function centre() {
    const travellingAt = positionNow();
    if (travellingAt) return travellingAt;
    const n = nodeById(view.current);
    if (n) return n;
    const all = view.nodes;
    return all.length ? { x: all.reduce((t, a) => t + a.x, 0) / all.length, y: all.reduce((t, a) => t + a.y, 0) / all.length } : { x: 0, y: 0 };
  }
  /** Open on the streets around them: near enough to read, far enough to take in the nearest few places. */
  function frame() {
    if (!view || !W || !H) return;
    framed = true;
    const c = centre();
    const far = view.nodes.filter((n) => !n.minor).map((n) => Math.hypot(n.x - c.x, n.y - c.y)).sort((a, b) => a - b);
    const reach = view.current ? far[Math.min(5, far.length - 1)] ?? 300 : far.at(-1) ?? 300;
    k = Math.min(0.5, Math.max(0.004, (Math.min(W, H) * 0.42) / Math.max(reach, 100)));
    cx = c.x; cy = c.y;
  }

  let gliding;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function glide(to, toK = k) {
    cancelAnimationFrame(gliding);
    if (still?.matches || !W) { cx = to.x; cy = to.y; k = toK; draw(); return; }
    const from = { cx, cy, k }, t0 = performance.now();
    const stepOn = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 260)), e = 1 - (1 - p) ** 3;
      cx = from.cx + (to.x - from.cx) * e; cy = from.cy + (to.y - from.cy) * e; k = from.k * (toK / from.k) ** e;
      paint();
      if (p < 1) gliding = requestAnimationFrame(stepOn);
    };
    gliding = requestAnimationFrame(stepOn);
  }

  // ---------- Drawing ----------

  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
  }
  const X = (x) => (x - cx) * k + W / 2, Y = (y) => (y - cy) * k + H / 2;
  const inView = (n, m = 60) => { const x = X(n.x), y = Y(n.y); return x > -m && x < W + m && y > -m && y < H + m; };
  const seenRoad = (r, m) => Math.min(X(r.p.x), X(r.q.x)) < W + m && Math.max(X(r.p.x), X(r.q.x)) > -m && Math.min(Y(r.p.y), Y(r.q.y)) < H + m && Math.max(Y(r.p.y), Y(r.q.y)) > -m;

  function lines(list, width, colour, dash = [], cap = "round") {
    if (!list.length) return;
    ctx.beginPath();
    for (const r of list) { ctx.moveTo(X(r.p.x), Y(r.p.y)); ctx.lineTo(X(r.q.x), Y(r.q.y)); }
    ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.lineCap = cap; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
  }
  function shape(points, fill) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  /** A rounded, uneven patch that's always the same for the same place. */
  function patch(n, r, colour) {
    let h = 7;
    for (const ch of n.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const pts = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, d = r * (0.8 + ((h >> (i * 3)) & 7) / 22); return [X(n.x) + Math.cos(a) * d, Y(n.y) + Math.sin(a) * d]; });
    ctx.beginPath();
    pts.forEach((p, i) => { const q = pts[(i + 1) % 9], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!i) { const z = pts[8]; ctx.moveTo((z[0] + p[0]) / 2, (z[1] + p[1]) / 2); } ctx.quadraticCurveTo(p[0], p[1], mx, my); });
    ctx.fillStyle = colour; ctx.fill();
  }

  let boxes = [];
  const clash = (b) => boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  function write(text, x, y, font, colour, angle = 0) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineJoin = "round"; ctx.lineWidth = 3.5; ctx.strokeStyle = theme.halo; ctx.strokeText(text, 0, 0);
    ctx.fillStyle = colour; ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function paint() {
    if (!view || !W || !H) return;
    theme = THEMES[document.documentElement.dataset.theme === "light" ? "light" : "dark"];
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    boxes = []; hits = [];
    ctx.fillStyle = theme.unknown; ctx.fillRect(0, 0, W, H);
    
    // The ground they know, clear of the blank paper round it.
    const reach = Math.max(200 * k, 16), edge = Math.max(60, reach + 10);
    const roadsHere = roads.filter((r) => seenRoad(r, edge)), nodesHere = view.nodes.map((n, i) => ({ n, i })).filter(({ n }) => inView(n, edge));
    lines(roadsHere.filter((r) => r.kind !== "far" && r.kind !== "boat"), reach * 2, theme.land);
    ctx.fillStyle = theme.land; ctx.beginPath();
    for (const { n } of nodesHere) { if (n.how === "heard" || n.how === "passed") continue; ctx.moveTo(X(n.x) + reach, Y(n.y)); ctx.arc(X(n.x), Y(n.y), reach, 0, 7); }
    ctx.fill();
    for (const { n, i } of nodesHere) {
      const r = Math.max(spacing[i] * k, 9);
      if (GREEN[n.kind]) patch(n, r, theme.park);
      else if (n.kind === "wetland") patch(n, r, theme.water);
    }
    for (const b of bodies) {
      shape(b.outline, theme.water);
      for (const o of b.islands ?? []) shape(o, theme.land);
    }
    for (const w of rivers) {
      shape(w.outline, theme.water);
      ctx.beginPath(); w.middle.forEach((p, i) => (i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))));
      ctx.lineWidth = 1.5; ctx.strokeStyle = theme.water; ctx.stroke(); // still there from a long way up
      for (const o of w.islands) shape(o, theme.land);
    }

    built();

    // Streets: the edges first, so crossings run into each other.
    const wide = Math.min(13, Math.max(1.6, 17 * k));
    const by = (f) => roadsHere.filter(f);
    // A bridge is a bridge over the water, and a road again at either end.
    const spans = [], ramps = [];
    for (const r of by((x) => x.kind === "bridge")) {
      const [p, q] = r.p.kind === "bridge" || r.q.kind !== "bridge" ? [r.p, r.q] : [r.q, r.p], d = Math.hypot(q.x - p.x, q.y - p.y);
      const f = p.kind === "bridge" && q.kind === "bridge" ? 1 : Math.min(1, 230 / (d || 1)), mid = { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
      spans.push({ p, q: mid });
      if (f < 1) ramps.push({ p: mid, q });
    }
    const plain = [...by((r) => !r.kind && !r.lane && !r.quiet), ...ramps];
    lines(by((r) => r.kind === "far"), 1.6, theme.path, [7, 6]);
    lines(by((r) => r.kind === "boat"), 1.8, theme.waterText, [1, 6]);
    lines(by((r) => !r.kind && r.quiet && !r.lane), Math.max(1.2, wide * 0.55), theme.casing, [5, 5], "butt");
    if (k > 0.18) lines(by((r) => r.lane && !r.quiet && r.kind !== "far" && r.kind !== "boat"), Math.max(1, wide * 0.3), theme.path);
    lines(plain, wide + 2, theme.casing);
    lines(spans, wide + 5, theme.ink, [], "butt");
    lines(plain, wide, theme.road);
    lines(spans, wide + 1.5, theme.road);
    lines(by((r) => r.kind === "trail"), Math.max(1.4, wide * 0.3), theme.path, [4, 4], "butt");

    // Ways not taken: a street that runs out where they stopped.
    for (const s of view.stubs) {
      const a = view.nodes[s.a], ax = X(a.x), ay = Y(a.y), dx = X(s.x) - ax, dy = Y(s.y) - ay, d = Math.hypot(dx, dy);
      if (!inView(a) || d < 1 || k < 0.06) continue;
      const len = Math.min(Math.max(d * 0.62, 32), 46), ex = ax + (dx / d) * len, ey = ay + (dy / d) * len;
      const fade = ctx.createLinearGradient(ax, ay, ex, ey);
      fade.addColorStop(0.3, theme.fade); fade.addColorStop(1, `${theme.fade}00`);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.lineWidth = wide; ctx.lineCap = "butt"; ctx.strokeStyle = fade; ctx.stroke();
      if (s.step) hits.push({ x: ex, y: ey, r: 14, stub: s });
    }

    if (route && route.length > 1) {
      ctx.beginPath(); route.forEach((i, j) => { const n = view.nodes[i]; if (j) ctx.lineTo(X(n.x), Y(n.y)); else ctx.moveTo(X(n.x), Y(n.y)); });
      ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.lineWidth = Math.max(3, wide * 0.42); ctx.strokeStyle = theme.route; ctx.setLineDash([1, Math.max(7, wide * 0.8)]); ctx.stroke(); ctx.setLineDash([]);
    }

    // Buildings on the corners, then the marks.
    const marks = [];
    for (const { n } of nodesHere) {
      const x = X(n.x), y = Y(n.y), here = !travelling && n.id === view.current;
      if (here || n.id === picked || n.id === view.heading || n.bookmark || n.intel || !n.minor) { marks.push({ n, x, y, here }); continue; }
      if (n.kind === "corner") {
        if (n.how && k > 0.15) { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fillStyle = theme.path; ctx.fill(); }
        if (k > 0.2) hits.push({ x, y, r: 13, n });
      } else if (k > (n.how ? 0.6 : 0.2)) {
        const s = Math.min(18, Math.max(5, 26 * k));
        ctx.beginPath(); ctx.rect(x - s / 2, y - s / 2, s, s);
        if (!n.how) { ctx.fillStyle = theme.block; ctx.fill(); }
        ctx.lineWidth = 1; ctx.strokeStyle = theme.blockEdge; ctx.stroke();
        hits.push({ x, y, r: 12, n });
      }
    }
    const rank = ({ n, here }) => (here ? 0 : n.id === picked ? 1 : n.id === view.heading ? 2 : n.bookmark ? 3 : n.safe ? 4 : !n.how ? 5 : n.how === "seen" ? 6 : n.how === "heard" ? 7 : 8);
    marks.sort((a, b) => rank(a) - rank(b));
    // Marks that would sit on top of a better one shrink to a dot.
    const discs = [];
    for (const m of marks) {
      const crowded = discs.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < 21);
      m.r = m.here ? 12 : crowded ? 4 : 10;
      if (!crowded || m.here) discs.push(m);
      boxes.push({ x0: m.x - m.r, x1: m.x + m.r, y0: m.y - m.r, y1: m.y + m.r });
    }
    // From a long way up the dots would only be a heap.
    const shown = marks.filter((m) => m.r > 4 || k > 0.02);
    for (const m of [...shown].reverse()) disc(m);
    for (const m of shown) hits.push({ x: m.x, y: m.y, r: Math.max(m.r + 6, 16), n: m.n, top: true });

    // Names: the most useful first, and only where there's room (not over the compass and scale).
    boxes.push({ x0: 0, x1: view.surveyed ? 36 + scaleBar(k, 90).px : 26, y0: H - 42, y1: H });
    for (const m of shown) {
      const text = m.n.bookmark ? `★ ${m.n.bookmark}` : m.n.name.replace(/^The /, "");
      const strong = rank(m) < 4;
      if (m.r < 10 && !strong) continue;
      const font = `${strong ? 700 : 600} 12px ${FONT}`;
      ctx.font = font;
      const rowsOf = wrap(text), w = Math.max(...rowsOf.map((r) => ctx.measureText(r).width)), h = rowsOf.length * 14;
      // Below, above, right, left.
      const spots = [[0, m.r + 4 + h / 2], [0, -m.r - 4 - h / 2], [m.r + 5 + w / 2, 0], [-m.r - 5 - w / 2, 0]];
      const box = ([ox, oy]) => ({ x0: m.x + ox - w / 2 - 2, x1: m.x + ox + w / 2 + 2, y0: m.y + oy - h / 2, y1: m.y + oy + h / 2 });
      const spotAt = spots.find((o) => !clash(box(o))) ?? (rank(m) < 2 ? spots[0] : undefined);
      if (!spotAt) continue;
      boxes.push(box(spotAt));
      rowsOf.forEach((r, i) => write(r, m.x + spotAt[0], m.y + spotAt[1] - h / 2 + 7 + i * 14, font, m.here ? theme.here : m.n.how ? theme.quiet : theme.text));
    }
    names(plain);
    builtNames();
    const moving = positionNow();
    if (moving) {
      ctx.save();
      ctx.strokeStyle = theme.route; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(X(moving.origin.x), Y(moving.origin.y)); ctx.lineTo(X(moving.destination.x), Y(moving.destination.y)); ctx.stroke();
      ctx.setLineDash([]);
      const start = travelling.returning
        ? { x: moving.origin.x + (moving.destination.x - moving.origin.x) * travelling.from, y: moving.origin.y + (moving.destination.y - moving.origin.y) * travelling.from }
        : moving.origin;
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(start.x), Y(start.y)); ctx.lineTo(X(moving.x), Y(moving.y)); ctx.stroke();
      ctx.beginPath(); ctx.arc(X(moving.x), Y(moving.y), 8, 0, Math.PI * 2); ctx.fillStyle = theme.here; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = theme.halo; ctx.stroke();
      ctx.restore();
    }
    edging();
    root.dataset.zoom = k.toFixed(4);
  }

  function wrap(text) {
    if (text.length < 17) return [text];
    const words = text.split(" ");
    let best = [text], gap = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" "), b = words.slice(i).join(" "), d = Math.max(a.length, b.length);
      if (d < gap) { gap = d; best = [a, b]; }
    }
    return best;
  }

  const paths = {};
  function disc({ n, x, y, r, here }) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    if (here) {
      ctx.save(); ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(x, y, r + 8, 0, 7); ctx.fillStyle = theme.here; ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    }
    ctx.fillStyle = here ? theme.here : n.how ? theme.land : theme.disc; ctx.fill();
    ctx.lineWidth = n.id === picked || n.id === view.heading ? 3 : n.how ? 1.4 : 1.8;
    ctx.strokeStyle = here ? theme.halo : n.id === picked || n.id === view.heading ? theme.route : n.safe ? theme.safe : n.how ? theme.quiet : theme.ink;
    if (n.how === "heard") ctx.setLineDash([3, 3]);
    ctx.stroke(); ctx.setLineDash([]);
    if (n.intel) {
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7);
      ctx.strokeStyle = INTEL_COLOURS[n.intel.disposition]; ctx.lineWidth = 2.5;
      if (n.intel.stale || n.intel.state === "passing") ctx.setLineDash([4, 4]);
      ctx.stroke(); ctx.restore();
    }
    if (view.gateways?.some(g => g.from === n.id)) {
      ctx.save(); ctx.font = "bold 13px sans-serif"; ctx.fillStyle = theme.route;
      ctx.textAlign = "left"; ctx.fillText("↗", x + r + 2, y - r); ctx.restore();
    }
    if (r < 10) return;
    ctx.save();
    ctx.translate(x - r * 0.62, y - r * 0.62); ctx.scale((r * 1.24) / 24, (r * 1.24) / 24);
    ctx.lineWidth = 2.3; ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = here ? theme.onHere : n.how ? theme.quiet : theme.ink;
    const s = shapeOf(n);
    ctx.stroke((paths[s] ??= new Path2D(SHAPES[s])));
    ctx.restore();
  }

  // ---------- Highways, bridges, dams, lights, ferries and peaks ----------

  const workSeen = (wk, m = 40) => wk.line.some(([x, y]) => X(x) > -m && X(x) < W + m && Y(y) > -m && Y(y) < H + m) ||
    (wk.line.length > 1 && Math.min(...wk.line.map((q) => X(q[0]))) < W && Math.max(...wk.line.map((q) => X(q[0]))) > 0 && Math.min(...wk.line.map((q) => Y(q[1]))) < H && Math.max(...wk.line.map((q) => Y(q[1]))) > 0);
  function trace(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
  }
  /** Drawn under the streets and the marks: in town the streets matter more, so the highways fade back. */
  function built() {
    const here = works.filter((wk) => workSeen(wk));
    const roadW = Math.min(6, Math.max(1.4, 10 * k));
    ctx.save();
    ctx.globalAlpha = k > 0.12 ? 0.45 : 0.9;
    ctx.lineJoin = ctx.lineCap = "round";
    const highways = k > 0.3 ? [] : here.filter((x) => x.kind === "highway");
    for (const wk of highways) { trace(wk.line); ctx.lineWidth = roadW + 1.5; ctx.strokeStyle = theme.casing; ctx.stroke(); }
    for (const wk of highways) { trace(wk.line); ctx.lineWidth = roadW; ctx.strokeStyle = theme.highway; ctx.stroke(); }
    ctx.restore();
    for (const wk of here) {
      if (wk.kind === "ferry") { trace(wk.line); ctx.lineWidth = 1.5; ctx.strokeStyle = theme.waterText; ctx.setLineDash([2, 5]); ctx.stroke(); ctx.setLineDash([]); }
      else if (wk.kind === "bridge") {
        trace(wk.line); ctx.lineCap = "butt"; ctx.lineWidth = Math.max(3, roadW + 3); ctx.strokeStyle = theme.ink; ctx.stroke();
        ctx.lineWidth = Math.max(1.4, roadW); ctx.strokeStyle = theme.highway; ctx.stroke();
      } else if (wk.kind === "dam") { trace(wk.line); ctx.lineCap = "butt"; ctx.lineWidth = Math.max(3.5, 14 * k); ctx.strokeStyle = theme.ink; ctx.stroke(); }
      else if (wk.kind === "peak") {
        const x = X(wk.line[0][0]), y = Y(wk.line[0][1]), s = 7;
        ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y + s * 0.7); ctx.lineTo(x - s, y + s * 0.7); ctx.closePath();
        ctx.fillStyle = theme.disc; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = theme.ink; ctx.stroke();
        boxes.push({ x0: x - s, x1: x + s, y0: y - s, y1: y + s });
      } else if (wk.kind === "lighthouse") {
        const x = X(wk.line[0][0]), y = Y(wk.line[0][1]);
        ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fillStyle = theme.here; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = theme.halo; ctx.stroke();
      }
    }
  }
  /** Their names, after the places' own: shields along the highways, a word by the rest. */
  function builtNames() {
    for (const b of bodies) {
      const x = X(b.label[0]), y = Y(b.label[1]);
      if (x < 40 || x > W - 40 || y < 20 || y > H - 20) continue;
      if (b.kind !== "sea" && k < 0.004) continue;
      const text = b.kind === "sea" ? b.name.toUpperCase() : b.name;
      ctx.font = `italic ${b.kind === "sea" ? 700 : 600} ${b.kind === "sea" ? 13 : 12}px ${FONT}`;
      const w = ctx.measureText(text).width, box = { x0: x - w / 2 - 4, x1: x + w / 2 + 4, y0: y - 9, y1: y + 9 };
      if (clash(box)) continue;
      boxes.push(box);
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = theme.waterText; ctx.fillText(text, x, y); ctx.restore();
    }
    const put = [];
    for (const wk of works) {
      if (!workSeen(wk, 0)) continue;
      if (wk.kind === "highway") {
        if (k > 0.12) continue;
        ctx.font = `700 10px ${FONT}`;
        const w = Math.max(18, ctx.measureText(wk.short).width + 8);
        for (const [px, py] of wk.line) {
          const x = X(px), y = Y(py);
          if (x < 20 || x > W - 20 || y < 20 || y > H - 50) continue;
          if (put.some((o) => o.short === wk.short && Math.hypot(o.x - x, o.y - y) < 240)) continue;
          const box = { x0: x - w / 2, x1: x + w / 2, y0: y - 8, y1: y + 8 };
          if (clash(box)) continue;
          boxes.push(box); put.push({ short: wk.short, x, y });
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(box.x0, box.y0, w, 16, 4) : ctx.rect(box.x0, box.y0, w, 16);
          ctx.fillStyle = theme.shield; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = theme.highway; ctx.stroke();
          ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = theme.text; ctx.fillText(wk.short, x, y + 0.5); ctx.restore();
        }
        continue;
      }
      if (wk.kind === "ferry" || (wk.kind !== "peak" && k < (wk.kind === "lighthouse" ? 0.006 : 0.012))) continue;
      const mid = wk.line.length > 1 ? [(wk.line[0][0] + wk.line[1][0]) / 2, (wk.line[0][1] + wk.line[1][1]) / 2] : wk.line[0];
      const x = X(mid[0]), y = Y(mid[1]);
      const font = wk.kind === "peak" ? `700 11px ${FONT}` : `italic 600 10px ${FONT}`;
      ctx.font = font;
      const w = ctx.measureText(wk.name).width;
      const spots = [[0, 16], [0, -16], [w / 2 + 10, 0], [-w / 2 - 10, 0]];
      const box = ([ox, oy]) => ({ x0: x + ox - w / 2 - 2, x1: x + ox + w / 2 + 2, y0: y + oy - 7, y1: y + oy + 7 });
      const spot = spots.find((o) => !clash(box(o)));
      if (!spot) continue;
      boxes.push(box(spot));
      write(wk.name, x + spot[0], y + spot[1], font, wk.kind === "peak" ? theme.text : theme.quiet);
    }
  }

  /** Street, river and neighbourhood names, along and among everything else. */
  function names(streets) {
    if (k < 0.16) {
      // From further off, the neighbourhoods matter more than the streets.
      view.zones.forEach((name, z) => {
        const own = view.nodes.filter((n) => n.zone === z);
        if (!own.length) return;
        const x = X(own.reduce((t, n) => t + n.x, 0) / own.length), y = Y(own.reduce((t, n) => t + n.y, 0) / own.length) - 24, text = name.toUpperCase();
        ctx.font = `700 11px ${FONT}`;
        const w = ctx.measureText(text).width, b = { x0: x - w / 2 - 6, x1: x + w / 2 + 6, y0: y - 9, y1: y + 9 };
        if (clash(b)) return;
        boxes.push(b);
        write(text, x, y, ctx.font, theme.zone);
      });
    }
    for (const w of rivers) {
      ctx.font = `italic 600 12px ${FONT}`;
      const len = ctx.measureText(w.name).width;
      let best;
      for (let i = 2; i < w.middle.length - 2; i++) {
        const p = w.middle[i], x = X(p[0]), y = Y(p[1]);
        if (x < len / 2 || x > W - len / 2 || y < 30 || y > H - 30) continue;
        const a = w.middle[i - 2], b = w.middle[i + 2], d = Math.hypot(x - W / 2, y - H / 2);
        let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (angle > Math.PI / 2) angle -= Math.PI; else if (angle < -Math.PI / 2) angle += Math.PI;
        const hw = (Math.abs(Math.cos(angle)) * len + 14) / 2, hh = (Math.abs(Math.sin(angle)) * len + 14) / 2, box = { x0: x - hw, x1: x + hw, y0: y - hh, y1: y + hh };
        if ((!best || d < best.d) && !clash(box)) best = { x, y, d, angle, box };
      }
      if (!best) continue;
      boxes.push(best.box);
      ctx.save(); ctx.translate(best.x, best.y); ctx.rotate(best.angle); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = theme.waterText; ctx.fillText(w.name, 0, 0); ctx.restore();
    }
    if (k < 0.22) return;
    const put = new Map();
    for (const r of streets) {
      if (!r.name) continue;
      const x = (X(r.p.x) + X(r.q.x)) / 2, y = (Y(r.p.y) + Y(r.q.y)) / 2;
      if (x < 10 || x > W - 10 || y < 10 || y > H - 10 || (put.get(r.name) ?? []).some((o) => Math.hypot(o.x - x, o.y - y) < 260)) continue;
      ctx.font = `600 10px ${FONT}`;
      let angle = Math.atan2(r.q.y - r.p.y, r.q.x - r.p.x);
      if (angle > Math.PI / 2 + 0.01) angle -= Math.PI; else if (angle < -Math.PI / 2 + 0.01) angle += Math.PI;
      const len = ctx.measureText(r.name).width, hw = (Math.abs(Math.cos(angle)) * len + 8) / 2, hh = (Math.abs(Math.sin(angle)) * len + 8) / 2;
      const b = { x0: x - hw, x1: x + hw, y0: y - hh, y1: y + hh };
      if (clash(b)) continue;
      boxes.push(b);
      put.set(r.name, [...(put.get(r.name) ?? []), { x, y }]);
      write(r.name, x, y, ctx.font, theme.quiet, angle);
    }
  }

  /** North, and how far is far. */
  function edging() {
    const x = 12, y = H - 12;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = theme.quiet; ctx.lineWidth = 1.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + 4, y - 16); ctx.lineTo(x + 8, y); ctx.lineTo(x + 4, y - 3); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    ctx.font = `700 10px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText("N", x + 4, y - 19);
    if (view.surveyed) {
      const s = scaleBar(k, 90);
      ctx.beginPath(); ctx.moveTo(x + 20, y - 5); ctx.lineTo(x + 20, y); ctx.lineTo(x + 20 + s.px, y); ctx.lineTo(x + 20 + s.px, y - 5); ctx.stroke();
      ctx.textAlign = "left"; ctx.fillText(s.label, x + 23, y - 6);
    }
    ctx.restore();
  }

  // ---------- One place ----------

  function closeCard() { picked = undefined; card.hidden = true; card.replaceChildren(); }
  const button = (html, fn, cls = "") => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.innerHTML = html; b.addEventListener("click", fn); return b; };
  const line = (cls, text) => { const p = document.createElement("p"); p.className = cls; p.textContent = text; return p; };
  function header(title, how) {
    const h = document.createElement("header"), b = document.createElement("strong");
    if (how) h.insertAdjacentHTML("beforeend", badge(how));
    b.textContent = title;
    h.append(b, button(icon("plus", "x"), () => { closeCard(); draw(); }, "map-btn"));
    h.lastChild.setAttribute("aria-label", "Close");
    return h;
  }
  const moves = (n) => (n.steps === 1 ? "1 move" : `${n.steps} moves`);

  function pickStub(s) {
    closeCard();
    const go = document.createElement("div");
    go.className = "map-acts";
    go.append(button(s.steps === 1 ? `Go ${s.step}` : `Go ${s.step} (${s.steps} moves)`, () => { closeCard(); beforeMove(); run(s.step); }, "main"));
    card.replaceChildren(header("Somewhere new"), go);
    card.hidden = false;
    draw();
  }
  function pick(n) {
    picked = n.id;
    const about = document.createElement("div"), acts = document.createElement("div");
    about.className = "map-about"; acts.className = "map-acts";
    about.append(line("what", view.zones[n.zone]));
    if (n.intel) about.append(line("intel", intelText(n.intel)));
    const here = !travelling && n.id === view.current;
    if (travelling && !travelling.paused) {
      const change = button(`${icon("route", "sm")}Change destination`, () => { closeCard(); listing.hidden = true; navigation.send(`navigate to ${n.room}`); }, "main");
      change.disabled = travelling.canChangeDestination === false;
      acts.append(change);
    } else if (n.step && n.steps === 1) acts.append(button(`Go ${n.step}`, () => { closeCard(); beforeMove(); run(n.step); }, "main"));
    if (!travelling && view.current && !here && n.steps !== 1) acts.append(button(`${icon("walk", "sm")}Travel there${n.steps ? ` · ${moves(n)}` : ""}`, () => { closeCard(); beforeMove(); run(`auto ${n.room}`, `travel to ${n.name}`); }, "main"),
      button(`${icon("route", "sm")}Head there`, () => { closeCard(); beforeMove(); run(`navigate to ${n.room}`); }));
    acts.append(button(n.bookmark ? `${icon("pencil", "sm")}Rename` : `${icon("bookmark", "sm")}Bookmark`, () => {
      const label = prompt("Name this place:", n.bookmark || n.name);
      if (label?.trim()) run(`bookmark ${label.trim().slice(0, 40)} at ${n.room}`);
    }));
    if (view.current && others().length) acts.append(button(`${icon("share", "sm")}Share`, () => run(`share map at ${n.room}`)));
    const connections = document.createElement("div");
    connections.className = "map-connections";
    for (const g of view.gateways ?? []) {
      if (g.from !== n.id) continue;
      connections.append(line("what", `${g.dir}: ${g.name} — ${g.regionName}${g.hours ? ` · ${g.hours}h on foot` : ""}`));
      const buttons = document.createElement("div"); buttons.className = "map-acts";
      const show = button("", () => { closeCard(); ask({ type: "map", region: g.region }); });
      show.textContent = `View ${g.regionName}`;
      buttons.append(show);
      if (travelling && !travelling.paused) {
        const change = button("Head to crossing", () => { closeCard(); navigation.send(`navigate to ${g.via}`); });
        change.disabled = travelling.canChangeDestination === false; buttons.append(change);
      } else if (g.step && !travelling) buttons.append(button(`Go ${g.step}`, () => { closeCard(); beforeMove(); run(g.step); }, "main"));
      else if (view.current) buttons.append(button("Head to crossing", () => { closeCard(); beforeMove(); run(`navigate to ${g.via}`); }));
      connections.append(buttons);
    }
    card.replaceChildren(header(n.bookmark ? `★ ${n.bookmark}` : n.name, n), about, connections, acts);
    card.hidden = false;
    ask({ type: "place", id: n.id });
    draw();
  }
  /** What they remember of it, once the server has said. */
  function describe(c) {
    if (c.id !== picked) return;
    const about = card.querySelector(".map-about"), n = nodeById(c.id);
    if (!about) return;
    about.replaceChildren(line("what", c.what.replace(/^./, (x) => x.toUpperCase())));
    if (c.intel) about.append(line("intel", intelText(c.intel)));
    if (n?.bookmark && n.bookmark !== c.name) about.prepend(line("real", c.name));
    if (c.how === "heard") about.append(line("how", `${c.by ? c.by.replace(/^./, (x) => x.toUpperCase()) : "Someone"} told you about it.`));
    if (c.how === "seen") about.append(line("how", c.by ? `Seen from ${c.by.replace(/^(The|An?) /, (x) => x.toLowerCase())}.` : "Seen from a height."));
    if (c.desc) about.append(line("desc", c.desc));
    if (c.rooms && (c.id !== view.current || travelling)) {
      const rooms = document.createElement("div");
      rooms.className = "map-rooms";
      for (const r of c.rooms) rooms.append(button("", () => { closeCard(); if (travelling) navigation.send(`navigate to ${r.id}`); else { beforeMove(); run(`navigate to ${r.id}`); } }));
      [...rooms.children].forEach((b, i) => { b.textContent = c.rooms[i].name.replace(`${c.name}, `, "").replace(/^./, (x) => x.toUpperCase()); });
      about.append(rooms);
    }
  }

  // ---------- Every place ----------

  function rows() {
    const count = (how) => findPlaces(view, "", how).length;
    $(".map-kinds").replaceChildren(...["all", "been", "seen", "heard", "passed", "marked"].filter((h) => h === "all" || h === filter || count(h)).map((h) => {
      const b = button("", () => { filter = h; rows(); });
      b.textContent = `${h === "all" ? "All" : h === "marked" ? "★" : HOW[h]} ${count(h)}`;
      b.setAttribute("aria-pressed", String(filter === h));
      return b;
    }));
    const found = findPlaces(view, find.value, filter);
    $(".map-rows").replaceChildren(...found.slice(0, 200).map((n) => {
      const b = button(badge(n), () => { listing.hidden = true; const at = Math.max(k, 0.12); pick(n); glide({ x: n.x, y: n.y + card.offsetHeight / 2 / at }, at); });
      const name = document.createElement("span"), small = document.createElement("small"), much = document.createElement("i");
      name.textContent = n.bookmark && n.bookmark !== n.name ? `★ ${n.bookmark}` : n.bookmark ? `★ ${n.name}` : n.name;
      small.textContent = (n.bookmark && n.bookmark !== n.name ? n.name : view.zones[n.zone]) + (view.gateways?.some(g => g.from === n.id) ? " · route to another region" : "");
      if (n.intel) small.textContent += ` · ${n.intel.disposition}: ${n.intel.label}${n.intel.stale ? " (old report)" : ""}`;
      much.textContent = !travelling && n.id === view.current ? "here" : n.steps ? moves(n) : "";
      name.append(small);
      b.append(name, much);
      return b;
    }));
    if (!found.length) $(".map-rows").append(line("none", "Nowhere you know."));
  }

  // ---------- Hands on it ----------

  function zoom(f, x = W / 2, y = H / 2) {
    cancelAnimationFrame(gliding);
    const to = Math.min(1.6, Math.max(0.002, k * f)), mx = cx + (x - W / 2) / k, my = cy + (y - H / 2) / k;
    cx = mx - (x - W / 2) / to; cy = my - (y - H / 2) / to; k = to;
    draw();
  }
  const actions = {
    back: () => { if (travelling?.canTurnBack) navigation.send("turn back"); },
    in: () => zoom(1.5), out: () => zoom(1 / 1.5),
    here: () => { followTravel = true; if (view?.current || positionNow()) glide(centre(), Math.max(k, 0.25)); else if (view) ask({ type: "map" }); },
    list: () => { closeCard(); listing.hidden = false; filter = "all"; find.value = ""; rows(); if (!matchMedia("(pointer: coarse)").matches) find.focus(); },
    unlist: () => { listing.hidden = true; draw(); },
    grow: () => {
      const big = root.classList.toggle("big"), b = $('[data-do="grow"]');
      b.setAttribute("aria-label", big ? "Smaller map" : "Bigger map"); b.title = big ? "Smaller map" : "Bigger map";
    },
  };
  root.addEventListener("click", (ev) => { const b = ev.target.closest?.("[data-do]"); if (b && !b.disabled && view) actions[b.dataset.do](); });
  regionSel.addEventListener("change", () => { followTravel = false; closeCard(); ask({ type: "map", region: regionSel.value }); });
  find.addEventListener("input", rows);
  root.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      if (!listing.hidden) actions.unlist(); else if (!card.hidden) { closeCard(); draw(); } else if (root.classList.contains("big")) actions.grow(); else return;
      ev.stopPropagation();
    }
    if (ev.target !== canvas) return;
    const by = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[ev.key];
    if (by) { followTravel = false; cx += by[0] / k; cy += by[1] / k; draw(); ev.preventDefault(); }
    if (ev.key === "+" || ev.key === "=") zoom(1.5);
    if (ev.key === "-") zoom(1 / 1.5);
  });
  const touches = new Map();
  let moved = false;
  const at = (ev) => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  canvas.addEventListener("wheel", (ev) => { ev.preventDefault(); const p = at(ev); zoom(Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0016)), p.x, p.y); }, { passive: false });
  canvas.addEventListener("pointerdown", (ev) => {
    canvas.setPointerCapture?.(ev.pointerId);
    if (!touches.size) moved = false;
    touches.set(ev.pointerId, { ...at(ev), x0: at(ev).x, y0: at(ev).y });
    cancelAnimationFrame(gliding);
  });
  canvas.addEventListener("pointermove", (ev) => {
    const t = touches.get(ev.pointerId);
    if (!t) return;
    const p = at(ev), rest = [...touches].filter(([id]) => id !== ev.pointerId).map(([, o]) => o);
    if (!moved && !rest.length && Math.hypot(p.x - t.x0, p.y - t.y0) < 7) return;
    moved = true; followTravel = false;
    if (rest.length) {
      const o = rest[0], was = Math.hypot(t.x - o.x, t.y - o.y) || 1, now = Math.hypot(p.x - o.x, p.y - o.y) || 1;
      zoom(now / was, (p.x + o.x) / 2, (p.y + o.y) / 2);
      cx -= (p.x - t.x) / 2 / k; cy -= (p.y - t.y) / 2 / k;
    } else { cx -= (p.x - t.x) / k; cy -= (p.y - t.y) / k; }
    t.x = p.x; t.y = p.y;
    draw();
  });
  const lift = (ev) => {
    if (!touches.delete(ev.pointerId) || touches.size || moved || ev.type !== "pointerup") return;
    const p = at(ev);
    // The nearest thing under the finger, marks before corners.
    const near = hits.map((h) => ({ h, d: Math.hypot(h.x - p.x, h.y - p.y) })).filter((o) => o.d <= o.h.r).sort((a, b) => Number(!!b.h.top) - Number(!!a.h.top) || a.d - b.d)[0]?.h;
    if (near?.n) pick(near.n);
    else if (near?.stub) pickStub(near.stub);
    else { closeCard(); draw(); }
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);

  new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (w === W && h === H) return;
    W = w; H = h;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    if (!framed) frame();
    paint(); // at once: a resized canvas is blank
  }).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /** The place with this room, for other panels: some of them only know its name. */
  const nodeFor = (room, name) => view?.nodes.find((n) => n.room === room || n.id === room) ?? view?.nodes.find((n) => n.name === name);
  function show(room, name) {
    const n = nodeFor(room, name);
    if (!n) return;
    listing.hidden = true;
    pick(n);
    const at = Math.max(k, 0.12);
    glide({ x: n.x, y: n.y + card.offsetHeight / 2 / at }, at);
  }

  return { update, travel, describe, show, navigation, has: (room, name) => !!nodeFor(room, name), loading: () => root.classList.add("loading") };
}
