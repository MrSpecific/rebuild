import type { AreaDef, Direction, Exit, Scenery } from "../engine/types";

/** The caravan road from The Dalles up the Columbia to the plateau, along the line of I-84: Biggs
 * Junction, Arlington and Boardman, then on to the Stanfield truck stop. A longer detour crosses the
 * river at Biggs and runs east through the Horse Heaven Hills to Roosevelt, with a punt over to Arlington. Each stop has shelter and water.
 * Walking hours follow the real distances (see plateau.ts for where each stop is).
 */
export const REGIONAL_ROAD = ["or_the_dalles", "long_road_west", "long_road_lepage", "long_road_pass", "long_road_east", "i_rest_stop"] as const;
/** Hours on foot for each stage. */
export const ROAD_HOURS = { dalles: 7.25, biggsLepage: 4, lepageArlington: 9, arlingtonBoardman: 10.5, boardmanStanfield: 9.5, biggsRidge: 10.25, ridgeRoosevelt: 8.5, rooseveltArlington: 0.75 };
const H = ROAD_HOURS;
const way = (dir: Direction, to: string, desc: string, hours: number): Exit => ({ dir, to, desc, kind: "overland", overland: { hours }, distanceKm: Math.round(hours * 4) });
const supplies = (): Scenery[] => [
  { name: "the water barrel", keywords: ["barrel", "water barrel", "drinking water"], desc: "A covered barrel marked DRINKING WATER. Passing caravans refill it from their treated supplies.", actions: [{ verbs: ["drink", "sip"], label: "Drink from the roadside water barrel", thirst: 35, text: "You draw a cup of water from the covered barrel." }] },
  { name: "the resting shelter", keywords: ["shelter", "bunks", "roof", "firepit"], desc: "A patched roof covers dry bunks. A firepit beside it is kept ready for cooking. There is room to rest or sleep before the next stage." },
];
const camp = (id: string, name: string, desc: string, exits: Exit[], read: string): AreaDef => ({
  id, name, desc, exits, zone: "interstate", region: "oldtown", outdoor: true, safe: true,
  tags: ["shelter", "fire", "water", "road"],
  scenery: [...supplies(), { name: "the route board", keywords: ["board", "route board", "sign", "directions"], desc: "A route board lists the next stops and walking times.", read }],
  finds: { easy: ["firewood", "wild_greens"], medium: ["canned_food", "rag"], hard: ["water_bottle"], resources: { wood: ["firewood"] } },
});

export const INTERREGIONAL_AREAS: AreaDef[] = [
  camp("long_road_west", "Biggs Junction", "Truck stops and a dead motel at the foot of the Sam Hill Bridge, where US 97 meets I-84 above the Columbia. The caravans have roofed over a fuel island as a resting shelter. Southwest, the road runs back down the river to The Dalles; east, I-84 goes on up the Columbia toward the John Day River. Northeast, the bridge crosses to Maryhill, and north beyond it a longer road climbs into the Horse Heaven Hills. A water barrel stands under the canopy beside a route board.", [
    way("southwest", "or_the_dalles", "I-84 down the river to The Dalles", H.dalles), way("east", "long_road_lepage", "I-84 up the Columbia to the John Day River", H.biggsLepage),
    way("north", "long_road_ridge", "over the Sam Hill Bridge and up into the Horse Heaven Hills", H.biggsRidge),
    way("northeast", "wa_maryhill", "over the Sam Hill Bridge to Maryhill", 0.75),
  ], `SOUTHWEST: The Dalles, ${H.dalles} hours. EAST: LePage Park on the John Day River, ${H.biggsLepage} hours; then Arlington, Boardman and the Stanfield truck stop, another ${H.lepageArlington + H.arlingtonBoardman + H.boardmanStanfield}. NORTHEAST: over the bridge to Maryhill, under an hour. NORTH: Horse Heaven Hills shelter, ${H.biggsRidge} hours; then Roosevelt and the punt to Arlington. Rest and refill before leaving. This is the walking road between the Pacific Northwest and the Columbia Plateau.`),
  camp("long_road_lepage", "LePage Park", "A campground where the John Day River comes down out of its canyon into the Columbia, with the dam's long wall upstream. Cottonwoods, a boat ramp, and a caravan shelter in the old picnic pavilion. I-84 runs west to Biggs and east to Arlington. A water barrel and route board stand by the pavilion.", [
    way("west", "long_road_west", "I-84 down the river to Biggs Junction", H.biggsLepage), way("east", "long_road_pass", "I-84 up the river to Arlington", H.lepageArlington),
  ], `WEST: Biggs Junction, ${H.biggsLepage} hours; The Dalles, another ${H.dalles}. EAST: Arlington, ${H.lepageArlington} hours; then Boardman and the Stanfield truck stop, another ${H.arlingtonBoardman + H.boardmanStanfield}. Every stage has shelter and drinking water.`),
  camp("long_road_pass", "Arlington", "The town that moved uphill when the John Day Dam drowned the old one: a grid of quiet streets above a marina, and wind turbines standing still on every ridge. The caravans keep a roofed shelter in the old grain elevator yard, with a low wall against the wind. I-84 runs on west and east, a punt crosses the river north to Roosevelt, and a water barrel and route board stand just inside the wall.", [
    way("west", "long_road_lepage", "I-84 down the river to LePage Park", H.lepageArlington), way("east", "long_road_east", "I-84 up the river to Boardman", H.arlingtonBoardman),
    way("north", "long_road_roosevelt", "the punt over the river to Roosevelt", H.rooseveltArlington),
  ], `WEST: LePage Park, ${H.lepageArlington} hours; Biggs Junction and The Dalles, another ${H.biggsLepage + H.dalles}. EAST: Boardman, ${H.arlingtonBoardman} hours; the Stanfield truck stop, another ${H.boardmanStanfield}. NORTH: the punt to Roosevelt. Every stage has shelter and drinking water.`),
  camp("long_road_east", "Boardman", "A port town of grain silos and straight streets, with rows of planted poplars marching off south of the interstate. The caravans rest in a shelter by the old port offices. West, I-84 runs back toward Arlington; southeast, the interstate carries on to Stanfield. A covered water barrel sits below the route board.", [
    way("west", "long_road_pass", "I-84 down the river to Arlington", H.arlingtonBoardman), way("southeast", "i_rest_stop", "I-84 on to the Stanfield truck stop", H.boardmanStanfield),
  ], `SOUTHEAST: the Stanfield truck stop, ${H.boardmanStanfield} hours. From there, Echo is southeast and Umatilla north. WEST: Arlington, ${H.arlingtonBoardman} hours; then LePage Park, Biggs Junction and The Dalles, another ${H.lepageArlington + H.biggsLepage + H.dalles}. Bring food for the road.`),
  camp("long_road_ridge", "Horse Heaven Hills Shelter", "A low resting shelter behind a bank of loose stone, high in the wheat hills on the Washington side. Dead wind turbines stand along the ridge. The road turns south, down to the Sam Hill Bridge and Biggs Junction, and southeast, down to the river at Roosevelt. The bunks, water barrel, and route board are tucked under the deep roof.", [
    way("south", "long_road_west", "down to the Sam Hill Bridge and Biggs Junction", H.biggsRidge), way("southeast", "long_road_roosevelt", "down through the wheat to Roosevelt on the river", H.ridgeRoosevelt),
  ], `SOUTH: Biggs Junction, ${H.biggsRidge} hours. SOUTHEAST: Roosevelt, ${H.ridgeRoosevelt} hours, and the punt over to Arlington. This detour adds ${H.biggsRidge + H.ridgeRoosevelt + H.rooseveltArlington - H.biggsLepage - H.lepageArlington} hours to the journey between Biggs and Arlington. Rest here before continuing.`),
  camp("long_road_roosevelt", "Roosevelt", "A punt hangs on a cable at Roosevelt, hauled across to Arlington by whoever is waiting. On this side, the Washington one, there are a few houses, some grain silos, and a shelter the caravans have made in an old office. North, the road climbs to the Horse Heaven Hills; south is the punt.", [
    way("northwest", "long_road_ridge", "up through the wheat to the Horse Heaven Hills", H.ridgeRoosevelt), way("south", "long_road_pass", "the punt over the river to Arlington", H.rooseveltArlington),
  ], `SOUTH: the punt to Arlington, under an hour. NORTHWEST: Horse Heaven Hills shelter, ${H.ridgeRoosevelt} hours; then Biggs Junction, another ${H.biggsRidge}. Shelter and drinking water here.`),
];

/** Never replace an existing exit: missing or conflicting endpoints are validation failures. */
export function withInterregionalRoad(areas: Map<string, AreaDef>): string[] {
  const missing: string[] = [];
  const links: [string, Exit, string][] = [
    ["or_the_dalles", way("northeast", "long_road_west", "I-84 up the Columbia toward Biggs Junction and the plateau", H.dalles), "Northeast, I-84 runs on up the Columbia toward Biggs Junction and the plateau. A route marker names its rest stops."],
    ["i_rest_stop", way("northwest", "long_road_east", "I-84 west to Boardman, and on toward The Dalles", H.boardmanStanfield), "I-84 runs west toward Boardman, The Dalles and the Pacific Northwest, with sheltered stops along the way."],
    ["wa_maryhill", way("southwest", "long_road_west", "back over the Sam Hill Bridge to Biggs Junction", 0.75), "Southwest, the Sam Hill Bridge crosses the Columbia to Biggs Junction and the caravan road up the river."],
  ];
  for (const [id, exit, desc] of links) {
    const a = areas.get(id);
    if (!a || !areas.has(exit.to) || a.exits.some(x => x.dir === exit.dir)) { missing.push(`${id} -> ${exit.to}`); continue; }
    areas.set(id, { ...a, desc: `${a.desc} ${desc}`, exits: [...a.exits, exit], scenery: [...a.scenery ?? [], {
      name: "the long road marker", keywords: ["route marker", "marker", "long road", "road sign"], desc: "An arrow points toward the long caravan road.",
      read: `${id === "i_rest_stop" ? "WEST to Boardman, Arlington, LePage Park, Biggs Junction and The Dalles" : `${id === "wa_maryhill" ? "SOUTHWEST over the bridge" : "NORTHEAST"} to Biggs Junction, LePage Park, Arlington, Boardman and the Stanfield truck stop`}: five stages on foot from The Dalles, about ${H.dalles + H.biggsLepage + H.lepageArlington + H.arlingtonBoardman + H.boardmanStanfield} hours of walking in total. Shelters and drinking water at every stop. No toll or escort needed. Bring food and rest between stages.`,
    }] });
  }
  return missing;
}
