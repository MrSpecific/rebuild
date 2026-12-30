// More ways to describe the buildings on Portland's corners, and more of what's in them and behind
// them (see interiors.ts, streets.ts and docs/SCENES.md).
//
// Two kinds of thing here:
//  - WORDINGS: the same room told differently. The scenery stays that of interiors.ts, so every
//    wording has to be true of it, and let in as much light as the first one does
//    (test/portland-variety.test.ts checks).
//  - FLOORS, ROOFS, BACKS, USES: different rooms, each with things of its own to look at.

import type { Scenery } from "../../engine/types";
import type { RoomSpec, Use } from "./interiors";

const sc = (name: string, keywords: string[], desc: string): Scenery => ({ name, keywords, desc });
const room = (name: string, desc: string, ...scenery: [string, string[], string][]): RoomSpec => ({ name, desc, scenery: scenery.map((s) => sc(...s)) });

export interface Wordings { front?: string[]; inside?: string[]; up?: string[]; roof?: string[] }

/** By the building's scenery name, as in INTERIORS. */
export const WORDINGS: Record<string, Wordings> = {
  "the bank tower": {
    front: ["The bank's bronze canopy has gone green, and grass grows along the granite steps under it. Past the empty door frames the lobby is all leaves and echo.", "Granite steps, worn by a century of good shoes, go up to where the bank's glass doors used to be. A drift of leaves has got in ahead of you."],
    inside: ["Your steps come back to you from all over this lobby, which is marble to the ceiling and two storeys high. There's a run of teller counters behind thick glass, a cash machine in the wall, a row of open elevator shafts, and a stairwell door held with a fire extinguisher.", "It's colder in the bank than outside. Grey marble goes up two floors past the teller counters and their thick glass, past elevator doors standing open on nothing. A stairwell door has a fire extinguisher wedged in it."],
    up: ["The bank's lower offices are one big floor of grey cubicles, and wind walks through them from the broken windows on two sides.", "Cubicles run off in every direction, chest high and grey, with windows out along two sides and paper stuck to the wet carpet."],
    roof: ["A steel door bangs open on the bank's roof: gravel, big dead cooling units, a window-washing crane on its rails, and more wind than you were ready for. The whole city lies below you."],
  },
  "the parking garage": {
    front: ["A concrete arch, a snapped barrier arm, a pay booth with its glass kicked in. Behind them the garage ramp curls up into the dark.", "The parking garage has its height limit painted over the way in, and a truck wedged under it that didn't believe it. There's room to walk past, up the ramp."],
    inside: ["Cars sit door to door under a low concrete ceiling, furred with dust, every one of them where it was left. The garage is dim and dry and full of pigeon noise, and its ramp winds up out of sight.", "The garage swallows sound. Rows of dusty cars go back between the pillars into the gloom, the pay booth stands empty by the ramp, and the air is all oil and pigeons."],
    up: ["The ramp comes out on the open top deck, puddles in every low spot, a handful of cars and a ring of stones with ashes in it. Over the parapet you can see the roofs, and anybody coming.", "There's nothing above the top deck but weather. A few cars have the place to themselves, along with a cooking fire's ring of stones, puddles in every low spot, and a long view over the parapet."],
  },
  "the department store": {
    front: ["Mannequins look out over broken glass at the sidewalk, dressed for some long-gone autumn. Beside them the store's revolving door has stuck half round.", "The department store's windows were its pride, and now they're its doors: step over the sill, past the mannequins. The real door has frozen mid-turn.", "Somebody has turned every mannequin in the store windows to face the street. Their coats are last season's, or the last season's. The revolving door doesn't."],
    inside: ["Glass counters, bare racks and headless busts go back and back into the half-dark of the shop floor. An escalator climbs up out of it, stopped. The only light is what comes in at the windows.", "The perfume went stale years ago and you can still smell it. Around you the shop floor runs off half-dark in every direction, past picked-over racks of clothes, to an escalator that isn't going anywhere.", "This was the ground floor of a department store, and in the half-dark it could be a forest: racks for trunks, hangers for leaves, a dead escalator climbing through the middle."],
    up: ["Upstairs is a street of rooms with only three walls each: bedroom, kitchen, den, bedroom. One of them is really being lived in, down to the soup pot.", "The escalator lets you off among show homes, every bed made for nobody. In the fourth one along the blankets are real, and there's a row of shoes, small to large."],
    roof: ["The store's name stands along the edge of its flat roof, back to front from here and taller than you, among ducts and grimy skylights. There's a view along the street both ways.", "Gravel, ducts, skylights gone blind with dirt: the store's roof is as plain as its windows were fancy. From the steel lettering at the edge you can see along the street both ways."],
  },
  "the hotel": {
    front: ["The doorman's podium is still at its post by the hotel's brass revolving door, under what's left of a red awning.", "A hotel's name is spelled in brass over the entrance, and one letter has slipped sideways. The awning is rags. The revolving door still revolves."],
    inside: ["A dead chandelier hangs over the hotel lobby like something caught in a web. There are armchairs in polite little circles, a long front counter, hooks with a few keys left.", "The hotel lobby has kept its manners: dark wood, armchairs, a carpet worn in a path to the front counter, where a few brass-tagged keys still hang. The chandelier has lost some of its crystal."],
    up: ["Numbered doors go off down both sides of a long hotel corridor, and the carpet gives underfoot. Most rooms are open and bare. A few are shut, and one of those has had candlelight under it.", "The corridor smells of wet wool. Doors stand open on stripped rooms, one after another, and then there's one that's closed, with a mat outside it."],
    roof: ["The hotel's name stands on its roof in neon letters, bigger than anyone needs, with a water tank on legs behind them. The street is a long way down.", "Up top the hotel is all tar, a water tank on legs and the backs of enormous neon letters. It's a long way down to the street."],
  },
  "the walled-off lobby": {
    front: ["Somebody has made a wall across the front of the office building out of its own doors, two deep, bound with wire. The one with a rope handle is the way in.", "ACCOUNTS. HR. MEN. The office doors stacked across this building's front still have their little plates on. One in the middle hangs on hinges, with a rope for a handle."],
    inside: ["It's dim and close behind the wall of doors, and someone has made it livable: a ring of chairs around a fire pit dug into the floor tiles, bedrolls squared away along the wall.", "Camp has been made in an office lobby. There's a ring of chairs around a fire pit chopped into the tiles, bedrolls in a dim row, a water jug with a cup over its neck."],
  },
  "the cast-iron front": {
    front: ["Tall arched windows, slim iron columns, and a shingle with a hammer and anvil on it. The sound from inside matches the shingle.", "The iron columns along this front have been scraped and blacked, which nobody has done for a hundred years. A painted hammer and anvil hangs over the door."],
    inside: ["The heat reaches you first. A forge glows in what used to be a fine fireplace, and every bench down the long room is heaped with tools and tins and things half made, under a pressed-tin ceiling.", "Every wall of this long workshop is hung with tools, and each tool has its outline painted behind it. A forge glows at the far end, in an old fireplace. Tins of sorted scrap line the benches."],
    up: ["Three small rooms over the workshop have been made into someone's home, warm through the floor from the forge. Herbs hang drying at the tall windows. There's a cat on the bed.", "Rosemary, lavender, cat. It's someone's home up here, three little rooms with tall windows on the street, a stove, and a bed pushed over where the floor's warmest."],
  },
  "the neon dragon": {
    front: ["The dragon goes the whole width of the bar front, tail to teeth, all glass and no light. The red door under it has been repainted lately.", "You could miss the bar, but not the long glass dragon over it. Its red door is on the latch."],
    inside: ["The bar is dim, and open again, in its way. Candles on the tables light up red vinyl and a long cracked mirror, and there are jars of something clear that you'd want to be careful with.", "Red booths, dark wood, a mirror as long as a bus. It's all dim but for the candles on the tables, and it's open again, for anyone who'll drink what's in the jars."],
  },
  "the red lanterns": {
    front: ["Paper lanterns, red once, knock together over the shut front of a noodle house. The window promises duck, in gold.", "The noodle house has its shutter three quarters down and its lanterns still up. Gold paint on the glass says DUCK, and a good deal more that's flaked away."],
    inside: ["The chairs are up on the tables, as they'd be at the end of any night. Behind a swing door the kitchen is all steel and hanging woks, and there's a trace of star anise that won't leave.", "It's a small place, a dozen round tables with their chairs upended, except for one table with a clean bowl on it. Woks hang in the kitchen beyond the swing door."],
  },
  "the old hotel": {
    front: ["The old hotel is as narrow as a book on a shelf, with a steel grille for a door and its name fading off the brick five floors up.", "ROOMS, it says on the brick, and a price in cents. The old hotel's grille stands unlocked."],
    inside: ["The hall is one person wide, and so are the stairs. Tiny rooms open off it, bed and sink, bed and sink. The ones with their doors shut have somebody in.", "This was a hotel for hands who worked on boats and in the woods, and it's all tiny rooms: an iron bed, a sink, a hook. Most doors stand open. You keep your voice down for the ones that don't."],
    up: ["Through the last hatch there's a flat tar roof with tomatoes on it, in buckets, dozens, watered from a tank on iron legs. Old Town's roofs crowd up close on every side.", "Old Town's roofs lie all around, near enough to step across to if you were braver. This one has water tanks and a garden in buckets, everything tied to a stick."],
  },
  "the loft building": {
    front: ["The loading dock is all flowerpots now, with bean vines strung up the brick above it. The steel door stands half open, and there's a boot scraper by it.", "Trucks used to back up to this brick wall. Now its dock has peppers on it, and a cat, and a steel door left half open."],
    inside: ["The ground floor is everybody's kitchen: long tables, a wood stove, open shelves of jars to the ceiling. An iron elevator cage stands at the far end between timber posts.", "Something is usually simmering on the wood stove here. It's one big brick room with timber posts, long scrubbed tables, a freight elevator in its cage, and jars and jars of everything."],
    up: ["Somebody has farmed the whole roof, edge to edge: raised beds, hens in a run, rain barrels under every pipe. The Fremont Bridge's arch stands up behind the squash.", "You come up through a hatch into raised beds. There are hens and rain barrels, and past the last row of kale the arch of the Fremont Bridge."],
  },
  "the condo tower": {
    front: ["The condo tower's ground floor is a shell, but there's a neat timber doorway let into the broken glass, and a scraped place to leave your boots.", "Glass and green steel go up a long way over a ground floor with nothing left in it. The way in has been framed up out of deck boards."],
    inside: ["There's not much left of the lobby: bare concrete, bolt holes where the mailboxes were, glass on two sides with most of it gone. A painted arrow points at the only stairwell.", "Somebody sweeps this lobby, though there's nothing in it, only glass on two sides and a wet floor along the edges. The stairwell door has an arrow painted on it, pointing up."],
    up: ["Doors stand open all along the hallway, and through every one there are floor-to-ceiling windows with the river in them. Further down, a few doors are shut and smell of soup.", "This hallway has been lit by leaving everybody's doors open. The flats have floor-to-ceiling windows on the river, and a few have curtains and plants, and people's boots outside."],
    roof: ["The condo's roof deck was for sunsets and cocktails. It still has the glass railings and the city below, and a hot tub full of leaves, and deck chairs blown up in a heap."],
  },
  "the gallery": {
    front: ["The gallery's big windows are clean, which you don't see much. Its door is held open by a lump of bronze that was probably worth something.", "White walls show through the gallery windows, dark all over with drawing. The door's propped wide."],
    inside: ["It takes a moment to see that all the marks on these white walls are faces. There are hundreds, in charcoal, each with a name. People come here to draw whoever they've lost, and nobody talks much.", "Faces go up the gallery's white walls to as high as a ladder reaches, drawn in charcoal by every kind of hand, good and bad. People come here to do this, and to stand about quietly."],
  },
  "the copper tanks": {
    front: ["Green copper tanks loom behind the brewery's big windows. A card on the door says BEER WHEN THERE IS BEER.", "The brewery's windows are steamed at one end. BEER WHEN THERE IS BEER, says the card on its door."],
    inside: ["One kettle shines and the rest are green. The brewhouse is all copper and hoses, a long bar by the windows, and a warm breadish smell that means something's working.", "Something blips in a tank, and blips again. The brewhouse smells of malt and yeast; there are copper kettles down one side and a long bar down the other, along the windows."],
  },
  "the warehouse": {
    front: ["One of the warehouse's roll-up doors has jammed a foot off the ground, and the concrete under it is polished from people sliding in.", "A long blank wall of corrugated steel, four roll-up doors, three of them shut. You could get under the fourth."],
    inside: ["The warehouse goes back further than the light does. Steel racks stand in rows with almost nothing on them, a couple of forklifts are parked for good, and pigeons shift about in the rafters.", "Everything echoes in this warehouse: your boots, the pigeons, a drip. The racks have been cleared to the top shelf, and the forklifts that did it have been left where they ran down."],
  },
  "the machine shop yard": {
    front: ["You can walk in through the machine shop's yard, past lathes and drill presses rusted into one another. The chain-link has been slid back and left.", "Iron stands about in this fenced yard like furniture on a lawn: lathes, presses, a thing with a wheel. The shop's door is beyond it."],
    inside: ["The floor of the machine shop is swept and the big lathe's under a tarp, oiled. Red tool chests stand along the wall with every drawer labeled. Somebody is very much still at work here.", "Oil, steel, cold iron. It's a low machine shop with a big lathe and a wall of tool chests, and the sort of tidiness that means somebody will know if you touch anything."],
  },
  "the furniture warehouse": {
    front: ["Behind smashed plate glass the furniture warehouse is packed to the ceiling with sofas. Someone has cut themselves a proper door in one of the frames.", "NO MONEY DOWN, says what's left of the glass. Past it there are sofas on sofas on sofas, and a way in cut through the window frame."],
    inside: ["You lose the door almost at once. Sofas and wardrobes have been shoved into walls, and the walls into rooms, and there are beds in some of the rooms, and there is snoring.", "It's a maze in here, and an upholstered one. People have built dens out of sofas and headboards and hung lampshades at the turnings to find their way by."],
  },
  "the corner store": {
    front: ["Honey, beans, pickles: the corner store's window is packed with jars, with a hand-lettered card on what they'll fetch.", "There's a bench outside the corner store, and a card in its window with this week's prices, most of them in eggs."],
    inside: ["Everything in the shop has a label in the same small hand. Jars, sacks and soap go up the wooden shelves to the ceiling, there's a ledger open on the counter, and the cat is using the scales.", "The floor dips in front of the counter where a century of people have stood deciding. Around it are jars and sacks, honey, soap, a fat ledger, a cat."],
  },
  "the theatre": {
    front: ["The movie palace has a little ticket booth all by itself, and film stars under glass gone green at the edges. Half the marquee's letters are left, and they don't spell anything.", "NOW SH W NG, says the marquee. Under it there's a ticket booth, a pair of heavy doors, and faces in frames that somebody has dusted."],
    inside: ["Red seats step down through the auditorium in the dark toward a screen with a rip in it. In the aisle there's a projector on a cart, with a crank where its motor was.", "The auditorium smells of dust, velvet and very old popcorn. A hand-cranked projector is parked in the aisle, a reel on it, facing a screen somebody has stitched."],
    up: ["The projection booth is hardly bigger than its ladder. There are film cans stacked on every side, and two little windows that look down on the seats.", "Up the ladder it's all film cans, towers of them, in a room made for one person to sit in and watch other people watching. Small windows look down on the auditorium."],
  },
  "the bicycle shop": {
    front: ["The bike shop's window is all wheels. A tire inflator hangs by the door on a chain, free to anybody.", "Somebody has painted the bike shop yellow with what looks like road paint. There's an inflator by the door, on a chain, and a trough to find a puncture in."],
    inside: ["You duck. Bikes hang from the ceiling by the dozen, and under them the smith is truing a wheel by ear, singing.", "Every hook in the ceiling has a bike on it. Below there's a work stand, tins of sorted parts, a smell of rubber and chain oil, and the smith on a stool with a wheel in their lap."],
  },
  "the pub": {
    front: ["The pub is low and wooden and leans a little on its neighbor. There's smoke from its chimney and noise from its door.", "You hear the pub first. Then there's the low wooden front, the open door, the warmth coming out of it.", "Somebody has parked a wheelbarrow outside the pub, for later. Smoke, voices and the smell of cider come out of the open door."],
    inside: ["The ceiling's low enough to touch and black from the fire going under it. Every table has a story being told at it, and nobody minds you listening.", "Heads turn, and turn back. The pub has a fire going and beams to bump into, thin beer, good cider, and a rule about not asking people where they're from till they've got one in front of them.", "There's a fire going, and a scrum for the seats in front of it, and talk at every table. The beer's thin. They'll tell you so themselves, and recommend the cider."],
  },
  "the record store": {
    front: ["Faded faces look out of the record store window, singers mostly, all gone the same blue. Behind them there's the brass horn of a gramophone.", "The record store has a gramophone horn poking up out of the gloom behind its window, and sleeves stacked to the top of the glass."],
    inside: ["Something scratchy is playing on the wind-up gramophone, and a sleeve is propped up to tell you what. The rest of the store is records, bin after bin, in fierce alphabetical order.", "It's like walking into 1978, or somebody's idea of it. Crates of records go up to the ceiling, and at the back a gramophone is getting through something slow."],
  },
  "the old bank": {
    front: ["SAVINGS & TRUST, it says over the columns, and under them there's a heavy door with a brick against it, and wide steps with books left face down on them.", "The old bank has the columns and the wide steps, and a door built to keep people out, propped open with a brick. There's a returns slot where the night deposits went."],
    inside: ["There are readers at the teller windows and books all across the marble. The banking hall is high and hushed and full of shelves, and at the back the vault door stands open on the rare ones.", "It's a proper library, with proper shushing. Shelves stand in rows across the old banking hall, people read at the counters, and the round vault door at the back is open."],
  },
  "the bungalows": {
    front: ["The bungalow's porch sags in the middle like an old horse. Its hedge has nearly closed over the path, and its front door isn't locked.", "Two brick posts, a deep porch, a front door that opens if you lift it. The bungalow has been waiting for somebody for a while."],
    inside: ["Somebody camped in this living room for a season and then moved on. They left a mattress by the brick fireplace, dry wood in a stack, and the books on the built-in shelves in a different order.", "The bungalow's front room still has its bookshelves and its brick fireplace, with a mattress pulled up close and split wood beside it. Nobody's home. There's a kitchen through the arch."],
    up: ["The attic is all slope. There's a bed fitted in under the roof, a dormer window with a cushion in it, a box of letters and a guitar.", "You can only stand up in the middle of the attic. It's dry, and warm for the time of year, and whoever slept under this dormer left their guitar."],
  },
  "the chicken yard": {
    front: ["You're being looked at by about forty hens. Behind them, and behind a fence of old doors, there's a house with a rooster on its porch rail.", "The path to the house goes between hens. The fence is all doors, some with their numbers still on, and the rooster on the rail has seen your kind before."],
    inside: ["There's a hen in the sink. The kitchen's meant to be the people's half of the house, but nobody has told the hens, who have the living room, the bathroom and most of the stairs.", "The kitchen is warm and smells of straw, eggs and wet boots. Through the door you can see roosts where a sofa was. A basket of eggs stands on the table."],
  },
  "the church": {
    front: ["The church doors are open, and the smell coming out is beans, thyme and floor wax. There's a short steeple with a pigeon on it.", "It's a plain wooden church with a stub of a steeple. Seed corn hangs braided in the porch, drying."],
    inside: ["Beans hang where the hymn books were. The pews have been strung for drying, row after row, with corn and herbs between, and the colored glass lays bits of red and blue over all of it.", "The nave rustles, very slightly, all the time: bean pods, corn husks, bunches of herbs, drying along the pews under the colored glass. It's the neighborhood's seed library, and where it meets to shout at itself."],
    up: ["The steeple is a ladder, some beams, a great deal of feather, and then louvres on four sides with the roofs showing between them.", "There's just room at the top of the steeple for you and the pigeons. It has louvres on four sides, and the wind comes through them in slices."],
  },
  "the Victorian house": {
    front: ["The Victorian has fish-scale shingles, a turret on the tilt and at least four colors of paint left. Its porch steps are worn like spoons.", "Wooden lace hangs off every edge of this tall old house, a bit more on the ground each winter. The porch is wide, and the turret leans."],
    inside: ["Three households share this parlor, and you can tell which chair belongs to which. There's a piano, dark paneling, wallpaper coming off in long curls, and a staircase going up in a curve.", "Someone has pinned a rota to the wallpaper: wood, water, slops, piano. It's a tall dark parlor with a carved staircase, shared, and mostly peaceful."],
    up: ["The turret room is round, so nothing fits, but somebody has got in a cot and a chair. There are windows all the way round, with the forest in half of them and the river in the rest. A marble would roll to the west side."],
  },
  "the courtyard": {
    front: ["An archway, a tiled number, and then more roses than you'd think could get through one arch.", "The way into the courtyard has been cut through brambles as thick as wrists, and cut again lately."],
    inside: ["The garden has the middle and the people have the edges. Two-storey apartments stand round three sides of it, doors painted, paths kept just clear of the roses, and the fig tree is over the roof.", "It's quiet in the courtyard, with the street shut out. Roses, brambles and one enormous fig tree fill it from wall to wall, and small paths go through to painted doors."],
  },
  "the corner market": {
    front: ["The market has its awning down and its bins out: apples, potatoes, greens, a few things with the mud still on.", "A slate leans against the market's front with prices on it, and there's a queue of wooden bins along the sidewalk under the awning."],
    inside: ["Strings of onions brush your head. The market's one narrow aisle is all wooden bins with prices on slate, down to a counter with a brass scale on it.", "The market smells of earth and apples. There are bins down both sides, a brass scale, and a slate for what the grocer would like instead of money today."],
  },
  "the gas station": {
    front: ["Glass crunches all the way from the dry nozzles to the gas station's little shop. The canopy ticks and creaks overhead.", "Four dry nozzles stand under the gas station canopy, around an old stain. The shop behind has a frame where its door was."],
    inside: ["The shop's been picked to the wire: bare racks, a dead drinks fridge, grit and glass underfoot. There's a lottery machine on the counter that never did pay out.", "Nobody has bothered this little shop in a while, and you can see why. There are empty racks, a fridge that you shouldn't open, and a bin of dead lighters by the till."],
  },
  "the fire station": {
    front: ["The fire station's two red doors are big enough for a house to back out of, and one's rolled up. Behind the brick there's a hose tower with a swallow's nest in every slot.", "ENGINE CO., it says in stone, and a number. One bay door is up, and the hose tower stands over the roof at the back."],
    inside: ["There's one engine left in the engine bays, sunk down on flat tires. The coats are all still on their hooks along the wall, boots underneath, as if there might be a call. A brass pole comes down through the ceiling.", "Nobody has touched the coats. They hang in a row down the side of the engine bays, each with its boots, and a red engine sits beside them on flat tires. A brass pole goes up through a hole overhead."],
    up: ["The crew's beds are still made. There's a long room of them upstairs, narrow as shelves, then a kitchen with a table for twelve, and a calendar that stops one April.", "Upstairs the firefighters had bunks down one side and a big kitchen table down the other, and somebody's hand of cards is still lying on it. The calendar on the wall never got past spring."],
  },
  "the school": {
    front: ["A jungle gym rusts behind the school's chain-link. Wide steps go up under a name carved deep enough to last.", "The school has wide brick steps with a dip worn in every one. Hopscotch squares show through the weeds in the playground behind its fence."],
    inside: ["The coat hooks in this hallway are at about the height of your hip. There are lockers, curling paintings of dogs and suns, and classrooms of little chairs with the chalkboards still written on.", "Paintings flap along the hallway wall whenever a door moves: houses, suns, a purple dog. There are lockers under them, and classrooms off both sides with last things chalked on their chalkboards."],
    up: ["Lessons still happen in the school library. There's a slate up with today's on it, a few new chairs among the flat beanbags, and low shelves of books that have been read to bits.", "The alphabet goes round the edge of a rug, and there's a ring of small chairs on it, set out for tomorrow. Low shelves of picture books line the school library, all of them mended."],
  },
  "the grocery store": {
    front: ["You have to go in sideways. Shopping carts are heaped across the supermarket's entrance, wheels up, between boarded windows.", "The supermarket is half plywood and half plate glass, with carts dragged into a barricade out front. There's one gap, the width of a person and a bag."],
    inside: ["There's a tomato plant growing out of the produce section and halfway along the ceiling. The rest of the supermarket is dark aisles of bare shelves, a sticky floor, and a row of freezers you keep well away from.", "The aisles still have their numbers up, and nothing in them. It's dark and it stinks, except in produce, where the bins have rotted down to good black soil and gone to garden."],
  },
  "the hardware store": {
    front: ["Keys are painted all over the hardware store's window, a hundred of them, and there's a wheelbarrow chained up outside with rain in it.", "The hardware store has had a new coat of paint on its old wooden front. The wheelbarrow outside is chained, and full of rainwater, and not for sale."],
    inside: ["There are hundreds of little drawers and every one has the right thing in it. The hardware store's aisles go back between them to a worn counter, a ledger on it, saws and rope hung up behind.", "It smells of oil, sawdust and string. Drawers of nuts and bolts climb to a pressed-tin ceiling, and at the end of the aisles there's a counter where people trade in things that work."],
  },
  "the pharmacy": {
    front: ["The pharmacy's green cross swings on its last bolt over a front with no glass in it at all.", "Somebody has written NOTHING LEFT across the pharmacy's front wall in letters a yard high, and someone else has written LIAR."],
    inside: ["Empty pill bottles roll away from your boots. The pharmacy's shelves are all over on their sides, and at the back a steel shutter has been pried up about a foot.", "Everyone in the city has been through this pharmacy at least once. The shelves are down, the bottles are empty, and the shutter at the back has been levered up just enough for somebody thin."],
  },
  "the laundromat": {
    front: ["A row of washers looks out through the laundromat's front window, round-eyed.", "WASH DRY FOLD, says the laundromat's window. They've still got two out of the three."],
    inside: ["You come in under other people's shirts. Lines of washing cross the laundromat from wall to wall, over the dead machines, and there's a smell of lye soap from the big sinks.", "It's damp and friendly in the laundromat. The washers haven't turned in years, but the sinks are going, and there's wet laundry hung on lines right across the room."],
  },
  "the coffee shop": {
    front: ["You could find the coffee shop blindfolded. It has a bike rack, a chalkboard easel, and that smell.", "There's an easel out in front of the coffee shop with today's on it in chalk. It's coffee."],
    inside: ["An espresso machine has been plumbed into a woodstove, and it hisses at you as you come in. People sit about on odd chairs along a wooden bar, being rude about the weather.", "People sit elbow to elbow along the wooden bar, on no two chairs alike, while a woodstove does the work of an espresso machine's insides. Nobody's in a hurry. It could be any year."],
  },
  "the auto shop": {
    front: ["The auto shop has two bays, one shut and one with a car up on a lift, wheels off, as though they'd only gone to lunch.", "Stacked tires make a wall along the front of the auto shop. Behind them one of the roll-up bays is open."],
    inside: ["A sedan hangs over your head on the lift with half its engine out. Below it the auto shop floor is black with oil, and a pegboard wall has the painted outlines of a hundred tools and about six of the tools.", "Somebody's taking these cars apart a bolt at a time, and laying the bolts out in order. There are two service bays, one lift with a car on it, and a wall of tools."],
  },
  "the apartment block": {
    front: ["The buzzers by the apartment block's door are dead, but someone has rigged a string through the transom with a spoon on the end.", "Four storeys of tired brick, a front step with pots on it, a row of buzzers with most of the names scratched out and two written in fresh."],
    inside: ["A bucket goes up past you on a rope. That's how things get to the top of this stairwell, which smells of damp and other people's cooking. Some doors are open on empty flats and some have mats.", "You can hear people living in this stairwell: a pan, a cough, a chair. A rope runs up the middle of it through a pulley, with a bucket on it, past landings of open doors and shut ones."],
    up: ["There's one tidy flat at the end of the upstairs corridor with its door open, bed made, cups on the hooks. Nobody has slept in it, or liked to. The rest of the doors are shut.", "The corridor up here has a runner down it that somebody beats clean. One flat's been left just as it was, bed made, with a window over the street."],
    roof: ["The lock on the roof hatch has been cut and the hatch oiled. Up here there's tar, warm brick chimneys, a washing line, and the neighborhood's roofs all around."],
  },
};

/** More floors to find on the way up a tall building, added to its `tall.floors`. */
export const FLOORS: Record<string, RoomSpec[]> = {
  "the bank tower": [
    room("", "The carpet stops and there's bare concrete, stud walls, a stepladder. They were halfway through doing this floor up. There are paint cans in a pyramid, and a view through plastic sheeting that breathes in and out.",
      ["the paint cans", ["paint", "cans", "stepladder", "ladder"], "Forty cans of a color called Quiet Dove, set solid."],
      ["the plastic sheeting", ["plastic", "sheeting"], "Heavy clear plastic where the glass should be. It fills, and empties, and fills."]),
    room("", "This whole floor is filing: grey steel cabinets back to back, drawers pulled, a snow of paper up to your shins. Someone has cleared a path through it, and at the end of the path there's a nest.",
      ["the filing cabinets", ["cabinets", "cabinet", "filing", "drawers"], "Mortgages, A to Z. Someone has filed a boot under B."],
      ["the paper nest", ["nest", "paper"], "Shredded loan agreements, hollowed out to about the size of a person. It'd be warm."]),
    room("", "The server room took up most of this floor, and it's been gutted down to racks and cable trays. It's an odd forest of black steel, with windows all along the far side and swallows in and out of them.",
      ["the server racks", ["racks", "servers", "steel", "cable"], "Tall black frames, every one picked empty. The gold went first."],
      ["the swallows' nests", ["swallows", "nests", "swallow"], "Mud cups in rows along the cable trays. They've worked out the floor plan better than the architects."]),
    room("", "Somebody has grown oats up here. The windows are out on the south side and there's soil a foot deep over the carpet, carried up by hand, all those stairs.",
      ["the oats", ["oats", "soil", "crop"], "A field, sort of, forty feet by twenty, with a photocopier standing in it."]),
    room("", "The executive floor has a long polished table, twenty high-backed chairs, and a portrait at the end that's been used for darts. The windows go down to your ankles.",
      ["the portrait", ["portrait", "darts", "painting"], "A silver-haired chairman, much punctured. Somebody has kept score down the side of the frame."],
      ["the long table", ["table", "chairs", "boardroom"], "Walnut, as long as a bus. There's a chess set at one end and a lot of candle wax at the other."]),
    room("", "This floor burned, at some point, all by itself. The ceiling's down, everything in it is black, and what's left of the windows has run like syrup.",
      ["the melted glass", ["glass", "melted glass", "windows"], "Long tongues of it down the wall, smooth as water, with soot inside."]),
    room("", "A staff gym, of all things: a row of exercise bikes, a wall of mirrors, a water cooler. One of the bikes has been wired to a car battery, and its seat's been padded.",
      ["the wired bike", ["bike", "bikes", "battery", "exercise bike"], "Pedals to a belt, a belt to an alternator, wire to a battery. The battery's gone flat. So, presumably, did the cyclist."],
      ["the mirrors", ["mirrors", "mirror"], "A wall of them, one cracked. There's a lot of you, and you all look tired."]),
  ],
  "the department store": [
    room("", "Toys. The shelves have been cleared of anything that rolls, but there's a train set the size of a room, tunnels, trees, a tiny town with its tiny lampposts.",
      ["the train set", ["train", "train set", "town", "tunnels"], "Somebody has kept it up. There's a tiny barricade across the tiny main street, and tiny people behind it."]),
    room("", "Wedding dresses hang along one side of this floor like a row of ghosts, all zipped in plastic. The other side was luggage, and there isn't a case left.",
      ["the wedding dresses", ["dresses", "dress", "wedding", "plastic"], "Silk and lace, bagged against the dust. Every so often one's gone from the rail, and there's a thank-you pinned to the hanger."]),
    room("", "Curtains, bolts of cloth, a cutting table twenty feet long. There's work half done on it: canvas, cut out for packs, and shears on a string so they'll stay.",
      ["the cutting table", ["table", "cutting table", "canvas", "shears"], "Chalk lines on heavy canvas, very sure of themselves. Whoever's making these has made a lot."]),
    room("", "All the televisions on this floor are still up on their wall, sixty of them, black. Somebody has painted a window on each, and a different bit of country in every window.",
      ["the painted televisions", ["televisions", "screens", "tv", "painting", "paintings"], "Hills, a beach, a red barn, a cow. In the bottom corner of the last one, very small, a television."]),
    room("", "The store's restaurant had white tablecloths and a view of the street, and it still does, though the cloths are grey. All the tables are laid. All the forks are gone.",
      ["the laid tables", ["tables", "tablecloths", "menus", "table"], "Side plates, folded napkins, menus in a stiff cream card. The soup was asparagus."]),
  ],
  "the hotel": [
    room("", "Somebody has taken all the doors off along this corridor, and there's light in it for once, from every room. They've used the doors for a floor where the old one was going.",
      ["the door floor", ["doors", "floor", "door"], "You're walking on 611, 613 and 615. They bounce slightly."]),
    room("", "The carpet's been rolled up and carried off, and the corridor booms like a drum. There's a housekeeping closet with its shelves neatly bare, and a dumbwaiter hatch beside it.",
      ["the dumbwaiter", ["dumbwaiter", "hatch"], "A little wooden lift in the wall. There's a plate in it, and crumbs, and they aren't old."]),
    room("", "Feathers: that's the first thing. Every pillow on this floor has been slit, and the whole corridor is ankle deep in down, drifting when you move.",
      ["the feathers", ["feathers", "down", "pillows"], "Goose, by the look of it. Someone was looking for something, or was very angry, or eight years old."]),
    room("", "Half the rooms on this floor have been knocked into one long one, sledgehammer work, and it's full of bunks. The bunks are empty, and stripped, and scrubbed.",
      ["the bunks", ["bunks", "beds"], "Forty, in twos, made of headboards. There's a row of hooks at each, with a name painted over and a new name on top."]),
    room("", "The ballroom's up here, for the view. It has a sprung floor, gilt chairs along the wall, a little stage with a music stand on it, and windows as tall as the room.",
      ["the dance floor", ["dance floor", "floor", "ballroom"], "Maple, still springy. You find yourself walking on the balls of your feet."],
      ["the music stand", ["music stand", "stand", "stage", "music"], "One sheet left on it. A waltz."]),
    room("", "Water got in here and stayed. The corridor's wallpaper hangs off in sheets, there are mushrooms along the baseboards in frilled rows, and every door has swollen shut but two.",
      ["the mushrooms", ["mushrooms", "mushroom", "baseboards"], "Shelf after shelf of pale frills. You don't know the name of them, which settles that."]),
    room("", "There are plates outside every door on this floor, clean, and a hand-lettered card on each doorknob: QUIET PLEASE, NIGHT SHIFT. You go along it on your toes.",
      ["the doorknob cards", ["cards", "card", "doorknobs", "doors"], "QUIET PLEASE, NIGHT SHIFT. The other side says QUIET PLEASE anyway."]),
  ],
  "the condo tower": [
    room("", "Two flats have been knocked together on this floor and turned into a schoolroom: rugs, low tables, a globe with a good deal crossed out on it. The windows look at the hills.",
      ["the globe", ["globe", "world"], "Somebody has gone over the borders with a marker. Some have question marks. Oregon's been colored in."]),
    room("", "Every flat on this floor has been turned over to rabbits. There are hutches to the ceiling, straw down the hallway, and a smell you get used to, they say.",
      ["the hutches", ["hutches", "rabbits", "rabbit", "straw"], "Closet doors and oven racks, well made. A hundred noses going."]),
    room("", "The fire doors on this floor have been bricked from the inside, and unbricked from the outside. Past the hole there's a hallway of kicked-in doors, and a great many empty cans.",
      ["the hole in the bricks", ["hole", "bricks", "brick", "cans"], "It was a good wall. It took somebody days, both ways."]),
    room("", "Someone very rich had this whole floor. There's a white piano with a tree growing up beside it out of a split pot, white sofas gone to moss, and the city laid out on three sides.",
      ["the white piano", ["piano", "tree", "pot"], "The lid's full of leaves. A few of the notes still work, and sound like rain in a pan."]),
    room("", "There's a line down the middle of this hallway in red tape. On one side the doors are painted and there are mats. On the other they're nailed shut, every one.",
      ["the red tape", ["tape", "line", "red tape"], "It's been renewed, more than once, always in exactly the same place."]),
  ],
  "the apartment block": [
    room("", "This landing has a library on it, two planks and some bricks, and an armchair that must have been hell to get up the stairs. The doors either side are lived behind.",
      ["the armchair", ["armchair", "chair", "planks", "books"], "Green plush, worn through at the arms. The rule seems to be one chapter and then it's someone else's turn."]),
    room("", "The wall's gone between two flats up here, and you can see straight through from landing to street. Somebody has hung a carpet over the gap for the draft.",
      ["the hung carpet", ["carpet", "rug", "gap", "wall"], "Red, Persian or meant to be, nailed along the top. It bellies out like a sail."]),
    room("", "Coats, boots, a sled, a cage with no bird: this landing is everybody's hall closet. There's a pencil line of heights up the doorframe, the top one level with your chin.",
      ["the height marks", ["heights", "marks", "pencil", "doorframe"], "ROSA 6. ROSA 7. ROSA 8 1/2. Then a gap, and ROSA, in a grown-up hand, and an exclamation mark."]),
    room("", "It's all one family's floor now, by the noise: six pairs of boots in a row, a mobile of spoons, soup. The landing's been scrubbed so often the paint has gone.",
      ["the row of boots", ["boots", "row"], "Six pair, big to very small, toes to the wall. The smallest have been resoled with tire."]),
    room("", "Nobody's on this landing. The doors have been taken for firewood and the flats beyond are down to lath, with sparrows going through them from one side of the building to the other.",
      ["the sparrows", ["sparrows", "sparrow", "lath"], "In at the kitchen, out at the bath. They have a regular route."]),
  ],
};

/** What else can be behind a building, added to BACKS by the same keys. */
export const MORE_BACKS: Record<string, RoomSpec[]> = {
  city: [
    room("Light well", "Brick goes up on four sides here to a square of sky no bigger than a rug. Somebody has hung mirrors down the walls to bring the daylight to a few tubs of lettuce. There's a passage out to the next street.",
      ["the mirrors", ["mirrors", "mirror"], "Bathroom mirrors, wired to old drainpipes at careful angles. Between them they get perhaps two hours."],
      ["the lettuce tubs", ["lettuce", "tubs", "tub"], "Pale, leggy, and trying hard."]),
    room("Service court", "Three buildings turn their backs on a little paved court, all drainpipes and vents and one kitchen chair. People come out here to smoke, or did. An archway goes through to the next street.",
      ["the kitchen chair", ["chair", "kitchen chair", "cigarettes"], "Sat in so long it's taken on a lean. Around it there's a perfect ring of ancient cigarette ends."],
      ["the big vents", ["vents", "vent", "drainpipes"], "Galvanized hoods the size of cars. You could get well down behind one."]),
    room("Burned lot", "Something stood here and burned, and what's left is a cellar hole, a chimney and fireweed. Planks go across the hole and out to the next street.",
      ["the chimney", ["chimney", "bricks"], "Four storeys of it, with a fireplace hanging at every level and nobody's floor in front of it."],
      ["the cellar hole", ["hole", "cellar", "planks"], "Black timbers and green water a long way down. The planks have been nailed. You check anyway."]),
    room("Dumpster alley", "Somebody has turned every dumpster in this alley on its side and lined them up, roofs overlapping, like a row of beach huts. There are curtains on two of them. It goes through to the next street.",
      ["the dumpster huts", ["dumpsters", "huts", "dumpster", "curtains"], "Steel walls, a pallet floor, a hook for your coat. You've paid rent on worse. They'd stop most things short of a truck."]),
    room("Motor court", "Cobbles, a drain in the middle, and garage doors on two sides with faded numbers over them. One's been turned into a stall, and there's hay on the ground. A gateway leads on to the next street.",
      ["the stall", ["stall", "hay", "garage"], "A half door, a water bucket, fresh straw. Whoever lives in it is out working."],
      ["the garage doors", ["doors", "garages", "numbers"], "Double doors, wood, a dozen of them. Good thick posts between."]),
    room("Alley of doors", "Every back door on this alley is a different color, and every one has a bowl, a boot or a broom beside it. Fire escapes make a kind of ceiling. It comes out on the next street.",
      ["the back doors", ["doors", "door", "bowls", "broom", "boots"], "Blue, brown, green, tin. A bowl out means they've soup to spare. A broom across means go away."],
      ["the low wall", ["wall", "low wall"], "Knee-high brick, all that's left of a coal bunker. Better than nothing if it came to it."]),
    room("Loading ramp", "A concrete ramp dips down behind the building to a pair of steel doors, chained. The bottom has filled with old rain and black leaves. Steps climb the far side to the next street.",
      ["the steel doors", ["steel doors", "doors", "chain"], "Freight doors, chained through the handles from outside. The chain's rusted into one piece."],
      ["the ramp wall", ["ramp", "wall", "concrete"], "Shoulder-high concrete either side, scraped by thirty years of bad reversing."]),
    room("Scaffolding", "The back of the building is still in scaffolding from repairs nobody finished, four levels of pipe and plank with creeper all the way up. You can walk through underneath to the next street.",
      ["the scaffolding", ["scaffolding", "scaffold", "planks", "creeper"], "Solid enough. The creeper's holding up at least half of it."],
      ["the cement mixer", ["mixer", "cement mixer", "cement"], "Orange, tipped, with a solid grey plug of cement in its throat."]),
    room("Trash-chute yard", "There's a mountain behind this building where its trash chute kept on running for a while after the trucks stopped. It's grown over now, all nettle and poppies. A path goes round it to the next street.",
      ["the mountain", ["mountain", "trash", "nettles", "poppies"], "Twelve feet of it. It's been mined in places, quite methodically, for tin."]),
    room("Bike cage", "A wire cage takes up most of the yard behind the building, with spaces for two hundred bicycles and one bicycle. The way out to the next street is past the end of it.",
      ["the last bicycle", ["bicycle", "bike", "cage", "lock"], "Three locks on it. The front wheel's gone, both tires, the chain, the saddle. The locks are perfect."],
      ["the bike racks", ["racks", "bike racks", "rack"], "Staple-shaped steel hoops, row on row, sunk in concrete."]),
    room("Drying court", "Lines cross and recross the space behind this building from the ground to the fourth floor, and there's washing on most of them. Somebody has propped up a corner so you can get by underneath, to the next street.",
      ["the washing", ["washing", "lines", "sheets", "line"], "Sheets, long johns, a flag of some country that liked yellow. All pegged, all clean, all counted, you'd guess."]),
    room("Skate yard", "The loading yard's been smoothed into bowls and banks with stolen cement, and painted, and painted again. It's a very good skate park with nobody in it. The next street is up over the far lip.",
      ["the concrete bowl", ["bowl", "bank", "ramp", "paint"], "Smooth as an egg. There's a shopping cart at the bottom, as there has to be."]),
  ],
  home: [
    room("Orchard yard", "Four back yards have lost their fences and become one orchard: plums, pears, a quince nobody knows what to do with. The grass is worn to a path under them, on to the next street.",
      ["the fruit trees", ["trees", "plums", "pears", "quince", "tree"], "Old, crooked, propped on forked sticks. Each one has a rag tied on it, and each rag's a household."]),
    room("Goat yard", "There was a lawn behind this house, and a hedge, and a vine, and then there were goats. Three of them watch you from the roof of a shed. The way to the next street is through a gate they can't work yet.",
      ["the goats", ["goats", "goat"], "Yellow eyes, no remorse. One has a bit of somebody's shirt."],
      ["the latched gate", ["gate", "latch"], "Two bolts, a chain and a hook, and tooth marks on all of them."]),
    room("Woodyard", "Split fir is stacked to head height all round the yard behind the house, so it's like standing in a room made of firewood. A gap in the stacks leads on to the next street.",
      ["the woodpiles", ["woodpiles", "wood", "stacks", "firewood", "fir"], "Bark side up, ends flush. They'd stop anything you could throw at them. Someone would notice a missing one."]),
    room("Pond garden", "Somebody dug up their whole back yard and let it fill, and now it's cattails and a plank to walk on, with a rowing boat about the same size as the pond. The plank goes on to the next street.",
      ["the little pond", ["pond", "cattails", "water"], "Green and full of small plops."],
      ["the rowing boat", ["boat", "rowing boat"], "It has nowhere to go. There's a cushion in it, and a book."]),
    room("Playhouse yard", "The house has a smaller house behind it, up on posts, with a ladder you can pull up after you. It's up. A lane at the bottom of the yard comes out on the next street.",
      ["the playhouse", ["playhouse", "ladder", "posts"], "Shingled, glazed, better kept than the big one. NO GROWN UPS, and then, scratched in underneath, EXCEPT GRAN."]),
    room("Kitchen garden", "Every inch behind this house is in rows: leeks, chard, something under glass, a scarecrow in a very good suit. You keep to the bricks. They go on to the next street.",
      ["the scarecrow", ["scarecrow", "suit"], "Three-piece, chalk stripe, a colander for a face. A crow is sitting on its shoulder."]),
    room("Smokehouse yard", "The shed in this back yard leaks smoke at every seam, and the whole place smells of alder and fish. There's a chopping block with scales on it. A side path leads on to the next street.",
      ["the smokehouse", ["smokehouse", "shed", "smoke", "fish"], "A garden shed, tarred, with a stovepipe for a throat. It's padlocked, and quite right too."],
      ["the chopping block", ["chopping block", "block", "scales"], "A round of maple, silver with fish scales. It's waist high and three feet through."]),
    room("Buried yard", "There are nine graves behind the house, all tended, with white stones round them and a bench to sit on. The oldest have proper names. The path past them goes on to the next street.",
      ["the graves", ["graves", "grave", "stones", "names"], "Six names, two first names, and one that says only THE FELLOW FROM THE BRIDGE."],
      ["the bench", ["bench", "seat"], "A plank on two stumps, worn smooth."]),
    room("Swimming pool", "This house had a swimming pool, and it still does, if you like frogs. Someone has built a cover of old windows over the deep end and has melons going. The path to the next street runs along the shallow one.",
      ["the pool", ["pool", "swimming pool", "frogs", "water"], "Bright green. It looks back at you, in places."],
      ["the melon frames", ["melons", "melon", "windows", "frames"], "Old sashes on two-by-fours, warm and dripping inside. Four melons, each one in its own string bag."]),
  ],
  work: [
    room("Cable yard", "Wooden cable drums as tall as you are stand all over this gravel yard behind the building, empty, some of them rolled together to make a sort of table. There's a hole in the chain-link at the far side, out to the next street.",
      ["the cable drums", ["drums", "drum", "cable", "table"], "Two inches of fir, bolted through. They roll if you lean on them, and they'd stop a good deal."]),
    room("Bus graveyard", "There are five school buses parked behind the building in a row, still yellow under the moss. Somebody has joined them up with plank walkways, door to door. You can walk out past the last one to the next street.",
      ["the school buses", ["buses", "bus", "school buses", "walkways"], "One's a bunk room, one's a coop, one's full of jars. The front two are just buses. Plenty of steel to get behind."]),
    room("Pipe yard", "Concrete sewer pipe is stacked three high behind the building, each length big enough to stoop through, and two or three have doors on. There's a way between them to the next street.",
      ["the concrete pipes", ["pipes", "pipe", "concrete"], "Cool, round and echoing. The ones with doors have a rug inside, and a shelf cut to the curve."]),
    room("Boneyard", "The gravel lot at the back is where the machines went to be parts for other machines. There's a road roller, half a crane, a row of engine blocks on a plank. A track goes out between them to the next street.",
      ["the road roller", ["roller", "road roller", "machines"], "Ten tons, and never going to be stolen. You could stand behind it through a war."],
      ["the engine blocks", ["engine blocks", "engines", "blocks"], "Nine, in order of size, each with a rag stuffed down it to keep the wet out."]),
    room("Rail spur", "A rail spur runs in behind the building and stops at a pair of timber buffers, with weeds to the knee and a flat wagon on it that's been planted with squash. The rails lead you out to the next street.",
      ["the flat wagon", ["wagon", "flat wagon", "squash"], "Soil from end to end and squash hanging over the sides. In theory you could move the whole garden to California."],
      ["the timber buffers", ["buffers", "timber", "timbers"], "Two balks of fir as thick as you are, with a century of small collisions in them."]),
    room("Tank yard", "Four big steel tanks stand in a concrete tray behind the building, and somebody's cut doors in three of them. The fourth still has something in it. Steps go over the edge of the tray to the next street.",
      ["the steel tanks", ["tanks", "tank", "steel tanks"], "Rap on it and it booms. Rap on the fourth and it doesn't."]),
    room("Tire yard", "It's all tires back here, black hills of them, with ferns growing in the rims and a path kicked through. The path comes out through a cut fence on the next street.",
      ["the tire piles", ["tires", "tire", "piles", "hills"], "Tens of thousands. They hold rain, and mosquitoes, and would swallow a bullet without comment."]),
    room("Salvage yard", "Behind the building somebody has sorted a whole block's worth of house into rows: baths, sinks, radiators, doors, doorknobs in a tub. There's a price on most of it in chalk. A lane leads on to the next street.",
      ["the radiators", ["radiators", "radiator", "iron"], "Cast iron, standing in ranks like very small cattle. Nothing's getting through one of those."],
      ["the baths", ["baths", "bath", "sinks", "doorknobs", "doors"], "Claw-foot, enamel, avocado. 2 EGGS says the avocado one. It has said so for some time."]),
  ],
};

/** Something small about the ground behind a building: one is added to whichever kind of place it is. */
export const BACK_NOTES: { text: string; scenery?: Scenery }[] = [
  { text: "" },
  { text: "It's a good deal quieter than the street." },
  { text: "A line of washers on a string marks where somebody means to build something.", scenery: sc("the marked line", ["string", "washers", "line"], "Pegs, string, steel washers for weights. It would be about the size of a henhouse.") },
  { text: "Somebody has been digging, and has filled it in again." , scenery: sc("the dug earth", ["earth", "digging", "soil", "dug earth"], "A patch as long as your arm, tamped flat with the back of a shovel. Small, for a grave. Large, for a tin.") },
  { text: "A rat looks at you, finishes what it's eating, and goes." },
  { text: "Boot prints go through, one way only." },
  { text: "There's a chair tipped against the wall, just out of sight of the street.", scenery: sc("the tipped chair", ["chair", "seat"], "Two legs, one wall, a good view of anybody coming. The arms are worn pale.") },
  { text: "Nettles have come up everywhere the ground was ever disturbed, which is everywhere." },
  { text: "A tap sticks out of the brick with a sock tied over it.", scenery: sc("the socked tap", ["tap", "sock", "faucet"], "Gray wool. When you try the tap there's a long sigh, and nothing after it.") },
  { text: "Broken bottles have been set in mortar along the top of one wall, and a jacket is still caught there.", scenery: sc("the caught jacket", ["jacket", "bottles", "wall"], "Denim, in ribbons, well out of reach. You hope they got down all right.") },
  { text: "Somebody's initials are in the concrete, with a paw print." , scenery: sc("the initials", ["initials", "paw print", "concrete"], "J.T. + BISCUIT, 1988. Biscuit had enormous feet.") },
  { text: "A pigeon loft leans out from an upstairs window, wire and lath, all its doors open." },
  { text: "Old snares hang from a nail by the way in, six of them, wiped clean.", scenery: sc("the old snares", ["snares", "snare", "nail"], "Guitar wire, mostly, all kinked past using.") },
  { text: "There's a dry patch in one corner about the shape of somebody sitting." },
  { text: "Cans have been lined up on a ledge and shot at, not very well.", scenery: sc("the can targets", ["cans", "targets", "ledge"], "Eight cans, two holes. There are a lot more holes in the wall.") },
  { text: "Hops have gone up a drainpipe and along a wire, and started down the other side." },
  { text: "One window looks out on all this, and its curtain has a hole cut in it at eye height." },
  { text: "The ground's been raked smooth, corner to corner, and you've just walked on it." },
  { text: "Mint has escaped from somewhere, and you smell it with every step." },
  { text: "An arrow is scratched on the wall, and under it, NOT THIS WAY.", scenery: sc("the scratched arrow", ["arrow", "scratches"], "It points back the way you came. NOT THIS WAY. It's hard to know when it was meant.") },
  { text: "A radio aerial goes up one corner, coat hangers and copper pipe, higher than the roof.", scenery: sc("the aerial", ["aerial", "antenna", "radio", "coat hangers"], "Guyed with washing line. The wire at the bottom goes in through a wall and that's all it wants you to know.") },
  { text: "Two ruts show where something heavy was dragged out of here, not long ago." },
  { text: "A tarp covers a heap of something in the corner. It's leaves. Somebody's saving leaves.", scenery: sc("the leaf heap", ["leaves", "heap", "tarp"], "Black and warm in the middle, going to soil. It's worth more than it looks.") },
];

/** What people have made of an inside since, added to USES. */
export const MORE_USES: Use[] = [
  { text: "Somebody has swept, and left the broom.", empty: true },
  { text: "There's a saucer of milk by the wall, fresh.", scenery: sc("the saucer", ["saucer", "milk"], "Full to the brim. Nothing has come for it yet. It might be waiting till you go.") },
  { text: "The back of one door is covered in names, none in the same hand.", scenery: sc("the names", ["names", "door"], "Everyone who's slept here, it looks like, and when. A few have come through more than once. A few have a line through them."), empty: true },
  { text: "There's a dent in the plaster at head height, and nobody has ever cleaned it.", empty: true },
  { text: "Tripwire has been strung across at the ankle, with cans on it, and then cut.", scenery: sc("the tripwire", ["tripwire", "wire", "cans"], "Fishing line and bean cans. Somebody came through here on their belly with a pair of scissors."), empty: true },
  { text: "Somebody has been burning the baseboards, a yard at a time.", empty: true },
  { text: "A paper chain goes round the walls, faded, from some birthday." },
  { text: "There are mouse droppings along every edge, and then, in one corner, none at all.", scenery: sc("the clean corner", ["corner", "droppings"], "Swept clean by something's tail. There's a smell of snake, if you know it."), empty: true },
  { text: "Someone has drawn a floor plan of the building on the wall, with an X.", scenery: sc("the floor plan", ["plan", "floor plan", "drawing", "x"], "It's not a bad plan. The X is about where you're standing. Whatever it was, there's a square hole there now.") },
  { text: "Every clock and dial in the place has been stopped at ten past nine.", empty: true },
  { text: "A shoebox by the way in has one word on it: SORRY.", scenery: sc("the shoebox", ["shoebox", "box"], "Empty, apart from a rubber band. Whoever it was for has been."), empty: true },
  { text: "You can see where pictures hung, for years, by the clean squares.", empty: true },
  { text: "There's a row of shoes just inside, all lefts.", scenery: sc("the left shoes", ["shoes", "lefts", "shoe"], "Eleven, various sizes. You check. All lefts.") },
  { text: "Somebody has hung a horseshoe over the way through, points up so the luck stays in.", scenery: sc("the horseshoe", ["horseshoe", "luck"], "Rusty, from a big slow horse. It's been touched so much one side's gone bright.") },
  { text: "It has been shot up at some time, all at about chest height.", scenery: sc("the bullet holes", ["bullet holes", "holes"], "A neat line of them, left to right, as if somebody were underlining something."), empty: true },
  { text: "There's a smell of paraffin and cats.", empty: true },
];
