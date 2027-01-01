/** Map controls use the server's marked exit, never the canvas's approximate route. */
export function mountMapNavigation(root, run, changed = () => {}, chooseDestination = () => {}) {
  const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
  const destination = make("strong", "map-navigation-destination"), detail = make("span", "map-navigation-detail");
  const actions = make("div", "map-navigation-actions"), next = make("button", "main"), stop = make("button", ""), auto = make("button", "map-navigation-auto");
  next.type = stop.type = auto.type = "button";
  const change = make("button", "map-navigation-change"); change.type = "button"; change.textContent = "Change destination";
  destination.setAttribute("aria-live", "polite");
  actions.append(next, stop, auto, change);
  root.replaceChildren(destination, detail, actions);
  let status, connected = false, fresh = false, busy = false;
  /** The marked way, which may be only as far as a fork on a long road. */
  const step = () => (status?.exits ?? []).flatMap(exit => [exit, ...(exit.forks ?? []).map(fork => ({ ...fork, dir: fork.cmd, to: fork.name }))]).find(exit => exit.next);
  const underway = () => !!status?.longJourney || !!status?.travel && !status.travel.paused;
  const paused = () => !!status?.journeyStop || !!status?.travel?.paused;
  /** Travelling by itself (auto-travel.ts): going, or waiting for them. */
  const going = () => !!status?.auto?.on;
  const canSend = () => connected && fresh && !busy;
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  function render() {
    const exit = step(), travelling = underway(), resting = paused();
    root.hidden = !exit && !travelling && !resting && !status?.auto;
    const goal = status?.travel?.heading?.name ?? status?.auto?.to ?? exit?.next?.to ?? (status?.travel?.returning ? status.travel.origin?.name : status?.travel?.destination?.name);
    text(destination, goal ? `Heading for ${goal}` : travelling || resting ? "Your journey" : "Navigation");
    destination.title = destination.textContent;
    const description = !connected ? "Reconnecting…" : !fresh ? "Updating your position…" : busy ? "Waiting for the next step…"
      : going() ? status.auto.note
      : travelling ? `Next stop: ${status?.travel?.returning ? status.travel.origin?.name ?? "the departure point" : status?.travel?.destination?.name ?? "the end of this leg"}.` : resting ? "Your journey is paused."
      : exit ? `${exit.to ? `Next: ${exit.to}` : `Go ${exit.dir}`}${exit.note ? ` · ${exit.note}` : ""}${exit.held ? ` · ${exit.held.by} is blocking the way` : ""}` : "";
    text(detail, description); detail.title = description;
    text(next, travelling ? "Travelling…" : resting ? "Resume journey" : `Next stop${exit ? ` · ${exit.cmd ? exit.to : exit.dir}` : ""}`);
    next.title = resting ? "Resume your paused journey" : exit ? `Go ${exit.dir}${exit.to && !exit.cmd ? ` to ${exit.to}` : ""}` : "Wait for arrival";
    next.disabled = !canSend() || travelling || (!resting && !exit) || status?.actions?.canAct === false
      || status?.actions?.recovery !== undefined || !!status?.panel?.fight?.foes?.length;
    text(stop, travelling ? "Stop" : resting ? "" : "Stop route");
    // A long road isn't left halfway by forgetting where it leads: pausing comes first.
    stop.hidden = resting || going() && travelling;
    stop.disabled = !canSend();
    next.hidden = going();
    auto.hidden = !going() && (travelling || resting || !status?.auto && (!exit || !!exit.next.who));
    text(auto, going() ? "Pause" : status?.auto ? "Resume" : "Travel there");
    auto.classList?.toggle("main", going());
    auto.disabled = !canSend() || !going() && (status?.actions?.canAct === false || !!status?.panel?.fight?.foes?.length);
    change.hidden = resting || travelling && status?.travel?.canChangeDestination === false;
    change.disabled = !canSend() || status?.actions?.canAct === false || !!status?.panel?.fight?.foes?.length;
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
  stop.addEventListener("click", () => { if (!stop.disabled && !stop.hidden) send(underway() && !going() ? "stop" : "navigate stop"); });
  auto.addEventListener("click", () => { if (!auto.disabled && !auto.hidden) send(going() ? "pause" : status?.auto ? "resume" : "auto"); });
  change.addEventListener("click", () => { if (!change.disabled && !change.hidden) chooseDestination(); });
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
