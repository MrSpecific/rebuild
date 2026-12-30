/** The Journal panel: what you have on, and what you've seen and done. Drawn from jobsView, storyView and fullJournal (src/engine/journal-view.ts). */
import { icon } from "./item-panels.js";

const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const button = (label, click, cls) => { const b = el("button", label, cls); b.type = "button"; b.addEventListener("click", click); return b; };

/** What each kind of page is called, its icon, and what goes before the name of whatever it's about. */
export const KINDS = {
  job: { name: "Jobs", icon: "check" },
  person: { name: "People", icon: "person", lead: "Met " },
  place: { name: "Places", icon: "pin", lead: "Came to " },
  deed: { name: "Deeds", icon: "star" },
  sight: { name: "Sights", icon: "eye" },
  read: { name: "Read", icon: "note" },
  news: { name: "News", icon: "radio" },
  self: { name: "You", icon: "heart" },
};
/** "The Rail Yard" in the middle of a sentence. */
export const midway = (name) => name.replace(/^(The|An?) /, (x) => x.toLowerCase());

/** How many pages there are of each kind, in the order they're offered. */
export function kindCounts(view) {
  const n = {};
  for (const d of view?.days ?? []) for (const e of d.entries) n[e.kind] = (n[e.kind] ?? 0) + 1;
  return Object.keys(KINDS).filter((k) => n[k]).map((k) => ({ kind: k, count: n[k] }));
}

/** The days to show: only `kind`, at most `limit` entries, and places come to one after another on one line. */
export function pagesOf(view, kind = "all", limit = Infinity) {
  const days = [];
  let left = limit, more = 0;
  for (const d of view?.days ?? []) {
    const wanted = d.entries.filter((e) => kind === "all" || e.kind === kind), taken = wanted.slice(0, Math.max(0, left));
    left -= taken.length; more += wanted.length - taken.length;
    const rows = [];
    for (const e of taken) {
      const last = rows.at(-1);
      if (e.kind === "place" && last?.kind === "place" && last.part === e.part) last.places.push(e);
      else rows.push(e.kind === "place" ? { kind: "place", part: e.part, places: [e] } : e);
    }
    if (rows.length) days.push({ day: d.day, rows });
  }
  return { days, more };
}

const STEP = 60;

/**
 * `run` plays a command; `ask` sends a question without one; `leave` runs before setting off
 * somewhere; `findOnMap(room, name)` returns a function that shows it, if the map has it; `counted`
 * hears how many jobs are on, and whether one can be handed in.
 */
export function mountJournal(root, { run, ask, leave = () => {}, findOnMap = () => undefined, counted = () => {} }) {
  let tab = localStorage.getItem("rebuild.journal") === "pages" ? "pages" : "jobs";
  let jobs, stories, view, pages, loaded, kind = "all", limit = STEP, visible = false, storiesOld = true;
  const open = new Set();

  const tabs = el("div", null, "jr-tabs"), body = el("div", null, "jr-body");
  tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Jobs or journal");
  const count = el("small");
  const pick = (id, label, name) => { const b = button("", () => { tab = id; localStorage.setItem("rebuild.journal", id); sync(); draw(); }); b.dataset.view = id; b.append(icon(name), el("span", label)); tabs.append(b); return b; };
  pick("jobs", "Jobs", "check").append(count);
  pick("pages", "Journal", "note");
  root.replaceChildren(tabs, body);

  /** Ask for whatever's on show and out of date. */
  function sync() {
    if (!visible) return;
    if (tab === "jobs" && storiesOld && ask({ type: "stories" })) storiesOld = false;
    if (tab === "pages" && pages !== undefined && loaded !== pages && ask({ type: "journal" })) loaded = pages;
  }
  new IntersectionObserver((seen) => { visible = seen.at(-1).isIntersecting; sync(); }).observe(root);

  /** A row that opens to say more. Which ones are open outlasts a redraw. */
  function opens(id, head, more, cls) {
    if (!more.length) { const n = el("div", null, cls); n.append(head); return n; }
    const d = el("details", null, cls), s = el("summary");
    d.open = open.has(id); d.dataset.id = id;
    d.addEventListener("toggle", () => { if (d.open) open.add(id); else open.delete(id); });
    s.append(head, icon("chev", "jr-chev")); d.append(s, ...more);
    return d;
  }

  function job(j) {
    const head = el("div", null, "jr-head"), under = el("small", null, "jr-under");
    head.append(el("b", j.title));
    if (j.ready) under.append(el("span", "Ready to hand in", "good"));
    if (j.late) under.append(el("span", "Overdue", "bad")); else if (j.due) under.append(el("span", `Due ${j.due.replace("by tomorrow", "tomorrow")}`));
    if (j.with) under.append(el("span", `With ${j.with.join(", ")}`));
    if (under.childNodes.length) head.append(under);
    const card = el("article", null, `jr-job${j.ready ? " ready" : ""}`);
    const more = j.about ? [el("p", j.about, "jr-about")] : [];
    if (j.back && !j.ready) more.push(el("p", j.back, "jr-back"));
    card.append(opens(`job:${j.id}`, head, more, "jr-open"));
    const goals = el("ul", null, "jr-goals");
    for (const g of j.goals) {
      const li = el("li", null, g.have >= g.need ? "done" : ""), box = el("i", null, "jr-box");
      if (g.have >= g.need) box.append(icon("check"));
      li.append(box, el("span", g.label));
      li.setAttribute("aria-label", `${g.label}: ${g.have} of ${g.need}`);
      if (g.need > 1) li.append(el("small", `${g.have}/${g.need}`));
      goals.append(li);
    }
    card.append(goals);
    if (j.back && j.ready) card.append(el("p", j.back, "jr-back"));
    const controls = el("div", null, "jr-controls");
    const star = button(j.starred ? "★ Starred" : "☆ Star", () => run(`${j.starred ? "unfocus" : "focus"} ${j.id}`, `${j.starred ? "unstar" : "focus on"} ${j.title}`), "jr-star");
    star.dataset.jobAction = `star:${j.id}`;
    star.setAttribute("aria-pressed", String(!!j.starred));
    star.setAttribute("aria-label", `${j.starred ? "Unstar" : "Star"} ${j.title}`);
    controls.append(star);
    if (j.abandon) {
      const abandon = button("Abandon…", () => run(j.abandon, `abandon ${j.title}`), "jr-abandon");
      abandon.dataset.jobAction = `abandon:${j.id}`;
      controls.append(abandon);
    }
    card.append(controls);
    if (j.go) {
      const b = button("", () => { leave(); run(`navigate to ${j.go.room}`, `navigate to ${midway(j.go.name)}`); }, "jr-go");
      b.append(icon("pin"), el("span", `${j.go.heading ? "Heading for" : "Head for"} ${midway(j.go.name)}`));
      if (j.go.heading) b.disabled = true;
      card.append(b);
    }
    return card;
  }

  function story(s) {
    const n = el("article", null, "jr-story");
    n.append(el("b", s.title), el("p", s.text));
    if (s.share !== undefined) {
      const bar = el("div", null, "jr-bar"), fill = el("i");
      fill.style.width = `${Math.round(s.share * 100)}%`;
      bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", s.title); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100"); bar.setAttribute("aria-valuenow", String(Math.round(s.share * 100)));
      bar.append(fill); n.append(bar);
    }
    if (s.contest) {
      const [a, b] = s.contest.sides, pull = el("div", null, "jr-pull"), mark = el("i");
      mark.style.left = `${Math.round((s.contest.at + 1) * 50)}%`;
      pull.append(mark);
      pull.setAttribute("role", "img");
      pull.setAttribute("aria-label", Math.abs(s.contest.at) < 0.1 ? "Even" : `Leaning toward ${midway((s.contest.at < 0 ? a : b).name)}`);
      const sides = el("div", null, "jr-sides");
      for (const x of [a, b]) {
        const side = el("span", x.name);
        if (x.who.length) side.append(el("small", x.who.join(", ")));
        if (x.yours) side.className = "yours";
        sides.append(side);
      }
      n.append(pull, sides);
    }
    if (s.helped) n.append(el("small", "You've had a hand in this."));
    return n;
  }

  function drawJobs() {
    const out = [];
    if (!jobs) return [el("span", null, "skel"), el("span", null, "skel")];
    out.push(...jobs.map(job));
    if (!jobs.length) out.push(el("p", "Nobody's waiting on you.", "jr-none"));
    if (stories?.length) out.push(el("h4", "Going on around here"), ...stories.map(story));
    return out;
  }

  function place(e) {
    const show = e.room && findOnMap(e.room, e.text);
    return show ? button(midway(e.text), show, "jr-place") : el("span", midway(e.text));
  }

  function page(e, id) {
    const line = el("div", null, "jr-line"), text = el("div", null, "jr-text"), k = KINDS[e.kind] ?? KINDS.self;
    line.append(icon(k.icon, `jr-i-${e.kind}`), text);
    if (e.places) {
      text.append(k.lead);
      e.places.forEach((p, i) => { if (i) text.append(i === e.places.length - 1 ? " and " : ", "); text.append(place(p)); });
    } else text.append(k.lead ?? "", el(e.kind === "person" || e.kind === "job" ? "b" : "span", k.lead ? midway(e.text) : e.text));
    const under = [e.where, e.part].filter(Boolean).join(" · ");
    if (under) text.append(el("small", under));
    return opens(id, line, e.more ? [el("p", e.more, "jr-more")] : [], "jr-page");
  }

  function drawPages() {
    if (!view) return [el("span", null, "skel"), el("span", null, "skel"), el("span", null, "skel")];
    const kinds = kindCounts(view), out = [];
    if (!kinds.length) return [el("p", "The first page is still blank.", "jr-none")];
    if (kind !== "all" && !kinds.some((k) => k.kind === kind)) kind = "all";
    if (kinds.length > 1) {
      const row = el("div", null, "jr-kinds");
      row.setAttribute("role", "group"); row.setAttribute("aria-label", "Show");
      for (const k of [{ kind: "all" }, ...kinds]) {
        const b = button(k.kind === "all" ? "All" : `${KINDS[k.kind].name} ${k.count}`, () => { kind = k.kind; limit = STEP; draw(); });
        b.dataset.kind = k.kind; b.setAttribute("aria-pressed", String(kind === k.kind)); row.append(b);
      }
      out.push(row);
    }
    const { days, more } = pagesOf(view, kind, limit);
    for (const d of days) {
      const list = el("section", null, "jr-day");
      const seen = new Map();
      // Counted from the oldest, so a page keeps its name as new ones are written above it.
      const ids = [...d.rows].reverse().map((e) => { const key = `${d.day}:${e.kind}:${e.text ?? e.places.at(-1).text}`, n = seen.get(key) ?? 0; seen.set(key, n + 1); return `${key}:${n}`; }).reverse();
      list.append(el("h4", d.day ?? (days.length > 1 ? "Before that" : "So far")), ...d.rows.map((e, i) => page(e, ids[i])));
      out.push(list);
    }
    if (more) out.push(button("Earlier pages", () => { limit += STEP * 2; draw(); }, "jr-earlier"));
    return out;
  }

  function draw() {
    for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.dataset.view === tab));
    count.textContent = jobs?.length ? String(jobs.length) : "";
    const was = document.activeElement, row = body.querySelector(".jr-kinds")?.scrollLeft;
    const back = body.contains(was) && (was.dataset.jobAction ? `[data-job-action="${CSS.escape(was.dataset.jobAction)}"]` : was.dataset.kind ? `[data-kind="${was.dataset.kind}"]` : was.tagName === "SUMMARY" ? `[data-id="${CSS.escape(was.parentElement.dataset.id)}"] > summary` : "");
    body.replaceChildren(...(tab === "jobs" ? drawJobs() : drawPages()));
    if (row) { const k = body.querySelector(".jr-kinds"); if (k) k.scrollLeft = row; }
    if (back) body.querySelector(back)?.focus({ preventScroll: true });
  }
  draw();

  return {
    jobs(m) {
      jobs = m.jobs; pages = m.pages; storiesOld = true;
      counted(jobs.length, jobs.some((j) => j.ready));
      if (tab === "jobs") draw();
      else count.textContent = jobs.length ? String(jobs.length) : "";
      sync();
    },
    stories(list) { const same = JSON.stringify(list) === JSON.stringify(stories); stories = list; if (!same && tab === "jobs") draw(); },
    pages(v) { view = v; if (tab === "pages") draw(); },
    /** The connection dropped: whatever was asked for may never come. */
    lost() { storiesOld = true; loaded = undefined; },
  };
}
