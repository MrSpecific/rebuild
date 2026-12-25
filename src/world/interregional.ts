import type { AreaDef, Direction, Exit, Scenery } from "../engine/types";

/** A fictional caravan road joins the unlocated Heartland to the surveyed Northwest.
 * Keep it on the Heartland sheet: invented stopping places should not acquire real coordinates.
 * Four six-hour stages allow an ordinary walker to rest between legs.
 */
export const REGIONAL_ROAD = ["or_the_dalles", "long_road_west", "long_road_pass", "long_road_east", "i_rest_stop"] as const;
const HOURS = 6;
const way = (dir: Direction, to: string, desc: string, hours = HOURS): Exit => ({ dir, to, desc, kind: "overland", overland: { hours }, distanceKm: hours * 4 });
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
  camp("long_road_west", "Western Caravan Shelter", "Worn wheel tracks meet beside a low resting shelter. The road southwest descends toward The Dalles; east, marker posts lead toward the pass. A longer detour climbs north to the ridge. A water barrel stands beneath the roof beside a route board.", [
    way("southwest", "or_the_dalles", "the long road down to The Dalles in the Pacific Northwest"), way("east", "long_road_pass", "the marked caravan road to the pass shelter"),
    way("north", "long_road_ridge", "the longer detour to the ridge shelter", 8),
  ], "SOUTHWEST: The Dalles, 6 hours. EAST: Pass Shelter, 6 hours; then Eastern Waystation and Mile 40, another 12 hours. NORTH: Ridge Shelter, 8 hours; another 8 to Eastern Waystation. Rest and refill before leaving. This is the walking route between the Pacific Northwest and the Heartland."),
  camp("long_road_pass", "Caravan Pass Shelter", "The road bends around a bare rise beside a roofed resting shelter. A low wall breaks the wind at the bunks. Marker posts continue west and east, and a water barrel and route board stand just inside the wall.", [
    way("west", "long_road_west", "the caravan road to the western shelter"), way("east", "long_road_east", "the caravan road to the eastern waystation"),
  ], "WEST: Western Caravan Shelter, 6 hours; The Dalles, another 6. EAST: Eastern Waystation, 6 hours; Mile 40 Rest Stop, another 6. Every stage has shelter and drinking water."),
  camp("long_road_east", "Eastern Road Waystation", "A line of old paving stones leads to a resting shelter above the road. The track west climbs toward the pass; northwest, a longer detour crosses the ridge. Southeast, faded lane markings resume on the approach to Mile 40. A covered water barrel sits below the route board.", [
    way("west", "long_road_pass", "the marked road to the pass shelter"), way("southeast", "i_rest_stop", "the old connecting road to Mile 40 Rest Stop in the Heartland"),
    way("northwest", "long_road_ridge", "the longer detour to the ridge shelter", 8),
  ], "SOUTHEAST: Mile 40 Rest Stop, 6 hours. From there, Old Town is south and Riverside north. WEST: Pass Shelter, 6 hours; then Western Caravan Shelter and The Dalles, another 12 hours. NORTHWEST: Ridge Shelter, 8 hours; another 8 to Western Caravan Shelter. Bring food for the road."),
  camp("long_road_ridge", "Caravan Ridge Shelter", "A low resting shelter stands behind a bank of loose stone. The ridge road turns south toward the western shelter and southeast toward the eastern waystation, bypassing the pass. The bunks, water barrel, and route board are tucked under the deep roof.", [
    way("south", "long_road_west", "the ridge detour down to the western shelter", 8), way("southeast", "long_road_east", "the ridge detour down to the eastern waystation", 8),
  ], "SOUTH: Western Caravan Shelter, 8 hours. SOUTHEAST: Eastern Waystation, 8 hours. This detour adds 4 hours to the full journey between Mile 40 and The Dalles. The shorter road goes through Pass Shelter. Rest here before continuing."),
];

/** Never replace an existing exit: missing or conflicting endpoints are validation failures. */
export function withInterregionalRoad(areas: Map<string, AreaDef>): string[] {
  const missing: string[] = [];
  const links: [string, Exit, string][] = [
    ["or_the_dalles", way("northeast", "long_road_west", "the caravan road toward the Heartland, via the western shelter"), "Northeast, the long caravan road leads toward the Heartland. A route marker names its rest stops."],
    ["i_rest_stop", way("northwest", "long_road_east", "the long road toward The Dalles and the Pacific Northwest"), "A marked road northwest leads to the Pacific Northwest, with sheltered stops along the way."],
  ];
  for (const [id, exit, desc] of links) {
    const a = areas.get(id);
    if (!a || !areas.has(exit.to) || a.exits.some(x => x.dir === exit.dir)) { missing.push(`${id} -> ${exit.to}`); continue; }
    areas.set(id, { ...a, desc: `${a.desc} ${desc}`, exits: [...a.exits, exit], scenery: [...a.scenery ?? [], {
      name: "the long road marker", keywords: ["route marker", "marker", "long road", "road sign"], desc: "An arrow points toward the long caravan road.",
      read: `${id === "i_rest_stop" ? "NORTHWEST to The Dalles and the Pacific Northwest" : "NORTHEAST to Mile 40 and the Heartland"}: four stages of six hours on foot, about 24 hours of walking in total. Shelters and drinking water at all three stops. No toll or escort needed. Bring food and rest between stages.`,
    }] });
  }
  return missing;
}
