const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const date = at => at == null ? "Not recorded" : new Date(at).toLocaleString();
const number = n => Number.isFinite(n) ? Math.round(n).toLocaleString() : "—";
let signedIn = false, generation = 0, listVersion = 0, detailVersion = 0, selected = "", pages = [""], nextPage = null;
let cursor = {}, events = new Map(), paused = false, feedBusy = false, listBusy = false, feedVersion = 0, pendingChange = null;

function lock(message = "") {
  generation++; signedIn = false; selected = ""; events.clear(); cursor = {}; pages = [""]; nextPage = null;
  $("dashboard").hidden = true; $("gate").hidden = false; $("logout").hidden = true; $("viewer").textContent = "";
  $("players").replaceChildren(); $("feed").replaceChildren(); $("detail").replaceChildren(); $("notice").textContent = "";
  $("feedScope").value = "all"; $("feedScope").querySelector('[value="player"]').disabled = true;
  paused = false; $("pause").textContent = "Pause feed"; $("pause").setAttribute("aria-pressed", "false");
  for (const key of ["total", "online", "banned"]) $(key).textContent = "—";
  $("review").close(); pendingChange = null; $("loginError").textContent = message;
}
async function api(path, options = {}) {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(15_000), ...options });
  const data = await response.json().catch(() => ({ error: "The server did not return a valid response." }));
  if (!response.ok) {
    if (path.startsWith("/api/admin/") && [401, 403].includes(response.status)) lock(data.error);
    throw new Error(data.error || "Request failed.");
  }
  return data;
}
const notice = text => { $("notice").textContent = text; };
const report = error => { if (signedIn) notice(error.message || "The server could not be reached. Try again."); };
const action = (label, run, cls) => { const b = el("button", label, cls); b.type = "button"; b.addEventListener("click", run); return b; };
function facts(parent, rows) {
  const dl = el("dl");
  for (const [label, value] of rows) dl.append(el("dt", label), el("dd", value));
  parent.append(dl);
}

async function enter() {
  const start = generation, { viewer } = await api("/api/admin/session");
  if (start !== generation) return;
  signedIn = true; $("gate").hidden = true; $("dashboard").hidden = false; $("logout").hidden = false;
  $("viewer").textContent = viewer.display; $("loginError").textContent = "";
  $("detail").replaceChildren(el("h2", "Player details"), el("p", "Select a player to inspect their character, equipment, and access status.", "empty"));
  await Promise.allSettled([loadPlayers(), loadFeed()]);
}
$("login").addEventListener("submit", async e => {
  e.preventDefault(); const form = e.currentTarget, button = form.querySelector("button"); button.disabled = true;
  $("loginError").textContent = "";
  try {
    await api("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: form.elements.name.value, password: form.elements.password.value, mode: "existing" }) });
    form.elements.password.value = ""; await enter();
  } catch (error) { $("loginError").textContent = error.message || "Could not sign in."; }
  finally { button.disabled = false; }
});
$("logout").addEventListener("click", async () => {
  try { await api("/api/logout", { method: "POST" }); lock(); }
  catch (error) { report(error); }
});

async function loadPlayers() {
  if (!signedIn) return;
  const version = ++listVersion, start = generation; listBusy = true;
  try {
    const query = new URLSearchParams({ q: $("search").value.trim(), filter: $("filter").value, after: pages.at(-1) });
    const result = await api(`/api/admin/players?${query}`);
    if (start !== generation || version !== listVersion) return;
    for (const key of ["total", "online", "banned"]) $(key).textContent = number(result.counts[key]);
    $("players").replaceChildren(...result.players.map(p => {
      const row = el("tr"); row.dataset.account = p.account; row.classList.toggle("selected", selected === p.account);
      const name = el("td"), button = action(p.display, () => { loadPlayer(p.account).catch(report); });
      button.setAttribute("aria-label", `Inspect ${p.display}`); name.append(button, el("small", p.account));
      const status = el("td"); status.append(el("span", p.ban ? "Banned" : p.online ? "Online" : "Offline", `badge ${p.ban ? "banned" : p.online ? "online" : ""}`));
      if (p.admin) status.append(el("small", "Administrator"));
      row.append(name, status, el("td", p.place || "Not started"), el("td", date(p.lastConnected))); return row;
    }));
    if (!result.players.length) { const row = el("tr"), cell = el("td", "No players match this search.", "empty"); cell.colSpan = 4; row.append(cell); $("players").append(row); }
    nextPage = result.next; $("previous").disabled = pages.length < 2; $("next").disabled = !nextPage;
    $("playerCount").textContent = `${number(result.total)} matching · page ${pages.length}`;
    $("updated").textContent = `Directory updated ${new Date().toLocaleTimeString()}`;
  } catch (error) { report(error); }
  finally { if (version === listVersion) listBusy = false; }
}
let searchTimer;
$("search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { pages = [""]; loadPlayers(); }, 250); });
$("filter").addEventListener("change", () => { pages = [""]; loadPlayers(); });
$("refreshPlayers").addEventListener("click", loadPlayers);
$("next").addEventListener("click", () => { if (nextPage) { pages.push(nextPage); loadPlayers(); } });
$("previous").addEventListener("click", () => { if (pages.length > 1) { pages.pop(); loadPlayers(); } });

async function loadPlayer(account, scroll = true) {
  selected = account; const version = ++detailVersion, start = generation;
  $("feedScope").querySelector('[value="player"]').disabled = false;
  if ($("feedScope").value === "player") resetFeed();
  for (const row of $("players").children) row.classList.toggle("selected", row.dataset.account === account);
  $("detail").replaceChildren(el("p", "Loading character…", "muted"));
  try {
    const { player: p, character: c, warning } = await api(`/api/admin/player?${new URLSearchParams({ account })}`);
    if (version !== detailVersion || start !== generation) return;
    const box = $("detail"), head = el("div", undefined, "section-head");
    head.append(el("h2", p.display), action("Refresh", () => loadPlayer(account, false).catch(report))); box.replaceChildren(head);
    box.append(el("p", `Account: ${p.account}`, "muted"));
    facts(box, [["Created", date(p.created)], ["Location", p.place || "Not started"], ["Last connected", date(p.lastConnected)], ["Last disconnected", date(p.lastDisconnected)]]);
    if (warning) box.append(el("p", warning, "error"));
    if (c) {
      box.append(el("p", c.appearance), el("p", c.pronouns, "muted"));
      facts(box, [["Character", `Level ${number(c.level)} · ${number(c.xp)} XP`], ["Connection", c.connected ? "Connected now" : "Offline / saved character"], ["State", c.state], ["Last active", date(c.lastActive)]]);
      if (c.stats) facts(box, [["Health", `${number(c.stats.hp)} / ${number(c.stats.maxHp)}`], ["Abilities", `STR ${c.stats.str} · AGI ${c.stats.agi} · END ${c.stats.end} · WITS ${c.stats.wits}`]]);
      if (c.needs) facts(box, [["Hunger / thirst", `${number(c.needs.hunger)} / ${number(c.needs.thirst)} (lower is better)`], ["Energy", `${number(c.needs.energy)} / 100`]]);
      if (c.skills.length) { const skills = el("details"); skills.append(el("summary", "Skills")); facts(skills, c.skills.map(s => [s.name, `${number(s.xp)} XP`])); box.append(skills); }
      box.append(el("h3", "Equipment & inventory"));
      const inventory = el("ul", undefined, "inventory");
      for (const item of c.inventory) {
        const row = el("li", `${item.quantity > 1 ? `${item.quantity} × ` : ""}${item.name}`);
        row.append(el("small", [item.equipped ? "Equipped" : "Carried", item.container ? `Inside ${item.container}` : "", `${Math.round(item.weight * item.quantity * 100) / 100} weight`].filter(Boolean).join(" · "))); inventory.append(row);
      }
      box.append(inventory);
      if (!c.inventory.length) box.append(el("p", "No items carried.", "muted"));
      if (c.inventoryLimited) box.append(el("p", "Showing the first 500 carried items.", "muted"));
    }
    if (p.ban) {
      const ban = el("div", undefined, "ban-info"); ban.append(el("strong", p.ban.until ? `Banned until ${date(p.ban.until)}` : "Permanently banned"), el("p", p.ban.reason), el("small", `Set by ${p.ban.by} · ${date(p.ban.created)}`)); box.append(ban);
    }
    if (p.admin) box.append(el("p", "Admin accounts are protected from bans in this panel.", "muted"));
    else moderationForm(box, p);
    if (scroll && matchMedia("(max-width: 1000px)").matches) box.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    if (version === detailVersion && start === generation) $("detail").replaceChildren(el("h2", "Player details unavailable"), el("p", error.message, "error"), action("Try again", () => loadPlayer(account, false).catch(report)));
    throw error;
  }
}
function moderationForm(box, player) {
  const form = el("form", undefined, "moderation"), title = el("h3", "Account access"), reasonLabel = el("label", "Reason (required)"), reason = el("textarea"); reason.required = true; reason.maxLength = 500;
  reasonLabel.append(reason);
  const durationLabel = el("label", "Ban duration"), duration = el("select");
  for (const [value, label] of [["24", "24 hours"], ["1", "1 hour"], ["168", "7 days"], ["720", "30 days"], ["permanent", "Permanent"]]) { const option = el("option", label); option.value = value; duration.append(option); }
  durationLabel.append(duration); const buttons = el("div", undefined, "actions"), ban = el("button", player.ban ? "Review updated ban" : "Review ban", "danger"); ban.type = "submit"; buttons.append(ban);
  const review = kind => {
    if (!form.reportValidity()) return;
    pendingChange = { account: player.account, action: kind, reason: reason.value.trim(), hours: duration.value === "permanent" ? null : Number(duration.value) };
    if (!pendingChange.reason) { reason.setCustomValidity("Enter a reason, not just spaces."); reason.reportValidity(); return; }
    $("reviewTitle").textContent = kind === "unban" ? "Lift this ban?" : "Suspend account access?";
    $("reviewSummary").textContent = kind === "unban" ? `Allow ${player.display} (${player.account}) to sign in again. Previous sessions remain revoked.` : `Ban ${player.display} (${player.account}) ${pendingChange.hours === null ? "permanently" : `for ${duration.selectedOptions[0].textContent.toLowerCase()}`}. Existing sessions will be revoked and active connections closed.`;
    $("reviewReason").textContent = pendingChange.reason; $("reviewError").textContent = ""; $("confirm").textContent = kind === "unban" ? "Lift ban" : "Apply ban"; $("review").showModal();
  };
  reason.addEventListener("input", () => reason.setCustomValidity(""));
  form.addEventListener("submit", e => { e.preventDefault(); review("ban"); });
  if (player.ban) buttons.append(action("Review lifting ban", () => review("unban")));
  form.append(title, reasonLabel, durationLabel, buttons); box.append(form);
}
$("confirm").addEventListener("click", async () => {
  if (!pendingChange) return;
  const change = pendingChange, start = generation; $("confirm").disabled = true; $("cancelReview").disabled = true;
  try {
    const result = await api("/api/admin/ban", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(change) });
    if (start !== generation) return;
    $("review").close(); pendingChange = null;
    notice(result.disconnectPending ? "Ban saved and sessions revoked. The active disconnect could not be confirmed; the next session check will reject access." : change.action === "unban" ? "Ban lifted. The player can sign in again." : "Ban saved. Existing sessions have been revoked.");
    await Promise.allSettled([loadPlayers(), loadPlayer(change.account, false), loadFeed()]);
  } catch (error) { $("reviewError").textContent = error.message || "Could not confirm the change. Refresh this player before trying again."; }
  finally { $("confirm").disabled = false; $("cancelReview").disabled = false; }
});
$("review").addEventListener("cancel", e => { if ($("confirm").disabled) e.preventDefault(); });
$("review").addEventListener("close", () => { pendingChange = null; });

function resetFeed() { feedVersion++; cursor = {}; events.clear(); $("feed").replaceChildren(); if (!feedBusy) loadFeed(); }
async function loadFeed() {
  if (!signedIn || paused || feedBusy || document.hidden) return;
  feedBusy = true; const start = generation, version = feedVersion;
  try {
    const query = new URLSearchParams({ cursor: JSON.stringify(cursor), account: $("feedScope").value === "player" ? selected : "" });
    const result = await api(`/api/admin/feed?${query}`);
    if (start !== generation || version !== feedVersion || paused) return;
    cursor = result.cursor;
    for (const event of result.events) events.set(event.key, event);
    const sorted = [...events.values()].sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || b.key.localeCompare(a.key)).slice(0, 400);
    events = new Map(sorted.map(e => [e.key, e]));
    const feed = $("feed"), oldHeight = feed.scrollHeight, oldTop = feed.scrollTop;
    feed.replaceChildren(...sorted.map(e => {
      const row = el("li"), time = el("time", e.at == null ? "Earlier activity" : date(e.at)); if (e.at != null) time.dateTime = new Date(e.at).toISOString();
      const body = el("div", e.text); body.append(el("small", [e.type, e.place || e.area || "Account activity"].join(" · "))); row.append(time, body); return row;
    }));
    if (!sorted.length) feed.append(el("li", "No recorded activity yet.", "empty"));
    if (oldTop > 0) feed.scrollTop = Math.max(0, oldTop + feed.scrollHeight - oldHeight);
    $("feedStatus").textContent = [result.unavailable.length ? `${result.unavailable.length} area(s) unavailable; retrying.` : `Updated ${new Date().toLocaleTimeString()}`, result.limited ? "Showing 16 active areas. Select a player for their location’s feed." : "", result.more ? "Catching up with recent events…" : ""].filter(Boolean).join(" ");
  } catch (error) { if (signedIn && version === feedVersion) $("feedStatus").textContent = error.message || "Feed disconnected; retrying shortly."; }
  finally { feedBusy = false; }
}
$("feedScope").addEventListener("change", resetFeed);
$("pause").addEventListener("click", () => { paused = !paused; $("pause").textContent = paused ? "Resume feed" : "Pause feed"; $("pause").setAttribute("aria-pressed", String(paused)); if (!paused) loadFeed(); else $("feedStatus").textContent = "Feed paused."; });
setInterval(() => { if (signedIn && !document.hidden) loadFeed(); }, 5000);
setInterval(() => { if (signedIn && !document.hidden && !listBusy) loadPlayers(); }, 15_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && signedIn) { loadPlayers(); loadFeed(); } });
enter().catch(error => { $("loginError").textContent = error.message || "Sign in to continue."; });
