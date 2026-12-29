import { ambientLines } from "./narration";
import { placeOf } from "./shelter";
import { encounterExchange } from "./encounters";
import { npcActivity } from "./npc-activity";
import { stockOf } from "./economy";
import { attitudeOf } from "./relationships";
import { talkingTo } from "./leaving";
import { canSee } from "./stealth";
import { capitalize, isAlive, isAwake, type AreaState } from "./state";
import type { Entity } from "./types";

interface Exchange {
  id: string; a: string; b: string; areas: string[];
  /** Alternating speakers; a reply belongs to its opening rather than a random reply pool. */
  lines: [string, string, string?];
}

export const NPC_EXCHANGES: readonly Exchange[] = [
  { id: "grayland_spoon", a: "who_mina_solis", b: "who_cal_danner", areas: ["wa_grayland_beach"],
    lines: ["Would you put a mark on this spoon handle? Just a small one.", "Your name, or a blue stitch?", "A notch. I'm trying to stop you measuring it for a sleeve."] },
  { id: "grayland_chair", a: "who_cal_danner", b: "who_mina_solis", areas: ["wa_grayland_beach"],
    lines: ["Where do you want the spare chair?", "Somewhere I can sit without reaching the pot.", "Right. Farther away than I was going to put it."] },
  { id: "wash_pressure", a: "who_mavis_chen", b: "mara", areas: ["pump_yard"],
    lines: ["Tell me before you change the pressure. Last time I was holding a sleeve under it.", "I did tell you. You were talking over the pump.", "Then wave first. Preferably before I get another bath."] },
  { id: "wash_labels", a: "who_mavis_chen", b: "mara", areas: ["pump_yard"],
    lines: ["Which one's your cloth? They all look like they've cleaned a pump.", "The one with two stitches in the corner.", "Thank you. An answer I can use."] },
  { id: "tailor_letters", a: "who_leon_saye", b: "itinerant_tailor", areas: ["school_yard"],
    lines: ["How small can you sew a name before nobody can read it?", "Depends how long the name is. Why?", "Mavis wants a mark for her socks. My first design was apparently a banner."] },
  { id: "desk_pencil", a: "who_oren_pike", b: "stationer", areas: ["camp_bunker"],
    lines: ["Do you have anything that writes more clearly?", "Let me see the pencil you're using. When did you last sharpen it?", "Ah. I was hoping to blame the pencil."] },
  { id: "book_damp", a: "who_iggy_bell", b: "scavenger", areas: ["pdx_powells"],
    lines: ["If you find a damp book, don't pack it against the dry ones.", "Separate bag?", "If you have one. I'd rather dry one book than a whole bagful."] },
  { id: "motel_chair", a: "who_dot_fairweather", b: "drifter", areas: ["i_motel"],
    lines: ["Did you move the chair outside six?", "It was catching the door.", "Then leave it where you've put it. I was about to move it back and complain again."] },
  { id: "motel_news", a: "who_dot_fairweather", b: "traveling_courier", areas: ["i_motel"],
    lines: ["News first, or do you need to sit down?", "Sit down. Then news.", "Good answer. I'll stop asking questions until you've done the first part."] },
  { id: "truck_tools", a: "who_itzel_morales", b: "mex_soldier", areas: ["i_column"],
    lines: ["Before you put a tool back, check whether I'm still using it.", "You'd put it down.", "Yes. Within reach. There was a reason for that."] },
  { id: "tomato_box", a: "who_thibault", b: "can_sailor", areas: ["pdx_nanoose_deck"],
    lines: ["Can you get past the tomatoes there?", "If you stop moving them while I work it out.", "Right. I'll stand here and be less helpful."] },
  { id: "mystery_book", a: "who_nell_mercer", b: "who_rosa_bellamy", areas: ["school_reading", "school_mending"],
    lines: ["Have you finished the mystery?", "Not yet. Stop looking at me as though I've missed something.", "You haven't. I just want my turn to complain about the ending."] },
];

/** A speaker with nothing relevant to say can simply remain quiet. */
export function npcConversation(s: AreaState, one: Entity, two: Entity, now: number, realNow: number): string | undefined {
  if (one.id === two.id || [one, two].some(e => !e.npc || !["survivor", "trader", "guard", "raider"].includes(e.npc.role ?? "")
    || s.get(e.id) !== e || e.loc.area !== s.area.id || !isAlive(e) || !isAwake(e, now) || e.conditions?.bound
    || e.attrs?.target || (e.npc.mind?.fear ?? 0) >= 50 || talkingTo(s, e, now).length)) return undefined;
  if (attitudeOf(one, two, now) === "hostile" || attitudeOf(two, one, now) === "hostile"
    || !canSee(s, one, two, now) || !canSee(s, two, one, now)) return undefined;
  const encounter = encounterExchange(s, one, two, now, realNow) ?? encounterExchange(s, two, one, now, realNow);
  if (encounter) return encounter;
  const render = (a: Entity, b: Entity, lines: readonly (string | undefined)[]) => lines.filter((line): line is string => !!line)
    .map((line, i) => `${capitalize((i % 2 ? b : a).name)}: "${line}"`).join("\n");
  const own = NPC_EXCHANGES.filter(x => x.areas.includes(s.area.id)
    && (x.a === one.template && x.b === two.template || x.a === two.template && x.b === one.template));
  const options = own.map(x => ({ key: `exchange:${x.id}`, text: render(x.a === one.template ? one : two, x.a === one.template ? two : one, x.lines) }));
  if (!own.length) {
    for (const [worker, listener] of [[one, two], [two, one]] as const) {
      const activity = npcActivity(s, worker, now);
      if (activity) options.push({ key: `exchange:work:${activity.key}`, text: render(listener, worker, activity.exchange) });
    }
    // Small exchanges anchored to conditions both people can actually observe.
    const exposed = placeOf(s, one).cover === "open" && placeOf(s, two).cover === "open";
    if (exposed && ["rain", "storm"].includes(s.weather?.condition ?? "")) options.push({ key: "exchange:rain", text: render(one, two,
      ["Is the rain easing? I keep thinking it is.", "Still coming down. I think we've just got used to the noise."]) });
    if (exposed && (s.weather?.windKph ?? 0) >= 30) options.push({ key: "exchange:wind", text: render(one, two,
      ["Sorry, I lost the end of that in the wind.", "I'll wait. No point shouting it three times."]) });
    if (exposed && s.weather?.condition === "snow") options.push({ key: "exchange:snow", text: render(one, two,
      ["Can we talk somewhere out of the snow?", "Yes. We don't have to finish this standing here."]) });
    for (const [speaker, listener] of [[one, two], [two, one]] as const) {
      if (speaker.stats && speaker.stats.hp < speaker.stats.maxHp * 0.5) options.push({ key: "exchange:hurt", text: render(listener, speaker,
        ["You look hurt. Want me to give you some room?", "Yes. Just don't crowd me for a minute."]) });
      if ((speaker.npc?.mind?.hunger ?? 0) >= 60 && !npcActivity(s, speaker, now)) options.push({ key: "exchange:hungry", text: render(speaker, listener,
        ["Can we leave this until I've eaten? I'm having trouble following you.", (listener.npc?.mind?.hunger ?? 0) >= 60
          ? "Me too. Let's worry about a meal first." : "Of course. We can pick it up later."]) });
    }
    if (one.npc?.role === "trader" && Array.isArray(one.attrs?.sells) && one.attrs.sells.some(id => stockOf(s, one, String(id)) >= 1)) options.push({ key: "exchange:browsing", text: render(one, two,
      ["Looking for anything in particular?", "Just checking what you've got. I'll ask if I need a price."]) });
  }
  return ambientLines(s, [one, two], options, realNow);
}
