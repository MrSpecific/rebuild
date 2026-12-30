import { tideLine } from "./tides";
import { weatherWind } from "./weather-details";
import { personText } from "./pronouns";
/** Read-only present-tense details. No invented possessions, witnesses, or past events. */
import { placeOf } from "./shelter";
import { tensionWith } from "./social-friction";
import { isAlive, isAwake, type AreaState } from "./state";
import type { Entity } from "./types";

export function currentConversationLines(s: AreaState, npc: Entity, p: Entity, now: number): string[] {
  if (!npc.npc || !isAlive(npc) || !isAwake(npc, now)) return [];
  const revenge = npc.npc.storyContact;
  if (revenge?.intent === "revenge" && revenge.player === p.id) return [
    `I'm still thinking about ${revenge.subjectName ?? "the person I lost"}. Small talk doesn't change what happened at ${revenge.place}.`,
    `You want to know how I am? I'm trying to understand why ${revenge.subjectName ?? "they"} had to die.`,
  ];
  if (tensionWith(npc, p, now) >= 2) return ["Still bothered by what you said. Give me a little space.", "I'm here, aren't I? Don't mistake that for everything being settled."];
  if (npc.stats && npc.stats.hp < npc.stats.maxHp * 0.5) return ["I'm hurt. Can we keep this short? It's hard to concentrate.", "Not well. I could use some help with these wounds."];
  const hungry = (npc.npc.mind?.hunger ?? 0) >= 60;
  const weather = placeOf(s, npc).cover === "open" ? s.weather?.condition : undefined;
  const terse = npc.npc.persona?.speech === "terse";
  const needs = hungry ? (terse ? "Need a meal." : "I keep losing track of what I'm saying. I need something to eat.") : "";
  const surroundings = weather && (s.weather?.weatherCode === 66 || s.weather?.weatherCode === 67) ? ["Freezing rain. I'd rather be under a roof before we go on.", "Mind your footing if this rain starts to freeze on things."]
    : weather && s.weather?.visibilityM !== undefined && s.weather.visibilityM < 200 ? ["Stay close if you're heading out. I can barely see past you.", "Can't see much in this. I'd rather wait for a better view before moving on."]
    : weather === "snow" ? ["Hard to settle with snow coming down around us.", "I'd like to finish talking before the snow gets any worse."]
    : weather === "rain" || weather === "storm" ? ["I'll be happier when I'm out of this rain.", "Can we find somewhere dry to finish this conversation?"]
    : placeOf(s, npc).cover === "open" && s.weather && weatherWind(s.weather) >= 30 ? ["If I miss a word, it's the wind. You'll have to speak up.", "Hard to hear you over this wind."] : [];
  if (surroundings.length) return surroundings.map(line => [needs, line].filter(Boolean).join(" "));
  const tide = tideLine(s);
  if (tide && !hungry) return [tide];
  return hungry ? [needs, "A meal first, then I'll be better company."] : [];
}

export function npcBearing(s: AreaState, npc: Entity, viewer: Entity, now: number): string | undefined {
  if (!npc.npc || npc.loc.area !== s.area.id || !isAlive(npc) || !isAwake(npc, now) || npc.conditions?.bound) return undefined;
  const reaction = npc.npc.mind?.reaction;
  if (reaction?.target === viewer.id && reaction.until > now) return personText(npc, {
    flee: "{Their} attention keeps moving from you to the way out.",
    guard: "{Subject} {verb:keeps|keep} {their} guard raised, leaving space between you.",
    retaliate: "{Their} stance has changed; {subject} {verb:looks|look} ready to strike.",
    lethal: "{Subject} {verb:watches|watch} your movements, poised to attack.",
  }[reaction.kind]);
  if (tensionWith(npc, viewer, now) >= 2) return personText(npc, "{Subject} {verb:leaves|leave} a deliberate gap between you and {verb:keeps|keep} {their} answers short.");
  return undefined;
}
