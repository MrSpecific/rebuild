// The sky in the top bar: where the sun or moon stands, and the weather where you are.
// Both move only when something changes: the sun runs along its arc to the new hour, and new
// weather drifts in, falls for a few seconds and then holds still.

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** The sun is above the ground between these hours, the moon for the rest. */
const RISE = 5.5, SET = 19.5;
const SWEEP_MS = 1800, LIVELY_MS = 7000;
/** How often the sun creeps along by itself, between messages from the server. */
const DRIFT_MS = 15_000;

export const hourOf = (at) => ((at / HOUR) % 24 + 24) % 24;

/** The same parts of the day as dayCycle() in src/engine/daylight.ts. */
export function partOf(at) {
  const h = hourOf(at);
  return h < 5 ? "night" : h < 8 ? "dawn" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 20 ? "evening" : "night";
}
/** "Day 12, evening", as clockText() in src/engine/ui.ts says it. */
export const clockText = (at) => `Day ${Math.floor(at / DAY) % 1000}, ${partOf(at)}`;

/** "18:15", for somebody with a watch. */
export const exactText = (at) => {
  const m = Math.floor(hourOf(at) * 60 + 1e-6) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** Which of them is up, and where on the 36 by 24 picture. */
export function bodyAt(at) {
  const h = hourOf(at), sun = h >= RISE && h < SET;
  const along = sun ? (h - RISE) / (SET - RISE) : ((h - SET + 24) % 24) / (24 - SET + RISE);
  return { sun, x: 5 + 26 * along, y: 23 - 14 * Math.sqrt(Math.max(0, Math.sin(Math.PI * along))) };
}

/** The lit part of a moon of radius r at 0,0. Phase 0 is new, 0.5 full, as in moonPhase() in src/engine/light.ts. */
export function moonPath(phase, r = 5) {
  const waxing = phase < 0.5, c = Math.cos(2 * Math.PI * phase);
  // Outer edge down the lit side, then back up along the shadow's edge.
  return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${(Math.abs(c) * r).toFixed(2)} ${r} 0 0 ${(c > 0) === waxing ? 0 : 1} 0 ${-r}z`;
}

const CLOUD = '<path class="cloudline" d="M7 14h10a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.7 1.4A2.9 2.9 0 0 0 7 14z"/>';
const drops = (xs, d) => xs.map((x, i) => `<path class="drop" style="--n:${i}" d="M${x} ${d}"/>`).join("");
const PICTURES = {
  sun: '<g class="rays"><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g><circle cx="12" cy="12" r="4"/>',
  stars: '<path class="star" style="--n:0" d="M8 4.5v6M5 7.5h6"/><path class="star" style="--n:1" d="M17 10v5M14.5 12.5h5"/><path class="star" style="--n:2" d="M8.5 16.5v4M6.5 18.5h4"/>',
  cloudy: '<path class="cloudline" d="M7 18.5h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.6A3.3 3.3 0 0 0 7 18.5z"/>',
  fog: '<path class="bank" style="--n:0" d="M4 8h16"/><path class="bank" style="--n:1" d="M6 12h12"/><path class="bank" style="--n:2" d="M4 16h16"/><path class="bank" style="--n:3" d="M8 20h8"/>',
  drizzle: CLOUD + drops([9, 15], "17.5v1.5"),
  rain: CLOUD + drops([8.5, 12.5, 16.5], "17l-1 3"),
  storm: CLOUD + '<path class="bolt" d="M12.5 15l-2 3.5h3l-1.5 3"/>' + drops([7.5, 17], "17l-1 3"),
  snow: CLOUD + '<g stroke-width="2.4">' + drops([8, 12, 16], "18h.01") + drops([10, 14], "21.5h.01") + "</g>",
  heatwave: '<circle cx="12" cy="8" r="3.5"/><path d="M12 1.5v1M5.5 8h-1M19.5 8h-1M7.4 3.4l-.7-.7M16.6 3.4l.7-.7"/><path class="shimmer" style="--n:0" d="M4 16.5q2-2 4 0t4 0 4 0 4 0"/><path class="shimmer" style="--n:1" d="M4 20.5q2-2 4 0t4 0 4 0 4 0"/>',
  indoors: '<path d="M4 11.5 12 5l8 6.5M6.5 10v9.5h11V10"/>',
};
/** Which picture goes with the weather: a clear sky has the sun by day and stars by night. */
export function pictureFor(kind, at) {
  if (!kind) return "indoors";
  if (kind === "clear") return bodyAt(at).sun ? "sun" : "stars";
  return PICTURES[kind] ? kind : "cloudy";
}

/**
 * @param box a button with nothing in it
 */
export function mountSky(box) {
  // A little window: the sky behind takes its colour from the part of the day, whatever the theme.
  box.innerHTML = '<svg class="dial" viewBox="0 0 36 24" aria-hidden="true"><defs><clipPath id="skyClip"><rect x="1" y="1" width="34" height="22" rx="5"/></clipPath>'
    + ["day", "low", "dark"].map((id) => `<linearGradient id="sky-${id}" x2="0" y2="1"><stop class="${id}1"/><stop class="${id}2" offset=".8"/></linearGradient>`).join("") + "</defs>"
    + '<g clip-path="url(#skyClip)"><path class="back" fill="url(#sky-day)" d="M0 0h36v24H0z"/><path class="back low" fill="url(#sky-low)" d="M0 0h36v24H0z"/><path class="back dark" fill="url(#sky-dark)" d="M0 0h36v24H0z"/>'
    + '<path class="night" d="M7 5h.01M13 9.5h.01M18 4h.01M24 8h.01M30 5h.01M31 13h.01M5 13h.01"/>'
    + '<g class="sunbody"><circle r="4.4"/><path d="M0-7.6v1.1M0 7.6v-1.1M-7.6 0h1.1M7.6 0h-1.1M-5.4-5.4l.8.8M5.4 5.4l-.8-.8M-5.4 5.4l.8-.8M5.4-5.4l-.8.8"/></g><g class="moonbody"><circle r="5"/><path/></g>'
    + '<path class="ground" d="M0 20q9-2.5 18-.6t18-.9V24H0z"/></g><rect class="frame" x="1" y="1" width="34" height="22" rx="5"/></svg>'
    + '<span class="skytime"></span><span class="skyclock"></span><span class="wx" aria-hidden="true"></span><span class="skyweather"></span>';
  const [dial, time, watch, wx, words] = box.children;
  const sun = dial.querySelector(".sunbody"), moon = dial.querySelector(".moonbody");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let sky = null, heardAt = 0, shown, frame = 0, picture = "", lastOutdoors = "", calm = 0;

  const nowAt = () => sky.at + (Date.now() - heardAt) * sky.scale;

  function place(at) {
    shown = at;
    const b = bodyAt(at), part = partOf(at);
    const up = b.sun ? sun : moon;
    up.setAttribute("transform", `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)})`);
    sun.style.display = b.sun ? "" : "none";
    moon.style.display = b.sun ? "none" : "";
    dial.dataset.part = part;
  }
  /** Run the sun along to `at`. Whole days in between are skipped. */
  function sweep(at) {
    cancelAnimationFrame(frame);
    const gap = at - shown;
    if (shown === undefined || still.matches || gap < 0 || gap < HOUR / 4) return place(at);
    const from = at - gap % DAY, start = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - start) / SWEEP_MS)), eased = k * k * (3 - 2 * k);
      place(from + (at - from) * eased);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  function weather(name) {
    if (name === picture) return;
    const first = !picture;
    picture = name;
    // Stepping in and out of doors is no news; different weather is.
    const news = name !== "indoors" && name !== lastOutdoors;
    if (name !== "indoors") lastOutdoors = name;
    for (const old of wx.querySelectorAll(".leaving")) old.remove();
    const old = wx.firstElementChild;
    if (old && !still.matches) { old.classList.add("leaving"); setTimeout(() => old.remove(), 600); } else old?.remove();
    const next = document.createElement("span");
    next.className = first ? "pic" : "pic coming";
    next.innerHTML = `<svg viewBox="0 0 24 24" data-sky="${name}">${PICTURES[name]}</svg>`;
    wx.append(next);
    clearTimeout(calm);
    wx.classList.toggle("lively", news);
    if (news) calm = setTimeout(() => wx.classList.remove("lively"), LIVELY_MS);
  }
  function draw() {
    if (!sky) return;
    const at = nowAt(), clock = clockText(at), exact = sky.by ? exactText(at) : "";
    sweep(at);
    weather(pictureFor(sky.kind, at));
    if (time.textContent !== clock) time.textContent = clock;
    if (watch.textContent !== exact) watch.textContent = exact;
    const said = sky.text ?? "";
    if (words.textContent !== said) words.textContent = said;
    const label = `${clock}${exact ? `, ${exact} by ${sky.by}` : ""}. ${sky.text ? `Weather here: ${sky.text}` : "Indoors"}`;
    if (box.title !== label) { box.title = label; box.setAttribute("aria-label", label); }
  }
  setInterval(() => { if (!document.hidden) draw(); }, DRIFT_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });

  return {
    /** @param view panel.sky  @param text panel.weather, unset indoors */
    update(view, text) {
      if (!view) return;
      sky = { ...view, text };
      heardAt = Date.now();
      if (view.moon !== undefined) moon.lastElementChild.setAttribute("d", moonPath(view.moon));
      box.hidden = false;
      draw();
    },
  };
}
