import type { Entity } from "./types";
import type { QA } from "./talk-lives";
import { WORKING_LIVES } from "./npc-working-lives";

export interface NpcBackground {
  id: string;
  matches: RegExp;
  identity: string[];
  past: string[];
  history: string[];
  wants: string[];
  fears: string[];
  topics: QA[];
  /** Follow-ups are available only for the remembered event this NPC actually has disclosed. */
  recollections?: { event: string; followups: QA[] }[];
}

/** Occupational facts belong together. These are not interchangeable former lives. */
export const NPC_BACKGROUNDS: NpcBackground[] = [
  ...WORKING_LIVES,
  {
    id: "sailor", matches: /\b(sailor|seaman|submariner|deckhand|boatswain)\b/,
    identity: ["I'm part of the crew. Deck work and watches, mostly.", "I'm a sailor. There's always something aboard that needs doing.", "I work aboard. Loading, maintenance, standing watch. Depends on the day."],
    past: ["I learned deck work by doing it alongside people who knew more than me. At first I was forever in someone's way.", "I started aboard doing the jobs nobody else had time for. Took a while before anyone trusted me with a watch.", "I've worked on boats for years. I still check a knot twice when somebody else has to rely on it."],
    history: ["We once spent most of a night shifting supplies out of a leaking compartment. By morning even the dry blankets smelled damp.", "I remember a watch when nothing happened at all. We took turns making tea and trying to keep our socks dry.", "We had a damaged line give way while unloading. Nobody was hurt, but we stopped and checked everything before going on."],
    wants: ["I'd like a message from home. Even an old one, if it said how everyone was doing.", "I'd like a few days when we can catch up on repairs instead of adding to the list.", "I'd like everyone on the next watch to get some proper sleep first."],
    fears: ["I worry about someone going over the side without anyone noticing.", "I worry about being too tired to spot something I should have caught.", "I don't like losing sight of the person I'm working with in bad weather."],
    topics: [
      ["What do you check at the start of a watch?", "Who's still out working, what's changed, and what the last watch didn't finish. I ask before they turn in.", "I want a proper handover. If something's been giving trouble, tell me while you're still awake."],
      ["What wears out fastest aboard?", "Lines and clothing get a hard life. Wet, dry, wet again. I check the places that rub.", "Anything left damp. We spend a surprising amount of time trying to get things dry."],
      ["What makes a good crewmate?", "Someone who tells you when they're unsure. I'd rather explain something twice than find out they were guessing.", "Someone who finishes their share and leaves the next person what they need."],
    ],
  },
  {
    id: "fisher", matches: /\b(fisher|fisherman|fisherwoman|angler|netter)\b/,
    identity: ["I fish when conditions allow, and mend gear when they don't.", "Fishing's my work. Some days the mending takes longer.", "I make my living fishing. You learn to come home with less than you hoped."],
    past: ["I started fishing with borrowed gear. I was more worried about losing it than catching anything.", "I learned from people who'd been fishing for years. Most of the useful advice was about when to pack up.", "I've spent years fishing. I still have days when I come back wondering what I missed."],
    history: ["I once lost a whole day's catch through a split in a basket. I check the bottom before I leave now.", "Someone lent me dry gloves after a miserable morning. I brought them back with a fish, once I finally caught one.", "I spent an afternoon clearing rubbish from a snag. Got my line back, along with three that weren't mine."],
    wants: ["I'd like to replace the worn parts of my gear before they fail.", "I'd like a catch big enough to share without worrying about tomorrow.", "I'd like a dry place to keep the spare line."],
    fears: ["I worry about getting caught out by rising water.", "I don't like a bank that crumbles underfoot.", "I worry about losing someone who follows me too close to the water."],
    topics: [["How do you choose a place to fish?", "I watch the water before I unpack. Conditions change; yesterday's good spot can be useless today.", "Safe footing first. A promising spot isn't much use if I can't stand there safely."], ["What do you do on a poor day?", "Check the gear, mend what needs it, and try again another time.", "I stop before I use up every bit of bait trying to prove a point."], ["Do you share your fishing spots?", "With people who leave the bank as they found it.", "I'll suggest somewhere to try. I can't promise what you'll catch."]],
  },
  {
    id: "medic", matches: /\b(medic|surgeon|doctor|nurse)\b/,
    identity: ["I help treat injuries and look after people who are sick.", "Medical work. A lot of cleaning, checking supplies, and following up.", "I look after patients. There's usually someone waiting."],
    past: ["I learned early to write things down. Being certain I would remember wasn't enough.", "When I started looking after patients, I had to learn to ask for help sooner.", "I've done medical work for years. There are still cases I need another pair of eyes on."],
    history: ["We once moved everyone into one room to keep them warm. I remember how carefully people made space for each other.", "I spent a night waiting for supplies that arrived just after dawn. I don't think I've ever been so glad to hear a cart.", "Someone came back just to tell me they were doing better. I needed to hear that that day."],
    wants: ["I'd like enough clean supplies that I don't have to count everything twice.", "I'd like reliable help with the ordinary work, especially cleaning.", "I'd like people to come back for the checks they agreed to."],
    fears: ["I worry about missing something because I'm tired.", "I worry about supplies running out halfway through a busy day.", "I worry about people waiting too long to ask for help."],
    topics: [["What's useful besides medicine?", "Clean cloth, soap, and someone willing to wash things properly.", "A person who can keep track of supplies saves me a lot of time."], ["How do you manage a busy day?", "I ask for help and write down what still needs doing.", "I keep checking who's waiting. The quiet person can be easy to miss."], ["Do people come back to thank you?", "Sometimes. Hearing that someone's doing better is enough.", "Some do. I don't expect a gift; I'd rather they kept the supplies they need."]],
  },
  {
    id: "tailor", matches: /\b(tailor|seamstress|clothier|dressmaker)\b/,
    identity: ["I mend and alter clothes. Bring something over and I can have a look.", "I'm a tailor. Mostly repairs these days.", "I work with clothing. Making worn things fit for another season."],
    past: ["I started with hems and small repairs. People trusted me with the difficult pieces later.", "I learned to sew by unpicking my mistakes. Slowly, so I didn't damage the cloth.", "I've altered clothes for years. Getting the fit right usually takes longer than the stitching."],
    history: ["I once let a coat out twice for the same child in one season. They were delighted; their parent less so.", "A customer brought back a repair just to show me it had held. I was pleased they remembered.", "I spent a whole afternoon matching scraps for a sleeve. The owner spotted the join immediately, but liked it anyway."],
    wants: ["I'd like a dependable supply of strong thread.", "I'd like a dry table big enough to lay a coat flat.", "I'd like more sound cloth. Some pieces are too worn to hold another seam."],
    fears: ["I worry about damaging a piece someone can't replace.", "I worry about damp getting into the stored cloth.", "I don't like finding that the cloth has torn beside a repair I made."],
    topics: [["How do you decide whether a repair will hold?", "I check the cloth around the damage. Strong stitches won't help if they're pulling through weak fabric.", "I look beyond the obvious tear. Sometimes the whole panel needs replacing."], ["Do you keep the offcuts?", "The useful ones. I sort them by weight so I can find a suitable patch.", "Yes, but I throw out pieces too worn to sew. There's no point saving those."], ["Does color matter to your customers?", "Often. I'll ask before I put a very different patch on something.", "It does to some. I put the pieces side by side and let them choose."]],
  },
  {
    id: "mechanic", matches: /\b(mechanic|repairer|toolsmith|smith|tinkerer)\b/,
    identity: ["I repair equipment. What have you brought?", "I keep tools and machinery working when I can.", "Repair work, mostly. Some days I spend more time finding the parts."],
    past: ["I learned repairs by helping with jobs I couldn't have managed alone.", "I started with hand tools. I still prefer a fault I can see and understand.", "I've repaired equipment for years. I used to be quicker to promise when it would be finished."],
    history: ["I once found that a supposedly broken tool only needed cleaning. The owner was embarrassed; I was relieved.", "We kept a pump running with borrowed parts until the proper replacement arrived. I checked it every morning.", "I lost a small fitting and spent longer finding it than doing the repair. It was in my sleeve."],
    wants: ["I'd like a better stock of everyday fittings.", "I'd like time to finish the repairs already waiting.", "I'd like a dry place where I can leave a job laid out."],
    fears: ["I worry about a repair failing after someone has taken it away.", "I don't like being hurried through a check.", "I worry about using the last good spare on the wrong job."],
    topics: [["What makes a repair difficult?", "Not knowing what's already been changed. I ask before I take anything apart.", "Finding sound material to attach it to. A new fitting won't save a rotten mounting."], ["What parts do you keep?", "Common sizes, mostly. The odd pieces go in a separate box.", "Fasteners, washers, short lengths of wire. Things I know I'll use."], ["When do you stop trying to fix something?", "When the repair would be less dependable than the thing we're replacing.", "When I'd have to use parts that could keep something more useful running."]],
  },
  {
    id: "cook", matches: /\b(cook|chef|baker)\b/,
    identity: ["I cook. Knowing how many people are eating is half the job.", "I make meals and try to keep the kitchen in order.", "Kitchen work. There's always washing up waiting."],
    past: ["I learned to cook for more than a few people by getting the quantities wrong and adjusting.", "I started on preparation and washing up. I still notice when those jobs aren't done.", "I've worked around kitchens for years. I like knowing there's a meal nearly ready."],
    history: ["I once made far too much soup. Word got around, and by evening there was none left.", "Someone brought fresh herbs just as I was serving. It made a plain meal feel like we'd planned something special.", "We lost the lid to our biggest pot for a week. Someone had put it under a leaking roof."],
    wants: ["I'd like a reliable count of how many people need feeding.", "I'd like enough fuel to finish a meal without stopping.", "I'd like a few ingredients I haven't used all week."],
    fears: ["I worry about serving food that's been stored badly.", "I worry about running short when people are already waiting.", "I don't like finding damp in the dry stores."],
    topics: [["What's the first job when you start?", "Check what we've got and what needs using soon.", "Get the work area clean, then see what we're cooking."], ["Can people help in the kitchen?", "Yes. Ask first so we don't have three people chopping and nobody washing.", "Always useful to have help cleaning up after the meal."], ["What improves a plain meal?", "Time to cook it properly. And tasting before I add more salt.", "Something fresh, when we've got it. It needn't be much."]],
  },
  {
    id: "radio", matches: /\b(radio operator|radio tinker|signal operator|signals)\b/,
    identity: ["I work with radios. Listening takes up most of the time.", "I look after the sets and keep track of messages.", "Radio work. Repairs, batteries, and trying to make out what people said."],
    past: ["I learned on an old receiver. For a while I was just pleased to hear anything at all.", "I started by keeping a listening log. It helped me tell a regular signal from a lucky reception.", "I've spent years around radio sets. I still keep a pencil beside the receiver."],
    history: ["I once heard a familiar voice after months of silence. We both forgot what we'd meant to say.", "We passed a message through three people before it reached its destination. I kept the acknowledgment.", "I spent an afternoon looking for a fault that turned out to be a loose connection. I was very glad nobody had watched."],
    wants: ["I'd like a reliable supply of charged batteries.", "I'd like people to leave their names with their messages.", "I'd like a clear reply from one of the stations we haven't heard lately."],
    fears: ["I worry about writing a message down wrong.", "I don't like a familiar station going quiet without warning.", "I worry about promising contact I can't establish."],
    topics: [["What do you write in the log?", "Time, who I heard, and what I could actually make out. I leave gaps rather than guess.", "Enough for the next person to follow up. Especially messages that haven't been acknowledged."], ["What makes a useful message?", "Who it's for, what happened, and where. Keep those clear.", "Something short enough to repeat if the signal drops."], ["Do you listen when you're off duty?", "Sometimes. I have to remind myself to take a proper break.", "If there's someone I'm hoping to hear. Otherwise I let the next person have the chair."]],
  },
  {
    id: "ranger", matches: /\b(ranger|trail guide|forester)\b/,
    identity: ["I look after paths and help people find their way.", "I work out on the trails. Checking routes, mostly.", "I'm a ranger. There's plenty to keep track of out there."],
    past: ["I learned the routes by walking them with people who knew the ground.", "I've worked outdoors for years. I learned to carry a spare dry layer the uncomfortable way.", "I started by helping clear paths. I got to know them a section at a time."],
    history: ["We once found someone on a path they'd walked a dozen times. Fog had made every turning look wrong.", "A fallen tree blocked a route I thought I knew well. I spent the rest of the day marking the way around.", "Someone came back to return a borrowed map. They'd added a useful note about a washout."],
    wants: ["I'd like the damaged paths marked before someone gets hurt.", "I'd like people to leave word about where they're going.", "I'd like current reports from the routes I haven't checked."],
    fears: ["I worry about someone still being out when the weather turns.", "I don't like being given an old route report as though it's current.", "I worry about a washed-out crossing catching someone by surprise."],
    topics: [["How often do routes change?", "After heavy weather I check again. A path can still be there with the crossing gone.", "Often enough that I date my notes."], ["What helps a search?", "Knowing where someone meant to go and when they should have returned.", "A clear description, a likely route, and people reporting what they've already checked."], ["Do you ever get tired of walking?", "Yes. I like a chair as much as anyone by the end of the day.", "My feet do. I stop and sort them out before a small problem gets worse."]],
  },
];

const BACKGROUND_PRIORITY = [...NPC_BACKGROUNDS.filter(p => p.id === "radio"),
  ...NPC_BACKGROUNDS.filter(p => p.id !== "radio" && p.id !== "salvager"), ...NPC_BACKGROUNDS.filter(p => p.id === "salvager")];

/** Use catalog identity, never incidental possessions or something mentioned in dialogue. */
export function backgroundFor(npc: Entity, catalog?: { name: string; keywords: string[] }): NpcBackground | undefined {
  if (!npc.npc || npc.npc.role === "raider") return undefined;
  const source = catalog ?? npc;
  // A shore medic may have "sailor" as an alias. Their actual job title wins over that alias.
  // Prefer specialist trades to "scavenger", which is also a keyword on many specialists.
  for (const identity of [source.name, npc.template?.replace(/_/g, " ") ?? "", source.keywords.join(" ")]) {
    const found = BACKGROUND_PRIORITY.find(p => p.matches.test(identity.toLowerCase()));
    if (found) return found;
  }
  return undefined;
}
