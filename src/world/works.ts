/**
 * What people built across the land, and the mountains over it, for the map: highways, bridges,
 * dams, lighthouses and ferry crossings, and the big peaks. Placed by hand from general knowledge,
 * like waters.ts, and not copied from any map. They're printed on the sheet, not places to go:
 * where one is also a place (the Steel Bridge, Bonneville Dam, Yaquina Head), it's a place in the
 * world instead, and not listed here.
 *
 * Highways and peaks are on everyone's map, like the rivers. The rest show up within a few
 * kilometres of somewhere the player knows.
 */
export type WorkKind = "highway" | "bridge" | "dam" | "lighthouse" | "ferry" | "peak";

export interface Work {
  name: string;
  kind: WorkKind;
  /** Latitude and longitude: one point for a lighthouse or a peak, a line for the rest. */
  line: [number, number][];
  /** The number on the shield: "I-5", "101". */
  short?: string;
}

const hw = (short: string, name: string, line: [number, number][]): Work => ({ name, kind: "highway", short, line });
const at = (kind: WorkKind, name: string, lat: number, lon: number): Work => ({ name, kind, line: [[lat, lon]] });
const span = (kind: WorkKind, name: string, a: [number, number], b: [number, number]): Work => ({ name, kind, line: [a, b] });

/** Everywhere on the map: you can see these from a long way off. */
export const ALWAYS: WorkKind[] = ["highway", "peak"];
/** How near a known place the rest have to be to show. */
export const NEAR_M = 8000;

export const WORKS: Record<string, Work[]> = {
  pacific_northwest: [
    // ---- Highways
    hw("I-5", "Interstate 5", [
      [44.0, -123.0], [44.06, -123.03], [44.25, -123.07], [44.4, -123.07], [44.63, -123.06], [44.8, -123.0], [44.93, -123.0], [45.0, -122.98], [45.15, -122.84],
      [45.25, -122.78], [45.3, -122.77], [45.4, -122.75], [45.47, -122.685], [45.5, -122.68], [45.507, -122.665], [45.53, -122.664], [45.545, -122.672], [45.56, -122.675], [45.62, -122.675], [45.64, -122.66], [45.75, -122.68],
      [45.86, -122.75], [46.0, -122.85], [46.14, -122.9], [46.28, -122.9], [46.45, -122.85], [46.66, -122.96], [46.72, -122.96], [46.9, -122.92], [47.03, -122.89],
      [47.08, -122.7], [47.13, -122.55], [47.23, -122.45], [47.3, -122.3], [47.45, -122.27], [47.6, -122.32], [47.7, -122.32], [47.8, -122.29], [47.98, -122.19],
      [48.2, -122.2], [48.42, -122.33], [48.6, -122.4], [48.75, -122.47], [48.9, -122.6], [49.0, -122.75],
    ]),
    hw("I-84", "Interstate 84", [
      [45.53, -122.66], [45.54, -122.5], [45.54, -122.39], [45.56, -122.25], [45.6, -122.1], [45.63, -121.97], [45.665, -121.89], [45.69, -121.7], [45.705, -121.52],
      [45.685, -121.39], [45.655, -121.29], [45.6, -121.19], [45.63, -121.0], [45.655, -120.85], [45.68, -120.7],
    ]),
    hw("I-205", "Interstate 205", [[45.37, -122.6], [45.44, -122.565], [45.53, -122.565], [45.6, -122.55], [45.68, -122.6], [45.72, -122.66]]),
    hw("I-90", "Interstate 90", [[47.59, -122.32], [47.59, -122.25], [47.58, -122.15], [47.53, -121.9], [47.43, -121.42], [47.2, -120.95], [47.0, -120.55]]),
    hw("101", "US 101 down the Oregon coast", [
      [46.19, -123.83], [46.1, -123.92], [45.99, -123.92], [45.89, -123.955], [45.72, -123.93], [45.69, -123.88], [45.56, -123.9], [45.456, -123.844], [45.2, -123.94],
      [45.0, -123.99], [44.958, -124.01], [44.81, -124.06], [44.63, -124.055], [44.43, -124.07], [44.31, -124.1], [44.14, -124.12], [43.97, -124.1], [43.6, -124.2],
    ]),
    hw("101", "US 101 round the Olympic Peninsula", [
      [46.19, -123.83], [46.25, -123.87], [46.3, -124.04], [46.45, -123.88], [46.66, -123.8], [46.97, -123.81], [47.2, -123.9], [47.47, -123.88], [47.6, -124.37],
      [47.71, -124.41], [47.85, -124.35], [47.95, -124.385], [48.06, -124.1], [48.06, -123.8], [48.06, -123.59], [48.118, -123.43], [48.08, -123.1], [48.0, -122.88],
      [47.85, -122.88], [47.68, -122.9], [47.5, -123.05], [47.405, -123.14], [47.3, -123.1], [47.215, -123.1], [47.08, -122.95], [47.04, -122.9],
    ]),
    hw("26", "US 26, the Sunset Highway", [[45.52, -122.68], [45.51, -122.78], [45.55, -122.9], [45.62, -123.11], [45.86, -123.59], [45.97, -123.85], [45.99, -123.92]]),
    hw("26", "US 26 up to Mount Hood", [[45.5, -122.55], [45.4, -122.27], [45.35, -121.95], [45.302, -121.75], [45.25, -121.6], [45.1, -121.2]]),
    hw("30", "US 30 down the Columbia", [[45.56, -122.7], [45.6, -122.79], [45.86, -122.81], [46.09, -122.94], [46.1, -123.2], [46.13, -123.37], [46.18, -123.59], [46.19, -123.83]]),
    hw("18", "Highway 18 and 99W to the coast", [[45.45, -122.75], [45.3, -122.97], [45.21, -123.2], [45.05, -123.6], [45.035, -123.79], [44.96, -124.0]]),
    hw("20", "US 20 to Newport", [[44.565, -123.26], [44.6, -123.6], [44.637, -123.94], [44.63, -124.05]]),
    hw("22", "Highway 22 up the Santiam", [[44.94, -123.03], [44.8, -122.6], [44.71, -122.17]]),
    hw("126", "Highway 126 to Florence", [[44.05, -123.1], [44.0, -123.4], [43.983, -123.62], [43.97, -124.1]]),
    hw("14", "Highway 14 up the Washington side", [[45.62, -122.67], [45.58, -122.35], [45.6, -122.1], [45.69, -121.89], [45.73, -121.49], [45.7, -121.3], [45.69, -120.81]]),
    hw("97", "US 97 north from Maryhill", [[45.69, -120.81], [45.82, -120.82], [46.2, -120.7]]),
    hw("197", "US 197 to Maupin", [[45.6, -121.18], [45.25, -121.1], [45.175, -121.08]]),
    hw("35", "Highway 35 round Mount Hood", [[45.7, -121.52], [45.45, -121.65], [45.33, -121.67], [45.302, -121.75]]),
    hw("12", "US 12 to Aberdeen", [[47.04, -122.92], [47.0, -123.4], [46.975, -123.81]]),
    hw("4", "Highway 4 along the Washington shore", [[46.14, -122.94], [46.2, -123.38], [46.37, -123.81], [46.37, -123.88]]),
    hw("104", "Highway 104 over the Hood Canal bridge", [[47.796, -122.495], [47.86, -122.627], [47.95, -122.8], [48.0, -122.88]]),
    hw("20", "Highway 20 over Whidbey Island", [[48.42, -122.33], [48.45, -122.52], [48.405, -122.643], [48.3, -122.65], [48.22, -122.686], [48.16, -122.67]]),
    hw("2", "US 2 over Stevens Pass", [[47.98, -122.2], [47.86, -121.97], [47.71, -121.36], [47.746, -121.09], [47.596, -120.66], [47.42, -120.31]]),
    hw("97", "US 97 over Blewett Pass", [[47.19, -120.94], [47.33, -120.58], [47.55, -120.62]]),
    hw("97", "US 97 from Ellensburg to Goldendale", [[47.0, -120.55], [46.6, -120.5], [46.2, -120.7], [45.82, -120.82]]),
    hw("99", "Highway 99 to Vancouver", [[49.0, -122.755], [49.1, -122.85], [49.2, -123.08], [49.28, -123.12], [49.315, -123.138], [49.33, -123.2]]),
    hw("1", "The Trans-Canada Highway", [[49.05, -122.3], [49.19, -122.85], [49.26, -123.0], [49.29, -123.05], [49.32, -123.1]]),
    hw("17", "Highway 17 to Swartz Bay", [[48.43, -123.365], [48.55, -123.4], [48.688, -123.41]]),
    hw("8", "Highway 8 to Shelton", [[47.0, -123.4], [47.215, -123.1]]),

    // ---- Bridges that aren't places of their own
    span("bridge", "Glenn Jackson Bridge", [45.585, -122.552], [45.603, -122.549]),
    span("bridge", "Hood River Bridge", [45.707, -121.503], [45.726, -121.493]),
    span("bridge", "The Dalles Bridge", [45.606, -121.147], [45.622, -121.153]),
    span("bridge", "Sam Hill Bridge", [45.665, -120.83], [45.68, -120.831]),
    span("bridge", "Evergreen Point floating bridge", [47.642, -122.29], [47.636, -122.24]),
    span("bridge", "Lacey Murrow floating bridge", [47.59, -122.283], [47.59, -122.24]),
    span("bridge", "Oregon City Arch Bridge", [45.3565, -122.611], [45.3585, -122.6195]),
    span("bridge", "Siuslaw River Bridge", [43.968, -124.11], [43.982, -124.113]),
    span("bridge", "Agate Pass Bridge", [47.71, -122.57], [47.715, -122.555]),

    // ---- Dams and locks that aren't places of their own
    span("dam", "John Day Dam", [45.71, -120.698], [45.721, -120.689]),
    span("dam", "Detroit Dam", [44.719, -122.255], [44.726, -122.247]),
    span("dam", "Rock Island Dam", [47.34, -120.098], [47.345, -120.088]),
    span("dam", "Willamette Falls and locks", [45.3505, -122.621], [45.354, -122.613]),

    // ---- Lights along the shore
    at("lighthouse", "North Head light", 46.2995, -124.078),
    at("lighthouse", "Tillamook Rock light", 45.937, -124.019),
    at("lighthouse", "Cape Meares light", 45.4865, -123.978),
    at("lighthouse", "Yaquina Bay light", 44.624, -124.063),
    at("lighthouse", "Grays Harbor light", 46.888, -124.117),
    at("lighthouse", "Destruction Island light", 47.675, -124.486),
    at("lighthouse", "Cape Flattery light", 48.392, -124.737),
    at("lighthouse", "Point Wilson light", 48.144, -122.755),
    at("lighthouse", "New Dungeness light", 48.181, -123.11),
    at("lighthouse", "Ediz Hook light", 48.14, -123.4),
    at("lighthouse", "Alki Point light", 47.576, -122.42),
    at("lighthouse", "West Point light", 47.662, -122.436),
    at("lighthouse", "Mukilteo light", 47.949, -122.306),
    at("lighthouse", "Point No Point light", 47.912, -122.527),
    at("lighthouse", "Browns Point light", 47.306, -122.444),
    at("lighthouse", "Point Robinson light", 47.388, -122.375),
    at("lighthouse", "Lime Kiln light", 48.516, -123.152),
    at("lighthouse", "Warrior Rock light", 45.849, -122.788),
    at("lighthouse", "Fisgard light", 48.4305, -123.4475),
    at("lighthouse", "Race Rocks light", 48.298, -123.531),
    at("lighthouse", "Point Atkinson light", 49.33, -123.265),

    // ---- Ferry crossings, whether or not anyone runs them now
    span("ferry", "Seattle to Bainbridge ferry", [47.6025, -122.3385], [47.623, -122.511]),
    span("ferry", "Seattle to Bremerton ferry", [47.6025, -122.3385], [47.565, -122.626]),
    span("ferry", "Edmonds to Kingston ferry", [47.811, -122.383], [47.796, -122.495]),
    span("ferry", "Mukilteo to Clinton ferry", [47.948, -122.304], [47.977, -122.35]),
    span("ferry", "Fauntleroy to Vashon ferry", [47.523, -122.393], [47.51, -122.46]),
    span("ferry", "Port Townsend to Coupeville ferry", [48.11, -122.75], [48.16, -122.67]),
    span("ferry", "Anacortes to the San Juans ferry", [48.5, -122.68], [48.535, -123.01]),
    span("ferry", "Coho ferry to Victoria", [48.125, -123.43], [48.42, -123.37]),
    span("ferry", "Tsawwassen to Swartz Bay ferry", [49.007, -123.13], [48.688, -123.41]),
    span("ferry", "SeaBus across the harbour", [49.286, -123.112], [49.31, -123.083]),
    span("ferry", "Point Defiance to Tahlequah ferry", [47.305, -122.515], [47.33, -122.507]),

    // ---- The mountains over everything
    at("peak", "Mount Hood", 45.3736, -121.6959),
    at("peak", "Mount St. Helens", 46.1914, -122.1956),
    at("peak", "Mount Adams", 46.2024, -121.4906),
    at("peak", "Mount Rainier", 46.8523, -121.7603),
    at("peak", "Mount Olympus", 47.8013, -123.7108),
    at("peak", "Mount Baker", 48.7768, -121.8145),
    at("peak", "Mount Jefferson", 44.6743, -121.7998),
    at("peak", "The Three Sisters", 44.1035, -121.7693),
    at("peak", "Mount Stuart", 47.475, -120.902),
    at("peak", "Glacier Peak", 48.112, -121.114),
  ],
  // The Columbia Plateau, east of The Dalles.
  heartland: [
    hw("I-84", "Interstate 84", [
      [45.6, -121.17], [45.65, -121.0], [45.663, -120.84], [45.71, -120.66], [45.72, -120.4], [45.715, -120.21], [45.76, -120.0], [45.82, -119.82], [45.835, -119.7],
      [45.825, -119.55], [45.81, -119.4], [45.79, -119.3], [45.785, -119.23], [45.765, -119.2], [45.749, -119.19], [45.72, -119.05], [45.69, -118.9], [45.675, -118.8],
      [45.66, -118.7], [45.62, -118.58], [45.605, -118.505], [45.54, -118.46], [45.507, -118.424], [45.44, -118.397], [45.39, -118.3], [45.342, -118.235],
      [45.33, -118.1], [45.29, -118.0], [45.22, -117.93], [45.1, -117.92], [45.03, -117.92], [44.9, -117.88], [44.78, -117.82],
    ]),
    hw("395", "US 395", [[45.484, -118.835], [45.35, -118.88], [45.2, -118.92], [45.134, -118.931]]),
    hw("82", "Oregon 82", [[45.325, -118.088], [45.341, -118.047], [45.45, -117.95], [45.565, -117.918]]),
    hw("204", "Oregon 204", [[45.812, -118.49], [45.813, -118.424], [45.8, -118.25], [45.781, -118.089], [45.68, -117.98], [45.565, -117.918]]),
    hw("244", "Oregon 244", [[45.342, -118.235], [45.28, -118.42], [45.218, -118.598], [45.17, -118.8], [45.134, -118.931]]),
    hw("I-82", "Interstate 82", [
      [45.8, -119.3], [45.86, -119.32], [45.9, -119.345], [45.93, -119.355], [45.94, -119.36], [46.0, -119.32], [46.1, -119.25], [46.19, -119.18], [46.21, -119.2],
      [46.24, -119.3], [46.25, -119.45], [46.215, -119.77], [46.27, -119.95], [46.377, -120.31],
    ]),
    hw("395", "US 395", [[45.672, -118.79], [45.6, -118.81], [45.484, -118.835]]),
    hw("395", "US 395", [[45.94, -119.36], [46.05, -119.2], [46.211, -119.137]]),
    hw("730", "US 730", [[45.92, -119.34], [45.925, -119.3], [45.917, -119.17], [45.98, -119.0], [46.031, -118.905], [46.06, -118.92]]),
    hw("12", "US 12", [[46.06, -118.92], [46.045, -118.58], [46.07, -118.36]]),
    hw("11", "Oregon 11", [[45.672, -118.79], [45.81, -118.49], [45.93, -118.39], [46.066, -118.338]]),
    span("dam", "McNary Dam", [45.928, -119.3], [45.946, -119.29]),
    span("dam", "John Day Dam", [45.708, -120.692], [45.722, -120.688]),
    span("bridge", "Sam Hill Bridge", [45.666, -120.835], [45.684, -120.826]),
    span("bridge", "Cable Bridge", [46.217, -119.126], [46.228, -119.116]),
    at("peak", "Emigrant Hill", 45.62, -118.58),
    at("peak", "Mount Emily", 45.418, -118.098),
  ],
};
