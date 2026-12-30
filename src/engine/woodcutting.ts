import { commandLink } from "./markup";
import { cancelCompression } from "./bleeding";
import type { Hooks } from "./affordances";
import { spendEnergy } from "./commands";
import { environmentOf } from "./environment";
import { toolsFor, wear } from "./interact";
import { Out, type AreaState } from "./state";
import { canSee, reveal } from "./stealth";
import type { Entity } from "./types";

/** Only a few suitable standing dead trees, rather than an endless supply of fresh firewood. */
export function timberLeft(s: AreaState): number {
  const cover = environmentOf(s.area, s.zones.find(z => z.id === s.area.region)).treeCover;
  if (!s.area.outdoor || s.area.safe || cover < 0.35 || s.ruined) return 0;
  return Math.max(0, Math.floor(cover * 8) - s.timber.felled);
}

export function woodcutting(s: AreaState, me: Entity, line: string, now: number, hooks: Hooks): Out | undefined {
  const tree = /^(?:fell|chop(?: down)?|cut down|cut)\s+(?:(?:a|the|dead|small|standing)\s+)*trees?(?:\s+down)?$/.test(line);
  const process = /^(split|chop|cut|saw)\s+(?:up\s+)?(.+?)(?:\s+(?:up|into (?:firewood|planks|boards)))?$/.exec(line);
  const pool = [...s.held(me.id), ...s.here().filter(e => canSee(s, me, e, now))];
  const target = process ? s.find(process[2]!.replace(/^(?:the|a|an)\s+/, ""), pool) : undefined;
  const log = target?.template === "timber_log" ? target : undefined;
  const asksLog = !!process && /^(?:(?:a|the|cut|timber)\s+)*logs?$/.test(process[2]!);
  if (!tree && !log && !asksLog) return undefined;
  const out = new Out(), say = (text: string) => out.to(me.id, text);
  if (me.conditions?.resting === "sleep") return say("You're asleep. Wake up before working on timber.");
  const blocked = hooks.blocked();
  if (blocked) return say(blocked);
  if (hooks.fighting()) return say("You can't work on timber in the middle of a fight.");
  if (tree && !timberLeft(s)) return say(`There are no suitable standing dead trees left to cut here. You can still ${commandLink("find wood", "search for loose firewood")}.`);
  if (!tree && !log) return say(`You need a cut log here or in your pack. ${commandLink("fell tree", "Fell a small dead tree")} to get logs.`);
  const sawing = !tree && process![1] === "saw";
  const tool = toolsFor(s, me, sawing ? "saw" : "chop")[0];
  if (!tool) return say(sawing ? "You need a wood saw to cut a log into planks." : "You need a hatchet or a woodcutting axe for that.");
  const cost = tree ? 6 : 4;
  if ((me.needs?.energy ?? 100) < cost) return say(`You're too tired for woodcutting. ${commandLink("rest", "Rest")} a little first.`);
  cancelCompression(s, me, undefined, now);
  if (me.attrs?.searching) { delete me.attrs.searching; s.touch(me); }
  spendEnergy(s, me, cost, out);
  reveal(s, me);
  if (tree) {
    s.timber.cuts++;
    if (s.timber.cuts < 3) {
      say(s.timber.cuts === 1 ? "You cut a notch low in a small dead tree. It'll take more work to bring it down. 'Fell tree' to keep going." : "The notch is deep now. You move around the trunk and cut from the other side. One more effort should do it.");
    } else {
      s.timber.cuts = 0;
      s.timber.felled++;
      for (let i = 0; i < 2; i++) s.spawn("timber_log", { area: s.area.id }, now);
      say("You bring the small dead tree down and cut its trunk into two logs. They lie beside the stump. Split them for firewood, or saw them into planks.");
    }
    out.room(`${me.name} works at a dead tree with ${tool.name}.`, me.id);
  } else {
    if ((log!.item?.qty ?? 1) > 1) { log!.item!.qty!--; s.touch(log!); }
    else s.remove(log!.id);
    for (let i = 0; i < 2; i++) s.spawn(sawing ? "plank" : "firewood", { area: s.area.id }, now);
    say(sawing ? "You brace the log and saw it into two rough planks. You stack them on the ground." : "You split the log along the grain and stack two armfuls of firewood on the ground.");
    out.room(`${me.name} ${sawing ? "saws a log into planks" : "splits a log for firewood"}.`, me.id);
  }
  wear(s, me, tool, out);
  return out.event({ type: "use", at: now, actor: me.id, text: `${me.name} ${tree ? "worked on felling a dead tree" : sawing ? "sawed a log" : "split a log"}` });
}
