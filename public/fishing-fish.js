// The fish, each kind with its own outline and marks. Lengths run nose to tail tip.
import { scatter } from "./fishing-scenery.js";

/** How deep the body is, the tail's fork, its colours (back, side, belly) and what's on it. */
const KINDS = [
  [/trout/, { deep: .23, fork: .05, fat: 1, colours: ["#4f5a41", "#a7a284", "#ddd3b0"], marks: "spots", band: "#b06550" }],
  [/whitefish|herring/, { deep: .2, fork: .16, fat: 1, colours: ["#4d5b5c", "#a9b0a2", "#dfdcc6"], marks: "scales" }],
  [/pikeminnow/, { deep: .19, fork: .15, colours: ["#4f5437", "#9a9670", "#d9cfa8"], marks: "scales" }],
  [/catfish/, { deep: .2, fork: .16, fat: 1, whiskers: 1, colours: ["#3f4441", "#7d8078", "#c9c5b2"] }],
  [/bullhead/, { deep: .25, fork: 0, fat: 1, whiskers: 1, colours: ["#40382a", "#7a6a48", "#cbb98a"], marks: "blotches" }],
  [/walleye/, { deep: .21, fork: .1, spines: 1, colours: ["#4c4a2c", "#988a52", "#ddd2a8"], marks: "blotches" }],
  [/yellow perch/, { deep: .29, fork: .07, spines: 1, colours: ["#4d5130", "#b09a4c", "#e0d3a0"], marks: "bars" }],
  [/surfperch/, { deep: .4, fork: .1, spines: 1, colours: ["#5f6458", "#b3aa90", "#e2d8bd"], marks: "bars", tint: "#a8694a" }],
  [/largemouth/, { deep: .29, fork: .05, spines: 1, colours: ["#414a2c", "#8b9160", "#d9d4ac"], marks: "stripe" }],
  [/smallmouth/, { deep: .29, fork: .05, spines: 1, colours: ["#4a4527", "#93844e", "#d6caa0"], marks: "bars" }],
  [/crappie/, { deep: .42, fork: .05, spines: 1, colours: ["#3e423a", "#a3a48e", "#dcd8c2"], marks: "blotches" }],
  [/bluegill/, { deep: .47, fork: .05, spines: 1, colours: ["#37443e", "#7d8a6e", "#c98d4a"], marks: "ear" }],
  [/sole|flounder/, { deep: .46, fork: 0, flat: 1, colours: ["#5b4f37", "#8d7c56", "#a8966c"], marks: "blotches" }],
  [/rockfish/, { deep: .35, fork: .02, spines: 1, colours: ["#33332d", "#6c6250", "#b09a78"], marks: "blotches" }],
  [/greenling/, { deep: .24, fork: .02, long: 1, colours: ["#4a4636", "#857a58", "#cbbd94"], marks: "spots" }],
  [/lingcod|cabezon/, { deep: .25, fork: .01, long: 1, spines: 1, head: 1, colours: ["#3c4030", "#767452", "#c0b48a"], marks: "blotches" }],
];
const PLAIN = { deep: .25, fork: .09, colours: ["#4f5a41", "#a7a284", "#ddd3b0"], marks: "scales" };
export const fishKind = (name = "") => KINDS.find(([words]) => words.test(name))?.[1] ?? PLAIN;

/** Centred at the origin, nose to the right. `wag` from -1 to 1. With `shade`, only its outline, in that colour. */
export function drawFish(g, name, len, { wag = 0, shade } = {}) {
  const k = fishKind(name), d = len * k.deep, X = (x) => x * len, sway = wag * len * .035, [back, side, belly] = k.colours, fin = shade ?? back;
  const shape = (fill, draw) => { g.fillStyle = fill; g.beginPath(); draw(); g.closePath(); g.fill(); };
  // Fins behind the body.
  shape(fin, () => { // tail
    g.moveTo(X(-.3), -d * .16); g.quadraticCurveTo(X(-.4), -d * .2 + sway * .5, X(-.5), -len * .115 + sway); g.quadraticCurveTo(X(-.48 + k.fork * .4), sway, X(-.48 + k.fork), sway); g.quadraticCurveTo(X(-.48 + k.fork * .4), sway, X(-.5), len * .115 + sway); g.quadraticCurveTo(X(-.4), d * .2 + sway * .5, X(-.3), d * .16);
  });
  if (k.flat) {
    shape(fin, () => { g.ellipse(X(.06), 0, X(.37), d * .62, 0, 0, 7); });
  } else if (k.long) {
    shape(fin, () => { g.moveTo(X(.2), -d * .34); g.lineTo(X(.16), -d * .78); g.lineTo(X(-.02), -d * .7); g.lineTo(X(-.05), -d * .55); g.lineTo(X(-.22), -d * .62); g.lineTo(X(-.28), -d * .1); });
  } else {
    shape(fin, () => {
      if (k.spines) { g.moveTo(X(.17), -d * .36); for (let i = 0; i < 6; i++) { g.lineTo(X(.14 - i * .045), -d * .5 - len * (.07 - i * .006)); g.lineTo(X(.115 - i * .045), -d * .5 - len * .03); } g.quadraticCurveTo(X(-.2), -d * .5 - len * .07, X(-.25), -d * .2); }
      else { g.moveTo(X(.1), -d * .42); g.quadraticCurveTo(X(.04), -d * .5 - len * .075, X(-.02), -d * .5 - len * .075); g.lineTo(X(-.07), -d * .4); }
    });
    if (k.fat) shape(fin, () => { g.moveTo(X(-.19), -d * .24); g.quadraticCurveTo(X(-.25), -d * .5, X(-.27), -d * .46); g.lineTo(X(-.24), -d * .16); });
  }
  if (!k.flat) {
    shape(fin, () => { g.moveTo(X(-.09), d * .36); g.lineTo(X(-.19), d * .5 + len * .05); g.lineTo(X(-.23), d * .2); });
    shape(fin, () => { g.moveTo(X(.05), d * .42); g.lineTo(X(-.03), d * .5 + len * .05); g.lineTo(X(-.04), d * .4); });
  }
  const body = () => {
    const nose = k.head ? .3 : .16;
    g.moveTo(X(.5), d * .04); g.bezierCurveTo(X(.44), -d * (nose + .12), X(.28), -d * .52, X(.08), -d * .5); g.bezierCurveTo(X(-.1), -d * .48, X(-.24), -d * .18, X(-.33), -d * .15 + sway * .4);
    g.lineTo(X(-.33), d * .15 + sway * .4); g.bezierCurveTo(X(-.22), d * .2, X(-.06), d * .5, X(.1), d * .5); g.bezierCurveTo(X(.3), d * .5, X(.45), d * (nose + .1), X(.5), d * .04);
  };
  shape(shade ?? side, body);
  if (shade) return;
  g.save(); g.beginPath(); body(); g.clip();
  if (!k.flat) {
    shape(belly, () => { g.moveTo(X(.5), d * .1); g.quadraticCurveTo(X(.1), d * .3, X(-.34), d * .05); g.lineTo(X(-.34), d); g.lineTo(X(.5), d); });
    shape(back, () => { g.moveTo(X(.5), -d * .02); g.quadraticCurveTo(X(.1), -d * .3, X(-.34), -d * .03); g.lineTo(X(-.34), -d); g.lineTo(X(.5), -d); });
  }
  if (k.band) { g.fillStyle = k.band; g.globalAlpha = .6; g.beginPath(); g.moveTo(X(.34), -d * .06); g.quadraticCurveTo(X(0), -d * .13, X(-.34), -d * .03); g.lineTo(X(-.34), d * .03); g.quadraticCurveTo(X(0), d * .11, X(.34), d * .05); g.fill(); g.globalAlpha = 1; }
  g.fillStyle = k.tint ?? back;
  if (k.marks === "spots") for (let i = 0; i < 46; i++) { const x = .3 - scatter(i, 51) * .6, y = -.48 + scatter(i, 52) * .6; g.beginPath(); g.arc(X(x), d * y, Math.max(.6, len * .0062), 0, 7); g.fillStyle = y < -.16 ? "#2b3022" : back; g.fill(); }
  else if (k.marks === "bars") for (let i = 0; i < 6; i++) { const x = .2 - i * .085; g.beginPath(); g.moveTo(X(x), -d * .5); g.lineTo(X(x - .034), -d * .5); g.lineTo(X(x - .022), d * .2); g.lineTo(X(x - .012), d * .2); g.fill(); }
  else if (k.marks === "blotches") for (let i = 0; i < 22; i++) { g.globalAlpha = .7; g.beginPath(); g.ellipse(X(.28 - scatter(i, 53) * .58), d * (-.4 + scatter(i, 54) * (k.flat ? .8 : .6)), len * (.008 + scatter(i, 55) * .018), len * (.006 + scatter(i, 56) * .012), scatter(i, 57) * 3, 0, 7); g.fill(); g.globalAlpha = 1; }
  else if (k.marks === "stripe") for (let i = 0; i < 9; i++) g.fillRect(X(.26 - i * .064), -d * (.02 + scatter(i, 58) * .06), X(.06), d * .14);
  else if (k.marks === "scales") { g.globalAlpha = .28; for (let r = 0; r < 3; r++) for (let i = 0; i < 20; i++) g.fillRect(X(.24 - i * .029), d * (-.1 + r * .13), X(.014), Math.max(.7, d * .025)); g.globalAlpha = 1; }
  g.restore();
  // Gill, side fin, mouth, eye.
  g.strokeStyle = "rgba(24,24,16,.6)"; g.lineWidth = Math.max(.8, len * .006);
  g.beginPath(); g.arc(X(.24), 0, d * .3, .55 * Math.PI, 1.42 * Math.PI, false); g.stroke();
  g.beginPath(); g.moveTo(X(.49), d * .07); g.lineTo(X(k.head ? .38 : .42), d * .13); g.stroke();
  if (k.marks === "ear") { g.fillStyle = "#1d231f"; g.beginPath(); g.arc(X(.19), -d * .07, len * .022, 0, 7); g.fill(); }
  shape(back, () => { g.moveTo(X(.17), d * .08); g.quadraticCurveTo(X(.1), d * .12, X(.05), d * .3); g.lineTo(X(.13), d * .24); });
  const ex = X(.385), ey = -d * (k.flat ? .2 : .1); g.fillStyle = "#d8b45e"; g.beginPath(); g.arc(ex, ey, Math.max(1.3, len * .019), 0, 7); g.fill(); g.fillStyle = "#15160f"; g.beginPath(); g.arc(ex, ey, Math.max(.8, len * .011), 0, 7); g.fill();
  if (k.whiskers) { g.strokeStyle = back; g.beginPath(); for (const [x, y] of [[.5, .2], [.45, .25], [.56, .12]]) { g.moveTo(X(.47), d * .08); g.quadraticCurveTo(X(x), d * .1, X(x - .03), d * .1 + len * y * .45); } g.stroke(); }
}
