// People who can teach you something you can't learn by trying. For now that's meditation (engine/meditation.ts).
//
// Writing one: `ask` is what you'd say to them, `says` what they say to that, and `shows` the lesson itself.
// Keep to something a person could really do; each of them came to it their own way, so no two teach it alike.
// Put teachers somewhere it's quiet enough to try it straight away. Once you know how, nobody offers again.

import { CHARACTERS } from "../../engine/characters";
import { MEDITATION_FLAG } from "../../engine/meditation";

interface Lesson {
  id: string;
  ask: string;
  says: string;
  /** You agree, and they show you. */
  yes: string;
  shows: string;
  /** Only for somebody they trust this much. */
  trust?: number;
}

export const LESSONS: Lesson[] = [
  { id: "pdx_grotto_keeper", ask: "How do you stay so calm?",
    says: `"I don't. I was up at four this morning being furious about a slug." The keeper puts down the trowel. "But I know what to do about it. I can show you, if you've a few minutes. There's no God in it unless you bring one."`,
    yes: "I've a few minutes.",
    shows: `The keeper has you sit on the wall with your hands open. "Breathe in. Now out. That's one. Go to ten, then start again. You'll get to four and think about your dinner. Everybody does. Say hello to the dinner, and go back to one." You get to four. You think about dinner. By the third time round, the noise in your head has moved off a little way, and you aren't as tired as you were.` },
  { id: "who_gus_pappas", trust: 2, ask: "What do you think about while you rake?",
    says: `"Nothing," whispers Gus Pappas. "Took me two years to get there. I used to think about buildings." He looks at the rake, and then at you. "You don't need the gravel for it. You want to see?"`,
    yes: "Show me.",
    shows: `He draws one line, very slowly, the length of the bed. "Follow it with your eyes. Breathe out till it ends." He draws another. "And that one." After about a dozen he stops drawing them, and it's a while before you notice. "There," he whispers. "You were doing it on your own."` },
  { id: "or_lighthouse_keeper", ask: "How do you get through the nights?",
    says: `"The light goes round, and I go round with it." The keeper looks a bit shy about it. "It's a kind of trick. It's almost as good as sleeping. I've never shown anyone. I could, though."`,
    yes: "I'd like to learn it.",
    shows: `You sit side by side on the stairs, and the keeper counts under their breath. "In while it's coming. Hold it while it's here. Out while it goes away. There's nothing you have to do until it comes back." You breathe with a light you can't even see from here. When the keeper stops counting, you find you've kept on.` },
  { id: "or_abbey_cellarer", ask: "What do you do all that sitting for?",
    says: `"To stop. It's harder than it looks. Most people can't do it for as long as it takes to boil an egg." The cellarer covers the dough with a cloth. "This needs a quarter of an hour, and so could you. Shall we?"`,
    yes: "All right. Show me.",
    shows: `"Sit up, but not like a soldier. Now choose a word. A short one. Mine's 'bread', and don't tell the abbot." You say yours to yourself, once for each breath. Whenever you wander off, there it is, waiting. When the cellarer lifts the cloth, the dough has doubled, and you'd have sworn it had been two minutes.` },
  { id: "who_linnea_aho", ask: "How do you sit still for so long?",
    says: `"I listen. People think sitting still is the hard part, but you forget you've got legs." Linnea Aho tilts her head. "Would you like to try? You'll have to take the squeaky boot off."`,
    yes: "I'll take the boot off.",
    shows: `"Find the furthest sound you can. Got it? Now one closer than that. Now one closer." You go from a creek somewhere, to a drip, to her sleeve, to your own breath. "Now stay on that one. It's a good one. It's been on all day, and nobody ever listens to it." You stay on it. A long time later she says, "That was eleven minutes," and sounds delighted.` },
  { id: "who_ida_kessler", ask: "Do you never get tired of watching the river?",
    says: `"It is the other way about. I come here tired, and I leave less so." Ida Kessler closes her notebook on the pencil. "There is a method to it. I could explain it to you, if you will do it properly."`,
    yes: "I'll do it properly.",
    shows: `"Choose one place on the water. Do not follow anything that floats past it. You will want to." You do want to. "Thoughts are the same. That one is a branch. Let it go by. You need not know where it is going." By and by there are fewer branches. "Good," says Ida Kessler. "You may do that anywhere. The river is only a convenience."` },
  { id: "who_nell_mercer", ask: "Do you ever just sit here and do nothing?",
    says: `"Most afternoons. I read how in a book, and then I had to put the book down to do it." Nell Mercer nods at the other chair. "It rests you better than a nap does. I can show you what I do. It isn't complicated."`,
    yes: "I'd like that.",
    shows: `"Shut your eyes. Start at your feet, and notice them. That's all. Then your ankles." She goes up a bit at a time, in the voice she'd read a story in, and leaves long gaps. Somewhere around your shoulders you find out how high you'd been holding them. "That's it," she says at the top. "I don't know why it works. It does, though."` },
];

/** Puts the lessons in their conversations. Run once everybody's in the catalog; returns any teacher who isn't. */
export function registerLessons(): string[] {
  for (const l of LESSONS) {
    const c = CHARACTERS[l.id];
    if (!c || c.nodes.lesson) continue;
    c.nodes.lesson = { says: [l.says], options: [
      { text: l.yes, answer: l.shows, to: c.start, do: [{ teaches: "meditation" }, { trust: 1 }] },
      { text: "Another time.", to: c.start },
    ] };
    c.nodes[c.start]!.options.push({ text: l.ask, to: "lesson", when: { not_flag: MEDITATION_FLAG, ...(l.trust ? { trust_at_least: l.trust } : {}) } });
  }
  return LESSONS.map((l) => l.id).filter((id) => !CHARACTERS[id]);
}
