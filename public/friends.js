// The Friends panel: who's online and where, going to them, and asking and answering.
// Everything is built with textContent, since names come from players.
import { icon } from "./item-panels.js";

/** "3h ago", from when they were last online. */
export function ago(since, now = Date.now()) {
  const min = Math.floor((now - since) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  if (min < 48 * 60) return `${Math.floor(min / 60)}h ago`;
  return `${Math.floor(min / 1440)}d ago`;
}

/** What the header says: how many are online, and who, or that someone has asked. */
export function summary(view) {
  const on = (view?.people ?? []).filter((p) => p.online);
  const asking = view?.asking ?? [];
  const title = [on.length ? `Online: ${on.map((p) => p.name).join(", ")}` : "", asking.length ? `${asking.join(", ")} want${asking.length === 1 ? "s" : ""} to be friends` : ""].filter(Boolean).join(". ");
  return { online: on.length, asking: asking.length, title };
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/**
 * @param box  the panel's body
 * @param run  sends a command
 * @param opts leaving(): called just before setting off
 */
export function mountFriends(box, run, { leaving }) {
  let view = null, connected = false, readyAt = 0, open = null, removing = null, drawn = "";
  const profiles = new Map(), drafts = new Map();
  let composing = null, pending = null;
  box.textContent = "";
  const list = el("div", "frlist"), form = el("form", "fradd");
  const input = el("input"), add = el("button", "", "Add");
  input.placeholder = "Add a friend by name";
  input.setAttribute("aria-label", "Add a friend by name");
  input.maxLength = 24;
  input.autocapitalize = "off"; input.spellcheck = false; input.autocomplete = "off";
  add.type = "submit";
  form.append(input, add);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (name && run(`friend add ${name}`)) input.value = "";
  });
  const detail = el("section", "frdetail"), profile = el("div", "frprofile"), composer = el("form", "frcompose");
  const composeTitle = el("label"), composeHint = el("p", "frhint"), message = el("textarea"), send = el("button", "", "Send"), cancel = el("button", "", "Close");
  const feedback = el("p", "frfeedback");
  message.id = "friend-message"; message.rows = 3; composeTitle.htmlFor = message.id;
  composeHint.id = "friend-message-hint"; message.setAttribute("aria-describedby", composeHint.id);
  send.type = "submit"; cancel.type = "button"; feedback.setAttribute("role", "status");
  composer.append(composeTitle, composeHint, message, send, cancel, feedback);
  composer.hidden = detail.hidden = true;
  detail.append(profile, composer);
  box.append(list, form);
  const draftKey = () => composing && `${composing.mode}:${composing.name}`;
  message.addEventListener("input", () => { if (composing) drafts.set(draftKey(), message.value); controls(); });
  cancel.addEventListener("click", () => { composing = null; composer.hidden = true; });
  function controls() {
    if (!composing) return;
    const p = view?.people.find(p => p.name === composing.name);
    const radio = composing.mode === "radio", status = profiles.get(composing.name);
    composeTitle.textContent = `${radio ? "Radio" : p?.online ? "Message" : "Leave a message for"} ${composing.name}`;
    composeHint.textContent = radio ? "Uses your selected radio and shared channel. Contact is checked again when you send."
      : p?.online ? "Direct message while online; saved as mail if they go offline." : "They can read your note in their mailbox when they return.";
    message.maxLength = radio ? 278 - composing.name.length : 360;
    send.textContent = pending ? "Sending…" : radio ? "Transmit" : p?.online ? "Send message" : "Leave message";
    send.disabled = !connected || !!pending || !p || !message.value.trim() || message.value.trim().length > message.maxLength || (radio && !status?.view?.radio.available);
  }
  function compose(p, mode) {
    composing = { name: p.name, mode };
    message.value = drafts.get(draftKey()) ?? "";
    feedback.textContent = ""; composer.hidden = false;
    controls(); message.focus();
  }
  composer.addEventListener("submit", (e) => {
    e.preventDefault(); controls();
    if (send.disabled || !composing) return;
    const text = message.value.trim();
    if (run(`friend ${composing.mode} ${composing.name}: ${text.replace(/\s+/g, " ")}`)) {
      pending = { ...composing, message: text.replace(/\s+/g, " "), draft: message.value };
      feedback.textContent = "Sending…"; controls();
    }
  });
  function inspect(p) {
    if (!connected) return;
    profiles.set(p.name, { loading: true });
    if (!run(`friend inspect ${p.name}`)) profiles.set(p.name, { error: "Couldn't request an overview. Reconnect and try again." });
    draw(true);
  }
  function drawDetail() {
    const p = view?.people.find(p => p.name === open);
    detail.hidden = !p;
    profile.textContent = "";
    if (!p) { composing = null; composer.hidden = true; return; }
    profile.append(el("h3", "", p.name));
    const result = profiles.get(p.name);
    if (result?.view) {
      const v = result.view;
      profile.append(el("p", "frhint", p.online ? "Current overview · visible gear and carried items" : "Offline · saved overview"));
      profile.append(el("p", "", v.appearance), el("p", "", v.condition));
      for (const [title, values] of [["In hand", v.hands], ["Wearing", v.worn], ["Carrying", v.carrying]]) {
        const line = el("p"); line.append(el("b", "", `${title}: `), document.createTextNode(values.join(", ") || "Nothing")); profile.append(line);
      }
      profile.append(el("p", "frhint", `Radio: ${v.radio.reason}`));
    } else profile.append(el("p", "frhint", result?.loading ? "Checking overview and radio contact…" : result?.error ?? "Inspect to see their appearance, equipment and radio contact."));
    if (composing?.name !== p.name) { composing = null; composer.hidden = true; }
    controls();
  }

  const button = (label, act, cls, picture) => {
    const b = el("button", cls, label);
    if (picture) b.prepend(icon(picture, "sm"));
    b.type = "button";
    b.disabled = !connected;
    b.addEventListener("click", act);
    return b;
  };
  const waitMin = () => Math.ceil((readyAt - Date.now()) / 60_000);
  const partyInvite = p => !p.party && p.partyInvite && p.partyInvite.expiresAt >= Date.now() ? p.partyInvite : null;

  function person(p) {
    const row = el("div", `fr${p.online ? " on" : ""}`);
    const top = el("div", "frtop");
    const who = button("", () => { open = open === p.name ? null : p.name; removing = null; draw(true); if (open) inspect(p); }, "frwho");
    who.disabled = false;
    who.setAttribute("aria-expanded", String(open === p.name));
    const words = el("span", "frwords");
    const name = el("b", "", p.name);
    if (p.party) name.append(el("small", "", p.partyOnly ? "party" : "friend, party"));
    else if (partyInvite(p)) name.append(el("small", "", "party invite pending"));
    words.append(name, el("small", "", p.online ? (p.here ? "Right here" : [p.place, p.region].filter(Boolean).join(" · ")) : p.since ? `Last online ${ago(p.since)}` : "Offline"));
    const dot = el("i", "dot");
    dot.setAttribute("role", "img");
    dot.setAttribute("aria-label", p.online ? "Online" : "Offline");
    who.append(dot, words);
    top.append(who);
    if (p.online && !p.here) {
      const min = waitMin();
      const go = button(min > 0 ? `${min} min` : "Travel", () => { leaving(); run(`visit ${p.name}`); }, "frgo", min > 0 ? "wait" : "walk");
      go.title = min > 0 ? `You can make another long journey in ${min} min` : `Travel to ${p.name}`;
      go.setAttribute("aria-label", go.title);
      go.disabled = !connected || min > 0;
      top.append(go);
    }
    row.append(top);
    if (open === p.name) {
      const more = el("div", "frmore");
      more.append(button("Inspect", () => inspect(p), "", "search"), button(p.online ? "Message" : "Leave message", () => compose(p, "message"), "", "message"));
      const radio = button("Radio", () => compose(p, "radio"), "", "radio");
      const contact = profiles.get(p.name)?.view?.radio;
      radio.disabled = !connected || !p.online || !contact?.available;
      radio.title = contact?.reason ?? "Inspect to check radio contact";
      more.append(radio);
      if (!p.party) {
        const pendingInvite = partyInvite(p);
        const invite = button(pendingInvite ? "Party invite pending" : "Invite to party", () => run(`party invite ${p.name}`), "", "users");
        invite.disabled = !connected || !!pendingInvite;
        invite.title = pendingInvite ? `${pendingInvite.by} invited ${p.name}. Waiting for their response.` : `Invite ${p.name} to your party`;
        more.append(invite);
      }
      if (p.partyOnly && view.asked.includes(p.name)) more.append(button("Cancel friend request", () => run(`friend cancel ${p.name}`), "", "friend-remove"));
      else if (p.partyOnly) more.append(button("Add friend", () => run(`friend add ${p.name}`), "", "friend-add"));
      else more.append(button(removing === p.name ? "Really remove?" : "Remove", () => {
        if (removing !== p.name) { removing = p.name; draw(true); return; }
        removing = open = null;
        run(`friend remove ${p.name}`);
      }, "", "friend-remove"));
      row.append(more, detail);
    }
    return row;
  }

  function draw(force) {
    if (!view) return;
    const key = JSON.stringify([view, connected, Math.max(0, waitMin()), Math.floor(Date.now() / 60_000), view.people.map(p => !!partyInvite(p))]);
    if (!force && key === drawn) return;
    drawn = key;
    const editing = document.activeElement === message;
    const selection = editing ? [message.selectionStart, message.selectionEnd] : null;
    const at = list.contains(document.activeElement) ? [...list.querySelectorAll("button")].indexOf(document.activeElement) : -1;
    list.textContent = "";
    for (const n of view.asking) {
      const row = el("div", "fr ask");
      const top = el("div", "frtop"), words = el("span", "frwords");
      words.append(el("b", "", n), el("small", "", "Wants to be friends"));
      top.append(words, button("Accept", () => run(`friend accept ${n}`), "frgo"), button("Decline", () => run(`friend decline ${n}`)));
      row.append(top);
      list.append(row);
    }
    for (const p of view.people) list.append(person(p));
    for (const n of view.asked.filter((n) => !view.people.some((p) => p.name === n))) {
      const row = el("div", "fr"), top = el("div", "frtop"), words = el("span", "frwords");
      words.append(el("b", "", n), el("small", "", "Asked"));
      top.append(words, button("Cancel", () => run(`friend cancel ${n}`)));
      row.append(top);
      list.append(row);
    }
    if (!list.childNodes.length) list.append(el("p", "frnone", "Nobody yet."));
    if (at >= 0) list.querySelectorAll("button")[at]?.focus({ preventScroll: true });
    drawDetail();
    if (editing && composing) { message.focus({ preventScroll: true }); message.setSelectionRange(...selection); }
  }
  setInterval(() => draw(false), 15_000);

  return {
    update(v) {
      for (const [name] of profiles) {
        const before = view?.people.find(p => p.name === name), after = v.people.find(p => p.name === name);
        if (!after || JSON.stringify(before) !== JSON.stringify(after)) profiles.delete(name);
      }
      view = v; draw(false);
    },
    overview(name, result) {
      if (!view?.people.some(p => p.name === name)) return;
      profiles.set(name, result); draw(true);
    },
    sent(result) {
      if (!pending || pending.name !== result.name || pending.mode !== result.mode || pending.message !== result.message) return;
      const key = `${pending.mode}:${pending.name}`;
      if (result.ok && drafts.get(key) === pending.draft) drafts.delete(key);
      if (composing?.name === pending.name && composing.mode === pending.mode) {
        if (result.ok && message.value === pending.draft) message.value = "";
        feedback.textContent = result.text;
      }
      pending = null; controls();
    },
    connection(on) {
      connected = on; add.disabled = !on;
      if (!on) { profiles.clear(); pending = null; feedback.textContent = "Disconnected. Your draft is kept; check the game reply before sending again."; }
      draw(true);
    },
    /** Until the next long journey, in ms. */
    journey(ms) { readyAt = Date.now() + (ms || 0); draw(false); },
  };
}
