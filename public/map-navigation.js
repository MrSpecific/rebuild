/** Map controls use the server's marked exit, never the canvas's approximate route. */
export function mountMapNavigation(root, run, changed = () => {}) {
  const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
  const destination = make("strong", "map-navigation-destination"), detail = make("span", "map-navigation-detail");
  const actions = make("div", "map-navigation-actions"), next = make("button", "main"), stop = make("button", "");
  next.type = stop.type = "button";
  destination.setAttribute("aria-live", "polite");
  actions.append(next, stop);
  root.replaceChildren(destination, detail, actions);
  let status, connected = false, fresh = false, busy = false;
  const step = () => status?.exits?.find(exit => exit.next);
  const underway = () => !!status?.longJourney || !!status?.travel && !status.travel.paused;
  const paused = () => !!status?.journeyStop || !!status?.travel?.paused;
  const canSend = () => connected && fresh && !busy;
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  function render() {
    const exit = step(), travelling = underway(), resting = paused();
    root.hidden = !exit && !travelling && !resting;
    const goal = exit?.next?.to ?? status?.travel?.destination?.name;
    text(destination, goal ? `Heading for ${goal}` : travelling || resting ? "Your journey" : "Navigation");
    destination.title = destination.textContent;
    const description = !connected ? "Reconnecting…" : !fresh ? "Updating your position…" : busy ? "Waiting for the next step…"
      : travelling ? "You'll be able to continue when you arrive." : resting ? "Your journey is paused."
      : exit ? `${exit.to ? `Next: ${exit.to}` : `Go ${exit.dir}`}${exit.note ? ` · ${exit.note}` : ""}${exit.held ? ` · ${exit.held.by} is blocking the way` : ""}` : "";
    text(detail, description); detail.title = description;
    text(next, travelling ? "Travelling…" : resting ? "Resume journey" : `Next stop${exit ? ` · ${exit.dir}` : ""}`);
    next.title = resting ? "Resume your paused journey" : exit ? `Go ${exit.dir}${exit.to ? ` to ${exit.to}` : ""}` : "Wait for arrival";
    next.disabled = !canSend() || travelling || (!resting && !exit) || status?.actions?.canAct === false
      || status?.actions?.recovery !== undefined || !!status?.panel?.fight?.foes?.length;
    text(stop, travelling ? "Stop" : resting ? "" : "Stop route");
    stop.hidden = resting;
    stop.disabled = !canSend();
    changed({ canSend: canSend() });
  }

  function send(command) {
    if (!canSend()) return;
    busy = true; render();
    if (run(command) === false) { busy = false; render(); }
  }
  next.addEventListener("click", () => {
    if (next.disabled) return;
    send(paused() ? "journey resume" : step()?.dir);
  });
  stop.addEventListener("click", () => { if (!stop.disabled && !stop.hidden) send(underway() ? "stop" : "navigate stop"); });
  render();
  return {
    update(view, answered = true) { status = view; fresh = true; if (answered) busy = false; render(); },
    pending() { busy = true; render(); },
    connection(up) { connected = up; if (!up) { fresh = false; busy = false; } render(); },
    invalidate() { fresh = false; busy = true; render(); },
    failed() { busy = false; render(); },
    send,
  };
}
