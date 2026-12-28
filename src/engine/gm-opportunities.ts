/** Small, persistent story hooks backed by actual events and actual inventories. */
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { balance, pay, receive } from "./currencies";
import { activityHistory } from "./gm-history";
import { hand, part } from "./gm-acts";
import { jot } from "./journal";
import { t } from "./markup";
import { showMenu } from "./menus";
import { setGoal } from "./minds";
import { attitudeOf, regard, relationship } from "./relationships";
import { onJourney } from "./trips";
import { canSee } from "./stealth";
import { Out, isAlive, isAwake, newId, type AreaState } from "./state";
import type { Entity } from "./types";

export type OpportunityEffect =
  | { type: "introduce_contact"; event: string; template: string; name: string; relation: "sibling" | "associate" | "client"; intent: "revenge" | "work" | "gratitude" }
  | { type: "offer_job"; event: string; npc: string; title: string; text: string; item: string; qty: number; dollars: number };

export interface StoryContact {
  event: string; player: string; relation: "sibling" | "associate" | "client";
  intent: "revenge" | "work" | "gratitude"; subject?: string; subjectName?: string;
  cause: string; place: string; at: number;
  jobOffered?: boolean;
}
export interface PersonalJob {
  id: string; event: string; npc: string; name: string; area: string; place: string;
  title: string; text: string; item: string; qty: number; dollars: number;
  at: number; expires: number; state: "offered" | "accepted" | "done" | "declined";
}
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[⟦⟧\r\n]/g, " ").trim().slice(0, n);
const jobs = (p: Entity) => p.player?.personalJobs ?? [];
export const contactOf = (n: Entity): StoryContact | undefined => n.npc?.storyContact;
const usable = (s: AreaState, p: Entity, n: Entity | undefined, now: number): n is Entity =>
  !!n?.npc && n.loc.area === s.area.id && p.loc.area === s.area.id && isAlive(p) && isAwake(p, now) && !p.conditions?.bound && !onJourney(s, p)
  && isAlive(n) && isAwake(n, now) && !n.conditions?.bound && canSee(s, p, n, now);

export function jobSupply(id: string): boolean {
  const e = TEMPLATES[id];
  return e?.kind === "item" && !!e.item && !e.container && !e.weapon && !e.armor && !e.fixed && id !== "dollars"
    && (!!e.food || e.item.qty !== undefined || (e.attrs?.tags as string[] | undefined)?.some(t => ["material", "fuel"].includes(t)) === true);
}

function source(p: Entity, id: string, now: number) { return activityHistory(p)?.facts.find(f => f.id === id && now >= f.at && now - f.at <= 30 * 24 * HOUR); }
function useSource(s: AreaState, p: Entity, id: string): void {
  const h = activityHistory(p)!;
  h.used = [...h.used.filter(x => x !== id), id].slice(-64);
  s.touch(p);
}

/** The GM may author a new relationship, but not invent the incident it follows. */
export function introduceContact(s: AreaState, p: Entity, fx: Extract<OpportunityEffect, { type: "introduce_contact" }>, now: number, out: Out): string | undefined {
  const fact = source(p, fx.event, now), name = clean(fx.name, 45);
  if (!fact || activityHistory(p)!.used.includes(fx.event)) return "no unused recorded event";
  if (!["sibling", "associate", "client"].includes(fx.relation) || !["revenge", "work", "gratitude"].includes(fx.intent)) return "unknown connection";
  if (!name || !/^[\p{L}][\p{L} '\-]+$/u.test(name)) return "give the new person a plain name";
  const template = TEMPLATES[fx.template];
  if (!s.config.gm.spawnTemplates.includes(fx.template) || template?.kind !== "npc" || !["survivor", "trader", "guard", "raider"].includes(template.npc?.role ?? "")) return "not an allowed human template";
  if ((fx.relation !== "client" || fx.intent === "revenge") && (fact.kind !== "killing" || !fact.subject || fact.subject.animal)) return "that connection needs a recorded human NPC death";
  if (fx.intent === "revenge" && fx.relation === "client") return "revenge needs a connection to the victim";
  if (s.here().some(e => e.name.toLowerCase() === name.toLowerCase())) return "someone here already has that name";
  const link: StoryContact = { event: fact.id, player: p.id, relation: fx.relation, intent: fx.intent,
    subject: fact.subject?.id, subjectName: fact.subject?.name, cause: fact.text, place: fact.place, at: now };
  const npc = s.spawn(fx.template, { area: s.area.id }, now, { name,
    keywords: [...new Set([...template.keywords, name.toLowerCase(), ...name.toLowerCase().split(" ")])] });
  npc.npc!.storyContact = link;
  npc.attrs = { ...npc.attrs, gm_spawned: true, gm_note: `${fx.relation}; ${fx.intent}. ${fact.text} at ${fact.place}.` };
  // Arrive looking for a conversation. Combat is a later, ordinary decision, never free damage.
  delete npc.attrs.target;
  npc.npc!.temper = "defensive";
  setGoal(s, npc, "follow", now, { by: "gm", target: p.id, hours: 24, note: `Looking for ${p.name}: ${fx.intent}` });
  regard(s, npc, p, `Sought them out after events at ${fact.place}`, fx.intent === "revenge" ? -15 : 5, now);
  const rel = relationship(npc, p);
  if (rel) rel.truceUntil = now + HOUR;
  useSource(s, p, fact.id);
  s.touch(npc);
  out.room(`${name} arrives, looking for ${p.name}.`);
  out.to(p.id, `${name} wants a word with you. ${t("cmd", `talk ${name}`)}.`);
  out.event({ type: "spawn", at: now, actor: p.id, target: npc.id, text: `${name} arrived, looking for ${p.name}`, data: { gm: true, source: fact.id } });
  return undefined;
}

export function offerPersonalJob(s: AreaState, p: Entity, fx: Extract<OpportunityEffect, { type: "offer_job" }>, now: number, out: Out): string | undefined {
  const fact = source(p, fx.event, now), npc = s.get(fx.npc), title = clean(fx.title, 65), text = clean(fx.text, 280);
  const contact = npc && contactOf(npc);
  if (!fact || activityHistory(p)!.used.includes(fx.event) && !(contact?.event === fx.event && contact.player === p.id && contact.intent === "work" && !contact.jobOffered)) return "no unused recorded event";
  if (!usable(s, p, npc, now) || npc.attrs?.target === p.id || attitudeOf(npc, p, now) === "hostile") return "no willing job giver here";
  const template = TEMPLATES[fx.item];
  if (!jobSupply(fx.item)) return "jobs need ordinary supplies";
  if (!title || !text || !Number.isInteger(fx.qty) || fx.qty < 1 || fx.qty > 10 || !Number.isInteger(fx.dollars) || fx.dollars < 1 || fx.dollars > 50) return "invalid job terms";
  const all = jobs(p);
  if (all.some(j => j.event === fx.event) || all.filter(j => j.expires > now && ["offered", "accepted"].includes(j.state)).length >= 3) return "enough jobs already offered";
  // Other promises can be competing for the same real money. Recheck before any handover, too.
  if (balance(s, npc, "usd") < fx.dollars) return "the giver cannot afford that reward";
  const j: PersonalJob = { id: newId("job"), event: fact.id, npc: npc.id, name: npc.name, area: s.area.id, place: s.area.name,
    title, text, item: fx.item, qty: fx.qty, dollars: fx.dollars, at: now, expires: now + 7 * 24 * HOUR, state: "offered" };
  p.player!.personalJobs = [...all.filter((old, i) => i >= all.length - 20 || old.expires > now && ["offered", "accepted"].includes(old.state)), j];
  if (contact?.event === fx.event) { contact.jobOffered = true; s.touch(npc); }
  useSource(s, p, fact.id);
  out.to(p.id, `${npc.name}: "${text}"\n${title}: bring ${fx.qty} × ${template!.name}; payment $${fx.dollars}.\n${t("cmd", "opportunities")} to accept or decline. No promise has been made.`);
  out.event({ type: "gm", at: now, actor: p.id, target: npc.id, text: `${npc.name} offered ${title}`, data: { gm: true, source: fact.id } });
  return undefined;
}

export function personalJobLines(p: Entity, now: number): string[] {
  return jobs(p).filter(j => j.expires > now && ["offered", "accepted"].includes(j.state)).map(j =>
    `[${j.state}] ${j.title}: ${j.qty} × ${TEMPLATES[j.item]?.name ?? j.item} for ${j.name} (${j.place}); $${j.dollars}. ${t("cmd", "opportunities")}`);
}

export function opportunityReplies(npc: Entity, p: Entity, now: number): { text: string; intent: `cmd:${string}` }[] {
  const link = contactOf(npc), out: { text: string; intent: `cmd:${string}` }[] = [];
  if (link?.player === p.id) out.push({ text: "Why were you looking for me?", intent: `cmd:opportunities contact ${npc.id}` });
  if (jobs(p).some(j => j.npc === npc.id && j.expires > now && ["offered", "accepted"].includes(j.state))) out.push({ text: "About that job…", intent: "cmd:opportunities" });
  return out;
}

export function opportunities(s: AreaState, p: Entity, args: string, now: number): Out {
  const out = new Out(), [action, id] = args.trim().split(/\s+/);
  if (!action) {
    const open = jobs(p).filter(j => j.expires > now && ["offered", "accepted"].includes(j.state));
    if (!open.length) return out.to(p.id, "You have no personal job offers or unfinished personal jobs.");
    s.touch(p);
    return out.to(p.id, showMenu(p, { title: personalJobLines(p, now).join("\n"), options: open.flatMap(j => [
      { label: `${j.state === "offered" ? "Accept" : "Hand in"}: ${j.title}`, cmd: `opportunities ${j.state === "offered" ? "accept" : "finish"} ${j.id}` },
      { label: `${j.state === "offered" ? "Decline" : "Abandon"}: ${j.title}`, cmd: `opportunities decline ${j.id}` },
    ]) }));
  }
  if (action === "contact") {
    const npc = s.get(id), link = npc && contactOf(npc);
    if (!usable(s, p, npc, now) || link?.player !== p.id) return out.to(p.id, "That person isn't here to talk.");
    const connection = link.relation === "client" ? `I've been looking for someone with your experience. I heard about your work at ${link.place}.`
      : `${link.subjectName} was ${link.relation === "sibling" ? "my sibling" : "someone I knew"}. They died at ${link.place}. I'm told you killed them.`;
    const want = link.intent === "revenge" ? "I followed your trail. I want you to explain what happened before I decide what comes next."
      : link.intent === "work" ? "There's work I think you could help with." : "I wanted to thank you in person.";
    return out.to(p.id, `${npc.name}: "${connection} ${want}"`);
  }
  const job = jobs(p).find(j => j.id === id);
  if (!job || job.expires <= now || !["offered", "accepted"].includes(job.state)) return out.to(p.id, "That offer is no longer open.");
  if (action === "decline") { job.state = "declined"; s.touch(p); return out.to(p.id, `You let ${job.title} go. No penalty.`); }
  const npc = s.get(job.npc);
  if (!usable(s, p, npc, now) || npc.attrs?.target === p.id || attitudeOf(npc, p, now) === "hostile") return out.to(p.id, `You'll need to speak with ${job.name}; the last meeting was at ${job.place}.`);
  if (action === "accept" && job.state === "offered") {
    job.state = "accepted";
    jot(p, { at: now, kind: "self", text: `Accepted ${job.title} from ${job.name}: ${job.qty} × ${TEMPLATES[job.item]!.name} for $${job.dollars}.`, area: s.area.id });
    s.touch(p);
    return out.to(p.id, `You agree to ${job.title}. Return to ${job.name} with the supplies within seven days of the offer. You can abandon it without a penalty.`);
  }
  if (action !== "finish" || job.state !== "accepted") return out.to(p.id, "Accept the offer before handing it in.");
  const supplies = s.held(p.id).filter(e => e.template === job.item && !e.container && !Object.values(p.equipment ?? {}).includes(e.id) && !e.attrs?.run
    && (!e.portions || e.portions.remaining >= e.portions.total));
  if (supplies.reduce((n, e) => n + (e.item?.qty ?? 1), 0) < job.qty) return out.to(p.id, `You still need ${job.qty} × ${TEMPLATES[job.item]!.name}.`);
  if (balance(s, npc, "usd") < job.dollars) return out.to(p.id, `${npc.name} cannot cover the agreed payment right now. You keep your supplies.`);
  let left = job.qty;
  for (const item of supplies) {
    const amount = Math.min(left, item.item?.qty ?? 1);
    hand(s, part(s, item, amount), { in: npc.id });
    if ((left -= amount) === 0) break;
  }
  pay(s, npc, { parts: [{ id: "usd", amount: job.dollars }] });
  receive(s, p, "usd", job.dollars, now);
  job.state = "done";
  regard(s, npc, p, `Completed ${job.title}`, 5, now);
  s.touch(p);
  out.to(p.id, `${npc.name} takes the supplies and pays you $${job.dollars}. ${job.title} is complete.`);
  out.event({ type: "give", at: now, actor: p.id, target: npc.id, text: `${p.name} completed ${job.title} for ${npc.name}`, data: { gm: true, job: job.id } });
  return out;
}
