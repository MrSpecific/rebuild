// Two-player smoke test against a running `wrangler dev` (default http://127.0.0.1:8787).
// Usage: node scripts/smoke.mjs [baseUrl]
const base = process.argv[2] ?? "http://127.0.0.1:8787";
const wsBase = base.replace(/^http/, "ws");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = Array.from({ length: 4 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join("");

async function post(path, data) {
  const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  return r.json();
}

class Client {
  constructor(name) { this.name = name; this.log = []; }
  async login(region) {
    const res = await post("/api/login", { name: this.name, password: "test-pass" });
    if (!res.ok) throw new Error(res.error);
    this.token = res.token;
    if (res.needsRegion) await post("/api/region", { token: this.token, region });
    await this.connect();
  }
  connect() {
    return new Promise((resolve) => {
      this.ws = new WebSocket(`${wsBase}/ws?token=${this.token}`);
      this.ws.onopen = () => resolve();
      this.ws.onmessage = (ev) => {
        const m = JSON.parse(ev.data);
        (this.raw ??= []).push(m);
        if (m.type === "out") this.log.push(m.text.replace(/⟦([a-z]+)(?:#[^|⟦⟧]*)?\|([^⟦⟧]*)⟧/g, "$2"));
        if (m.type === "status") this.status = m;
      };
      this.ws.onclose = (ev) => { if (ev.code === 4000) setTimeout(() => this.connect(), 0); };
    });
  }
  async cmd(line, wait = 400) {
    this.log.push(`> ${line}`);
    this.ws.send(JSON.stringify({ type: "cmd", line }));
    await sleep(wait);
  }
  since(mark) { return this.log.slice(mark).join("\n"); }
}

const fail = [];
const check = (cond, what) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) fail.push(what); };

const a = new Client(`Ana${stamp}`);
const b = new Client(`Ben${stamp}`);
const regions = await (await fetch(base + "/api/regions")).json();
check(regions.length >= 2, "regions listed with counts");
await a.login("oldtown");
await sleep(300);
check(a.since(0).includes("Camp Square"), "new player starts at the region hub");
await b.login("oldtown");
await sleep(300);
check(a.since(0).includes(`${b.name} appears`), "others see a player arrive");
let m = b.log.length;
await a.cmd("say hello from the smoke test");
check(b.since(m).includes(`${a.name} says, "hello from the smoke test"`), "say is announced to others in the area");
const counts = await (await fetch(base + "/api/regions")).json();
check(counts.find((r) => r.id === "oldtown").online >= 2, "region shows players online");

await a.cmd(`group invite ${b.name}`);
await b.cmd("group accept");
await b.cmd(`follow ${a.name}`);
m = b.log.length;
await a.cmd("east", 2200); // a step out of doors takes a moment
check(a.since(0).includes("Main Street"), "moving shows the new area");
check(b.since(m).includes(`You follow ${a.name}`), "followers move along");
await b.cmd("look");
check(b.since(m).includes("Main Street"), "follower arrived in the new area");
m = a.log.length;
await b.cmd("say we made it");
check(a.since(m).includes("we made it"), "chat works in the new area");

await a.cmd("search");
await a.cmd("score");
check(a.since(0).includes("Energy"), "score shows vitals");
await a.cmd(`mail send ${b.name} Supplies: meet me at the bunker`);
m = b.log.length;
await b.cmd("mail");
check(b.since(m).includes("Supplies"), "mail is delivered");
await a.cmd(`tell ${b.name} radio check`);
check(b.since(0).includes("radio check"), "tell reaches a player anywhere");
await a.cmd("who");
check(a.since(0).includes(b.name), "who lists online players");
await a.cmd("news");
check(a.since(0).includes("Rust Gang"), "news shows world plots");
m = a.log.length;
await a.cmd("dance on a car roof", 1500);
check(/help|give it a try|You |Nothing/.test(a.since(m).split("\n").slice(1).join("\n")), "unknown actions get an answer from the game master (or its offline fallback)");

// Parties: invite across the game, accept, party chat, and join a member at login.
await a.cmd(`party invite ${b.name}`);
check(b.since(0).includes("invites you to their party"), "party invite reaches the other player");
await b.cmd("party accept", 600);
check(a.log.join("\n").includes(`${b.name} has joined the party`), "party accept tells the party");
m = a.log.length;
await b.cmd("psay rally at the square");
check(a.since(m).includes("rally at the square"), "party chat reaches members");
await b.cmd("unfollow");
b.ws.onclose = null;
b.ws.close();
await sleep(400);
await a.cmd("south", 1600);
await a.cmd("look");
const relog = await post("/api/login", { name: b.name, password: "test-pass" });
const mate = relog.party && relog.party.mates.find((x) => x.name === a.name);
check(!!mate && mate.online, "login offers to join an online party member");
const joined = await post("/api/join", { token: relog.token, member: a.name });
check(joined.ok, `joining a party member at login works (${joined.error ?? joined.place})`);
b.token = relog.token;
m = a.log.length;
await b.connect();
await sleep(500);
await b.cmd("look");
check(b.log.join("\n").includes(joined.place ?? "???"), "the joined player starts where their party member is");

a.ws.close(); b.ws.close();
check(a.raw.some((m) => m.type === "hints" && m.commands.includes("look")), "the client gets command words for Tab");
check(a.raw.some((m) => m.type === "status" && Array.isArray(m.words) && typeof m.readyInMs === "number"), "status carries Tab words and the cooldown");
check(a.raw.some((m) => m.type === "out" && m.text.includes("⟦title|")), "room output is tagged for color");

console.log(fail.length ? `\n${fail.length} check(s) failed` : "\nAll smoke checks passed");
process.exit(fail.length ? 1 : 0);
