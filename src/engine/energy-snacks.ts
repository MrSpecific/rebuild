/** Portable energy foods. One wrapper or small packet is one game serving. */
import type { Template } from "./content";

function snack(name: string, keywords: string[], desc: string, nutrition: number, energy: number, water: number, weight: number, value: number): Template {
  return {
    kind: "item", name, keywords: [...keywords, "snack", "food"], desc,
    item: { weight, value }, food: { nutrition, water, energy },
  };
}

export const ENERGY_SNACKS: Record<string, Template> = {
  granola_bar: snack("a honey granola bar", ["granola bar", "honey granola bar"],
    "Toasted oats pressed together with honey in a crinkled wrapper. Crumbly at the edges, chewy in the middle.", 22, 18, -2, 0.12, 4),
  peanut_granola_bar: snack("a peanut granola bar", ["peanut granola bar"],
    "Roasted peanuts and oat clusters held together with a thin layer of syrup. A filling pocket snack.", 26, 20, -3, 0.14, 5),
  berry_granola_bar: snack("a berry granola bar", ["berry granola bar"],
    "A soft oat bar studded with dried cranberries and blueberries. The fruit leaves little tart pockets among the oats.", 20, 19, -1, 0.12, 4),
  energy_bar: snack("a fruit-and-nut energy bar", ["energy bar", "fruit and nut energy bar"],
    "A dense bar of dates, nuts and crisp rice in a foil sleeve. Small enough for a coat pocket, with a substantial energy boost.", 24, 32, -3, 0.14, 7),
  chocolate_energy_bar: snack("a chocolate energy bar", ["chocolate energy bar"],
    "A firm oat-and-nut bar under a thin chocolate coating. The wrapper folds back neatly for eating on the trail.", 22, 30, -2, 0.14, 7),
  chocolate_bar: snack("a milk chocolate bar", ["chocolate bar", "milk chocolate"],
    "Milk chocolate divided into small squares, wrapped in silver foil beneath a faded paper sleeve.", 10, 18, -1, 0.1, 4),
  peanut_butter_cups: snack("a packet of peanut butter cups", ["peanut butter cups"],
    "Two little chocolate cups with soft peanut filling. The ridged paper cases catch most of the crumbs.", 14, 20, -2, 0.1, 5),
  caramel_chews: snack("a packet of caramel chews", ["caramel chews", "caramels", "candy"],
    "Soft brown caramels twisted into waxed paper. They stick to their wrappers until you warm them between your fingers.", 8, 16, -1, 0.08, 3),
  fruit_gummies: snack("a packet of fruit gummies", ["fruit gummies", "gummies", "candy"],
    "Little fruit-shaped sweets in red, orange and yellow. Still springy beneath a light dusting of sugar.", 8, 16, 0, 0.08, 3),
  peppermint_candies: snack("a packet of peppermint candies", ["peppermint candies", "peppermints", "candy"],
    "Red-striped peppermint rounds in clear wrappers. Sweet at first, then cool and sharp on the tongue.", 5, 12, 0, 0.06, 2),
  lemon_drops: snack("a packet of lemon drops", ["lemon drops", "lemon candy", "candy"],
    "Yellow boiled sweets with a powdery sugar coat and a bright, tart centre.", 5, 12, 0, 0.06, 2),
  sour_candies: snack("a packet of sour candies", ["sour candies", "sour candy", "candy"],
    "Small chewy sweets rolled in sour sugar. The first bite makes your mouth pucker before the fruit flavour comes through.", 6, 14, 0, 0.07, 3),
};

export const ENERGY_SNACK_STOCK = Object.keys(ENERGY_SNACKS);
export const ENERGY_SNACK_STARTER_STOCK = ["granola_bar", "energy_bar", "peppermint_candies"];
