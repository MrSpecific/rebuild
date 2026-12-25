import type { AreaDef } from "../engine/types";

const room = (id: string, name: string, desc: string, rest: Omit<AreaDef, "id" | "name" | "desc" | "region" | "zone">): AreaDef =>
  ({ id, name, desc, zone: "oldtown", region: "oldtown", ...rest });

/** Reoccupied rooms in the existing Old Town school, rather than another remote settlement. */
export const SCHOOL_ANNEX_AREAS: AreaDef[] = [
  room("school_annex", "School Annex Passage", "Coats hang from the low hooks outside the former classrooms. A strip of green paint marks the way back east to the school yard. The reading room is north, the mending room south, and the repair room west. A notice has been pinned over the old lesson timetable.", {
    outdoor: false, safe: true, tags: ["shelter", "lit"],
    exits: [{ dir: "east", to: "school_yard", kind: "door" }, { dir: "north", to: "school_reading", kind: "door" }, { dir: "south", to: "school_mending", kind: "door" }, { dir: "west", to: "school_repair", kind: "door" }],
    scenery: [{ name: "the annex notice", keywords: ["notice", "timetable", "hooks", "coats"], desc: "Different hands have added names and opening notes around the old timetable.", read: "Reading room: Nell. Mending: Rosa. Repairs: Dev. Garden: Kit, through the repair room. Leave muddy boots by the hooks. The spare supplies are marked; please ask before taking anyone's tools." }],
  }),
  room("school_reading", "Annex Reading Room", "Low bookshelves divide the room into narrow aisles. Nell Mercer has cleared a place at a round table beside the window. Dry books fill the inner shelves; a few damp volumes stand open on strips of scrap wood. The passage is south.", {
    outdoor: false, safe: true, musicSetting: "quiet", tags: ["shelter", "lit"],
    exits: [{ dir: "south", to: "school_annex", kind: "door" }],
    scenery: [
      { name: "the reading table", keywords: ["table", "round table", "window"], desc: "Two chairs face the window. A folded cloth marks the seat with the uneven leg.", actions: [{ verbs: ["sit", "rest"], label: "Sit by the reading room window", every: 2, text: "You sit by the window for a while. Someone turns a page behind the shelves." }] },
      { name: "the drying books", keywords: ["books", "shelves", "bookshelves", "volumes", "wood"], desc: "The damp pages have been separated so they can air. A note on the shelf reads: PLEASE DON'T CLOSE THESE YET.", read: "Drying shelf: no heat, no stacked books. Leave a little space between them. Nell has underlined the last part twice." },
    ],
  }),
  room("school_mending", "Annex Mending Room", "Rosa Bellamy works at a sewing table made from two school desks. Half-finished cuffs hang from the backs of chairs, each with its owner's name on a cloth tag. A tin marked SPARES sits on the windowsill. The passage is north.", {
    outdoor: false, safe: true, tags: ["shelter", "lit"],
    exits: [{ dir: "north", to: "school_annex", kind: "door" }],
    scenery: [
      { name: "the sewing table", keywords: ["table", "desks", "chairs", "cuffs", "tags"], desc: "The tags keep borrowed clothing from getting mixed up. Rosa keeps the scissors on her side of the table." },
      { name: "the spares tin", keywords: ["tin", "spares", "windowsill"], desc: "A few offcuts and a spare spool, left for anyone with a small repair to make.", states: [{ when: "annex_spares=taken", desc: "The spares tin is empty apart from a bent pin." }],
        actions: [{ verbs: ["open", "search"], label: "Check the spares tin", once: "area", when: "!annex_spares=taken", set: { annex_spares: "taken" }, give: [{ template: "fabric_patch" }, { template: "sewing_thread" }], text: "You find a clean fabric patch and a spare spool of thread." }] },
    ],
  }),
  room("school_repair", "Annex Repair Room", "Dev Okafor has a dismantled handcart spread across the old science benches. The parts rest in shallow trays, out of reach of passing elbows. A hand-cranked vice occupies the bench nearest the courtyard door to the west. The passage is east.", {
    outdoor: false, safe: true, tags: ["shelter", "lit"],
    exits: [{ dir: "east", to: "school_annex", kind: "door" }, { dir: "west", to: "school_courtyard", kind: "door" }],
    scenery: [
      { name: "the repair benches", keywords: ["benches", "bench", "trays", "parts", "handcart", "vice"], desc: "Dev has scratched a circle around each set of parts. A note asks people to leave the trays where they are." },
      { name: "the loose shelf", keywords: ["shelf", "bracket"], desc: "One shelf bracket has lost its screws. A packet of fasteners would put it right.", states: [{ when: "annex_shelf=fixed", desc: "The shelf sits level on its secured bracket." }], actions: [{ verbs: ["repair", "fix", "secure"], label: "Secure the loose shelf", when: "!annex_shelf=fixed", once: "area", materials: [{ template: "fasteners", qty: 1 }], light: true, energy: 2, set: { annex_shelf: "fixed" }, text: "You fit the screws and tighten the bracket. The shelf stays level when you let go." }] },
    ],
  }),
  room("school_courtyard", "School Kitchen Garden", "Kit Rowan kneels beside short rows of vegetables in the sheltered courtyard. Broken paving has been stacked along the beds, leaving a narrow path for a wheelbarrow. The repair room is east, a seed store west, and a gate south leads into the chapel grounds.", {
    outdoor: true, safe: true, tags: ["garden"],
    exits: [{ dir: "east", to: "school_repair", kind: "door" }, { dir: "west", to: "school_seedstore", kind: "door" }, { dir: "south", to: "church", kind: "door" }],
    scenery: [
      { name: "the vegetable beds", keywords: ["beds", "vegetables", "rows", "paving", "wheelbarrow"], desc: "Lengths of string keep the paths clear of the young plants. The crop is still growing; spare seed is kept in the store." },
      { name: "the garden gate", keywords: ["gate", "chapel gate"], desc: "An unlatched gate opens south into the chapel grounds.", entrance: "south" },
      { name: "the garden slate", keywords: ["slate", "planting notes"], desc: "Dates, plant names, and a drawing of a slug with a cross through it.", read: "Water at the roots. The short row by the wall is an experiment: leave it alone for now. Spare seed packets in the store are for taking. Please close the door after you." },
    ],
  }),
  room("school_seedstore", "Annex Seed Store", "Seed envelopes hang from a line above a narrow potting bench. A lidded box holds the spare packets, away from the damp floor. The door opens east into the kitchen garden.", {
    outdoor: false, safe: true, tags: ["shelter", "lit"],
    exits: [{ dir: "east", to: "school_courtyard", kind: "door" }],
    scenery: [
      { name: "the seed envelopes", keywords: ["envelopes", "line", "bench"], desc: "Kit has written a date on each envelope. Several say CHECK BEFORE SHARING." },
      { name: "the spare seed box", keywords: ["box", "seed box", "packets", "lid"], desc: "Two spare packets are marked for travelers with room to grow something.", states: [{ when: "annex_seeds=taken", desc: "The spare seed box is empty. The hanging envelopes belong to Kit." }], actions: [{ verbs: ["open", "search"], label: "Open the spare seed box", once: "area", when: "!annex_seeds=taken", set: { annex_seeds: "taken" }, give: [{ template: "carrot_seeds" }, { template: "pea_seeds" }], text: "You find a packet of carrot seed and a packet of peas in the box." }] },
    ],
  }),
];
