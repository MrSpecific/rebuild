/** Everyday errands. Weights keep water and firewood common without crowding out other needs. */
export interface NpcNeed {
  template: string;
  weight: number;
  why: readonly [string, ...string[]];
}

export const NPC_NEEDS: readonly NpcNeed[] = [
  { template: "firewood", weight: 12, why: ["It gets cold at night.", "I've burned everything I can burn without starting on the furniture."] },
  { template: "water_bottle", weight: 12, why: ["I'm down to the last of my water.", "I've been so careful with what I've got left to drink that I've given myself a headache."] },
  { template: "rag", weight: 2, why: ["I'm cleaning things with my sleeve.", "I've used this same bit of cloth for everything for a month, and it isn't really cleaning things anymore. It just moves the dirt."] },
  { template: "rope", weight: 2, why: ["I had some. I lent it out.", "I've got everything tied on with shoelaces, and every time I pick it up, I hold my breath."] },
  { template: "duct_tape", weight: 2, why: ["Half of what I own is taped together. I'm out of tape.", "There's a hole in my boot. I know tape isn't how you fix a boot. I've been fixing it that way for two years."] },
  { template: "matches", weight: 2, why: ["Mine got wet.", "I've got four matches left, and I've started blowing on last night's ashes instead. I'm red in the face by breakfast."] },
  { template: "bandage", weight: 2, why: ["I used my last one.", "I cut my hand last week, and I had to go and ask a stranger for something to wrap it in. I don't want to do that again."] },

  // Food, ingredients and a few small comforts.
  { template: "canned_food", weight: 1, why: ["I've got nothing put by.", "Some days I can't get out to look for food, and then I just don't eat. I'd like there to be one thing on the shelf for that."] },
  { template: "grain", weight: 1, why: ["I want porridge.", "I keep thinking about porridge. Hot, with nothing in it. I never even liked it much."] },
  { template: "dried_apples", weight: 1, why: ["I want something sweet.", "I haven't had a piece of fruit since I don't know when. I dreamed about one. It was just a dream about an apple."] },
  { template: "ground_coffee", weight: 1, why: ["I miss coffee.", "I'd do a lot for a cup of coffee. I don't even care if it's bad. It was always bad, where I worked."] },
  { template: "black_tea", weight: 1, why: ["I could do with some tea.", "I had a friend come by, and I had nothing to give them but water. They didn't mind. I did."] },
  { template: "herbal_tea", weight: 1, why: ["I don't sleep well.", "I've been lying awake, and my mother always said mint. She said it for everything, but I thought I'd try."] },
  { template: "honey", weight: 1, why: ["Sore throat.", "My throat's been bad all week, and somebody told me honey, and I thought, oh, sure, I'll just go and get some honey."] },
  { template: "book", weight: 1, why: ["I've read the one I've got. Twice.", "The evenings are so long. I've read the back of every can and box I own, so I'm about ready for something with a story."] },

  // Repairs and shelter.
  { template: "nails", weight: 1, why: ["There's a board loose. It bangs all night.", "I've been straightening old nails on a rock, and I hit my thumb as often as the nail. New ones would be a real luxury."] },
  { template: "wire", weight: 1, why: ["I've got a thing that nearly works.", "I've got a lamp that comes on if you hold it just so. I'm tired of holding it just so."] },
  { template: "sewing_thread", weight: 1, why: ["I'm coming apart at the seams. My coat is, I mean.", "My coat's split right up the back, and I've been walking around like I don't know about it."] },
  { template: "fabric_patch", weight: 1, why: ["My knees are through.", "I've gone through both knees on these, and I've already moved the back pockets down to cover them. There aren't any more pockets."] },
  { template: "leather_strip", weight: 1, why: ["The strap went on my bag.", "The strap on my bag broke, so I've been carrying it in my arms, like a baby. My back's killing me."] },
  { template: "whetstone", weight: 1, why: ["My knife won't cut anything.", "My knife's so blunt that I'm more or less tearing my bread with it. I know there's a knack to doing it on a brick. I haven't got the knack."] },
  { template: "work_gloves", weight: 1, why: ["Look at my hands.", "I've got splinters in my splinters. I keep saying I'll stop picking things up, but that's most of what there is to do."] },
  { template: "tarp", weight: 1, why: ["The roof leaks where I sleep.", "It comes in right over my bed. I've moved the bed. I think the leak moved too."] },
  { template: "wool_blanket", weight: 1, why: ["I'm cold at night.", "I sleep in everything I own, and I still wake up cold at about four. You just lie there and wait for it to get light."] },

  // Health, water storage and lighting.
  { template: "purification_tablets", weight: 1, why: ["I can't always stop and boil it.", "I drank from a stream last month, and I don't want to tell you about the three days after that."] },
  { template: "ibuprofen", weight: 1, why: ["I've got a bad tooth.", "It's my back. I'm all right once I'm up, it's the getting up. Somebody had to come and help me off a chair."] },
  { template: "empty_plastic_bottle", weight: 1, why: ["Mine's cracked.", "I've got a cup. That's what I carry water in, a cup. I don't get very far."] },
  { template: "radio_battery", weight: 1, why: ["My radio's dead.", "There's a show I used to pick up in the evenings, just somebody talking. I didn't know how much I liked it until the battery went."] },
  { template: "lamp_oil", weight: 1, why: ["I'm sitting in the dark.", "Once it's dark, that's it for me, I just go to bed. Some nights I'm lying there at six o'clock, wide awake."] },
  { template: "lamp_wick", weight: 1, why: ["I've got a lamp, and oil, and nothing to light.", "I've burned the wick in my lamp down to a stub. I tried a shoelace. Don't try a shoelace."] },

  // Growing and gathering food.
  { template: "tomato_seeds", weight: 1, why: ["I want to grow something.", "I've got a bucket of dirt, and it gets the sun all morning. I keep looking at it and thinking, tomatoes."] },
  { template: "potato_seeds", weight: 1, why: ["I've dug a bed. I've got nothing to put in it.", "I've got a bit of ground dug over, and I was so pleased with myself, and then I realized I hadn't got anything to plant."] },
  { template: "fishing_line", weight: 1, why: ["I'm going to learn to fish.", "I watch people fishing, and they look so calm. I'd like to try it. I've got a stick already."] },
  { template: "fish_hook", weight: 1, why: ["I lost my last hook.", "Something took my hook. It must've been enormous. I know everybody says that."] },
];

/** Also used when recognizing supplies brought to make good on an older promise. */
export const COMMON_NEEDS = NPC_NEEDS.map(need => need.template);
