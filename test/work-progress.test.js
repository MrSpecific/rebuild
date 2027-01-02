import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const progress = page.slice(page.indexOf("let coolUntil ="), page.indexOf("function status(s)"));
function setup() {
  let now = 10000;
  const classes = new Set();
  const nodes = { cmd: { classList: { add: k => classes.add(k), remove: k => classes.delete(k) } }, cool: { style: {}, className: "" }, coolText: { textContent: "" } };
  const api = runInNewContext(`${progress}\n({ cooldown, drawCool });`, {
    Date: { now: () => now }, $: id => nodes[id], requestAnimationFrame: () => 1,
  });
  return { ...api, nodes, classes, advance: ms => { now += ms; api.drawCool(); } };
}

describe("manual-work progress on the command bar", () => {
  it.each([["digging", 3000], ["building", 4000]])("labels and fills %s, then clears at the real cooldown boundary", (why, ms) => {
    const h = setup(); h.cooldown(ms, ms, why); h.drawCool();
    expect(h.nodes.coolText.textContent).toBe(`${why} ${(ms / 1000).toFixed(1)}s`);
    expect(h.nodes.cool.className).toBe(why); expect(h.nodes.cool.style.width).toBe("0%");
    h.advance(ms / 2);
    expect(h.nodes.cool.style.width).toBe("50%"); expect(h.classes.has("cooling")).toBe(true);
    h.advance(ms / 2);
    expect(h.nodes.coolText.textContent).toBe(""); expect(h.classes.has("cooling")).toBe(false);
  });
  it("resumes from the server's remaining work rather than restarting the bar", () => {
    const h = setup(); h.cooldown(1000, 4000, "building"); h.drawCool();
    expect(h.nodes.cool.style.width).toBe("75%"); expect(h.nodes.coolText.textContent).toBe("building 1.0s");
    h.advance(1000); expect(h.classes.has("cooling")).toBe(false);
  });
  it("keeps existing recovery and travel display behavior", () => {
    const h = setup(); h.cooldown(2000, 4000, "recovering"); h.drawCool();
    expect(h.nodes.cool.style.width).toBe("50%"); h.advance(1000); expect(h.nodes.cool.style.width).toBe("25%");
    h.cooldown(1000, 4000, "travelling"); h.drawCool(); expect(h.nodes.cool.style.width).toBe("75%");
    h.advance(1000); expect(h.classes.has("cooling")).toBe(true);
    h.advance(3000); expect(h.classes.has("cooling")).toBe(false);
  });
  it("does not disable unrelated action buttons for digging or building", () => {
    const source = page.match(/const holdUp = [^\n]+;/)[0];
    const holdUp = runInNewContext(`${source}\nholdUp;`);
    for (const readyWhy of ["digging", "building"]) expect(holdUp({ readyWhy, readyInMs: 3000 })).toEqual([0, ""]);
    expect(holdUp({ readyWhy: "stunned", readyInMs: 2000 })).toEqual([2000, "stunned"]);
  });
});
