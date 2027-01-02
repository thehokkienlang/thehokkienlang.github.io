// The game: 阿媽's flat in Block 503, Jurong West, Singapore, lunch in the hawker centre next door, Block 505, the wet market beside it, a trip to the clinic with 阿媽, Changi and Taoyuan Airports, supper at a Taipei night market and a visit to a Tainan temple.
// The Hokkien comes from lines.json, built by tools/build_pasar.py from dialogue.txt.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const CURRENT = "tli-game-current-file", FILES = "tli-game-files", FILE_COUNT = 4, LEFT_STICK = "tli-game-left-joystick"; // which save file is being played, and the save files
  const WIDTH = 2640, HEIGHT = 1400, VIEW = 760, SPEED = 300, REACH = 95; // VIEW: how much height the screen shows
  const START = { x: 1340, y: 1222 }, DECK = 110, STOP_WAY = 2395, ATM = 810; // by the 505 sign, the way in to the void deck, the walkway to the bus stop, and the cash machine
  // The bus you are riding, if any: `state.bus`
  const busLook = () => PASAR_BUS.LOOKS.singapore; // only Singapore has buses for now: Taipei has the MRT, and Tainan taxis
  const onStreet = () => ["busStop", "clinicStop"].includes(state.scene); // the two places with a road to cross
  const canPress = () => !PASAR_STREET.lights.pressed && !PASAR_STREET.green();
  // Where each person stands, where you stand to talk to them, and what that is measured from.
  // The platform you are on, and the train at it: "away", coming "in", "open", closing its doors or going "out". One that
  // you have just got off is `leaving`, and nobody gets on it.
  const platform = () => PASAR_PLATFORM.PLACES[state.platform] || PASAR_PLATFORM.PLACES.airportMrt, platformDoors = () => PASAR_PLATFORM.DOORS[platform().kind];
  let berth = { phase: "away", left: 1, gap: 0, leaving: false };
  // The carriage you are in: every trip has its own.
  const metroCar = () => PASAR_TRAIN.carriage(state.trip, false), fastCar = () => PASAR_TRAIN.carriage(state.trip, true);
  // On the high-speed rail, `trip.car` counts from the carriage with your seat, and `trip.dispute` says how the quarrel over
  // the seat stands: "fetch" the conductor, the conductor is "here", "settled" or "fined".
  const inCar = car => (state.trip?.car || 0) === car, disputing = () => ["fetch", "here"].includes(state.trip?.dispute);
  const carEnd = way => { const { ends, way: ahead } = fastCar(); return way * ahead > 0 ? ends[1] : ends[0]; };
  // You have a suitcase with you on the way from the airport if you said so at the check-in counter at Changi.
  const riding = name => state.trip?.name === name, heavyCase = () => riding("mrtTaipei") && state.luggage;
  // Where 阿媽 is when she isn't walking with you: at her table in the hawker centre while you buy lunch and after it, or at
  // home. She stays at her table until the next quest, so that you don't have to take the lift to find her.
  const TABLE = { x: 1000, y: 940 }, AMA_AT = {
    market: { x: TABLE.x, y: TABLE.y - 34, spot: [TABLE.x, 1004], near: [TABLE.x, 1004], tag: [900, 968, TABLE.x] },
    flat: { x: 1900, y: 690, spot: [1816, 694], near: [1900, 700] },
  };
  const amaAt = () => state.stage === "shopping" || state.atTable ? "market" : "flat", dining = () => amaAt() === "market";
  // The lift: the floor it is at, the one it is going `to` and how far it has got, and how wide its doors are.
  const TOP = PASAR_BLOCK.FLOOR;
  let lift = { at: 1, to: null, gone: 0, gap: 1, stuck: false, fright: 0 };
  const PEOPLE = {
    // While you buy lunch, 阿媽 keeps a table in the hawker centre, and you eat there together.
    ama: { get scene() { return amaAt(); }, get x() { return AMA_AT[amaAt()].x; }, get y() { return AMA_AT[amaAt()].y; }, get spot() { return AMA_AT[amaAt()].spot; }, get near() { return AMA_AT[amaAt()].near; }, get tag() { return AMA_AT[amaAt()].tag; }, name: "阿媽 · Grandma", called: "Ā-mà", aboard: () => !together() },
    tv: { scene: "flat", x: 1280, y: 562, spot: [1280, 630], name: "TV", get action() { return { on: "Turn off the TV", spoiled: "The TV is spoiled. Turn it off" }[state.tv] || "Watch TV"; } },
    tvGong: { scene: "gong", x: 1612, y: 566, spot: [1612, 640], name: "TV", get action() { return PEOPLE.tv.action; } },
    toBlock: { scene: "flat", x: 600, y: 540, spot: [600, 562], portal: true, name: "Front door", action: "Go out to the corridor" },
    toBed: { scene: "flat", x: 1040, y: 540, spot: [1040, 562], portal: true, name: "Bedroom door", action: "Go into the bedroom" },
    fromBed: { scene: "bedroom", x: 1000, y: 540, spot: [1000, 562], portal: true, name: "Bedroom door", action: "Go back to the living room" },
    // Outside her flat, and the lift. Its doors only let you out when it has stopped at a floor.
    toFlat: { scene: "corridor", x: PASAR_BLOCK.HOME, y: 540, spot: [PASAR_BLOCK.HOME, 562], portal: true, name: "Ā-mà's door", action: "Go into Ā-mà's flat" },
    liftDown: { scene: "corridor", x: PASAR_BLOCK.LIFT_DOOR, y: 540, spot: [PASAR_BLOCK.LIFT_DOOR, 562], portal: true, name: "Lift", action: "Go into the lift" },
    neighA: { scene: "corridor", x: 940, y: 640, spot: [940, 704], name: "Neighbour" },
    neighB: { scene: "corridor", x: 1310, y: 640, spot: [1310, 704], name: "Neighbour" },
    neighC: { scene: "corridor", x: 1960, y: 640, spot: [1960, 704], name: "Neighbour" },
    liftOut: { scene: "lift", x: PASAR_BLOCK.DOOR, y: 540, spot: [PASAR_BLOCK.DOOR, 562], portal: true, name: "Lift doors", get action() { return lift.at === 1 ? "Go out to the void deck" : "Go out to the corridor"; }, aboard: () => !lift.to && lift.gap >= 1 },
    buttons: { scene: "lift", x: PASAR_BLOCK.PANEL, y: 540, spot: [PASAR_BLOCK.PANEL, 604], name: "Lift buttons", get action() { return lift.at === 1 ? `Press ${TOP}: Ā-mà's floor` : "Press 1: void deck"; }, aboard: () => !lift.to },
    fear: { scene: "lift", get x() { return grandma.x; }, get y() { return grandma.y; }, get spot() { return [grandma.x + 84, grandma.y + 4]; }, get near() { return [grandma.x, grandma.y]; }, name: "阿媽 · Grandma", called: "Ā-mà", action: "Comfort Ā-mà", aboard: () => lift.stuck },
    liftUp: { scene: "deck", x: PASAR_BLOCK.DECK_LIFT, y: 540, spot: [PASAR_BLOCK.DECK_LIFT, 562], portal: true, name: "Lift", action: "Go into the lift" },
    fromDeck: { scene: "deck", x: PASAR_BLOCK.DECK_OUT, y: 540, spot: [PASAR_BLOCK.DECK_OUT, 562], portal: true, name: "Way out", action: "Go to the hawker centre" },
    toDeck: { scene: "market", x: DECK, y: 540, spot: [DECK, 562], portal: true, name: "Void deck", action: "Go to the void deck" },
    boss: { scene: "market", x: 1803, y: 504, spot: [1803, 590], name: "Hawker" },
    noodleman: { scene: "market", x: 2029, y: 504, spot: [2029, 590], name: "Noodle seller" },
    auntie: { scene: "market", x: 899, y: 504, spot: [899, 590], name: "Drinks seller" },
    // The cat wanders, so where it is and where you stand to pet it are worked out each time.
    cat: { get scene() { return CATS[state.scene] && state.scene; }, get x() { return cat.x; }, get y() { return cat.y; }, get spot() { return [-50, 50].sort((a, b) => Math.abs(cat.x + a - x) - Math.abs(cat.x + b - x)).map(dx => [cat.x + dx, cat.y + 4]).find(spot => !blocked(...spot, 4)) || [cat.x, cat.y]; }, get near() { return [cat.x, cat.y]; }, name: "Cat", action: "🐾 Pet the cat to save" },
    // Buses and trains: the only way from one location to another.
    busMarket: { scene: "busStop", x: PASAR_STREET.STAND, y: 706, spot: [PASAR_STREET.STAND + 96, 604], name: "司機 · Bus driver", called: "the bus driver", get action() { return `Get on bus ${PASAR_STREET.NUMBERS[PASAR_STREET.bus.to]}`; }, when: () => PASAR_STREET.bus.phase === "wait" },
    // The route guide on the pole at each stop. You read it from the side away from the bus, so that the driver is never in the way.
    routesOut: { scene: "busStop", x: 690, y: 590, spot: [762, 630], name: "Bus routes", action: "Read the bus routes" },
    routesHome: { scene: "clinicStop", x: 1990, y: 1190, spot: [1990, 1232], name: "Bus routes", action: "Read the bus routes" },
    routesChangi: { scene: "changiStop", x: 1502, y: 1204, spot: [1582, 1180], name: "Bus routes", action: "Read the bus routes" },
    taxiTemple: { scene: "temple", x: 1700, y: 1290, spot: [1700, 1180], name: "運將 · Taxi driver", called: "the taxi driver", action: "Take a taxi" },
    busChangi: { scene: "changiStop", x: 1372, y: 1290, spot: [1468, 1180], name: "司機 · Bus driver", called: "the bus driver", action: "Get on the bus" },
    busClinic: { scene: "clinicStop", x: PASAR_STREET.HOME, y: 1000, spot: [PASAR_STREET.HOME - 80, 1092], name: "司機 · Bus driver", called: "the bus driver", action: "Get on the bus" },
    clinicIn: { scene: "clinicStop", x: PASAR_STREET.ENTRY, y: 500, spot: [PASAR_STREET.ENTRY, 522], portal: true, name: "Clinic doors", action: "Go into the clinic" },
    clinicOut: { scene: "clinic", x: 900, y: 1200, spot: [900, 1222], near: [900, 1222], portal: true, front: true, name: "Clinic doors", action: "Go out to the bus stops" },
    clinic: { scene: "clinic", x: 440, y: 504, spot: [440, 590], name: "Receptionist" },
    doctor: { scene: "clinic", x: 960, y: 504, spot: [960, 590], name: "Doctor" },
    nurse: { scene: "clinic", x: 1400, y: 504, spot: [1400, 590], name: "Nurse" },
    pharmacist: { scene: "clinic", as: "boss", x: 1860, y: 504, spot: [1860, 590], name: "Pharmacist" },
    seat: { scene: "clinic", x: 1400, y: 930, spot: [1400, 972], name: "Waiting area", action: "Sit down and wait", when: () => state.clinic?.stage === "wait" },
    checkin: { scene: "changi", x: 780, y: 504, spot: [780, 590], name: "Check-in clerk" },
    gateLeft: { scene: "changiGates", x: 620, y: 540, spot: [620, 562], portal: true, name: "Gate A", action: "Go to Gate A" },
    gateRight: { scene: "changiGates", x: 2060, y: 540, spot: [2060, 562], portal: true, name: "Gate B", action: "Go to Gate B" },
    changiUp: { scene: "changiStop", x: 900, y: 540, spot: [900, 562], portal: true, name: "Lift", action: "Go up to the departure hall" },
    changiDown: { scene: "changi", x: 270, y: 540, spot: [270, 562], portal: true, name: "Lift", action: "Go down to the bus stop" },
    changiIn: { scene: "changi", x: 2330, y: 540, spot: [2330, 562], portal: true, name: "Departure gates", action: "Go through to the gates" },
    changiOut: { scene: "changiGates", x: 1320, y: 540, spot: [1320, 562], portal: true, name: "Way out", action: "Go out to the hall" },
    toShuanglian: { scene: "night", x: 255, y: 540, spot: [255, 562], portal: true, name: "Street corner", action: "Walk to Shuanglian Station" },
    toMrt: { scene: "shuanglian", x: 540, y: 540, spot: [540, 562], portal: true, name: "Escalator", action: "Go down to the MRT" },
    gateStaff: { scene: "shuanglian", x: 1550, y: 504, spot: [1550, 590], name: "Station staff" },
    exitOne: { scene: "shuanglian", x: 1960, y: 540, spot: [1960, 562], portal: true, name: "Exit 1", action: "Go out of Exit 1" },
    exitTwo: { scene: "shuanglian", x: 2400, y: 540, spot: [2400, 562], portal: true, name: "Exit 2", action: "Go out of Exit 2" },
    departures: { scene: "airportDepart", as: "checkin", x: 1380, y: 504, spot: [1380, 590], name: "Check-in clerk" },
    toTpeGate: { scene: "airportDepart", x: 2470, y: 540, spot: [2470, 562], portal: true, name: "Departure gate", action: "Go through to the gate" },
    fromTpeGate: { scene: "airportGate", x: 270, y: 540, spot: [270, 562], portal: true, name: "Departure hall", action: "Go back to the departure hall" },
    tpeGate: { scene: "airportGate", x: 2075, y: 540, spot: [2075, 562], portal: true, name: "Gate", action: "Board the plane to Singapore" },
    snacks: { scene: "airportGate", x: 788, y: 540, spot: [788, 590], name: "Snack machine", action: "Look at the snacks" },
    // The covered walkway from the market to the bus stops, and the buttons at the crossing
    trayRack: { scene: "market", x: 1150, y: 850, spot: [1150, 902], name: "Tray Return", action: "Return your tray", when: () => state.tray },
    atm: { scene: "market", x: ATM, y: 1140, spot: [ATM, 1186], name: "Cash machine", action: "Take out money" },
    // In Taiwan, the post office has cash machines in the stations and the airport.
    atmAirport: { scene: "airport", x: 1460, y: 1150, spot: [1460, 1196], name: "Post office cash machine", action: "Take out money" },
    atmTaipei: { scene: "taipeiStation", x: 2290, y: 1130, spot: [2290, 1176], name: "Post office cash machine", action: "Take out money" },
    atmShuang: { scene: "shuanglian", x: 2290, y: 1010, spot: [2290, 1056], name: "Post office cash machine", action: "Take out money" },
    atmTainan: { scene: "tainanStation", x: 2140, y: 1040, spot: [2140, 1086], name: "Post office cash machine", action: "Take out money" },
    clinicAtm: { scene: "clinic", x: 2126, y: 560, spot: [2126, 606], name: "Cash machine", action: "Take out money" },
    toStop: { scene: "market", x: STOP_WAY, y: 540, spot: [STOP_WAY, 562], portal: true, name: "Covered walkway", action: "Go to the bus stop" },
    toHawker: { scene: "busStop", x: PASAR_STREET.WALK, y: 1200, spot: [PASAR_STREET.WALK, 1222], portal: true, near: [PASAR_STREET.WALK, 1222], front: true, name: "Covered walkway", action: "Go to the hawker centre" },
    crossNorth: { get scene() { return onStreet() ? state.scene : "busStop"; }, x: PASAR_STREET.POLE, y: PASAR_STREET.TOP - 40, spot: [PASAR_STREET.POLE - 60, PASAR_STREET.TOP - 32], name: "Crossing", action: "Press the button", when: canPress },
    crossSouth: { get scene() { return onStreet() ? state.scene : "busStop"; }, x: PASAR_STREET.POLE, y: PASAR_STREET.FOOT + 50, spot: [PASAR_STREET.POLE - 60, PASAR_STREET.FOOT + 42], name: "Crossing", action: "Press the button", when: canPress },
    busDoor: { scene: "onBus", x: PASAR_BUS.DOOR, y: 540, spot: [PASAR_BUS.DOOR, 572], name: "Doors", get action() { return RIDES[state.bus.name].off; }, aboard: () => state.bus?.phase === "arrived" && !state.bus.deck },
    busBell: { scene: "onBus", get x() { return state.bus?.deck ? 1530 : PASAR_BUS.bellAt(busLook().way); }, y: 668, get spot() { return [PEOPLE.busBell.x, 720]; }, name: "Bell", action: "Press the bell", aboard: () => state.bus?.phase === "run" && !state.bus.rung },
    // Strangers who explain how things work, so that the screen doesn't have to
    waiting: { scene: "busStop", x: 1900, y: 1110, spot: [1840, 1130], name: "Passenger" },
    fellow: { scene: "onBus", get x() { return PASAR_BUS.fellow(busLook().way); }, y: 626, get spot() { return [PASAR_BUS.fellow(busLook().way), 690]; }, tag: [664, 851], name: "Passenger", aboard: () => !state.bus?.deck },
    busUp: { scene: "onBus", get x() { return PASAR_BUS.stairs(); }, y: 762, get spot() { return [PASAR_BUS.stairs(), 768]; }, portal: true, plain: true, front: true, name: "Stairs", action: "Go upstairs", aboard: () => !state.bus?.deck },
    busDown: { scene: "onBus", get x() { return PASAR_BUS.stairs(); }, y: 762, get spot() { return [PASAR_BUS.stairs(), 768]; }, portal: true, plain: true, front: true, name: "Stairs", action: "Go downstairs", aboard: () => Boolean(state.bus?.deck) },
    toMart: { scene: "deck", x: PASAR_BLOCK.DECK_MART, y: 540, spot: [PASAR_BLOCK.DECK_MART, 562], portal: true, name: "Supermarket", action: "Go into the supermarket" },
    fromMart: { scene: "mart", x: PASAR_MART.DOOR, y: 540, spot: [PASAR_MART.DOOR, 562], portal: true, name: "Way out", action: "Go out to the void deck" },
    cashier: { scene: "mart", as: "boss", x: 940, y: 780, spot: [940, 890], near: [940, 890], tag: [838, 834], name: "Cashier" },
    martStaff: { scene: "mart", as: "boss", get x() { return stopped ? PASAR_MART.DOOR : 806; }, get y() { return stopped ? 604 : 660; }, get spot() { return stopped ? [PASAR_MART.DOOR, 690] : [806, 730]; }, name: "Shop staff" },
    selfPay: { scene: "mart", as: "boss", get x() { return PASAR_MART.kiosk(x); }, y: 1030, get spot() { return [PASAR_MART.kiosk(x), 1062]; }, name: "Self-checkout", action: "Use the self-checkout" },
    martFish: { scene: "mart", as: "boss", x: 1340, y: 504, spot: [1340, 590], name: "Fish counter staff" },
    martFridge: { scene: "mart", x: 1665, y: 540, spot: [1665, 590], name: "Chilled shelves", action: "Take something" },
    martGreens: { scene: "mart", x: 1010, y: 540, spot: [1010, 590], name: "Vegetables", action: "Take vegetables" },
    martNoodles: { scene: "mart", x: 1370, y: 836, spot: [1370, 876], name: "Noodles", action: "Look at the noodles" },
    martBiscuits: { scene: "mart", x: 1800, y: 836, spot: [1800, 876], name: "Biscuits", action: "Look at the biscuits" },
    martDrinks: { scene: "mart", x: 1370, y: 1044, spot: [1370, 1062], name: "Drinks", action: "Look at the drinks" },
    martRice: { scene: "mart", x: 1800, y: 1040, spot: [1800, 1060], name: "Rice", action: "Look at the rice" },
    martEggs: { scene: "mart", x: 2084, y: 840, spot: [2084, 880], name: "Eggs", action: "Look at the eggs" },
    toWet: { scene: "market", x: 1351, y: 540, spot: [1351, 562], portal: true, name: "Doorway", action: "Go to the wet market" },
    toFood: { scene: "wet", x: 1351, y: 540, spot: [1351, 562], portal: true, name: "Doorway", action: "Go to the hawker centre" },
    fishmonger: { scene: "wet", as: "boss", x: 740, y: 504, spot: [740, 590], name: "Fishmonger" },
    butcher: { scene: "wet", as: "boss", x: 1080, y: 504, spot: [1080, 590], name: "Butcher" },
    grocer: { scene: "wet", as: "boss", x: 1623, y: 504, spot: [1623, 590], name: "Vegetable seller" },
    tofu: { scene: "wet", as: "boss", x: 1963, y: 504, spot: [1963, 590], name: "Tofu seller" },
    fruiter: { scene: "market", as: "boss", x: 2212, y: 806, spot: [2212, 868], tag: [812, 824, 2212], name: "Fruit seller" },
    toBags: { scene: "airportEntry", x: 1420, y: 540, spot: [1420, 562], portal: true, name: "Escalator", action: "Go down to the luggage" },
    toArrivals: { scene: "airportBags", x: 2330, y: 540, spot: [2330, 562], portal: true, name: "Way out", action: "Go out to the arrivals hall" },
    toDepartures: { scene: "airport", x: 2440, y: 540, spot: [2440, 562], portal: true, name: "Departure hall", action: "Go to the departure hall" },
    fromDepartures: { scene: "airportDepart", x: 270, y: 540, spot: [270, 562], portal: true, name: "Arrivals hall", action: "Go to the arrivals hall" },
    officer: { scene: "airportEntry", x: 520, y: 772, spot: [520, 850], near: [520, 850], tag: [753, 802], name: "Passport officer" },
    info: { scene: "airport", x: 1460, y: 782, spot: [1460, 850], tag: [816, 816], name: "Information clerk" },
    mrt: { scene: "airport", x: 1080, y: 504, spot: [1080, 590], name: "MRT ticket clerk" },
    machineAirport: { scene: "airport", x: 1310, y: 504, spot: [1310, 590], name: "Ticket machine", action: "Use the ticket machine" },
    down: { scene: "airport", x: 1408, y: 540, spot: [1408, 562], portal: true, name: "Escalator", action: "Go down to the MRT" },
    // Taipei Station and Tainan Station share one plan.
    guideTaipei: { scene: "taipeiStation", as: "info", x: 1230, y: 782, spot: [1230, 850], tag: [816, 816], name: "Station helper" },
    hsrTaipei: { scene: "taipeiStation", as: "hsr", x: 1780, y: 504, spot: [1780, 590], name: "HSR ticket clerk" },
    // Each line has its own way in at Taipei Station.
    toAirportMrt: { scene: "taipeiStation", x: 880, y: 540, spot: [880, 562], portal: true, name: "Escalator", action: "Go down to the Airport MRT" },
    toRedLine: { scene: "taipeiStation", x: 2150, y: 540, spot: [2150, 562], portal: true, name: "Escalator", action: "Go down to the Red Line" },
    platTaipei: { scene: "taipeiStation", x: 1010, y: 540, spot: [1010, 562], portal: true, name: "Escalator", action: "Go down to the HSR" },
    machineTaipei: { scene: "taipeiStation", x: 1475, y: 504, spot: [1475, 590], name: "Ticket machine", action: "Use the ticket machine" },
    lost: { scene: "taipeiStation", x: 1560, y: 760, spot: [1480, 764], name: "Lost passenger" },
    guideTainan: { scene: "tainanStation", as: "info", x: 1230, y: 782, spot: [1230, 850], tag: [816, 816], name: "Station helper" },
    hsrTainan: { scene: "tainanStation", as: "hsr", x: 1780, y: 504, spot: [1780, 590], name: "HSR ticket clerk" },
    machineTainan: { scene: "tainanStation", x: 1315, y: 504, spot: [1315, 590], name: "Ticket machine", action: "Use the ticket machine" },
    platTainan: { scene: "tainanStation", x: 2080, y: 540, spot: [2080, 562], portal: true, name: "Escalator", action: "Go up to the HSR" },
    taxiStation: { scene: "tainanStation", x: 760, y: 1290, spot: [760, 1180], name: "運將 · Taxi driver", called: "the taxi driver", action: "Take a taxi" },
    porter: { scene: "tainanStation", get x() { return state.helped.porter ? 1210 : 1560; }, get y() { return state.helped.porter ? 1190 : 800; }, get spot() { return state.helped.porter ? [1290, 1194] : [1480, 804]; }, name: "Old man" },
    taxiQueue: { scene: "tainanStation", x: 1130, y: 1176, spot: [1130, 1176], name: "Taxi stand", action: "Put the luggage here", when: () => state.helped.carrying },
    // On the platforms. Walking through a train's open doors is all it takes to get on.
    platUp: { scene: "platform", x: 300, y: 540, spot: [300, 562], portal: true, name: "Escalator", get action() { return `Go ${platform().up ? "up" : "down"} to the station`; } },
    ...Object.fromEntries([0, 1, 2].map(i => [`train${i}`, { scene: "platform", aboard: () => i in platformDoors() && berth.phase === "open" && !berth.leaving && berth.gap > .9, get x() { return platformDoors()[i]; }, y: 540, get spot() { return [platformDoors()[i], 562]; }, portal: true, plain: true, name: "Train", action: "Get on the train" }])),
    // On board the trains. A seat's passenger gives way to the player if that is the player's own seat.
    mrtDoor: { scene: "onMrt", get x() { return metroCar().door; }, y: 540, get spot() { return [metroCar().door, 572]; }, name: "Doors", get action() { return doorAction(); } },
    rider: { scene: "onMrt", aboard: () => riding("redShuanglian"), get x() { return metroCar().rider.x; }, y: 700, get spot() { return metroCar().rider.spot; }, name: "Passenger" },
    elder: { scene: "onMrt", aboard: () => riding("mrtAirport"), get x() { return metroCar().elder[state.trip?.seated ? "seat" : "stand"]; }, get y() { return state.trip?.seated ? 584 : 720; }, get spot() { return state.trip?.seated ? [metroCar().elder.seat, 640] : metroCar().elder.spot; }, name: "Old lady" },
    rack: { scene: "onMrt", get x() { return metroCar().rack; }, y: 584, get spot() { return [metroCar().rack - 74, 650]; }, name: "Luggage rack", action: "Lift your suitcase", aboard: () => heavyCase() && !state.trip.stowed },
    hsrDoor: { scene: "onHsr", get x() { return fastCar().door; }, y: 540, get spot() { return [fastCar().door, 572]; }, name: "Doors", get action() { return doorAction(); } },
    crew: { scene: "onHsr", aboard: () => riding("hsrTainan") && inCar(0), get x() { return fastCar().crew.x; }, y: 720, get spot() { return fastCar().crew.spot; }, name: "Attendant" },
    ...Object.fromEntries([5, 8, 10].map(number => [`seat${number}`, { scene: "onHsr", as: "seat", aboard: () => riding("hsrTainan") ? inCar(0) : state.trip?.seat === number, get x() { return fastCar().seats[number]; }, y: 592, get spot() { return [fastCar().seats[number], 650]; }, name: "Passenger", get action() { return state.trip?.mine && state.trip.seat === number ? "Sit down" : undefined; } }])),
    mate: { scene: "onHsr", aboard: () => riding("hsrTaipei"), get x() { return fastCar().seats[7]; }, y: 592, get spot() { return [fastCar().seats[7], 650]; }, name: "Passenger" },
    // The quarrel over the seat: the conductor is three carriages along, and suitcases are in the way.
    chief: { scene: "onHsr", as: "street", aboard: () => inCar(3) || inCar(0) && state.trip?.dispute === "here", get x() { const { ends, way, seats } = fastCar(); return inCar(3) ? (way > 0 ? ends[1] : ends[0]) - way * 190 : seats[state.trip.seat] + 92; }, y: 700, get spot() { return [PEOPLE.chief.x - (inCar(3) ? fastCar().way * 84 : -84), 704]; }, name: "Conductor" },
    folk: { scene: "onHsr", aboard: () => inCar(1) || inCar(2), get x() { return fastCar().block; }, get y() { return state.trip.past?.[state.trip.car] ? 640 : 728; }, get spot() { return [fastCar().block - fastCar().way * 100, 732]; }, name: "Passenger" },
    next: { scene: "onHsr", aboard: () => state.trip?.dispute === "fetch" && !inCar(3), get x() { return carEnd(1); }, y: 772, get spot() { return [carEnd(1) - fastCar().way * 70, 772]; }, name: "Next carriage", action: "Go to the next carriage" },
    back: { scene: "onHsr", aboard: () => state.trip?.car > 0, get x() { return carEnd(-1); }, y: 772, get spot() { return [carEnd(-1) + fastCar().way * 70, 772]; }, name: "Last carriage", action: "Go back a carriage" },
    cart: { scene: "onHsr", aboard: () => riding("hsrTaipei"), as: "street", get x() { return fastCar().cart.x; }, y: 764, get spot() { return fastCar().cart.spot; }, get near() { return fastCar().cart.spot; }, name: "Trolley seller" },
    // On the plane. The flight attendant waits by the door, and brings the drinks to your seat.
    cabin: { scene: "onPlane", get x() { return state.flight?.phase === "cruise" ? PASAR_PLANE.seatAt(PASAR_PLANE.MINE) + 84 : 2070; }, get y() { return state.flight?.phase === "cruise" ? 722 : 700; }, get spot() { return [PEOPLE.cabin.x - 84, 704]; }, name: "Flight attendant" },
    flyer: { scene: "onPlane", x: PASAR_PLANE.seatAt(7), y: 592, spot: [PASAR_PLANE.seatAt(7), 650], name: "Passenger" },
    planeDoor: { scene: "onPlane", x: PASAR_PLANE.DOOR, y: 540, spot: [PASAR_PLANE.DOOR, 572], name: "Door", get action() { return state.flight?.phase === "arrived" ? "Get off" : "Wait here"; } },
    // `as` is whose voice says the lines every stall shares.
    dou: { scene: "night", as: "street", x: 700, y: 504, spot: [700, 590], name: "Stallholder" },
    oyster: { scene: "night", as: "street", x: 1110, y: 504, spot: [1110, 590], name: "Stallholder" },
    chicken: { scene: "night", as: "street", x: 1520, y: 504, spot: [1520, 590], name: "Stallholder" },
    taro: { scene: "night", as: "street", x: 1930, y: 504, spot: [1930, 590], name: "Stallholder" },
    diner: { scene: "night", x: 1336, y: 806, spot: [1430, 890], near: [1420, 890], tag: [838, 872], name: "Diner", action: "Ask for the seat" },
    // 阿公's home in Wanhua, a short walk from Exit 2 of Longshan Temple Station, two stops away on the Blue Line
    toBlueLine: { scene: "taipeiStation", x: 480, y: 540, spot: [480, 562], portal: true, name: "Escalator", action: "Go down to the Blue Line" },
    // Ximen, on the way: an escalator for each direction, and the square outside Exit 6
    toXimenSouth: { scene: "ximen", x: 520, y: 540, spot: [520, 562], portal: true, name: "Escalator", action: "Go down to the trains to Longshan Temple" },
    toXimenNorth: { scene: "ximen", x: 660, y: 540, spot: [660, 562], portal: true, name: "Escalator", action: "Go down to the trains to Taipei Station" },
    toXimending: { scene: "ximen", x: 2240, y: 540, spot: [2240, 562], portal: true, name: "Exit 6", action: "Go out of Exit 6" },
    fromXimending: { scene: "ximending", x: 620, y: 588, spot: [620, 610], portal: true, name: "Exit 6", action: "Go down into Ximen Station" },
    toBlue: { scene: "longshan", x: 540, y: 540, spot: [540, 562], portal: true, name: "Escalator", action: "Go down to the MRT" },
    toGong: { scene: "longshan", x: 2240, y: 540, spot: [2240, 562], portal: true, name: "Exit 2", action: "Walk to Ā-kông's home" },
    fromGong: { scene: "gong", x: 350, y: 540, spot: [350, 562], portal: true, name: "Front door", action: "Walk back to Longshan Temple Station" },
    gong: { scene: "gong", x: 966, y: 628, spot: [966, 690], near: [966, 680], tag: [646, 753], name: "阿公 · Family friend", called: "Ā-kông" },
    mei: { scene: "gong", x: 2340, y: 812, spot: [2212, 800], near: [2230, 800], tag: [892, 890], name: "His granddaughter", called: "his granddaughter" },
    // Shuanglian morning market, by Exit 2, and the opera in the street in Tainan
    toShuangTwo: { scene: "morning", x: 255, y: 540, spot: [255, 562], portal: true, name: "Exit 2", action: "Go down into Shuanglian Station" },
    veg: { scene: "morning", as: "street", x: 730, y: 504, spot: [730, 590], name: "Vegetable seller" },
    kueh: { scene: "morning", as: "street", x: 1130, y: 504, spot: [1130, 590], name: "Radish cake seller" },
    sakya: { scene: "morning", as: "street", x: 1340, y: 826, spot: [1340, 930], near: [1340, 920], tag: [900, 882], name: "Custard apple seller" },
    farmer: { scene: "morning", as: "street", x: 930, y: 888, spot: [930, 936], near: [930, 930], name: "Farmer" },
    pupil: { scene: "morning", x: 2270, y: 650, spot: [2270, 704], near: [2270, 700], name: "Student" },
    fan: { scene: "opera", x: 1240, y: 690, spot: [1284, 738], near: [1262, 732], tag: [700, 694], name: "Old lady" },
    actor: { scene: "opera", x: 1900, y: 690, spot: [1900, 744], near: [1900, 740], name: "Actor" },
    taxiOpera: { scene: "opera", as: "taxiTemple", x: 620, y: 1290, spot: [620, 1180], name: "運將 · Taxi driver", called: "the taxi driver", action: "Take a taxi" },
    uncle: { scene: "temple", x: 1560, y: 1010, spot: [1560, 1060], near: [1560, 1050], name: "Temple volunteer" },
    granny: { scene: "temple", x: 1690, y: 640, spot: [1690, 700], near: [1690, 700], name: "Worshipper" },
    helper: { scene: "temple", x: 1150, y: 740, spot: [1150, 790], near: [1150, 790], name: "Festival helper" },
    keeper: { scene: "temple", x: 2014, y: 650, spot: [2014, 716], near: [2014, 716], name: "Temple keeper" },
    // The stone lions. They say nothing: a narrator tells you what you see.
    lionF: { scene: "temple", x: 940, y: 966, spot: [968, 1012], near: [940, 1012], name: "Stone lion", action: "Look at the lion" },
    lionM: { scene: "temple", x: 1700, y: 966, spot: [1690, 1012], near: [1700, 1012], name: "Stone lion", action: "Look at the lion" },
    // Places rather than people. `when` says whether there is anything to do there now.
    leftDoor: { scene: "temple", x: 760, y: 900, spot: [760, 950], name: "Left-hand door", action: "Go in here", when: () => !inTemple },
    midDoor: { scene: "temple", x: 1320, y: 900, spot: [1320, 950], name: "Middle door", action: "Go in here", when: () => !inTemple },
    exit: { scene: "temple", x: 760, y: 860, spot: [760, 830], name: "Left-hand door", action: "Go out here", when: () => inTemple },
    outRight: { scene: "temple", x: 1880, y: 860, spot: [1880, 830], name: "Right-hand door", action: "Go out here", when: () => inTemple && !state.temple.carrying },
    table: { scene: "temple", x: 800, y: 690, spot: [800, 730], name: "Table", action: "Put it here", when: () => state.temple.carrying },
    altar: { scene: "temple", x: 1320, y: 600, spot: [1320, 640], name: "Mazu's altar", get action() { return state.temple.carrying ? "Put it here" : "Worship"; }, when: () => state.temple.carrying || !state.temple.prayed },
    doorway: { scene: "temple", x: 1880, y: 860, spot: [1880, 830], name: "Doorway", action: "Put it here", when: () => state.temple.carrying },
  };
  const here = () => Object.keys(PEOPLE).filter(who => PEOPLE[who].scene === state.scene && (!PEOPLE[who].aboard || PEOPLE[who].aboard()));
  // The mark above someone: "new" (a light bulb) for a quest to start, "busy" (three dots) for a step of one in progress, and
  // "end" (an exclamation mark) where one can be completed.
  // Where the player has to listen for the place or the right stall, nothing is given away.
  // The things in 阿媽's flat, each with a short story: where you stand, the box that can be clicked, its name and the story.
  // Nothing you can sit on is here, because it should just let you sit down.
  // The button only offers one when you stand right at it, and a seat or a person nearby comes first.
  const THINGS = {
    homeAltar: ["flat", [872, 612], [792, 212, 160, 350], "The altar", "Ā-mà lights three joss sticks here every morning and every evening. She always asks for the same thing: that everyone stays healthy. If you ask her about her own health, she says it's nothing."],
    shoes: ["flat", [752, 612], [714, 488, 78, 76], "The shoe rack", "There are more slippers here than people. She keeps a pair for every grandchild, in case someone drops by. The dark blue pair was Ā-kông's. Nobody has ever moved it."],
    phone: ["flat", [1145, 630], [1122, 436, 58, 46], "The telephone", "Everyone keeps telling her to use a mobile phone. She has one. It's in a drawer, still in its box, so that it won't get spoiled."],
    photos: ["flat", [1182, 616], [1146, 180, 230, 66], "The family photos", "The big one was taken the day they got the keys to this flat. There was no furniture yet, so everyone sat on the floor and ate packets of noodles."],
    clock: ["flat", [1402, 626], [1384, 200, 44, 44], "The clock", "Ā-kông set it five minutes fast, so that nobody would miss the bus. It's still five minutes fast. She has never let anyone correct it."],
    homeWindow: ["flat", [1550, 610], [1466, 210, 166, 206], "The window", "From here she can see who's home, just by looking at whose laundry is out. She'll tell you it isn't being nosy. It's looking after the neighbours."],
    fridge: ["flat", [1744, 624], [1698, 306, 92, 262], "The fridge", "The magnets are from everybody else's holidays. The freezer is full of ice cream tubs, and not one of them has ice cream in it."],
    wok: ["flat", [2018, 624], [1966, 420, 116, 46], "The wok", "It's older than your parents. She won't let anyone wash it with soap. She says that's where the taste is."],
    riceCooker: ["flat", [2119, 624], [2092, 410, 54, 54], "The rice cooker", "She always cooks one cup more than she needs, in case someone comes. Someone usually does."],
    homeTable: ["flat", [0, 818], [0, 800, 170, 90], "The dining table", "Ā-kông always sat facing the window. When she sets the table, she still puts down his bowl first, and then laughs at herself."],
    // 阿公's home in Taipei
    gongPhone: ["gong", [590, 612], [548, 430, 84, 128], "The telephone", "It always rings twice before he answers, because he counts. Then he says he was busy."],
    gongAltar: ["gong", [730, 620], [632, 200, 196, 364], "The altar", "He lights the incense at six every morning. Then he reads out the weather forecast, in case the gods have plans."],
    gongCabinet: ["gong", [880, 624], [828, 212, 104, 352], "The glass cabinet", "The wine is for his granddaughter's wedding. She is sixteen. He dusts the bottles every Sunday, to be ready."],
    gongPhoto: ["gong", [1180, 690], [1020, 166, 120, 88], "The old photograph", "Two young men on a ship. One is him. The other went on to Singapore, and married Ā-mà. They wrote to each other every month for forty years."],
    gongFan: ["gong", [1872, 616], [1830, 398, 84, 168], "The electric fan", "Every summer he says it has one more summer in it. He has been right since 1983."],
    gongFish: ["gong", [1348, 620], [1284, 356, 128, 208], "The fish tank", "The two goldfish are called Breakfast and Lunch. Nobody will say what happened to Dinner."],
    gongBird: ["gong", [1956, 616], [1894, 198, 72, 84], "The bird", "It learned to whistle from the kettle. Now nobody can tell when the water has boiled."],
    gongCooker: ["gong", [2571, 628], [2538, 394, 66, 72], "The rice cooker", "It was bought to match the fridge. The fridge has been repaired four times. The cooker has never complained once."],
    wardrobe: ["bedroom", [1170, 614], [1090, 208, 160, 356], "The wardrobe", "Ā-kông bought it for her when they got married, with two months' pay. It didn't fit in the lift, so he and two friends carried it up the stairs. His best shirt still hangs on the left."],
    dresser: ["bedroom", [1322, 612], [1262, 314, 120, 248], "The dressing table", "Talcum powder, a comb, and a bottle of medicated oil. According to Ā-mà, the oil is good for headaches, mosquito bites and bad moods."],
    wedding: ["bedroom", [1394, 594], [1642, 204, 94, 116], "The wedding photo", "They had met only twice before this day. She says he was too nervous to smile. He always said the same about her."],
    sewing: ["bedroom", [1010, 852], [940, 650, 140, 150], "The sewing machine", "She sewed school uniforms on this for half the block, to help pay for the flat. The pedal still works. If you stand still for long enough, she'll shorten your trousers."],
  };
  for (const [who, [scene, spot, box, name, story]] of Object.entries(THINGS)) {
    if (who === "homeTable") { spot[0] = PASAR_FLAT.DINE; box[0] = PASAR_FLAT.DINE - 85; }
    PEOPLE[who] = { scene, x: spot[0], y: spot[1], spot, box, name, story, action: `Look at ${name.toLowerCase()}` };
  }
  PEOPLE.wardrobe.action = "Open the wardrobe";
  // Which quest each person has a part in, and the quests that people give out themselves. When all of someone's are done, they
  // can be done again, which is always shown in grey.
  const PART = { fear: "lift", checkin: "fly", officer: "fly", boss: "dinner", auntie: "dinner", noodleman: "dinner", busMarket: "clinic", clinic: "clinic", seat: "clinic", nurse: "clinic", doctor: "clinic", pharmacist: "clinic", busClinic: "clinic", lost: "lost", porter: "porter", gateStaff: "exit",
    rider: "far", elder: "offer", rack: "rack", crew: "seat", next: "seat", folk: "seat", chief: "seat", cart: "lunch", mate: "chat", dou: "supper", oyster: "supper", chicken: "supper", taro: "supper", diner: "supper", uncle: "worship", granny: "worship", helper: "festival", keeper: "key", pupil: "lucky", fan: "opera", gong: "tea", mei: "tea" };
  const GIVES = { ama: ["dinner", "clinic", "groceries"], lost: ["lost"], porter: ["porter"], diner: ["supper"], granny: ["worship"], helper: ["festival"], keeper: ["key"], pupil: ["lucky"], fan: ["opera"], gong: ["tea"] };
  const exhausted = who => Boolean(GIVES[who]) && GIVES[who].every(key => state.done[key]) && Boolean(QUESTS[GIVES[who].at(-1)]().done);
  const repeated = who => Boolean(state.done[who === "ama" ? state.stage !== "done" ? "dinner" : state.clinic ? "groceries" : "clinic" : PART[who] || (sells(who) ? "groceries" : "")]);
  const sells = who => who in GROCERIES && !["fruiter", "cashier"].includes(who); // in the wet market
  function questMark(who) {
    const { stage, food, drink, clinic, supper, temple } = state, step = clinic?.stage, trip = state.trip || {};
    const next = { bus: PASAR_STREET.bus.to === "clinic" && PASAR_STREET.bus.phase === "wait" ? ["busMarket"] : [], counter: ["clinic"], wait: ["seat"], nurse: ["nurse"], doctor: ["doctor"], medicine: ["pharmacist"], leave: ["busClinic"] }[step] || [];
    const supping = Object.keys(supper).length || state.described ? "busy" : "new", fed = supper.dou && supper.chicken && state.described;
    const mark = {
      ama: stage === "start" ? "new" : stage === "shopping" ? food && drink ? "end" : "busy" : step === "tell" || ["cook", "eat"].includes(state.pasar?.stage) ? "end" : (!clinic || !state.pasar) && "new",
      fear: "new", boss: stage === "shopping" && (!food || yoursToBuy()) && "busy", auntie: stage === "shopping" && !drink && "busy", noodleman: stage === "shopping" && yoursToBuy() && "busy",
      checkin: !state.checkedIn && "new", officer: !state.passed && "end", lost: !state.helped.lost && "new", gateStaff: !state.helped.exit && "new", porter: !state.helped.porter && (state.helped.carrying ? "busy" : "new"),
      rider: !trip.asked && "new", elder: !trip.seated && "new", rack: !trip.stowed && "new", cart: !trip.bento && "new", mate: !trip.chatted && "new",
      crew: !trip.knows && "new", next: "busy", folk: trip.dispute === "fetch" && !trip.past?.[trip.car] && "busy", chief: trip.dispute === "here" ? "end" : disputing() && "busy",
      dou: !supper.dou && supping, oyster: !supper.oyster && !supper.chicken && supping, chicken: !supper.chicken && supping, taro: !state.described && supping, diner: fed && !state.ate && "end",
      uncle: !temple.placed.length && !temple.incense && !temple.looked && !temple.carrying && !temple.prayed && "new", granny: !temple.looked && !temple.prayed && (temple.incense ? "busy" : "new"),
      pupil: !state.lucky.asked ? "new" : !state.lucky.done && luckyAll() && "end", fan: !state.opera && "new", gong: !state.tea && "new",
      keeper: !temple.key ? "new" : temple.key === "found" && "end",
      helper: temple.placed.length < TASKS.length && (temple.carrying || temple.placed.length ? "busy" : "new"),
    }[who];
    if (state.ate && ["dou", "oyster", "chicken", "taro"].includes(who)) return "";
    return next.includes(who) ? "busy" : mark || (wanted(who) || who === "martFish" && wanted("fishmonger") || who === "cashier" && toPay() ? "busy" : exhausted(who) ? "new" : "");
  }
  const ready = who => !PEOPLE[who].when || PEOPLE[who].when();
  // Each scene has its own starting point, name (a line and its English) and money.
  const SCENES = {
    flat: { start: PASAR_FLAT.start, line: "place.home", place: "Ā-mà's flat, Block 503", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    bedroom: { start: PASAR_FLAT.bedroom.start, line: "place.bedroom", place: "Ā-mà's bedroom", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    corridor: { start: PASAR_BLOCK.corridor.start, line: "place.corridor", place: "Corridor, Block 503", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    deck: { start: PASAR_BLOCK.deck.start, line: "place.deck", place: "Void deck, Block 503", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    lift: { start: PASAR_BLOCK.lift.start, line: "place.lift", place: "Lift, Block 503", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    market: { start: START, line: "place.hawker", place: "Hawker Centre, Block 505", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    busStop: { start: PASAR_STREET.start, line: "place.busStop", place: "Blk 454 Bus Stop, Jurong West Ave 1", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    clinicStop: { start: { x: PASAR_STREET.off[0], y: PASAR_STREET.off[1] }, line: "place.busStop", place: "Jurong Polyclinic, Jurong East Ave 1", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    onBus: { get start() { return PASAR_BUS.start(busLook().way); }, line: "place.onBus", get place() { return state.bus ? `Bus ${RIDES[state.bus.name].number} to ${RIDES[state.bus.name].stop}` : "On the bus"; }, purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    onPlane: { start: PASAR_PLANE.start, line: "label.onPlane", get place() { return `Flight to ${state.flight?.name === "home" ? "Singapore" : "Taoyuan"}`; }, get purse() { return state.flight?.name === "home" ? "twd" : "money"; }, get sign() { return state.flight?.name === "home" ? "NT$" : "$"; }, notes: [] },
    mart: { start: PASAR_MART.start, line: "place.mart", place: "Supermarket, Block 503", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    wet: { start: { x: 1351, y: 640 }, line: "place.market", place: "Wet Market, Block 505", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    changiStop: { start: PASAR_CHANGI.stop.start, line: "place.busStop", place: "Bus stop, Changi Airport Terminal 1", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    changi: { start: PASAR_CHANGI.start, line: "place.airport", place: "Changi Airport Terminal 1", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    changiGates: { start: PASAR_CHANGI.gates.start, line: "place.airport", place: "Gates, Changi Airport Terminal 1", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    clinic: { start: PASAR_CLINIC.start, line: "sign.clinic", place: "Jurong Polyclinic, Jurong East", purse: "money", sign: "$", notes: [1, 2, 5, 10] },
    airportEntry: { start: PASAR_AIRPORT.entry.start, line: "place.taoyuan", place: "Passport control, Taoyuan Airport Terminal 1", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    airportBags: { start: PASAR_AIRPORT.bags.start, line: "place.taoyuan", place: "Luggage, Taoyuan Airport Terminal 1", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    airport: { start: PASAR_AIRPORT.start, line: "place.taoyuan", place: "Arrivals, Taoyuan Airport Terminal 1", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    airportDepart: { start: PASAR_AIRPORT.departures.start, line: "place.taoyuan", place: "Departures, Taoyuan Airport Terminal 1", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    airportGate: { start: PASAR_AIRPORT.boarding.start, line: "place.taoyuan", place: "Gate, Taoyuan Airport Terminal 1", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    taipeiStation: { start: PASAR_HSR.taipei.start, line: "place.taipeiStation", place: "Taipei Station", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    shuanglian: { start: PASAR_SHUANGLIAN.start, line: "place.shuanglian", place: "Shuanglian Station, Taipei", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    tainanStation: { start: PASAR_HSR.tainan.start, line: "place.tainanStation", place: "Tainan HSR Station", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    platform: { start: PASAR_PLATFORM.start, get line() { return SCENES[platform().station].line; }, get place() { return `${platform().title} platform, ${platform().name[1]}`; }, purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    onMrt: { get start() { return metroCar().start; }, line: "sign.mrt", get place() { return rideName() || "On the MRT"; }, purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    onHsr: { get start() { return fastCar().start; }, line: "sign.hsr", get place() { return rideName() || "On the high-speed rail"; }, purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    ximen: { start: PASAR_XIMEN.station.start, line: "place.ximen", place: "Ximen Station, Taipei", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    ximending: { start: PASAR_XIMEN.street.start, line: "place.ximending", place: "Ximending, Taipei", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    longshan: { start: PASAR_LONGSHAN.start, line: "place.longshan", place: "Longshan Temple Station, Wanhua, Taipei", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    gong: { start: PASAR_GONG.start, line: "place.gong", place: "Ā-kông's home, Wanhua, Taipei", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    morning: { start: PASAR_MORNING.start, line: "place.morning", place: "Shuanglian Morning Market, Taipei", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    opera: { start: PASAR_OPERA.start, line: "place.opera", place: "Hai'an Road, Tainan", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    temple: { start: PASAR_TEMPLE.start, line: "place.temple", place: "Grand Mazu Temple, Tainan", room: PASAR_TEMPLE.room, purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
    night: { start: PASAR_NIGHT.start, line: "place.night", place: "Ningxia Night Market, Taipei", purse: "twd", sign: "NT$", notes: [10, 50, 100, 500, 1000] },
  };
  const called = id => data.lines[id].en; // a name in an English sentence, in Lomari
  const hanri = id => data.lines[id].g.flatMap(group => group.w.map(word => word.b)).join("");
  const CITY = { taipei: "Taipei", tainan: "Tainan" };
  const FOOD = { carrot: "fried carrot cake", kway: "fried kway teow", rice: "fried rice", fishball: "fishball noodles", pork: "minced pork noodles" };
  const dishOf = ({ here }) => here === false ? "🥡" : "🍽️"; // packed, or on a plate
  const FOOD_LINE = { carrot: "me.isCarrot", kway: "me.isKway", rice: "me.isRice" };
  const fresh = () => ({ begun: false, hero: "boy", name: "", scene: "flat", groceries: {}, basket: [], pasar: null, clinic: null, checkedIn: false, luggage: false, twd: 0, passed: false, ticket: null, supper: {}, described: false, temple: { placed: [] }, lucky: { got: [] }, opera: "", tea: "", cakes: 0, helped: {}, done: {}, atTable: false, tray: false, calmed: false, wear: { top: "teal", legs: "navy", bag: "none", hat: "none" }, bagless: true, stage: "start", money: 0, bank: 800, vouchers: { 10: 10, 5: 20 }, food: null, drink: null, manners: {}, met: [], ...PASAR_FLAT.start });

  // An admin character's duck hat opens every gate that asks for a ticket, a boarding pass or a passport.
  const admin = (who = state) => who.wear?.hat === "admin", checked = () => state.checkedIn || admin(), cleared = () => state.passed || admin();
  // From setting off until you are back, 阿媽 walks with you.
  const toClinic = () => Boolean(state.clinic) && !["tell", "done"].includes(state.clinic.stage);
  // The groceries: `state.pasar.stage` is buy, home (all bought), cook (back in her flat), eat or done, and `got` holds what is paid for, from either shop: you can get
  // some things at the wet market and the rest at the supermarket. `state.basket` is what you have picked up at the supermarket and not paid for: [{ what, price }].
  const shopping = () => state.pasar?.stage === "buy", LIST = ["fishmonger", "tofu", "grocer"];
  const picked = what => state.basket.some(item => item.what === what), owing = () => state.basket.reduce((sum, { price }) => sum + price, 0);
  const wanted = what => shopping() && LIST.includes(what) && !state.pasar.got.includes(what) && !picked(what);
  const unpaid = () => state.basket.length > 0;
  let stopped = false; // the shop staff stand in the doorway, because you haven't paid
  const toPay = () => shopping() && unpaid() && !LIST.some(wanted); // the rest of her list is in the basket
  const together = () => toClinic() || shopping() || state.pasar?.stage === "home";

  let data, state = fresh(), busy = false, abort = null;
  const player = TangliengimWebAudio.createPlayer();

  class Left extends Error {}

  // ---- Saving
  // Only petting a cat saves, into a file the player picks. The home page marks the file they last saved or
  // loaded, or starts from the beginning if no file has a save.
  const keep = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const usable = saved => Boolean(saved && Array.isArray(saved.met) && SCENES[saved.scene]);
  // Before 0.3 the ticket to Tainan was sold at the airport. Give the money back, so it can be bought at the station.
  // Everyone used to have the yellow backpack on, so an older save takes it off once (`bagless`). It is in the wardrobe.
  // Before 0.11.8 what was in the supermarket basket counted as bought.
  // A game saved on one of Tainan's old buses goes on from where that bus was going.
  const restore = saved => ({ ...fresh(), ...saved, bagless: true, ...(saved.pasar?.stage === "buy" && saved.pasar.shop === "mart" && { basket: saved.pasar.got.map(what => ({ what, price: { fishmonger: 8, tofu: 1, grocer: 4 }[what] })), pasar: { stage: "buy", got: [] } }), ...(!saved.bagless && saved.wear?.bag === "yellow" && { wear: { ...saved.wear, bag: "none" } }), tv: null, ...(saved.scene === "onBus" && { toTemple: { scene: "temple", bus: null }, toOpera: { scene: "opera", bus: null }, toTainanStation: { scene: "tainanStation", bus: null } }[saved.bus?.name]), ...(saved.scene === "airport" && !saved.passed && !admin(saved) ? { scene: "airportEntry" } : {}), ...(saved.scene === "airport" && saved.ticket === "tainan" ? { ticket: null, twd: saved.twd + 1190 } : {}) });
  // Save files: up to FILE_COUNT games, kept until the player replaces or deletes them. Empty ones are null.
  function readFiles() {
    let files = [];
    try { files = JSON.parse(localStorage.getItem(FILES)) || []; } catch { /* none can be read */ }
    return Array.from({ length: FILE_COUNT }, (_, i) => usable(files[i]?.state) ? files[i] : null);
  }
  function writeFile(index, file) {
    const files = readFiles();
    files[index] = file;
    return keep(FILES, files);
  }
  // The file last saved or loaded, or else the newest: its place in the list.
  function lastPlayed(files) {
    let current = null;
    try { current = JSON.parse(localStorage.getItem(CURRENT)); } catch { /* the newest will do */ }
    return files[current] ? current : files.indexOf(files.filter(Boolean).sort((a, b) => b.at - a.at)[0]);
  }

  // ---- Showing and playing Hokkien
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "class") node.className = value;
      else if (key in node) node[key] = value;
      else node.setAttribute(key, value);
    }
    node.append(...children.filter(child => child != null));
    return node;
  }
  function speak(entry) { if (!entry.a.length) return player.stop(); player.play(entry.a).catch(() => { $("gloss").hidden = false; $("gloss").textContent = "The recording could not be played."; }); }

  // A neutral ending such as ’ᄅᆤˋ: like any word written only in Hangul, its tone mark goes above it.
  function tail(text, tappable) {
    const [, apostrophe, syllable, mark] = /^(’?)(.*?)([ˆˋˊˉ]?)$/.exec(text); // one ending after another has no apostrophe of its own: ’둏뽀ˊ
    const known = tappable && data.neutral[syllable + mark];
    const node = el(known ? "button" : "span", { class: `word low${known ? "" : " plain"}` }, el("small", {}, { "ˆ": "ꞈ", "ˋ": "ˎ", "ˊ": "ˏ", "ˉ": "ˍ" }[mark] || ""), syllable);
    if (known) { node.type = "button"; node.onclick = () => explain({ b: text, n: syllable + mark }); }
    return [...(apostrophe ? [el("span", { class: "word plain" }, "’")] : []), node];
  }
  // Each word of a spoken line can be tapped for its meaning; inside a button it is plain text.
  function hokkien(entry, tappable = false) {
    const row = el("div", { class: "hok", lang: "nan" });
    for (const group of entry.g) {
      const box = el("span", { class: "group" });
      for (const word of group.w) {
        const low = word.r.length === 1 && "ꞈˎˏˍ".includes(word.r);
        const node = el(tappable ? "button" : "span", { class: "word" + (low ? " low" : "") }, el("small", {}, word.r), word.b);
        if (tappable) { node.type = "button"; node.onclick = () => explain(word); }
        box.append(node);
        if (word.t) box.append(...tail(word.t, tappable));
      }
      if (group.p) box.append(el("span", { class: "word plain" }, group.p));
      row.append(box);
    }
    return row;
  }
  // A name on the map: no gaps between its words, and each syllable over its own character where the two match.
  const SYLLABLE = /(?:[\uac00-\ud7a3]|[\u1100-\u115f\ua960-\ua97c][\u1160-\u11a7\ud7b0-\ud7c6]*[\u11a8-\u11ff\ud7cb-\ud7fb]*)[^\uac00-\ud7a3\u1100-\u115f\ua960-\ua97c]*/g;
  function evenly(entry) {
    const split = word => { const parts = word.r.match(SYLLABLE) || [], letters = [...word.b]; return parts.length > 1 && parts.length === letters.length ? letters.map((b, i) => ({ b, r: parts[i], ...(i === letters.length - 1 && word.t ? { t: word.t } : {}) })) : [word]; };
    const row = hokkien({ ...entry, g: entry.g.map(group => ({ ...group, w: group.w.flatMap(split) })) });
    row.classList.add("even");
    return row;
  }
  function explain(word) {
    const gloss = $("gloss");
    gloss.hidden = false;
    if (word.n) { gloss.replaceChildren(el("span", { lang: "nan" }, word.b), " · " + data.neutral[word.n]); return; }
    const entry = data.words[word.k];
    gloss.replaceChildren(el("div", { class: "row" }, hokkien(entry), el("span", {}, entry.en), listen(entry)));
    speak(entry);
  }
  // A few new words have no recording yet.
  function listen(entry, label = "Listen") { return !entry.a.length ? null : el("button", { type: "button", onclick: () => speak(entry), "aria-label": `${label}: ${plain(entry)}` }, "🔊"); }
  const plain = entry => entry.g.map(group => group.w.map(word => word.b + (word.t || "")).join("") + group.p).join(" ");
  function meet(entry) {
    for (const group of entry.g) for (const word of group.w) if (word.k && !state.met.includes(word.k)) state.met.push(word.k);
    $("bookCount").textContent = state.met.length;
  }

  // ---- The conversation panel
  function waitFor(setup) {
    return new Promise((resolve, reject) => { abort = () => reject(new Left()); setup(resolve); });
  }
  // "春嬌 · HSR ticket clerk": the name, with the title below it.
  function showWho(name) {
    const [first, title] = name.split(" · ");
    $("who").replaceChildren(el("span", {}, first), ...(title ? [el("small", {}, title)] : []));
  }
  function showLine(entry, who, extra = "") {
    showWho(who);
    meet(entry);
    $("gloss").hidden = true;
    const english = el("p", { class: "en", hidden: true }, entry.en + (extra ? ` ${extra}.` : ""));
    const reveal = el("button", { type: "button", onclick: () => showEnglish() }, "Show English");
    const line = hokkien(entry, true);
    if (extra) line.append(el("span", { class: "group" }, el("span", { class: "word plain" }, `${extra}.`)));
    $("line").replaceChildren(line, el("div", { class: "row" }, entry.a.length ? el("button", { type: "button", onclick: () => speak(entry) }, "🔊 Listen again") : el("span", { class: "hint" }, "No recording yet"), reveal), english);
    speak(entry);
  }
  // The English for the line on screen and its replies; it is hidden again on the next line.
  function showEnglish() {
    $("panel").querySelectorAll(".en").forEach(node => { node.hidden = false; });
    $("line").querySelectorAll("button").forEach(node => { if (node.textContent === "Show English") node.hidden = true; });
  }
  const voice = who => PEOPLE[who].as || who;
  // Someone's own line, or else the one everybody with that job says.
  const own = (who, name) => data.lines[`${who}.${name}`] ? `${who}.${name}` : `${voice(who)}.${name}`;
  function picture(svg) { const box = el("div", { class: "picture" }); box.innerHTML = `<svg viewBox="-46 -44 92 72" aria-hidden="true">${svg}</svg>`; return box; }
  async function say(who, id, extra) {
    showLine(data.lines[id], who === "me" ? state.name || "You" : PEOPLE[who].name, extra);
    await waitFor(done => {
      const next = el("button", { type: "button", class: "main next", onclick: done }, "Continue");
      $("actions").replaceChildren(next);
      next.focus({ preventScroll: true });
    });
  }
  // One person in each place tells you about it, if you ask when you start talking to them. Nobody has to.
  const INTROS = {
    ama: { when: () => state.stage === "start", text: ["You're staying with Ā-mà in her flat in Jurong West, Singapore. It's lunch time.", "She likes to eat at the hawker centre downstairs. She'll keep a table while you buy the food: take the lift down and walk through the void deck.", "Stallholders are busy, so you can get straight to the point. To save your game, pet a cat."] },
    clinic: { text: ["Say why you're here, then sit down and wait for your number.", "The nurse is first, then the doctor, then the pharmacy. Ā-mà may not tell them everything, so remember what she told you."] },
    checkin: { text: ["Check in here first.", "Then listen for which way your plane is, and go to that gate."] },
    info: { text: ["This is Taoyuan Airport. You have NT$2,000 for the trip.", "The MRT goes to Taipei. Buy a ticket at the counter or the machine, and take the escalator down. The fast trains to Tainan leave from Taipei.", "People here speak with Taipei tones, so some words sound a little different from yours."] },
    guideTaipei: { text: ["Everything meets here, underground: the Airport MRT on the left, the fast trains to Tainan in the middle, the Tamsui-Xinyi Line (the Red Line) on the far right, and the Bannan Line (the Blue Line) on the far left.", "Take the Red Line to Shuanglian for Ningxia Night Market, or the Blue Line to Ximen, and to Longshan Temple for Ā-kông's home. The fast trains need a ticket."] },
    gateStaff: { text: ["Ningxia Night Market is a short walk from here.", "The station has two exits, so ask which one to take."] },
    guideTainan: { text: ["The trains run on a bridge, up on the third floor. Tickets for the trains north are at the counter or the machine.", "For the temple, or the opera in the city, take a taxi from the road outside."] },
    dou: { text: ["The signs here have no English, so ask before you buy.", "Find something sweet, and something salty without oysters, because you can't eat them. Ask for chài-thau-kuè too, and explain what it's like in Singapore.", "Then find a seat. Do these in any order, or skip any you like."] },
    waiting: { text: ["Buses to the clinic and the airport stop across the road, at Block 454. The 99 goes to the clinic. For the airport, take the 502 to Promenade, and change to the 36. The routes are on the pole. The stop on this side is where you come home to.", "Press the button on the pole, and cross when the man turns green.", "The covered walkway goes back to the hawker centre."] },
    fellow: { text: ["Press a red bell before your stop. If you forget, the driver will stop there anyway.", "The way out is the doors in the middle."] },
    fruiter: { when: () => state.stage === "done", text: ["The covered walkway behind my stall goes to the bus stops. Buses go to the clinic and to Changi Airport.", "The void deck of Block 503 is at the other end, on the far left."] },
    gong: { text: ["This is the home of an old friend of the family, in Wanhua, the oldest part of Taipei. He and his granddaughter live up here on the third floor, and nothing in it has changed since the 1980s, apart from the TV.", "Look around as much as you like. If you sit down beside him, he will feed you."] },
    pupil: { text: ["This is Shuanglian morning market, on the lane beside Exit 2. The little temple at this end is for the god of exams.", "People here chat first and sell second, so don't hurry them. If a price sounds too high, ask if it can be a bit cheaper."] },
    fan: { text: ["A troupe has put up its stage in the street, next to the temple, for the Mazu festival. It's free, so take any empty chair.", "They are playing Tan-sâ̰ Gor-niú, an old love story. You won't catch every word, and nobody here minds."] },
    uncle: { text: ["There's a festival tomorrow, and people are getting ready.", "Find out which door to use, then go in. You can worship, or just look around, and you can offer to help set up."] },
  };
  let introducing = null; // whoever you have just started talking to, until your first reply
  const guide = () => here().find(who => INTROS[who] && (INTROS[who].when?.() ?? true));
  async function introduce(who) {
    if (who !== "ama") await say("me", "me.whatHere");
    await waitFor(done => {
      showWho(PEOPLE[who].name); $("gloss").hidden = true;
      $("line").replaceChildren(el("div", { class: "told" }, ...INTROS[who].text.map(text => el("p", {}, text))));
      const on = el("button", { type: "button", class: "main next", onclick: done }, "Continue");
      $("actions").replaceChildren(on); on.focus({ preventScroll: true });
    });
  }
  // The other person's line with replies under it, never more than three. Returns the reply's id.
  async function ask(who, id, replies, goal = "What do you say?") {
    const offer = introducing === who; introducing = null;
    if (id) showLine(data.lines[id], PEOPLE[who].name);
    else {
      showWho(PEOPLE[who].name);
      $("gloss").hidden = true;
      $("line").replaceChildren(el("div", { class: "row" }, el("span", {}, goal),
        el("button", { type: "button", onclick: () => showEnglish() }, "Show English")));
    }
    const chosen = await waitFor(done => {
      $("actions").replaceChildren(...replies.map(reply => {
        const entry = data.lines[reply];
        return el("div", { class: "choice" }, listen(entry), el("button", { type: "button", class: "pick", onclick: () => done(reply) },
          hokkien(entry), el("p", { class: "en", hidden: true }, entry.en)));
      }));
      if (offer) $("actions").append(el("button", { type: "button", class: "about", onclick: () => done("about") }, "Ask about this place"));
      $("panel").focus({ preventScroll: true });
    });
    if (chosen !== "about") return chosen;
    await introduce(who);
    return ask(who, id, replies, goal);
  }
  async function reply(who, id, replies, goal) {
    const chosen = await ask(who, id, replies, goal);
    await say("me", chosen);
    return chosen;
  }
  // What someone says when all of their quests are done, with each quest offered again in grey. Returns the one chosen, afresh.
  async function offerAgain(who, id) {
    if (!exhausted(who)) return void await say(who, id);
    showLine(data.lines[id], PEOPLE[who].name);
    const key = await waitFor(done => {
      const on = el("button", { type: "button", class: "main next", onclick: () => done(null) }, "Continue");
      $("actions").replaceChildren(el("div", { class: "row" }, on, ...GIVES[who].map(quest => el("button", { type: "button", class: "again", onclick: () => done(quest) }, `${QUESTS[quest]().name}, again`))));
      on.focus({ preventScroll: true });
    });
    if (key) AFRESH[key]();
    return key;
  }
  const AFRESH = {
    dinner: () => Object.assign(state, { stage: "start", food: null, drink: null, mine: null, hungry: false, tray: false }), groceries: () => { state.pasar = null; }, clinic: () => { state.clinic = null; state.calmed = false; },
    key: () => { state.temple.key = null; showPlaced(); }, lucky: () => { state.lucky = { got: [] }; showPlaced(); }, opera: () => { state.opera = ""; }, tea: () => { state.tea = ""; state.cakes = 0; }, lost: () => { state.helped.lost = false; }, porter: () => { state.helped.porter = false; repaint(); },
    supper: () => Object.assign(state, { supper: {}, described: false, ate: false, twd: Math.max(state.twd, 500) }),
    worship: () => Object.assign(state.temple, { incense: false, prayed: false, looked: false }), festival: () => { state.temple.placed = []; repaint(); },
  };
  function manners(who, reason) {
    const earned = state.manners[who] || (state.manners[who] = []);
    if (!earned.includes(reason)) earned.push(reason);
    showHearts(who);
  }
  function showHearts(who) {
    const count = (state.manners[who] || []).length;
    $("hearts").textContent = "♥".repeat(count);
    $("hearts").setAttribute("aria-label", count ? `${count} manners` : "");
  }

  // Tiles in any order: only an order that makes a sentence is understood.
  async function build(who, prefix) {
    const ids = Object.keys(data.tiles).filter(key => key.startsWith(prefix + ".")).map(key => key.split(".")[1]);
    const order = ids.map((id, index) => [id, (index * 5 + 3) % 11]).sort((a, b) => a[1] - b[1]).map(([id]) => id);
    return waitFor(done => {
      const picked = [];
      const built = el("div", { id: "built", class: "row" });
      const tiles = el("div", { class: "row" });
      const say = el("button", { type: "button", class: "main", onclick: () => done([prefix, ...picked].join(",")) }, "Say it");
      const tile = (id, onclick) => {
        const entry = data.tiles[`${prefix}.${id}`];
        return el("button", { type: "button", class: "tile", onclick }, hokkien(entry), el("span", { class: "en", hidden: $("line").querySelector(".en").hidden }, entry.en));
      };
      const draw = () => {
        built.replaceChildren(...(picked.length ? picked.map((id, at) => tile(id, () => { picked.splice(at, 1); draw(); }))
          : [el("span", { class: "hint" }, "Tap the pieces to build your order. Tap one here to take it back.")]));
        tiles.replaceChildren(...order.map(id => {
          const node = tile(id, () => { picked.push(id); speak(data.tiles[`${prefix}.${id}`]); draw(); });
          node.disabled = picked.includes(id);
          return node;
        }));
        say.disabled = !picked.length;
      };
      draw();
      $("actions").replaceChildren(built, tiles, el("div", { class: "row" }, say));
      $("panel").focus({ preventScroll: true });
    });
  }

  // A drawn note or coin. Its value is there as text for screen readers.
  function piece(money, value, tag = "button") {
    const node = el(tag, { class: `cash${PASAR_MONEY.isCoin(money, value) ? " coin" : ""}` }, el("img", { src: PASAR_MONEY.picture(money, value), alt: "", draggable: false }), el("span", { class: "unseen" }, `${money}${value}`));
    if (tag === "button") node.type = "button";
    return node;
  }
  // Drag `node`, or just press it. moved(event) is told where it was dropped; pressed() covers taps and the keyboard.
  function draggable(node, moved, pressed) {
    let from = null, ghost = null, dragged = false;
    const drop = () => { ghost?.remove(); from = ghost = null; $("actions").classList.remove("dragging"); };
    node.addEventListener("pointerdown", event => { dragged = false; if (node.disabled || event.button) return; from = [event.clientX, event.clientY]; node.setPointerCapture(event.pointerId); });
    node.addEventListener("pointermove", event => {
      if (!from) return;
      if (!ghost) {
        if (Math.hypot(event.clientX - from[0], event.clientY - from[1]) < 6) return;
        dragged = true;
        ghost = node.cloneNode(true); ghost.classList.add("ghost"); ghost.style.width = `${node.offsetWidth}px`;
        document.body.append(ghost); $("actions").classList.add("dragging");
      }
      ghost.style.left = `${event.clientX}px`; ghost.style.top = `${event.clientY}px`;
    });
    node.addEventListener("pointerup", event => { const was = ghost; drop(); if (was) moved(event); });
    node.addEventListener("pointercancel", drop);
    node.addEventListener("click", () => { if (dragged) dragged = false; else pressed(); });
  }
  // Your purse and the seller's counter: drag money onto the counter, or off it to take it back.
  function counter(money, values, purse, price, done) {
    const laid = [], tray = el("div", { class: "tray", role: "group", "aria-label": "On the counter" }), amount = el("output", { class: "total" });
    const give = el("button", { type: "button", class: "main", onclick: () => done(total()) }, "Hand it over");
    const total = () => laid.reduce((sum, value) => sum + value, 0);
    const over = event => { const box = tray.getBoundingClientRect(); return event.clientX > box.left - 12 && event.clientX < box.right + 12 && event.clientY > box.top - 12 && event.clientY < box.bottom + 12; };
    const notes = values.map(value => {
      const node = piece(money, value), lay = () => { if (total() + value <= purse) { laid.push(value); draw(); } };
      draggable(node, event => { if (over(event)) lay(); }, lay);
      return [value, node];
    });
    function draw() {
      tray.replaceChildren(...(laid.length ? laid.map((value, i) => {
        const node = piece(money, value), take = () => { laid.splice(i, 1); draw(); };
        node.setAttribute("aria-label", `Take back ${money}${value}`);
        draggable(node, event => { if (!over(event)) take(); }, take);
        return node;
      }) : [el("span", { class: "hint" }, "Drag money here")]));
      amount.textContent = `${money}${total()}`; give.disabled = !laid.length;
      for (const [value, node] of notes) node.disabled = total() + value > purse;
    }
    const broke = el("button", { type: "button", onclick: () => done(null) }, hokkien(data.lines["me.noMoney"]));
    $("actions").replaceChildren(tray, el("div", { class: "row" }, amount, el("button", { type: "button", onclick: () => { laid.length = 0; draw(); } }, "Clear"), give, price > purse ? broke : null),
      el("p", { class: "purse" }, `Your purse: ${money}${purse}`), el("div", { class: "row notes" }, ...notes.map(([, node]) => node)));
    draw();
    $("panel").focus({ preventScroll: true });
  }

  // Without enough money, the conversation waits at the counter (`unpaid sales` in `held`). Talk to them again once you have it, and you go
  // straight to paying. Talk to them while you still can't pay, and you start again, so that you can ask for something cheaper, unless there is only one thing to pay (`fixed`).
  const held = new Map();
  const context = who => JSON.stringify([state.stage, state.clinic?.stage, state.pasar?.stage, state.hungry, wanted(who), state.basket]);
  // Resolves when you come back to pay. talk() ends the conversation for now.
  const waitForMoney = (who, affords) => new Promise(resume => { held.set(who, { resume, affords, game: state, about: context(who) }); holding(); });
  let holding = () => {};
  function takeHeld(who) {
    const sale = held.get(who);
    held.delete(who);
    return sale && sale.game === state && sale.about === context(who) && sale.affords() ? sale : null;
  }
  // What you lay on the counter. Null if you can't pay, whether you say so or just walk off.
  async function handOver(money, values, purse, price) {
    const game = state, { scene } = state;
    try { return await waitFor(done => counter(money, values, state[purse], price, done)); }
    catch (error) { if (!(error instanceof Left) || state[purse] >= price || state !== game || state.scene !== scene) throw error; return null; }
  }
  // The price is said once. Too little is refused; a bigger note gets change. Returns the change.
  async function pay(who, priceLine, price, { fixed = false, note = "" } = {}) {
    let prompt = priceLine;
    const { purse, sign: money, notes: values } = SCENES[state.scene];
    for (;;) {
      showLine(data.lines[prompt], PEOPLE[who].name);
      if (note) $("line").append(el("p", { class: "goal" }, note));
      const given = await handOver(money, values, purse, price);
      if (given === null) {
        await noMoney(who);
        await waitForMoney(who, () => fixed || state[purse] >= price);
        prompt = priceLine;
      } else if (given >= price) { state[purse] -= price; refresh(); return given - price; }
      else prompt = `${voice(who)}.short`;
    }
  }
  async function noMoney(who) {
    try { await say("me", "me.noMoney"); await say(who, own(who, "never")); } catch (error) { if (!(error instanceof Left)) throw error; } // walking off is the same
  }

  // ---- The three people
  const yoursToBuy = () => state.hungry && !state.mine, stillToPay = () => (state.food ? 0 : 4) + (state.drink ? 0 : 1) + (yoursToBuy() ? 4 : 0);
  async function instructions() {
    for (;;) {
      for (const id of ["ama.dish", "ama.noChilli", "ama.tea", ...(yoursToBuy() ? ["ama.yours"] : [])]) await say("ama", id);
      if (await reply("ama", "ama.where", ["me.willBuy", "me.again"]) === "me.willBuy") return;
    }
  }
  async function giveMoney() {
    state.money += 10;
    refresh();
    await say("ama", "ama.money");
  }
  // Ā-mà's TV plays the 30-second trailer of 《吃饱没?》 (Eat Already?), Channel 8's Hokkien drama, and Ā-kông's the family teaser of
  // 《俗女養成記2》 (The Making of an Ordinary Woman 2), a Taiwanese drama about a family in Tainan with plenty of Hokkien, in YouTube's own
  // player, which look() keeps over the set's screen. It is the official upload, so nothing is copied into the game, and
  // YouTube is only contacted once the TV is on. It goes off when the clip ends or the player leaves. If a clip can't be
  // played, the TV is spoiled. `state.tv` is "on", "spoiled" or null.
  const DRAMA = "Zs3MizmQD6M", TAIWAN_DRAMA = "YVKueH2i5eg", YOUTUBE = "https://www.youtube-nocookie.com";
  let screen = null, waiting = 0;
  function setTv(shown) {
    clearTimeout(waiting); removeEventListener("message", hearTv);
    if (shown !== "on") { screen?.remove(); screen = null; }
    state.tv = shown;
  }
  // The player reports back once it has loaded, when the clip ends, and if it can't be played.
  function hearTv({ origin, source, data: message }) {
    if (origin !== YOUTUBE || source !== screen?.contentWindow) return;
    clearTimeout(waiting); tellTv();
    let news = {};
    try { news = JSON.parse(message); } catch { /* not for us */ }
    if (news.event === "onError") { setTv("spoiled"); repaint(); }
    if (news.event === "infoDelivery" && news.info?.playerState === 0) { setTv(null); repaint(); }
  }
  function watchTv() {
    talkedAt = performance.now(); // a held Enter must not switch it on and off
    setTv(state.tv ? null : navigator.onLine ? "on" : "spoiled");
    if (state.tv === "on") {
      const [clip, title] = state.scene === "gong" ? [TAIWAN_DRAMA, "《俗女養成記2》 (The Making of an Ordinary Woman 2), a teaser"] : [DRAMA, "《吃饱没?》 (Eat Already?), a trailer"];
      screen = el("iframe", { id: "tv", title, allow: "autoplay; encrypted-media", referrerpolicy: "strict-origin-when-cross-origin", src: `${YOUTUBE}/embed/${clip}?autoplay=1&playsinline=1&rel=0&controls=0&disablekb=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}` });
      screen.onload = () => screen?.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1 }), YOUTUBE);
      addEventListener("message", hearTv);
      waiting = setTimeout(() => { setTv("spoiled"); repaint(); }, 12000);
      player.stop();
      $("world").after(screen);
    }
    repaint(); face($("me"), 0, -1); // you look at the screen
  }
  async function talkAma() {
    if (state.stage === "start") {
      const answer = await reply("ama", "ama.greet", ["me.hungry", "me.full"]);
      manners("ama", "greeting");
      Object.assign(state, { food: null, drink: null, mine: null, hungry: answer === "me.hungry" }); // if you're hungry, you buy your own too
      if (state.hungry) await say("ama", "ama.hungryToo");
      if (!dining()) { // otherwise she is at her table already
        if (!state.hungry) await say("ama", "ama.comeWith");
        await reply("ama", "ama.goEat", ["me.goEat"]);
        await reply("ama", "ama.goFirst", ["me.whatEat"]);
      }
      await instructions();
      await giveMoney();
      state.stage = "shopping"; repaint();
      return;
    }
    if (state.clinic?.stage === "tell") return tellAma();
    if (["cook", "eat"].includes(state.pasar?.stage)) return cookWithAma();
    if (state.tray && dining()) return say("ama", "ama.tray"); // clear the table before anything else
    if (state.stage === "done" && !state.clinic) return cough();
    if (state.stage === "done" && !state.pasar) return goToMarket();
    if (state.stage === "done") return await offerAgain("ama", "ama.eat") && talkAma();
    if (!state.food && !state.drink) {
      await reply("ama", "ama.gotIt", ["me.notYet"]);
      return state.money < stillToPay() ? giveMoney() : instructions(); // if it was only the money, she doesn't say it all again
    }
    if (!state.food || !state.drink) {
      const chosen = await reply("ama", state.food ? "ama.noTea" : "ama.noFood", ["me.notYet", "me.sorryAgain"]);
      if (chosen === "me.sorryAgain") manners("ama", "sorry");
      return state.money < stillToPay() ? giveMoney() : instructions();
    }
    if (yoursToBuy()) {
      if (await reply("ama", "ama.whereYours", ["me.buyMine", "me.notHungry"]) === "me.buyMine") {
        if (state.money < stillToPay()) await giveMoney();
        return;
      }
      state.hungry = false;
    }
    const told = await reply("ama", "ama.gotIt", ["me.isKway", "me.isCarrot", "me.isRice"]);
    if (told !== FOOD_LINE[state.food.item]) await say("ama", "ama.huh");
    const problems = [];
    if (state.food.item !== "carrot") problems.push(["ama.wrongFood", "food"]);
    if (state.food.colour === "white") problems.push(["ama.white", "food"]);
    if (state.food.spicy) problems.push(["ama.spicy", "food"]);
    if (state.drink.item !== "tea") problems.push(["ama.wrongDrink", "drink"]);
    if (state.drink.temp !== "hot") problems.push(["ama.cold", "drink"]);
    if (problems.length) {
      for (const [id] of problems) await say("ama", id);
      const next = await reply("ama", "ama.never", ["me.sorryAgain", "me.ok"]);
      if (next === "me.sorryAgain") {
        manners("ama", "sorry");
        for (const [, what] of problems) state[what] = null;
        if (state.money < stillToPay()) await giveMoney();
        return;
      }
    }
    state.perfect = !problems.length;
    state.stage = "done"; state.atTable = state.tray = true; repaint();
    sitOn({ x: TABLE.x + 52, y: TABLE.y + 26, base: TABLE.y + 26, view: "back", way: 1, from: [TABLE.x + 52, 1004] });
    if (await reply("ama", "ama.eat", ["me.ok", "me.eatAma"]) === "me.eatAma") manners("ama", "invite");
    if (state.perfect) await say("ama", "ama.delicious");
    await say("ama", "ama.tray");
  }

  // Stallholders get straight to business: what you want, whatever you left out, the price.
  async function takeOrder(who, stall) {
    showLine(data.lines[own(who, "order")], PEOPLE[who].name);
    const id = await build(who, stall);
    if (!data.lines[id]) return goodbye(who, `${voice(who)}.huh`);
    const parts = id.split(",");
    if (parts.includes("call")) manners(who, "call");
    await say("me", id);
    return parts;
  }
  // A short question. Asking to hear it again repeats it.
  async function choose(who, id, replies) {
    for (;;) {
      const answer = await reply(who, id, [...replies, "me.again"]);
      if (answer !== "me.again") return answer;
    }
  }
  async function closing(who, change, thanks) {
    const answer = reply(who, own(who, "paid"), ["me.ok", thanks]);
    showChange(change);
    const thanked = await answer === thanks;
    if (thanked) manners(who, "thanks");
    return thanked;
  }
  function showChange(change) {
    if (!change) return;
    const money = SCENES[state.scene].sign;
    $("line").append(el("div", { class: "change" }, el("p", {}, `You get ${money}${change} change.`), el("div", { class: "row" }, ...PASAR_MONEY.split(money, change).map(value => piece(money, value, "span")))));
  }

  async function talkBoss() {
    const parts = await takeOrder("boss", "food");
    const food = { item: Object.keys(FOOD).find(item => parts.includes(item)), count: parts.includes("two") ? 2 : 1 };
    if (food.item === "carrot") food.colour = await choose("boss", "boss.colour", ["me.white", "me.black"]) === "me.black" ? "black" : "white";
    food.spicy = await choose("boss", "boss.chilli", ["me.want", "me.noChilli"]) === "me.want";
    food.here = await choose("boss", "boss.here", ["me.here", "me.pack"]) === "me.here";
    await say("boss", "boss.wait");
    await reply("boss", null, ["me.thanksBoss", "me.howMuch"]);
    const change = await pay("boss", `boss.price${food.count}`, food.count * 4);
    // Two portions are one each. Otherwise the first is 阿媽's and the second yours, but the carrot cake is always hers.
    const { food: hers } = state;
    if (yoursToBuy() && food.count === 2) { food.count = 1; Object.assign(state, { food, mine: { ...food } }); }
    else if (hers && yoursToBuy()) Object.assign(state, food.item === "carrot" && hers.item !== "carrot" ? { food, mine: hers } : { mine: food });
    else state.food = food;
    refresh();
    await closing("boss", change, "me.thanksBoss");
  }

  // The fishball noodle stall, which has minced pork noodles too. Name the dish, the noodles or both. He has no patience, but he softens if you thank him. 阿媽 wants her carrot cake, so this is only ever for you.
  async function talkNoodles() {
    const parts = await takeOrder("noodleman", "noodle"), ask = (id, replies) => choose("noodleman", `noodleman.${id}`, replies);
    const dish = parts.includes("pork") ? "pork" : "fishball";
    const noodles = parts.find(part => NOODLES.includes(part)) || (await reply("noodleman", "noodleman.which", ["noodle,miankia", "noodle,mianpok", "noodle,yellow"])).split(",")[1];
    const soup = parts.includes("soup") || !parts.includes("dry") && await ask("soupDry", ["me.soup", "me.dry"]) === "me.soup";
    const spicy = await ask("chilli", ["me.want", "me.noChilli"]) === "me.want", sour = await ask("vinegar", ["me.want", "me.noVinegar"]) === "me.want";
    if (!sour) await say("noodleman", "noodleman.noVinegar");
    const here = await ask("here", ["me.here", "me.pack"]) === "me.here";
    await say("noodleman", "noodleman.wait");
    const change = await pay("noodleman", "noodleman.price", 4), yours = yoursToBuy();
    if (yours) state.mine = { item: dish, count: 1, spicy, here };
    refresh();
    const extra = await closing("noodleman", change, "me.thanksBoss");
    if (extra) await say("noodleman", "noodleman.soft");
    if (yours) return; // you eat it with 阿媽
    const { en: kind } = data.tiles[`noodle.${noodles}`], pork = dish === "pork", balls = (pork ? 0 : 4) + (extra ? 1 : 0);
    taste(pork ? "Minced pork noodles" : "Fishball noodles", noodleBowl({ soup, spicy, pork, balls }), `${kind[0].toUpperCase()}${kind.slice(1)}, ${soup ? "in clear soup" : "dry, with the soup in a bowl beside it"}${spicy || sour ? `, with ${[spicy && "plenty of chilli", sour && "a splash of vinegar"].filter(Boolean).join(" and ")}` : ""}. ${pork ? extra ? "Minced pork, and one fishball that nobody else has." : "Plenty of minced pork, and no conversation." : extra ? "Five fishballs. Everyone else gets four." : "Four fishballs, and not one more."}`);
  }
  const NOODLES = ["miankia", "mianpok", "kwaytiau", "beehoon", "meesua", "yellow", "beetaimak"];
  const noodleBowl = ({ soup, spicy, pork, balls }) => `<ellipse cx="0" cy="24" rx="42" ry="8" fill="#2b213626"/><path d="M-40-4H40Q36 28 14 30H-14Q-36 28-40-4z" fill="#fff" stroke="#2b2136" stroke-width="2.5"/><path d="M-34 8H34" stroke="#c23b2e" stroke-width="4"/><ellipse cy="-4" rx="40" ry="14" fill="#fff" stroke="#2b2136" stroke-width="2.5"/><ellipse cy="-4" rx="34" ry="10.500" fill="${soup ? "#f0dca4" : "#d9a85a"}"/><path d="M-26-6q8-7 15 0t15 0 15 0M-24 0q9-6 16 0t16 0 14-1" fill="none" stroke="#fff3c4" stroke-width="4" stroke-linecap="round"/>${pork ? each(14, i => `<circle cx="${-20 + (i * 17) % 42}" cy="${-9 + (i * 5) % 9}" r="3.500" fill="${i % 2 ? "#a8704e" : "#8f5a3c"}"/>`) : ""}${each(balls, i => `<circle cx="${-22 + i * 11}" cy="${i % 2 ? -11 : -3}" r="6.500" fill="#fffdf6" stroke="#b9ad92" stroke-width="1.500"/>`)}${spicy ? `<path d="M14-12l7 3M-4 3l7-2M20 0l6-3" stroke="#d9352b" stroke-width="4" stroke-linecap="round"/>` : ""}`;

  async function talkAuntie() {
    const parts = await takeOrder("auntie", "drink");
    const drink = { item: parts.includes("tea") ? "tea" : "coffee", count: parts.includes("two") ? 2 : 1 };
    drink.temp = ["hot", "cold"].find(temp => parts.includes(temp))
      || (await choose("auntie", "auntie.temp", ["me.cold", "me.hot"]) === "me.hot" ? "hot" : "cold");
    const change = await pay("auntie", `auntie.price${drink.count}`, drink.count);
    state.drink = drink;
    refresh();
    await closing("auntie", change, "me.thanksAuntie");
  }
  // ---- Taoyuan Airport
  async function talkOfficer() {
    if (state.passed) return say("officer", "officer.go");
    if (await choose("officer", "officer.passport", ["me.noPassport", "me.passportHere"]) === "me.noPassport") return say("officer", "officer.noEntry");
    await choose("officer", "officer.purpose", ["me.holiday", "me.visit"]);
    if (await choose("officer", "officer.days", ["me.threeDollars", "me.threeDays"]) === "me.threeDollars") return say("officer", "officer.dollars");
    await say("officer", "officer.go");
    state.passed = true;
    openBarrier(); refresh();
  }
  const ASKED = {
    info: { "me.toTaipei": "info.taipei", "me.toTainan": "info.tainan", "me.toilet": "info.toilet" },
    guideTaipei: { "me.toTainan": "info.toilet", "me.whereMrt": "info.mrt", "me.whereRed": "info.red" },
    guideTainan: { "me.toTaipei": "info.toilet", "me.toilet": "info.left" },
  };
  async function talkInfo(who) {
    const asked = await reply(who, null, Object.keys(ASKED[who]), "What do you want to ask?");
    if (await choose(who, ASKED[who][asked], ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners(who, "thanks");
  }
  // What each counter sells, with the line that says the price.
  const TICKETS = { mrt: { taipei: ["mrt.price", 160] }, hsrTaipei: { tainan: ["hsr.price", 1350] }, hsrTainan: { taipei: ["hsr.price", 1350] } };
  async function buyTicket(who) {
    const parts = await takeOrder(who, "ticket"), city = Object.keys(CITY).find(key => parts.includes(key));
    if (!TICKETS[who][city]) return say(who, who === city || PEOPLE[who].as === "hsr" ? "hsr.huh" : `${who}.wrong`);
    const [line, price] = TICKETS[who][city];
    if (voice(who) === "hsr") await choose(who, "hsr.time", ["me.three", "me.four"]);
    const change = await pay(who, line, price);
    state.ticket = city;
    refresh();
    await closing(who, change, "me.thanksMiss");
  }
  // The machines sell what the counter beside them does, without anyone to talk to. The names on the screen are still in Hokkien.
  const MACHINES = { machineAirport: "mrt", machineTaipei: "hsrTaipei", machineTainan: "hsrTainan" };
  // The cash machine: you have some savings, `state.bank`, in Singapore dollars, and take out as much as you want, in tens. In Taiwan you get New Taiwan
  // dollars, in hundreds, at a made-up rate of 25 that leaves no cents.
  const RATE = 25;
  async function useAtm() {
    const { purse, sign: money } = SCENES[state.scene], abroad = purse === "twd", said = abroad ? "atmTw" : "atm", rate = abroad ? RATE : 1, unit = abroad ? 100 : 10;
    const most = Math.floor(state.bank * rate / unit) * unit, account = () => abroad ? `Your account: S$${state.bank}, about NT$${state.bank * rate}` : `Your account: $${state.bank}`, screen = (id, text) => { $("gloss").hidden = true; $("line").replaceChildren(el("div", { class: "screen" }, el("div", { class: "row" }, hokkien(data.lines[id]), listen(data.lines[id])), el("p", {}, text))); meet(data.lines[id]); };
    const amount = await waitFor(done => {
      screen(`${said}.ask`, account());
      const box = el("input", { type: "number", min: unit, max: most, step: unit, value: Math.min(abroad ? 1000 : 50, most), inputMode: "numeric", "aria-label": abroad ? "New Taiwan dollars, in hundreds" : "Dollars, in tens" });
      const take = el("button", { type: "button", class: "main", onclick: () => done(Number(box.value)) }, hokkien(data.lines[`${said}.take`])), check = () => { const wanted = Number(box.value); take.disabled = !(wanted >= unit && wanted <= most && wanted % unit === 0); };
      box.oninput = check;
      box.onkeydown = event => { event.stopPropagation(); if (event.key === "Enter" && !take.disabled) take.click(); if (event.key === "Escape") abort?.(); };
      $("actions").replaceChildren(el("div", { class: "row" }, ...(abroad ? [500, 1000, 2000, 3000, 5000] : [10, 20, 50, 100, 200]).map(value => el("button", { type: "button", disabled: value > most, onclick: () => { box.value = value; check(); } }, `${money}${value}`))),
        el("div", { class: "row withdraw" }, el("label", {}, money, box), take), el("p", { class: "purse" }, `Your purse: ${money}${state[purse]}. This machine gives out ${abroad ? "hundreds. NT$25 is S$1" : "tens"}.`));
      check(); $("panel").focus({ preventScroll: true });
    });
    state.bank -= amount / rate; state[purse] += amount; refresh();
    await waitFor(next => {
      screen(`${said}.done`, `You took out ${money}${amount}. ${account()}`); speak(data.lines[`${said}.done`]);
      const on = el("button", { type: "button", class: "main next", onclick: next }, "Continue"); $("actions").replaceChildren(on); on.focus({ preventScroll: true });
    });
  }
  async function useMachine(who) {
    const { sign: money, purse, notes: values } = SCENES[state.scene], sold = TICKETS[MACHINES[who]];
    const screen = (text, ...more) => { $("gloss").hidden = true; $("line").replaceChildren(el("div", { class: "screen" }, el("strong", {}, text), ...more)); };
    const done = (text, ...more) => waitFor(next => { screen(text, ...more); const on = el("button", { type: "button", class: "main next", onclick: next }, "Continue"); $("actions").replaceChildren(on); on.focus({ preventScroll: true }); });
    if (state.ticket) return done(`You already have a ticket to ${CITY[state.ticket]}.`);
    const city = await waitFor(pick => {
      screen("Where are you going?");
      $("actions").replaceChildren(...Object.keys(CITY).map(key => { const entry = data.tiles[`ticket.${key}`]; return el("div", { class: "choice" }, listen(entry), el("button", { type: "button", class: "pick", onclick: () => pick(key) }, hokkien(entry), el("p", { class: "en" }, sold[key] ? `${CITY[key]} · ${money}${sold[key][1]}` : `${CITY[key]} · not from this machine`))); }));
      $("panel").focus({ preventScroll: true });
    });
    if (!sold[city]) return done(who === "machineAirport" ? "The MRT only goes as far as Taipei. Buy a ticket to Tainan there." : "You're already there.");
    const price = sold[city][1], ticket = data.tiles[`ticket.${city}`];
    for (let text = "Put in your money.";;) {
      screen(text, hokkien(ticket), el("span", {}, `${money}${price}`));
      const given = await handOver(money, values, purse, price);
      if (given === null) { await waitForMoney(who, () => state[purse] >= price); text = "Put in your money."; continue; }
      if (given < price) { text = "That isn't enough."; continue; }
      state[purse] -= price; state.ticket = city; refresh();
      return done("🎫 Here is your ticket.", hokkien(ticket), given > price ? el("span", {}, `Your change is ${money}${given - price}.`) : null);
    }
  }
  // ---- The wet market: ask one thing, then buy or not. The question is a different one on each visit.
  const GROCERIES = { fishmonger: { name: "fish", icon: "🐟", price: 8 }, butcher: { name: "pork", icon: "🥩", price: 5 }, grocer: { name: "vegetables", icon: "🥬", price: 2 },
    tofu: { name: "tofu", icon: "◻️", price: 1 }, fruiter: { name: "fruit", icon: "🍉", price: 5 }, cashier: { name: "biscuits", icon: "🍪", price: 7 } };
  const EGGS = { name: "eggs", icon: "🥚", price: 3 };
  // What the supermarket has: every price, and the line with its name. The biscuits are 30% off at $7, as the cashier says.
  const MART = { fishmonger: ["label.fish", 8], tofu: ["label.tofu", 1], grocer: ["label.vegetables", 2], milk: ["label.milk", 3], eggs: ["label.eggs", 3], noodles: ["label.noodles", 2], cashier: ["label.biscuits", 7], drinks: ["label.drinks", 2], rice: ["label.rice", 6] };
  const SHELVES = { martGreens: ["grocer"], martFridge: ["milk", "tofu", "eggs"], martNoodles: ["noodles"], martBiscuits: ["cashier"], martDrinks: ["drinks"], martRice: ["rice"], martEggs: ["eggs"] };
  const ALL = { ...GROCERIES, eggs: EGGS, milk: { name: "milk", icon: "🥛" }, noodles: { name: "noodles", icon: "🍜" }, drinks: { name: "drinks", icon: "🧃" }, rice: { name: "rice", icon: "🍚" } };
  const inBag = () => [...Object.keys(state.groceries).map(what => `${ALL[what].icon} ${ALL[what].name}`), ...state.basket.map(({ what }) => `🧺 ${ALL[what].name}`)];
  const ASK_SELLER = { "me.whatIs": "whatIs", "me.howCook": "howCook", "me.howMuch": "price" };
  const visits = {};
  async function talkSeller(who) {
    if (sells(who) && wanted(who)) return shopTogether(who);
    if (who === "cashier" && unpaid()) return payAtTill();
    const questions = Object.keys(ASK_SELLER).filter(id => sells(who) || id !== "me.howCook");
    visits[who] = (visits[who] ?? Object.keys(GROCERIES).indexOf(who)) + 1; // so that neighbours don't start with the same one
    const question = questions[visits[who] % questions.length];
    let answer = await reply(who, own(who, "order"), [question, "me.buyIt", "me.noThanks"]);
    if (answer === question) answer = await reply(who, `${who}.${ASK_SELLER[question]}`, ["me.buyIt", "me.noThanks"]);
    if (answer === "me.noThanks") return say(who, own(who, "never"));
    const change = await (who === "cashier" ? payAtMart : pay)(who, `${who}.price`, GROCERIES[who].price);
    state.groceries[who] = true;
    refresh();
    await closing(who, change, who === "cashier" ? "me.thanksMiss" : ["grocer", "tofu"].includes(who) ? "me.thanksAuntie" : "me.thanksBoss");
    if (who === "grocer") await offerEggs();
  }
  // The vegetable seller has eggs too, and says so once you have bought something.
  async function offerEggs() {
    if (state.groceries.eggs || await reply("grocer", "grocer.eggs", ["me.buyIt", "me.noThanks"]) === "me.noThanks") return;
    const change = await pay("grocer", "grocer.eggs", EGGS.price);
    state.groceries.eggs = true; refresh();
    const thanks = say("me", "me.thanksAuntie");
    showChange(change);
    await thanks;
  }
  // ---- Groceries with 阿媽. She says what she's cooking and what to buy, and at each stall you do the talking.
  // It starts as soon as the clinic is done, because she is in a hurry to cook.
  async function goToMarket() {
    await say("ama", "ama.pasar");
    await reply("ama", "ama.whichShop", ["me.goPasar", "me.goMart"]); // only what you feel like: either shop will do, or both
    await choose("ama", "ama.list", ["me.ok"]);
    state.money += 20; refresh();
    await say("ama", "ama.twenty");
    const already = together(); // she is walking with you from the clinic
    state.pasar = { stage: "buy", got: [] };
    if (already) refresh(); else walkWithGrandma();
    if (state.scene === "clinic") await say("ama", "ama.across");
  }
  // Paid for. If that was the last thing on her list, it's time to take it all home. Returns whether it was.
  function bought(...things) {
    for (const what of things) {
      state.groceries[what] = true;
      if (shopping() && LIST.includes(what) && !state.pasar.got.includes(what)) state.pasar.got.push(what);
    }
    const all = shopping() && LIST.every(what => state.pasar.got.includes(what));
    if (all) state.pasar.stage = "home";
    repaint();
    return all;
  }
  // Everything is bought. Next you take it home, and cook. `state.pasar.stage` is already "home", set when you paid, so walking
  // away from the rest of the conversation cannot leave the shopping unfinished.
  async function allBought() {
    await say("ama", "ama.allBought");
    if (await reply("ama", "ama.heavy", ["me.ok", "me.carryIt"]) === "me.carryIt") manners("ama", "carry");
    await say("ama", "ama.goodChild");
  }
  // ---- Cooking the fish soup. 阿媽 says what goes in next, and you find it on the counter. Twice you watch the flame, and
  // press the button while the soup is just boiling. A wrong thing goes back on the counter, and she says it again.
  const IN_SOUP = {
    water: `<path d="M20 20h40l-5 46H25z" fill="#cfe9f5"/><path d="M22 34h36l-3 32H25z" fill="#7cc4dc"/>`,
    ginger: `<path d="M14 48q-2-14 12-14 2-12 14-8 6-8 14 0 14 0 12 14 4 12-12 12-10 8-20 0-18 6-20-4z" fill="#dbb070"/><path d="M26 36q6 4 2 12M44 28q4 8-2 14" fill="none"/>`,
    fish: `<path d="M8 44q24-26 48-4l16-12v32L56 48Q32 70 8 44z" fill="#8fa7b4"/><circle cx="22" cy="42" r="3" fill="#2b2136" stroke="none"/><path d="M34 36q6 8 0 16" fill="none"/>`,
    tofu: `<path d="M10 40l12-12h48L58 40z" fill="#fff"/><path d="M10 40h48v24H10z" fill="#fffaf0"/><path d="M58 40l12-12v24L58 64z" fill="#efe4cc"/>`,
    greens: `<path d="M32 68V44Q12 44 16 22q12-8 22 6 8-16 24-6 6 22-14 22v24z" fill="#5d9a3f"/><path d="M32 68V44h12v24z" fill="#eef4d8"/>`,
    salt: `<path d="M26 30h28l4 38H22z" fill="#fff"/><path d="M26 30q14-18 28 0z" fill="#8d989e"/><path d="M36 22h1M42 20h1M44 24h1" stroke-width="4"/>`,
  };
  const FOOD_NAMES = { water: "Water", ginger: "Ginger", fish: "Fish", tofu: "Tofu", greens: "Vegetables", salt: "Salt" };
  const RECIPE = [["water", "ama.addWater"], ["ginger", "ama.addGinger"], ["boil"], ["fish", "ama.addFish"], ["tofu", "ama.addTofu"], ["greens", "ama.addGreens"], ["boil"], ["salt", "ama.addSalt"]];
  const JUST = [62, 86]; // where the flame is right, out of 100
  function cookSoup() {
    return waitFor(done => {
      const scene = el("div", { class: "lift cook" }), hint = el("p", { "aria-live": "polite" }), says = el("div", { class: "says" }), buttons = el("div", { class: "row foods" });
      const inPot = { ginger: [[196, 92], [262, 96]], fish: [[228, 98]], tofu: [[190, 104], [250, 106], [276, 98]], greens: [[212, 90], [246, 90], [280, 106]] };
      scene.innerHTML = `<svg viewBox="0 0 460 230" aria-hidden="true">${rect(0, 0, 460, 230, "#f3f6f2")}${each(12, i => rect(i * 40, 0, 2, 180, "#d7e0da"))}${each(5, i => rect(0, i * 40, 460, 2, "#d7e0da"))}${rect(0, 180, 460, 50, "#c9c2ae")}${rect(130, 172, 210, 22, "#33343d", 'rx="6"')}<g id="flame">${each(7, i => `<path d="M${168 + i * 22} 174q-10-14 0-26 10 12 0 26z" fill="${i % 2 ? "#4aa8e8" : "#f0a02c"}"/>`)}</g>`
        + `<path d="M142 86h188l-10 62q-2 12-16 12H168q-14 0-16-12z" fill="#aeb8bd" stroke="#2b2136" stroke-width="3"/>${rect(120, 96, 26, 12, "#5a4a3a", 'rx="5"')}${rect(326, 96, 26, 12, "#5a4a3a", 'rx="5"')}<ellipse cx="236" cy="86" rx="94" ry="26" fill="#6b767c" stroke="#2b2136" stroke-width="3"/><g id="soup" opacity="0"><ellipse cx="236" cy="92" rx="84" ry="19" fill="#cfe6ea"/></g><clipPath id="potMouth"><path d="M152 0H320V92A84 19 0 0 1 152 92z"/></clipPath><g id="inPot" clip-path="url(#potMouth)"></g><g id="bubbles" fill="#ffffffcc"></g>`
        + `<g id="gauge" opacity="0">${rect(404, 24, 24, 140, "#fff", 'rx="8" stroke="#2b2136" stroke-width="3"')}${rect(407, 27 + 134 * (100 - JUST[1]) / 100, 18, 134 * (JUST[1] - JUST[0]) / 100, "#7ddf9a")}<path id="needle" d="M400 0l-14-8v16zM400 0h30" fill="#d9352b" stroke="#d9352b" stroke-width="3"/></g>${each(3, i => `<circle class="steam" cx="${196 + i * 40}" cy="56" r="10" fill="#fff" style="animation-delay:${i * .6}s"/>`)}</svg>`;
      const part = id => scene.querySelector(`#${id}`), used = new Set();
      let at = 0, heat = 0, rising = 1, boiling = false, finished = false, before = performance.now();
      const talk = id => { const line = data.lines[id], meaning = el("p", { class: "en", hidden: true }, line.en); says.replaceChildren(listen(line), hokkien(line), el("button", { type: "button", onclick: () => { meaning.hidden = !meaning.hidden; } }, "English"), meaning); meet(line); speak(line); };
      const step = () => {
        if (at === RECIPE.length) { finished = true; hint.textContent = "The soup is ready."; buttons.replaceChildren(); says.replaceChildren(); return void setTimeout(() => { if (scene.isConnected && $("card").open) $("card").close(); done(); }, 1100); }
        const [food, line] = RECIPE[at];
        boiling = food === "boil"; part("gauge").setAttribute("opacity", boiling ? 1 : 0);
        if (boiling) {
          heat = 0; rising = 1; says.replaceChildren();
          hint.textContent = `Watch the flame: ${PRESS()} while the arrow is in the green.`;
          const press = spaceButton("Turn it down", () => {
            if (!boiling) return;
            if (heat < JUST[0]) hint.textContent = rising > 0 ? "It isn't boiling yet." : "It has gone off the boil. Wait for it to come back.";
            else if (heat > JUST[1]) hint.textContent = "It's boiling over! Wait for it to go down a little.";
            else { boiling = false; at++; step(); }
          }, "heave");
          buttons.replaceChildren(press); press.focus({ preventScroll: true });
          return;
        }
        hint.textContent = "What does she want next?";
        talk(line);
        buttons.replaceChildren(...Object.keys(IN_SOUP).filter(name => !used.has(name)).map(name => {
          const button = el("button", { type: "button", "aria-label": FOOD_NAMES[name], onclick: () => {
            if (name !== food) { button.classList.add("no"); setTimeout(() => button.classList.remove("no"), 500); hint.textContent = "Not that one. Listen again."; return void speak(data.lines["ama.notThatOne"]); }
            used.add(name); PASAR_MUSIC.signal("pop");
            if (name === "water") part("soup").setAttribute("opacity", 1);
            part("inPot").insertAdjacentHTML("beforeend", (inPot[name] || []).map(([px, py]) => `<g transform="translate(${px - 20} ${py - 24}) scale(${name === "fish" ? .95 : .5})" stroke="#2b2136" stroke-width="3" stroke-linejoin="round">${IN_SOUP[name]}</g>`).join(""));
            at++; step();
          } });
          button.innerHTML = `<svg viewBox="0 0 80 80" aria-hidden="true"><g stroke="#2b2136" stroke-width="3" stroke-linejoin="round" fill="none">${IN_SOUP[name]}</g></svg>`;
          return button;
        }));
      };
      const run = now => {
        if (finished || !scene.isConnected || !$("card").open) return;
        const seconds = Math.min(.05, (now - before) / 1000);
        before = now;
        if (boiling) { heat += rising * 34 * seconds; if (heat >= 100) rising = -1; if (heat <= 25 && rising < 0) rising = 1; }
        part("needle").setAttribute("transform", `translate(0 ${(161 - 1.34 * Math.min(100, heat)).toFixed(1)})`);
        const busy = boiling ? Math.floor(heat / 9) : at > 2 ? 4 : 0;
        part("bubbles").innerHTML = each(busy, i => `<circle cx="${170 + (i * 53) % 132}" cy="${(88 + Math.sin(now / 160 + i) * 6).toFixed(1)}" r="${3 + i % 3}"/>`);
        requestAnimationFrame(run);
      };
      card(closeCross(), el("h2", {}, "Cook fish soup with Ā-mà"), scene, says, hint, buttons);
      $("card").addEventListener("close", () => { if (!finished) abort?.(); }, { once: true });
      step(); requestAnimationFrame(run);
    });
  }
  async function cookWithAma() {
    if (state.pasar.stage === "cook") {
      await reply("ama", "ama.letsCook", ["me.ok"]);
      $("line").replaceChildren(); $("actions").replaceChildren();
      await cookSoup();
      for (const what of LIST) delete state.groceries[what];
      state.pasar.stage = "eat"; repaint();
      await say("ama", "ama.soupDone");
    }
    await eatWithAma();
  }
  // Then you eat it together at the dining table. Her spoonfuls are always too hot: blow on each one before you drink it.
  async function eatWithAma() {
    await reply("ama", "ama.eatSoup", ["me.ok"]);
    sitOn(seats.find(place => place.view === "side" && place.x === PASAR_FLAT.DINE - 104)); place();
    for (;;) {
      $("line").replaceChildren(); $("actions").replaceChildren();
      await drinkSoup();
      if (await reply("ama", "ama.isGood", ["me.tasty", "me.notSalty"]) === "me.notSalty") { manners("ama", "salt"); await say("ama", "ama.listened"); }
      if (await reply("ama", "ama.oneMore", ["me.oneMore", "me.amFull"]) === "me.amFull") break;
    }
    await say("ama", "ama.rest");
    state.pasar.stage = "done"; repaint();
  }
  const SPOONFULS = [null, "ama.haveFish", "ama.haveTofu", "ama.haveGreens"], COOL = 30; // what she says before each one, and how hot a spoonful may be, out of 100
  function drinkSoup() {
    return waitFor(done => {
      const scene = el("div", { class: "lift cook" }), hint = el("p", { "aria-live": "polite" }), says = el("div", { class: "says" }), buttons = el("div", { class: "row" });
      const bits = [[-44, "fish", .5], [6, "tofu", .42], [44, "greens", .42]];
      scene.innerHTML = `<svg viewBox="0 0 460 230" aria-hidden="true">${rect(0, 0, 460, 230, "#f1e4c6")}${rect(0, 0, 460, 6, "#d9c39a")}${rect(300, 18, 110, 74, "#bfe0ea", 'stroke="#8a5a2e" stroke-width="5"')}${rect(353, 18, 4, 74, "#8a5a2e")}<g transform="translate(150 180) scale(.98)">${sitting(LOOKS.ama, false).front}</g>${rect(0, 150, 460, 80, "#a8683a")}${rect(0, 150, 460, 8, "#c98a4e")}`
        + `<g transform="translate(150 160)"><ellipse rx="34" ry="10" fill="#fff" stroke="#2b2136" stroke-width="2"/><ellipse rx="27" ry="7" fill="#cfe6ea"/></g><ellipse cx="300" cy="212" rx="104" ry="12" fill="#2b213630"/><path d="M204 164H396Q386 218 332 222H268Q214 218 204 164z" fill="#fff" stroke="#2b2136" stroke-width="3"/><path d="M214 184H386" stroke="#3b78b5" stroke-width="5"/><ellipse cx="300" cy="164" rx="96" ry="25" fill="#fff" stroke="#2b2136" stroke-width="3"/><g id="broth"><ellipse cx="300" cy="166" rx="84" ry="19" fill="#cfe6ea"/><g stroke="#2b2136" stroke-width="3" stroke-linejoin="round" fill="none">${bits.map(([dx, name, size], i) => `<g class="bit" data-at="${i + 1}" transform="translate(${300 + dx - 40 * size} ${164 - 42 * size}) scale(${size})">${IN_SOUP[name]}</g>`).join("")}</g></g>`
        + `<g id="spoon"><path d="M352 120L430 60" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="M352 120L430 60" stroke="#3b78b5" stroke-width="3" stroke-linecap="round"/><ellipse cx="336" cy="128" rx="28" ry="12" fill="#fff" stroke="#2b2136" stroke-width="3"/><ellipse id="sip" cx="336" cy="127" rx="21" ry="7" fill="#cfe6ea"/></g><g id="heat">${each(3, i => `<circle class="steam" cx="${322 + i * 14}" cy="108" r="9" fill="#fff" style="animation-delay:${i * .5}s"/>`)}</g>`
        + `${rect(20, 24, 20, 120, "#fff", 'rx="8" stroke="#2b2136" stroke-width="3"')}${rect(23, 27 + 114 * (100 - COOL) / 100, 14, 114 * COOL / 100, "#7ddf9a")}<path id="needle" d="M44 0l14-8v16zM44 0H16" fill="#d9352b" stroke="#d9352b" stroke-width="3"/></svg>`;
      const part = id => scene.querySelector(`#${id}`);
      let at = 0, heat = 100, finished = false, before = performance.now();
      const talk = id => { const line = data.lines[id], meaning = el("p", { class: "en", hidden: true }, line.en); says.replaceChildren(listen(line), hokkien(line), el("button", { type: "button", onclick: () => { meaning.hidden = !meaning.hidden; } }, "English"), meaning); meet(line); speak(line); };
      const fill = () => { heat = 100; hint.textContent = `The spoon is steaming. Blow until the arrow is in the green, then drink.`; if (SPOONFULS[at]) talk(SPOONFULS[at]); };
      const blow = spaceButton("Blow", () => { heat = Math.max(0, heat - 16); }, "heave");
      const drink = el("button", { type: "button", class: "main", onclick: () => {
        if (finished) return;
        if (heat > COOL) { hint.textContent = "Ouch! That's still too hot."; return talk("ama.blow"); }
        PASAR_MUSIC.signal("pop");
        scene.querySelector(`.bit[data-at="${at}"]`)?.remove();
        if (++at < SPOONFULS.length) return fill();
        finished = true; part("broth").remove(); part("spoon").remove(); part("heat").remove(); hint.textContent = "All gone!"; buttons.replaceChildren(); says.replaceChildren();
        setTimeout(() => { if (scene.isConnected && $("card").open) $("card").close(); done(); }, 1100);
      } }, "Drink");
      const run = now => {
        if (finished || !scene.isConnected || !$("card").open) return;
        heat = Math.min(100, heat + 4 * Math.min(.05, (now - before) / 1000)); before = now; // it doesn't warm up by much
        part("needle").setAttribute("transform", `translate(0 ${(141 - 1.14 * heat).toFixed(1)})`);
        part("heat").setAttribute("opacity", (heat / 100).toFixed(2));
        requestAnimationFrame(run);
      };
      buttons.append(blow, drink);
      card(closeCross(), el("h2", {}, "Have fish soup with Ā-mà"), scene, says, hint, buttons);
      $("card").addEventListener("close", () => { if (!finished) abort?.(); }, { once: true });
      fill(); blow.focus({ preventScroll: true }); requestAnimationFrame(run);
    });
  }
  async function shopTogether(who) {
    let line = `${who}.price`, { price } = GROCERIES[who];
    if (who === "fishmonger") {
      await say(who, own(who, "order"));
      await answered("ama", "ama.askPrice", "me.howMuch", { "me.whatIs": ["fishmonger", "fishmonger.whatIs"] });
      await say(who, line);
      if (await reply("ama", "ama.tooDear", ["me.seven", "me.buyIt"]) === "me.seven") [line, price] = ["fishmonger.seven", 7];
    } else if (who === "tofu") {
      if (await reply(who, own(who, "order"), ["me.cookPorridge", "me.fishSoup", "me.fryEggs"]) !== "me.fishSoup") return say("ama", "ama.notThat");
    } else {
      await say(who, own(who, "order"));
      await answered("ama", "ama.twoLots", "me.twoLots", { "me.oneLot": ["ama", "ama.oneShort"] });
      [line, price] = ["grocer.four", 4];
    }
    const change = await pay(who, line, price);
    const all = bought(who);
    await closing(who, change, who === "fishmonger" ? "me.thanksBoss" : "me.thanksAuntie");
    if (who === "grocer") await offerEggs();
    if (all) await allBought();
  }
  // The supermarket, with 阿媽 or without her: ask at the fish counter, take the rest from the shelves, and pay for it all at the till.
  async function inBasket(what, price = costs(what)) {
    state.basket.push({ what, price }); PASAR_MUSIC.signal("pop"); repaint();
    if (toPay() && LIST.includes(what)) await say("ama", "ama.goPay");
  }
  // What is on a shelf: take it, or put it back. 阿媽 wants two portions of vegetables.
  const costs = what => what === "grocer" && shopping() && !state.pasar.got.includes(what) ? 4 : MART[what][1];
  async function browse(who) {
    for (;;) {
      const what = await waitFor(done => {
        showWho(PEOPLE[who].name); $("gloss").hidden = true;
        $("line").replaceChildren(el("p", { class: "goal", role: "status" }, unpaid() ? `In your basket: $${owing()}. Pay at the till or the self-checkout.` : "Your basket is empty."));
        $("actions").replaceChildren(...SHELVES[who].map(key => {
          const entry = data.lines[MART[key][0]], mine = picked(key);
          return el("div", { class: "choice" }, listen(entry), el("button", { type: "button", class: "pick", "aria-pressed": String(mine), onclick: () => { meet(entry); speak(entry); done(key); } },
            hokkien(entry), el("p", { class: "en" }, `${ALL[key].icon} $${costs(key)} · ${mine ? "Put it back" : "Put it in the basket"}`)));
        }), el("button", { type: "button", class: "main next", onclick: () => done(null) }, "Done"));
        $("panel").focus({ preventScroll: true });
      });
      if (!what) return;
      if (!picked(what)) { const before = toPay(); await inBasket(what); if (!before && toPay()) return; }
      else { state.basket = state.basket.filter(item => item.what !== what); PASAR_MUSIC.signal("pop"); repaint(); }
    }
  }
  async function talkMartFish() {
    if (!wanted("fishmonger")) {
      if (picked("fishmonger")) return say("martFish", "martFish.hello");
      if (await reply("martFish", "martFish.hello", ["me.oneFish", "me.noThanks"]) === "me.noThanks") return say("martFish", "martStaff.never");
      if (await reply("martFish", "martFish.price", ["me.buyIt", "me.noThanks"]) === "me.noThanks") return say("martFish", "martStaff.never");
      await say("martFish", "martFish.here");
      return inBasket("fishmonger");
    }
    await answered("martFish", "martFish.howMany", "me.oneFish", { "me.threeFish": ["ama", "ama.oneFish"] });
    await say("martFish", "martFish.price");
    if (await reply("ama", "ama.tooDear", ["me.seven", "me.buyIt"]) === "me.seven") await say("martFish", "martFish.fixed"); // nobody bargains here
    await say("martFish", "martFish.here");
    await inBasket("fishmonger");
  }
  // She says what to take, and you pick it from its picture.
  async function takeFromFridge() {
    if (!wanted("tofu")) return browse("martFridge");
    const things = { milk: ["Milk", `<path d="M22 86V38l18-20 18 20v48z" fill="#fff" stroke="#2b2136" stroke-width="3"/><path d="M22 52h36v20H22z" fill="#3b78b5"/>`], tofu: ["Tofu", `<path d="M8 50l14-14h52L62 50z" fill="#fff" stroke="#2b2136" stroke-width="3"/><path d="M8 50h54v28H8z" fill="#fffaf0" stroke="#2b2136" stroke-width="3"/><path d="M62 50l12-14v28L62 78z" fill="#efe4cc" stroke="#2b2136" stroke-width="3"/>`], eggs: ["Eggs", [16, 40, 64].map(cx => `<ellipse cx="${cx}" cy="54" rx="11" ry="15" fill="#f0c9a0" stroke="#2b2136" stroke-width="3"/>`).join("") + `<path d="M2 58h76l-6 22H8z" fill="#b9b1a4" stroke="#2b2136" stroke-width="3"/>`] };
    showLine(data.lines["ama.takeTofu"], PEOPLE.ama.name);
    const taken = await waitFor(done => {
      $("actions").replaceChildren(el("div", { class: "row fridge" }, ...Object.entries(things).map(([key, [name, art]]) => { const button = el("button", { type: "button", "aria-label": name, onclick: () => done(key) }); button.innerHTML = `<svg viewBox="0 0 80 96" aria-hidden="true">${art}</svg>`; return button; })));
      $("panel").focus({ preventScroll: true });
    });
    if (taken !== "tofu") return say("ama", "ama.notThat");
    await inBasket("tofu");
  }
  async function takeGreens() {
    if (!wanted("grocer")) return browse("martGreens");
    await answered("ama", "ama.twoLots", "me.twoLots", { "me.oneLot": ["ama", "ama.oneShort"] });
    await inBasket("grocer");
  }
  // Nobody walks out with things they haven't paid for: the staff step into the doorway. You can go and pay, or give it all back.
  function leaveMart() {
    if (!unpaid()) return enter("deck", [PASAR_BLOCK.DECK_MART, 650]);
    stopped = true; [x, y] = PEOPLE.martStaff.spot; repaint(); place();
    return talk("martStaff");
  }
  async function talkMartStaff() {
    if (!stopped) return say("martStaff", "martStaff.hello");
    try {
      if (await reply("martStaff", "martStaff.stop", ["me.goPay", "me.notBuying"]) === "me.goPay") return;
      state.basket = [];
      await say("martStaff", "martStaff.never");
    } finally { stopped = false; repaint(); }
  }
  const checkOut = () => { const things = state.basket.map(({ what }) => what); state.basket = []; return bought(...things); };
  async function payAtTill() {
    const change = await payAtMart("cashier", `total.${owing()}`, owing()), all = checkOut();
    await closing("cashier", change, "me.thanksMiss");
    if (all) await allBought();
  }
  const cdc = () => el("ruby", {}, "CDC", el("rt", {}, "시ˉ띠ˉ시ˆ")); // how the letters are said
  // CDC vouchers, or cash, or both. A voucher gets no change, so vouchers go first and never past the price, and cash pays the rest.
  const inVouchers = () => Object.entries(state.vouchers).reduce((sum, [value, count]) => sum + value * count, 0);
  async function payAtMart(who, priceLine, price) {
    await say(who, priceLine);
    for (;;) {
      showLine(data.lines["cashier.howPay"], PEOPLE[who].name);
      const cash = await waitFor(done => {
        $("actions").replaceChildren(el("p", { class: "goal" }, `$${price} to pay.`), el("div", { class: "row" }, el("button", { type: "button", class: "main", disabled: ![10, 5].some(value => state.vouchers[value] && value <= price), onclick: () => done(false) }, hokkien(data.lines["label.voucher"]), el("small", {}, cdc(), ` vouchers · $${inVouchers()} left`)), el("button", { type: "button", class: "main", onclick: () => done(true) }, `Cash · $${state.money}`)));
        $("panel").focus({ preventScroll: true });
      });
      if (cash) return pay(who, priceLine, price);
      const used = await pickVouchers(price);
      if (!used) continue;
      const left = price - used[10] * 10 - used[5] * 5;
      let change = 0;
      if (left > 0) {
        change = await pay(who, `${voice(who)}.short`, left, { note: `$${left} left to pay in cash.` });
      }
      for (const value of [10, 5]) state.vouchers[value] -= used[value];
      refresh();
      return change;
    }
  }
  // Resolves with how many of each voucher to use, or null to go back.
  function pickVouchers(price) {
    return waitFor(done => {
      const used = { 10: 0, 5: 0 }, amount = el("output", { class: "total" }), note = el("p", { class: "purse", role: "status" }), use = el("button", { type: "button", class: "main", onclick: () => done(used) }, "Use vouchers");
      const cards = [10, 5].map(value => [value, el("button", { type: "button", class: "voucher", onclick: () => { used[value]++; draw(); } })]);
      const draw = () => {
        const sum = used[10] * 10 + used[5] * 5;
        amount.textContent = `$${sum} of $${price}`; use.disabled = !sum;
        note.textContent = sum === price ? "Paid in full." : sum ? `You'll pay the other $${price - sum} in cash.` : "Tap a voucher to use it. Vouchers get no change.";
        for (const [value, card] of cards) { card.replaceChildren(hokkien(data.lines["label.voucher"]), el("small", {}, cdc(), " voucher"), el("strong", {}, `$${value}`), el("small", {}, `${state.vouchers[value] - used[value]} left`)); card.disabled = sum + value > price || used[value] >= state.vouchers[value]; }
      };
      $("actions").replaceChildren(el("div", { class: "row" }, ...cards.map(([, card]) => card)), el("div", { class: "row" }, amount, el("button", { type: "button", onclick: () => { used[10] = used[5] = 0; draw(); } }, "Clear"), use, el("button", { type: "button", onclick: () => done(null) }, "Back")), note);
      draw(); $("panel").focus({ preventScroll: true });
    });
  }
  // The self-checkout: scan each thing, then pay as at the till.
  async function useSelfPay() {
    if (!unpaid()) return notNow("Nothing to scan", "Pick up something first.");
    await waitFor(done => {
      const line = data.lines["selfPay.scan"], list = el("div", { class: "scanned" });
      let left = state.basket.length;
      $("gloss").hidden = true;
      $("line").replaceChildren(el("div", { class: "screen" }, el("div", { class: "row" }, hokkien(line), listen(line)), list)); meet(line); speak(line);
      $("actions").replaceChildren(el("div", { class: "row" }, ...state.basket.map(({ what, price }) => {
        const [id] = MART[what], { icon } = ALL[what];
        const button = el("button", { type: "button", class: "scan", "aria-label": `Scan the ${data.lines[id].en.toLowerCase()}`, onclick: () => {
          button.disabled = true; PASAR_MUSIC.signal("scan"); meet(data.lines[id]); speak(data.lines[id]);
          list.append(el("p", {}, hokkien(data.lines[id]), el("span", {}, `$${price}`)));
          if (--left) return;
          const on = el("button", { type: "button", class: "main next", onclick: done }, "Pay"); $("actions").replaceChildren(on); on.focus({ preventScroll: true });
        } }, icon);
        return button;
      })));
      $("panel").focus({ preventScroll: true });
    });
    const change = await payAtMart("selfPay", `total.${owing()}`, owing()), all = checkOut();
    const thanks = say("selfPay", "selfPay.paid");
    showChange(change);
    await thanks;
    if (all) await allBought();
  }
  // ---- The clinic with 阿媽. state.clinic.stage is what happens next: bus, counter, wait, nurse, doctor, medicine, leave, tell, done.
  const next = stage => { state.clinic.stage = stage; refresh(); };
  function lookAt(who) {
    const { name, story } = PEOPLE[who], line = data.lines[`thing.${who}`];
    if (line) { meet(line); speak(line); }
    card(el("h2", {}, name), line ? el("div", { class: "says" }, listen(line), hokkien(line)) : null, el("p", {}, story), closeCross());
  }
  // The wardrobe in the bedroom has the player's own clothes too. What is worn is in `state.wear`, so it is saved with the game.
  // An admin character is made in `createCharacter`, with a password, and wears the duck hat for good (`admin()`), so the wardrobe neither offers it nor
  // takes it off. Only the SHA-256 digest of the password is kept here, and like the game's own lock it is a courtesy, not security.
  const ADMIN = "0624aae96507194f68394abbc3cf79a76161ee03b2e5f7c4baf93cade9450154";
  function openWardrobe() {
    const line = data.lines["thing.wardrobe"], mirror = el("div", { class: "mirror" }), rows = el("div", { class: "clothes" });
    meet(line); speak(line);
    const wear = (part, key) => {
      state.wear = { ...state.wear, [part]: key };
      $("me").innerHTML = myself(); refresh(); show();
    };
    function show() {
      const look = dress(LOOKS.me, state.wear), views = figure(look);
      mirror.innerHTML = `<svg viewBox="-50 -186 210 196" role="img" aria-label="You, from the front and the back">${[["front", 0], ["back", 110]].map(([view, at]) => `<g transform="translate(${at} 0)"><ellipse rx="34" ry="6" fill="#1b122633"/>${views[view]}</g>`).join("")}</svg>`;
      for (const input of rows.querySelectorAll("input")) input.checked = state.wear[input.name] === input.value;
      rows.nextSibling?.replaceChildren(admin() ? "Quack! Your duck hat stays on. Every gate is open to you, with no ticket, check-in or passport. You can also teleport: open the map and pick a place." : "");
    }
    rows.append(...Object.entries(CLOTHES).filter(([part]) => part !== "hat" || !admin()).map(([part, { title, choices }]) => el("fieldset", {}, el("legend", {}, title), ...Object.entries(choices).filter(([key]) => key !== "admin").map(([key, { name, colour, art }]) => {
      const swatch = el("span", { class: "swatch" });
      swatch.innerHTML = art ? `<svg viewBox="-40 -172 80 64" aria-hidden="true">${art.front}</svg>` : "";
      if (colour) swatch.style.background = colour;
      return el("label", { title: name }, el("input", { type: "radio", name: part, value: key, "aria-label": name, onchange: () => wear(part, key) }), swatch);
    }))));
    card(el("h2", {}, PEOPLE.wardrobe.name), el("div", { class: "says" }, listen(line), hokkien(line)), el("div", { class: "fitting" }, mirror, el("div", {}, rows, el("p", { role: "status" }))), el("p", { class: "credit" }, PEOPLE.wardrobe.story), closeCross());
    show();
  }
  function returnTray() {
    const line = data.lines["label.trayReturn"];
    state.tray = false; PASAR_MUSIC.signal("pop"); repaint(); meet(line); speak(line);
    card(el("h2", {}, "The table is clear"), el("div", { class: "says" }, listen(line), hokkien(line)), el("p", {}, "The bowls and the tray go back on the rack, ready for whoever washes them. At hawker centres in Singapore, everyone clears their own table."), closeCross());
  }
  const notNow = (title, text) => card(el("h2", {}, title), el("p", {}, text), closeCross());
  // A wrong answer gets a reply that fits it, and ends the conversation. You talk to them again to have another go.
  async function goodbye(who, id) { await say(who, id); throw new Left(); }
  // Ask something with one right reply. `answers` says who answers a wrong one, and how. Asking to hear it again is never wrong.
  async function answered(who, id, right, answers, hint) {
    const { heard } = state.clinic || {}; // what the clinic has been told already is not asked again
    if (heard?.includes(id)) return;
    for (;;) {
      const asked = reply(who, id, [...[...Object.keys(answers), right].sort(), "me.again"]);
      if (hint) $("line").append(el("p", { class: "goal" }, hint));
      const chosen = await asked;
      if (chosen === right) break;
      if (chosen !== "me.again") await goodbye(...answers[chosen]);
    }
    if (toClinic()) (state.clinic.heard ||= []).push(id);
  }
  async function cough() {
    await reply("ama", "ama.cough", ["me.youCough"]);
    for (const [id, onwards] of [["ama.nothing", "me.howManyDays"], ["ama.threeDays", "me.goDoctor"], ["ama.trouble", "me.goWith"]]) if (await reply("ama", id, [onwards, "me.ok"]) === "me.ok") return;
    await say("ama", "ama.okGo");
    await say("ama", "ama.bus99");
    manners("ama", "clinic");
    state.clinic = { stage: "bus" };
    walkWithGrandma();
    card(el("h2", {}, "Ā-mà is coming with you"), el("p", {}, "She'll walk behind you. You're paying at the clinic, and the medicine costs about $30. There are cash machines by the hawker centre and in the clinic."), closeButton("Let's go"));
  }
  function walkWithGrandma() {
    const at = AMA_AT[amaAt()], [gx, gy] = amaAt() === "flat" ? [at.x, at.y] : at.spot;
    grandma = { x: gx, y: gy, trail: [], idle: 0, seat: null, sat: false };
    state.atTable = false; getUp();
    paint(); nearNow = null; place();
  }
  async function busToClinic(who) {
    if (await reply(who, own(who, "on"), ["me.ok", "me.noThanks"]) === "me.noThanks") return;
    for (const id of ["ama.tired", "ama.dizzy"]) await say("ama", id);
    await reply("ama", "ama.dontTell", ["me.mustTell", "me.ok"]);
    ride("clinic");
  }
  function arriveAtClinic() {
    state.clinic.stage = "counter";
    enter("clinicStop"); $("card").close();
  }
  // Anyone can take the bus here. Without 阿媽 there is nobody to see the doctor, so the staff have nothing to do for you.
  const visiting = () => ["clinic", "clinicStop"].includes(state.scene) && toClinic();
  const clinicHint = () => state.clinic ? "You've been here with Ā-mà already."
    : state.stage === "done" ? "Ā-mà has a cough. Bring her here." : "You feel fine, and there's nobody with you.";
  const alone = talk => () => visiting() ? talk() : notNow("You're not here to see the doctor", clinicHint());
  async function talkCounter() {
    if (!visiting()) return void await reply("clinic", "clinic.hello", ["me.noThanks"]);
    const { stage } = state.clinic;
    if (stage === "wait") return say("clinic", "clinic.notYet");
    if (stage !== "counter") return notNow("You're already registered", $("quest").textContent);
    await answered("clinic", "clinic.hello", "me.amaDoctor", { "me.holiday": ["clinic", "clinic.isClinic"] });
    await answered("clinic", "clinic.days", "me.coughThree", { "me.threeDollars": ["clinic", "clinic.dollars"] });
    await choose("clinic", "clinic.wait", ["me.ok"]);
    await say("ama", "ama.noTime");
    next("wait");
  }
  // Numbers are called one after another. Get up when it is yours.
  async function waitTurn() {
    sitOn({ x: 1399, y: 932, base: 930, view: "back", way: 1, from: [1399, 974] }); // facing the counters
    try { await hearNumber(); } finally { getUp(); }
  }
  async function hearNumber() {
    const calls = ["clinic.five", "clinic.ten", "clinic.eight"];
    for (let at = 0; ; at = (at + 1) % calls.length) {
      showLine(data.lines[calls[at]], PEOPLE.clinic.name);
      const up = await waitFor(done => {
        $("actions").replaceChildren(el("p", { class: "goal" }, "Is that your number?"), el("div", { class: "row" }, el("button", { type: "button", class: "main", onclick: () => done(true) }, "Get up"), el("button", { type: "button", onclick: () => done(false) }, "Keep waiting")));
        $("panel").focus({ preventScroll: true });
      });
      if (!up) continue;
      if (calls[at] === "clinic.eight") break;
      await goodbye("clinic", "clinic.notYet");
    }
    await say("me", "me.weAreEight");
    next("nurse");
  }
  async function talkNurse() {
    const { stage } = state.clinic;
    if (stage === "counter" || stage === "wait") return notNow("Not your turn yet", $("quest").textContent);
    if (stage !== "nurse") return void await choose("nurse", "nurse.next", ["me.ok"]);
    for (const [who, id] of [["nurse", "nurse.sit"], ["ama", "ama.goHome"], ["nurse", "nurse.measure"]]) await say(who, id);
    if (await reply("nurse", "nurse.still", ["me.goWith", "me.sitWell"]) !== "me.sitWell") return say("ama", "ama.goHome");
    await say("ama", "ama.tight");
    const heard = say("nurse", "nurse.high");
    $("line").prepend(picture(PASAR_CLINIC.monitor));
    await heard;
    if (await choose("nurse", "nurse.next", ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("nurse", "thanks");
    next("doctor");
  }
  // The doctor names a part of the body: tap it.
  function point(right) {
    return waitFor(done => {
      const hint = el("p", { class: "goal", role: "status" }, "Tap the part of Ā-mà the doctor is asking about."), figure = el("div", { class: "figure" });
      figure.innerHTML = PASAR_CLINIC.body;
      figure.querySelectorAll("[data-spot]").forEach(spot => {
        const tap = () => { if (spot.dataset.spot === right) return done(); spot.classList.add("wrong"); hint.textContent = `That's her ${PASAR_CLINIC.SPOTS[spot.dataset.spot][0]}. Listen again, or tap a word to see what it means.`; };
        spot.addEventListener("click", tap);
        spot.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); tap(); } });
      });
      $("actions").replaceChildren(hint, figure);
      $("panel").focus({ preventScroll: true });
    });
  }
  async function talkDoctor() {
    const { stage } = state.clinic;
    if (["counter", "wait", "nurse"].includes(stage)) return notNow("The doctor isn't ready for you", $("quest").textContent);
    if (stage !== "doctor") return say("doctor", "doctor.medicine");
    if (!state.clinic.heard?.includes("doctor.where")) { await say("doctor", "doctor.where"); await say("ama", "ama.noPain"); }
    await answered("doctor", "doctor.where", "me.amaCoughs", { "me.amaFine": ["ama", "ama.cough"] });
    await answered("doctor", "doctor.howLong", "me.coughThree", { "me.threeDollars": ["doctor", "doctor.dollars"] });
    await answered("doctor", "doctor.fever", "me.noFever", { "me.yesHave": ["doctor", "doctor.notHot"] }, "She has been coughing, but she isn't hot.");
    await answered("doctor", "doctor.else", "me.tiredDizzy", { "me.amaFine": ["doctor", "doctor.really"] }, "What did Ā-mà tell you on the bus?");
    await say("ama", "ama.youTold");
    showLine(data.lines["doctor.throat"], PEOPLE.doctor.name);
    await point("throat");
    for (const [who, id] of [["ama", "ama.little"], ["doctor", "doctor.open"], ["ama", "ama.allOver"], ["doctor", "doctor.eat"], ["ama", "ama.eatLots"], ["doctor", "doctor.sleep"], ["ama", "ama.sleep"], ["doctor", "doctor.cough"], ["doctor", "doctor.pressure"]]) await say(who, id);
    do for (const id of ["doctor.salt", "doctor.exercise"]) await say("doctor", id);
    while (await reply("doctor", "doctor.know", ["me.know", "me.again"]) === "me.again");
    manners("doctor", "truth");
    await say("doctor", "doctor.medicine");
    await say("ama", "ama.hurry");
    next("medicine");
  }
  // Put the day's tablets in the box, by dragging or tapping. Returns what is in each part of the day, or null to hear it again.
  const PACKETS = { pressure: { line: "me.onceDay", name: "Blood pressure tablet" }, cough: { line: "me.thriceDay", name: "Cough tablet" } };
  function pillbox(box) {
    return waitFor(done => {
      const parts = [["🌅", "Morning"], ["☀️", "Midday"], ["🌙", "Night"]].map(([icon, name], at) => [el("div", { class: "slot", role: "group", "aria-label": name }), `${icon} ${name}`, at]);
      const tablet = (kind, label) => el("button", { type: "button", class: `tablet ${kind}`, "aria-label": label });
      const over = event => parts.findIndex(([slot]) => { const area = slot.parentElement.getBoundingClientRect(); return event.clientX > area.left && event.clientX < area.right && event.clientY > area.top && event.clientY < area.bottom; });
      const finish = el("button", { type: "button", class: "main", onclick: () => done(true) }, "That's right");
      const draw = () => {
        for (const [slot, , at] of parts) slot.replaceChildren(...box[at].map((kind, i) => {
          const node = tablet(kind, `Take out: ${PACKETS[kind].name}`), out = () => { box[at].splice(i, 1); draw(); };
          draggable(node, event => { const to = over(event); if (to === at) return; box[at].splice(i, 1); if (to >= 0 && box[to].length < 4) box[to].push(kind); draw(); }, out);
          return node;
        }));
        finish.disabled = !box.flat().length;
      };
      const packets = Object.entries(PACKETS).map(([kind, { line, name }]) => {
        const node = tablet(kind, name);
        const lay = at => { if (at >= 0 && box[at].length < 4) { box[at].push(kind); draw(); } };
        draggable(node, event => lay(over(event)), () => lay(box.findIndex(slot => !slot.includes(kind))));
        return el("div", { class: "packet" }, hokkien({ g: [data.lines[line].g[0]] }), node);
      });
      $("actions").replaceChildren(el("p", { class: "goal" }, "Put one day's tablets in the box. Drag them, or tap to add and take out."), el("div", { class: "row packets" }, ...packets),
        el("div", { class: "pillbox" }, ...parts.map(([slot, name]) => el("div", {}, el("span", {}, name), slot))),
        el("div", { class: "row" }, finish, el("button", { type: "button", onclick: () => done(false) }, hokkien(data.lines["me.howManyTimes"]))));
      draw();
      $("panel").focus({ preventScroll: true });
    });
  }
  async function talkPharmacist() {
    const { stage } = state.clinic;
    if (stage === "leave") return void await choose("pharmacist", "pharmacist.again", ["me.ok"]);
    if (stage !== "medicine") return notNow("No medicine yet", "See the doctor first. " + $("quest").textContent);
    const box = [[], [], []];
    const instructions = ["pharmacist.pressure", "pharmacist.cough"];
    await say("pharmacist", "pharmacist.two");
    await reply("pharmacist", null, ["me.howTake"], "The packets are on the counter. Ask about them.");
    for (const id of [...instructions, "pharmacist.after"]) await say("pharmacist", id);
    for (;;) {
      showLine(data.lines["pharmacist.after"], PEOPLE.pharmacist.name);
      if (!await pillbox(box)) { await say("me", "me.howManyTimes"); for (const id of instructions) await say("pharmacist", id); }
      else if (box.flat().filter(kind => kind === "pressure").length !== 1) await say("pharmacist", "pharmacist.once");
      else if (box.some(slot => slot.filter(kind => kind === "cough").length !== 1)) await say("pharmacist", "pharmacist.thrice");
      else break;
    }
    const change = await pay("pharmacist", "pharmacist.price", 30, { fixed: true });
    const asked = reply("pharmacist", "pharmacist.remember", ["me.remember"]);
    showChange(change);
    await asked;
    if (await choose("pharmacist", "pharmacist.again", ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("pharmacist", "thanks");
    next("leave");
    if (!state.pasar) await goToMarket();
  }
  async function busFromClinic(who) {
    if (visiting() && state.clinic.stage !== "leave") return notNow("You're not finished here", $("quest").textContent);
    if (visiting() && !state.pasar) await goToMarket(); // if you walked away from her at the pharmacy
    if (await reply(who, own(who, "on"), ["me.ok", "me.noThanks"]) === "me.noThanks") return;
    ride(visiting() ? "clinicHome" : "fromClinic");
  }
  // Back at home she asks what the doctor said, and has an answer to all of it.
  async function tellAma() {
    const answers = { "me.noSalt": "ama.noTaste", "me.exercise": "ama.market", "me.onceDay": "me.ok", "me.thriceDay": "me.ok" }, left = Object.keys(answers);
    while (left.length) {
      const told = await reply("ama", "ama.whatSaid", left.slice(0, 3));
      left.splice(left.indexOf(told), 1);
      if (answers[told].startsWith("ama.")) await say("ama", answers[told]);
    }
    if (["cook", "eat"].includes(state.pasar?.stage)) { next("done"); return cookWithAma(); } // no time for coffee
    await say("ama", "ama.clever");
    await reply("ama", "ama.sugar", ["me.want", "me.littleSugar", "me.noSugar"]);
    next("done");
  }

  // ---- Travelling: say where you're going, then ride there.
  // The buses are real services, checked on OpenStreetMap: the 99 from Blk 454 goes to Jurong Polyclinic and back to Blk 502. Nothing goes straight
  // to Changi, so the 502 goes to Promenade, where the 36 to the airport stops too, and the same two come back. A ride with `then` is
  // followed by that one. Nobody asks where you are going: you choose the bus by its number.
  const ROUTES = {
    routesOut: [["99", "Jurong Polyclinic"], ["502", "Promenade", "36", "Changi Airport"]],
    routesHome: [["99", "Block 502, Jurong West"]],
    routesChangi: [["36", "Promenade", "502", "Block 502, Jurong West"]],
  };
  const RIDES = {
    clinic: { kinds: ["singaporeBus"], number: "99", stop: "Jurong Polyclinic", title: "On the way to the clinic", off: "Get off at the clinic", arrive: () => arriveAtClinic() },
    clinicAlone: { kinds: ["singaporeBus"], number: "99", stop: "Jurong Polyclinic", title: "On the way to the clinic", off: "Get off at the clinic", arrive: () => { enter("clinicStop"); $("card").close(); } },
    clinicHome: { kinds: ["singaporeBus"], number: "99", stop: "Blk 502", title: "On the way home", off: "Get off at Block 502", arrive: () => { state.clinic.stage = "home"; enter("busStop", PASAR_STREET.arrive); $("card").close(); } },
    changi: { kinds: ["singaporeBus"], number: "502", stop: "Promenade", title: "On the way to Changi", off: "Get off at Promenade", then: "changiOn", arrive: () => changeBus("changiOn") },
    changiOn: { kinds: ["singaporeBus"], number: "36", stop: "Changi Airport", title: "On the way to Changi", off: "Get off at Changi", arrive: () => changi() },
    taiwan: { kinds: ["plane"], arrive: () => fly() },
    fromClinic: { kinds: ["singaporeBus"], number: "99", stop: "Blk 502", title: "On the way home", off: "Get off at Block 502", arrive: () => { enter("busStop", PASAR_STREET.arrive); $("card").close(); } },
    fromChangi: { kinds: ["singaporeBus"], number: "36", stop: "Promenade", title: "On the way home", off: "Get off at Promenade", then: "block505", arrive: () => changeBus("block505") },
    block505: { kinds: ["singaporeBus"], number: "502", stop: "Blk 502", title: "On the way home", off: "Get off at Block 502", arrive: () => { enter("busStop", PASAR_STREET.arrive); $("card").close(); } },
    // Trains go straight to one place, `stops`, and stepping out of the doors puts you there.
    mrtTaipei: { kinds: ["mrt"], text: "Taipei is about 35 minutes from the airport.", stops: { mrt: "taipei" }, arrive: () => taipeiStation("byAirport") },
    mrtAirport: { kinds: ["mrt"], text: "The MRT takes you back to Taoyuan Airport, for your flight to Singapore.", stops: { mrt: "airport" }, arrive: () => backToAirport() },
    redShuanglian: { kinds: ["mrt"], line: "red", text: "Shuanglian is a few minutes north on the Red Line. Ningxia Night Market is a short walk from there.", stops: { mrt: "shuanglian" }, arrive: () => shuanglian() },
    redTaipei: { kinds: ["mrt"], line: "red", text: "The Red Line takes you back to Taipei Station, where the other trains leave from.", stops: { mrt: "taipei" }, arrive: () => taipeiStation("byRed") },
    // The Blue Line calls at Ximen. `onward` is the rest of the trip, for whoever stays on.
    blueXimen: { kinds: ["mrt"], line: "blue", onward: "blueLongshan", text: "Ximen is one stop away on the Blue Line.", stops: { mrt: "ximen" }, arrive: () => ximen("bySouth") },
    blueBack: { kinds: ["mrt"], line: "blue", onward: "blueTaipei", text: "Ximen is one stop away on the Blue Line.", stops: { mrt: "ximen" }, arrive: () => ximen("byNorth") },
    blueLongshan: { kinds: ["mrt"], line: "blue", text: "Longshan Temple is the stop after Ximen on the Blue Line. Ā-kông lives a short walk from there.", stops: { mrt: "longshan" }, arrive: () => longshan() },
    blueTaipei: { kinds: ["mrt"], line: "blue", text: "The Blue Line takes you back to Taipei Station, where the other trains leave from.", stops: { mrt: "taipei" }, arrive: () => taipeiStation("byBlue") },
    hsrTainan: { kinds: ["hsr"], text: "The fast train heads south.", stops: { hsr: "tainan" }, arrive: () => tainanStation() },
    hsrTaipei: { kinds: ["hsr"], text: "The fast train runs north.", stops: { hsr: "taipei" }, arrive: () => taipeiStation("byTrain") },
    toTemple: { kinds: ["taxi"], title: "On the way to the temple", text: "The taxi stops right outside the Grand Mazu Temple, in the old part of the city.", off: "Get out at the temple", arrive: () => temple() },
    toOpera: { kinds: ["taxi"], title: "On the way to the opera", text: "The driver knows all the small streets near Hai'an Road.", off: "Get out at Hai'an Road", arrive: () => opera() },
    toTainanStation: { kinds: ["taxi"], title: "On the way to the station", text: "The high-speed rail station is out in the country, south-east of the city.", off: "Get out at the station", arrive: () => tainanStation([760, 1180]) },
    home: { kinds: ["plane"], arrive: () => { state.checkedIn = false; enter("changiGates", [2060, 650]); $("card").close(); } },
  };
  function ride(name) {
    const { kinds, title, text, off, stops, arrive } = RIDES[name];
    if (stops) return boardTrain(name);
    if (kinds[0] === "singaporeBus") return boardBus(name);
    if (kinds[0] === "plane") return boardPlane(name);
    const landing = el("button", { type: "button", class: "main", hidden: true, onclick: () => arrive() }, off);
    const views = kinds.map(kind => { const view = el("div", { class: "ride" }); view.innerHTML = PASAR_TRANSPORT.ride(kind); return view; });
    card(el("h2", {}, title), el("div", { class: "rides" }, ...views), el("p", {}, text), el("div", { class: "row" }, landing));
    setTimeout(() => { landing.hidden = false; }, SKIP_AFTER * 1000);
  }

  // ---- Real announcements
  // Clips of the real Hokkien announcements, whose words are in section 27d of dialogue.txt. To take them out, empty CLIPS and
  // delete that section and the say-*.mp3 files: the game goes back to its own voice.
  const CLIPS = {
    "clip.mrtTaipei": "say-mrt-taipei.mp3", "clip.mrtAirport": "say-mrt-airport.mp3", "clip.mrtDoors": "say-mrt-doors.mp3", "clip.mrtClosing": "say-mrt-closing.mp3",
    "clip.blueLongshan": "say-blue-longshan.mp3", "clip.blueXimen": "say-blue-ximen.mp3", "clip.blueTaipei": "say-blue-taipei.mp3",
    "clip.redShuanglian": "say-red-shuanglian.mp3", "clip.redTaipei": "say-red-taipei.mp3", "clip.redClosing": "say-red-closing.mp3",
    "clip.mrtTransfer": "say-mrt-transfer.mp3", "clip.escalator": "say-escalator.mp3",
    "clip.hsrWelcome": "say-hsr-welcome.mp3", "clip.hsrTaipei": "say-hsr-taipei.mp3", "clip.hsrTainan": "say-hsr-tainan.mp3",
    "clip.hsrReminder": "say-hsr-reminder.mp3", "clip.hsrLeft": "say-hsr-left.mp3", "clip.hsrRight": "say-hsr-right.mp3",
  };
  const CLIP_CREDITS = [["Airport MRT", "@ShippoHsuVlog", "https://hippoinwindow20.github.io/tymetro/"], ["Taipei Metro", "@ShippoHsuVlog", "https://hippoinwindow20.github.io/trtc/"], ["Taipei Metro escalator", "KHC (Kaisoou 開首)", "https://www.youtube.com/watch?v=_TFejXjkHjQ"], ["high-speed rail", "EVERYTHING TAIWAN TRAIN", "https://www.youtube.com/watch?v=n-Q35EAFEIo"]];
  // What a clip of arriving somewhere is called, and the first clip there is, or else the game's own line.
  const arriving = (train, place) => `clip.${train}${place[0].toUpperCase()}${place.slice(1)}`;
  const announced = (line, ...clips) => clips.find(id => CLIPS[id]) || line;
  function addClips() {
    for (const [id, file] of Object.entries(CLIPS)) data.lines[id].a = [{ file }];
  }
  // Things announced as you walk about, with their words on show. They wait until nobody is talking and no card is open.
  let overhead = [], showing = 0;
  const announce = (...ids) => { overhead.push(...ids.filter(Boolean)); };
  function hush() { overhead = []; showing = 0; $("announce").hidden = true; }
  function runOverhead(now, free) {
    if (showing && (!free || !player.isPlaying() && now > showing)) { showing = 0; $("announce").hidden = true; }
    if (!free || showing || !overhead.length || player.isPlaying()) return;
    const id = overhead.shift();
    if (id.startsWith("cue:")) {
      showing = now + PASAR_MUSIC.signal(id.slice(4));
      return;
    }
    const entry = data.lines[id], english = el("p", { hidden: entry.g.length > 0 }, entry.en);
    showing = now + 3500;
    $("announce").replaceChildren(el("button", { type: "button", title: "Tap to hear it again in Hokkien and see the English", onclick: () => { english.hidden = false; showing = performance.now() + 5000; speak(entry); } }, el("span", {}, "📢"), el("div", {}, hokkien(entry), english)));
    $("announce").hidden = false;
    meet(entry); speak(entry);
  }

  // ---- On board the trains
  // Each ride is a train of its own, named after where it goes. `state.trip` is the one you are on.
  // Each place the MRT goes: what the game calls it, and its name line.
  const MRT_STOPS = { taipei: ["Taipei Station", "place.taipeiStation"], airport: ["Taoyuan Airport", "place.taoyuan"], shuanglian: ["Shuanglian Station", "place.shuanglian"], longshan: ["Longshan Temple Station", "place.longshan"], ximen: ["Ximen Station", "place.ximen"] };
  const METRO_CALLS = { taipei: "train.taipei", shuanglian: "train.shuanglian", ximen: "train.ximen", longshan: "train.longshan" };
  // Each city the fast train goes to: its name, its name line, and the game's own announcement.
  const HSR_STOPS = { tainan: ["Tainan", "place.tainanStation", "train.tainan"], taipei: ["Taipei", "place.taipeiStation", "train.taipei"] };
  // ---- On the bus. The bell rings a little before the stop, or sooner if you press it. Then the doors open and you walk out.
  // After the bell the bus keeps going for `notice` seconds, and only then slows down.
  const BUS = { ride: 24, notice: 3.5, slowing: 4.5, fastest: 420 };
  function boardBus(name) {
    state.bus = { name, stop: RIDES[name].stop, phase: "run", deck: 0, left: BUS.ride, speed: 0, gone: 0, gap: 0, rung: false };
    enter("onBus"); $("card").close();
  }
  // At Promenade you step off one bus and on to the next.
  function changeBus(name) {
    const { number, stop } = RIDES[name];
    boardBus(name);
    card(closeCross(), el("h2", {}, "Change at Promenade"), el("p", {}, `You got off at Promenade, and the ${number} came a few minutes later. You're on it now. It goes to ${stop === "Blk 502" ? "Block 502" : stop}.`), el("button", { type: "button", class: "main", onclick: () => $("card").close() }, "OK"));
  }
  // The routes that stop here and go to places in the game, as on the panels at a real stop. The pole has every number.
  function readRoutes(who) {
    const number = text => el("b", { class: "service" }, text);
    card(closeCross(), el("h2", {}, "Bus routes"), el("ul", { class: "routes" }, ...ROUTES[who].map(([first, to, second, end]) => el("li", {}, number(first), el("span", {}, to), ...(second ? [el("i", {}, "then"), number(second), el("span", {}, end)] : [])))));
  }
  function ringBell() {
    const { bus } = state;
    if (!bus || bus.rung) return;
    bus.rung = true; bus.left = Math.min(bus.left, BUS.slowing + BUS.notice);
    if (PASAR_MUSIC.isOn()) Object.assign(new Audio("say-bus-bell.mp3"), { volume: PASAR_MUSIC.loudness() }).play().catch(() => announce("cue:bus")); // the made-up bell if it cannot play
    refresh();
  }
  function climb(deck) { state.bus.deck = deck; enter("onBus", [PASAR_BUS.stairs(), 690]); arrivedAt = 1; if (!deck && state.bus.phase === "arrived") openBus(); }
  function openBus() { const shut = solids.indexOf(PASAR_BUS.gate); if (shut >= 0) solids.splice(shut, 1); open = null; }
  function getOffBus() { const { name } = state.bus; RIDES[name].arrive(); }
  function runBus(seconds, free) {
    const { bus } = state;
    if (state.scene !== "onBus" || !bus) return;
    if (free && bus.phase === "run") {
      bus.left = Math.max(0, bus.left - seconds);
      if (bus.left < BUS.slowing + BUS.notice) ringBell();
      bus.speed = bus.left < BUS.slowing ? BUS.fastest * bus.left / BUS.slowing : Math.min(BUS.fastest, bus.speed + 190 * seconds);
      bus.gone += bus.speed * seconds;
      if (!bus.left) { bus.phase = "arrived"; openBus(); refresh(); }
    }
    bus.gap = Math.max(0, Math.min(1, bus.gap + (bus.phase === "arrived" ? 1.4 : -1.4) * seconds));
    const { way } = busLook(), ahead = BUS.fastest * bus.left ** 2 / BUS.slowing / 2, sliding = !still.matches || bus.phase === "arrived"; // how far the stop is while the bus slows down
    document.querySelectorAll("#world .leaf").forEach((leaf, i) => leaf.setAttribute("transform", `translate(${(i ? 70 : -70) * bus.gap} 0)`));
    $("outside")?.setAttribute("transform", `translate(${sliding ? way > 0 ? -(bus.gone % 800) : bus.gone % 800 - 800 : -800} 0)`);
    $("busStopOutside")?.setAttribute("transform", `translate(${bus.left < BUS.slowing && sliding ? way * ahead : 3000} 0)`);
    $("world").classList.toggle("bellrung", bus.rung);
    if (bus.phase === "arrived" && !bus.deck && free && y < 534) getOffBus();
  }
  const busQuest = () => { const { phase, name, rung } = state.bus, { off } = RIDES[name]; return phase === "arrived" ? `${off}.` : rung ? "The bus is stopping." : "Ring the bell for your stop."; };

  // ---- On the plane. It waits for you to sit in your own seat, then it takes off, drinks come round, and it lands. `state.flight.phase` is boarding, taxi,
  // climb, cruise, descend, land or arrived. Nobody gets up while the seat belt sign is on, and it doesn't come down until you are back in a seat.
  const FLIGHT = { taxi: 7, climb: 7, cruise: 40, descend: 8, land: 5 }, NEXT = { taxi: "climb", climb: "cruise", cruise: "descend", descend: "land", land: "arrived" };
  const inMySeat = () => Boolean(perch) && perch.x === PASAR_PLANE.seatAt(PASAR_PLANE.MINE) && perch.base < 600;
  const belted = () => state.scene === "onPlane" && Boolean(perch) && ["taxi", "climb", "descend", "land"].includes(state.flight?.phase);
  const canNap = () => state.scene === "onPlane" && Boolean(perch) && state.flight?.phase === "cruise";
  function boardPlane(name) {
    state.flight = { name, phase: "boarding", left: 0, speed: 0, gone: 0, high: 0, gap: 1 };
    enter("onPlane"); $("card").close(); face($("me"), 0, 1);
  }
  function setPhase(phase) {
    const { flight } = state;
    Object.assign(flight, { phase, left: FLIGHT[phase] || 0 });
    if (phase === "taxi") announce("cue:departure", "cabin.belt");
    if (phase === "descend") announce("cue:departure", "cabin.landing");
    if (phase === "arrived") announce("cue:arrival", flight.name === "home" ? "cabin.singapore" : "cabin.taiwan");
    repaint(); planeGate();
  }
  function planeGate() {
    const at = solids.indexOf(PASAR_PLANE.gate), shut = state.flight.phase !== "arrived";
    if (shut && at < 0) solids.push(PASAR_PLANE.gate);
    if (!shut && at >= 0) solids.splice(at, 1);
    open = null;
  }
  function runPlane(seconds, free) {
    const { flight } = state;
    if (state.scene !== "onPlane" || !flight) return;
    const { phase } = flight, going = phase === "climb" || phase === "cruise" || phase === "descend";
    if (free) {
      if (phase === "boarding" && inMySeat()) return setPhase("taxi");
      if (phase in FLIGHT && (phase === "cruise" || perch)) {
        flight.left -= seconds;
        if (flight.left <= 0) return setPhase(NEXT[phase]);
      }
      // You are spoken to: first about a drink, then by the passenger in front.
      if (canNap() && !overhead.length && !showing) {
        const spent = FLIGHT.cruise - flight.left, who = spent > 2 && !flight.served ? "cabin" : spent > 7 && !flight.chatted ? "flyer" : null;
        if (who) return void talk(who);
      }
    }
    const top = 900, want = phase === "taxi" ? top * (1 - flight.left / FLIGHT.taxi) ** 2 : going ? top : phase === "land" ? top * Math.max(0, flight.left) / FLIGHT.land : 0;
    flight.speed += (want - flight.speed) * Math.min(1, seconds * 4); flight.gone += flight.speed * seconds;
    const part = 1 - Math.max(0, flight.left) / (FLIGHT[phase] || 1), ease = part * part * (3 - 2 * part);
    flight.high = phase === "climb" ? ease : phase === "cruise" ? 1 : phase === "descend" ? 1 - ease : 0;
    flight.gap = Math.max(0, Math.min(1, flight.gap + (phase === "boarding" || phase === "arrived" ? 1.2 : -1.2) * seconds));
    const slid = still.matches ? 0 : flight.gone % 800, lean = still.matches ? 0 : Math.sin(Math.PI * part) * (phase === "climb" ? 5 : phase === "descend" ? -3 : 0);
    $("ground")?.setAttribute("transform", `translate(${-slid} ${flight.high * 560})`);
    $("tilt")?.setAttribute("transform", `rotate(${lean} 1320 340)`);
    $("clouds")?.setAttribute("transform", `translate(${still.matches ? 0 : -(flight.gone * .5 % 800)} ${(flight.high - 1) * 260})`);
    $("planeDoor")?.setAttribute("transform", `translate(${-112 * flight.gap} 0)`);
    $("planeDoor")?.setAttribute("opacity", 1 - flight.gap);
    if (phase === "arrived" && free && y < 534) getOffPlane();
  }
  const getOffPlane = () => { const { flight } = state; if (flight?.phase === "arrived") RIDES[flight.name].arrive(); };
  // Sleeping takes you straight to the landing.
  function nap() {
    $("stage").animate([{ opacity: 1 }, { opacity: 0, offset: .4 }, { opacity: 0, offset: .6 }, { opacity: 1 }], 1600);
    setTimeout(() => { if (canNap()) state.flight.left = 0; }, 800);
  }
  async function talkCabin() {
    const { flight } = state;
    if (flight.phase === "boarding") {
      await reply("cabin", "cabin.hello", ["me.seatWhere"]);
      if (await choose("cabin", "cabin.seat", ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("cabin", "thanks");
      flight.knows = true;
    } else if (flight.phase === "cruise" && !flight.served) {
      flight.served = true;
      if (await reply("cabin", "cabin.drink", ["me.teaPlease", "me.coffeePlease", "me.noThanks"]) === "me.noThanks") { manners("cabin", "polite"); return say("cabin", "cabin.never"); }
      await say("cabin", "cabin.here");
    } else await say("cabin", "cabin.never");
  }
  async function talkFlyer() {
    const { flight } = state;
    flight.chatted = true;
    if (flight.name === "home") {
      await reply("flyer", "flyerSg.back", ["me.tasty", "me.amFull"]);
      return say("flyer", "flyerSg.home");
    }
    await reply("flyer", "flyer.hello", ["me.holiday", "me.visit"]);
    if (await reply("flyer", "flyer.eat", ["me.ok", "me.noOyster"]) === "me.noOyster") await say("flyer", "flyer.dou");
  }
  function planeQuest() {
    const { phase, knows } = state.flight || {};
    if (phase === "boarding") return perch ? "This isn't your seat. Ask the flight attendant." : knows ? `Sit in seat ${PASAR_PLANE.MINE}, by the window.` : "Ask the flight attendant where your seat is.";
    if (phase === "arrived") return "You've landed. The door at the front is open: step out.";
    return phase === "cruise" ? "Enjoy the flight, or sleep until you land." : perch ? "The seat belt sign is on. Stay in your seat." : "You're about to land. Sit down.";
  }

  const onTrain = () => state.scene === "onMrt" || state.scene === "onHsr";
  const goingTo = () => state.scene === "onHsr" ? HSR_STOPS[state.trip.to][0] : MRT_STOPS[state.trip.to][0];
  const rideName = () => state.trip && onTrain() ? `${state.scene === "onHsr" ? "High-speed rail" : "MRT"} to ${goingTo()}` : "";
  const SEAT_LINES = { 5: ["crew.seat5", "seat.is5"], 8: ["crew.seat8", "seat.is8"], 10: ["crew.seat10", "seat.is10"] };
  const pick = list => list[Math.floor(Math.random() * list.length)];
  function boardTrain(name) {
    const { kinds: [kind], stops, line } = RIDES[name], to = stops[kind], fast = kind === "hsr";
    state.ticket = null;
    state.trip = { name, to, line, phase: "boarding", wait: fast ? 2.5 : .25, left: fast ? 45 : 30, speed: 0, gone: 0, open: true, gap: 1, ...(fast ? { seat: pick([5, 8, 10]), mine: name === "hsrTaipei" } : {}) }; // on the way to Taipei nobody is in your seat
    enter(fast ? "onHsr" : "onMrt");
    openDoors(true);
    // Each metro has its own call for the closing doors, and the warning sound is the Airport MRT's.
    if (line) announce(announced(null, "clip.redClosing")); // the Red and Blue Lines share Taipei Metro's
    else if (!fast) announce(announced(null, "clip.mrtClosing"), "cue:airport");
  }
  // The train stands with its doors open, leaves, runs for a while, slows into the station and opens its doors. Talking or
  // reading a card holds back the station, not the land outside. Speeds are in map units a second.
  const FASTEST = { onMrt: 360, onHsr: 720 }, SLOWING = 5, APPROACH = 2700;
  // You can only skip ahead once the doors have been shut for `SKIP_AFTER` seconds. A taxi waits as long before you can get out.
  const SKIP_AFTER = 3, skippable = () => state.trip?.phase === "run" && (state.trip.shut || 0) >= SKIP_AFTER;
  const doorAction = () => state.trip?.phase === "arrived" ? "Get off" : skippable() ? "Skip ahead to the station" : "Wait here";
  const trainGate = () => (state.scene === "onHsr" ? fastCar() : metroCar()).gate;
  function openDoors(wide) {
    const { trip } = state, at = solids.indexOf(trainGate()), shut = !(wide && trip.phase === "arrived"); // you can only walk out on arriving
    trip.open = wide;
    if (shut && at < 0) solids.push(trainGate());
    if (!shut && at >= 0) solids.splice(at, 1);
    open = null;
  }
  // Queue the longer messages while still cruising. Skip keeps the station and door calls.
  function approachStation(trip, fast) {
    const metro = trip.line, a1 = trip.name === "mrtTaipei";
    const lead = fast ? 13 : a1 ? 14 : metro && trip.to === "taipei" ? 4 : 0;
    if (!trip.called && trip.left <= lead) {
      trip.called = true;
      const fallback = fast ? HSR_STOPS[trip.to][2] : metro ? METRO_CALLS[trip.to] : "train.arrived";
      if (fast) announce("cue:arrival");
      if (a1 && !trip.skip) announce(announced(null, "clip.mrtTransfer"));
      announce(announced(fallback, arriving(fast ? "hsr" : trip.line || "mrt", trip.to)));
      if (fast && !trip.skip) announce(announced(null, "clip.hsrReminder"));
    }
    if (trip.left <= 0) {
      trip.phase = "slow";
      trip.ahead = APPROACH;
    }
  }
  function announceDoors(fast) {
    if (fast) announce(announced(null, fastCar().way > 0 ? "clip.hsrLeft" : "clip.hsrRight"));
    else if (!state.trip.line) announce(announced(null, "clip.mrtDoors"));
  }
  function runTrain(seconds, free) {
    const { trip } = state;
    if (!trip || !onTrain()) return;
    const top = FASTEST[state.scene], braking = top * SLOWING / 2;
    if (trip.phase === "boarding") {
      if (free && !overhead.length && !showing && (trip.wait -= seconds) <= 0) {
        openDoors(false);
        if (!trip.gap) {
          trip.phase = "run";
          if (state.scene === "onHsr") announce("cue:departure", announced(null, "clip.hsrWelcome"));
        }
      }
    } else if (trip.phase === "run") {
      trip.shut = (trip.shut || 0) + seconds;
      trip.speed = Math.min(top, trip.speed + top / 4 * seconds);
      trip.gone += trip.speed * seconds;
      if (free && (trip.skip || !disputing())) {
        trip.left -= seconds;
        approachStation(trip, state.scene === "onHsr");
      }
    } else if (trip.phase === "slow") {
      trip.speed = Math.min(trip.speed + top / 4 * seconds, trip.ahead < braking ? Math.max(14, top * Math.sqrt(trip.ahead / braking)) : top);
      const moved = Math.min(trip.ahead, trip.speed * seconds);
      trip.ahead -= moved; trip.gone += moved;
      if (!trip.doorCall && trip.ahead <= braking) {
        trip.doorCall = true;
        announceDoors(state.scene === "onHsr");
      }
      if (trip.ahead < .5) {
        trip.speed = 0;
        // A stalled audio request must never trap the player at the platform.
        if (free) trip.stopped = (trip.stopped || 0) + seconds;
        if ((!overhead.length && !player.isPlaying()) || trip.stopped >= 12) {
          if (trip.stopped >= 12) { hush(); player.stop(); }
          trip.phase = "arrived"; trip.ahead = 0; openDoors(true); refresh();
        }
      }
    }
    // The doors take a moment to slide, and the train waits for them.
    trip.gap = Math.max(0, Math.min(1, trip.gap + (trip.open ? 1.6 : -1.6) * seconds));
    document.querySelectorAll("#world .leaf").forEach((leaf, i) => leaf.setAttribute("transform", `translate(${(i ? 62 : -62) * trip.gap} 0)`));
    // The land repeats every 800. The platform slides away behind you, and the next one comes to meet you.
    const way = (state.scene === "onHsr" ? fastCar() : metroCar()).way; // 1 for a train going right, which sees the land go left
    const platform = trip.phase === "slow" || trip.phase === "arrived" ? -trip.ahead : trip.gone, sliding = !still.matches;
    $("outside")?.setAttribute("transform", `translate(${sliding ? way > 0 ? -(trip.gone % 800) : trip.gone % 800 - 800 : -800} 0)`);
    $("platform")?.setAttribute("transform", `translate(${sliding ? -way * Math.max(-3000, Math.min(3000, platform)) : trip.speed ? 3000 : 0} 0)`);
    if (trip.phase === "arrived" && y < 534) getOff();
    else if (trip.phase === "arrived" && free && RIDES[trip.name].onward && (trip.dwell = (trip.dwell || 0) + seconds) > DWELL) stayOn();
    else if (free && state.scene === "onHsr") {
      const { way: ahead, ends } = fastCar(), side = x > ends[1] - 38 ? ahead : x < ends[0] + 38 ? -ahead : 0;
      if (side > 0 && here().includes("next")) changeCar(1);
      if (side < 0 && here().includes("back")) changeCar(-1);
    }
  }
  // Whoever is still on board when a train has stood at its stop for `DWELL` seconds goes on to the next one in the same carriage.
  const DWELL = 9;
  function stayOn() {
    const name = RIDES[state.trip.name].onward, { stops, line } = RIDES[name];
    if (y < 566) y = state.y = 566; // out of the way of the doors
    state.trip = { name, to: stops.mrt, line, phase: "boarding", wait: .25, left: 20, speed: 0, gone: 0, open: true, gap: 1 };
    openDoors(true); announce(announced(null, "clip.redClosing"));
    repaint();
  }
  function atDoors() {
    if (state.trip?.phase === "arrived") return getOff();
    if (skippable()) Object.assign(state.trip, { skip: true, left: 0 });
  }
  function getOff() {
    const { name } = state.trip;
    player.stop();
    state.arrival = name;
    toPlatform(PASAR_PLATFORM.ARRIVE[name], true);
  }
  // Drawing the scene again makes new figures, so they are turned the way they were facing.
  const repaint = () => { const faced = ["me", "gran"].map(id => [id, $(id).getAttribute("class").match(/face-\w+/)[0], $(id).dataset.flip]); paint(); for (const [id, view, flip] of faced) { $(id).classList.remove("face-front"); $(id).classList.add(view); if (flip) $(id).dataset.flip = flip; } if (onTrain()) openDoors(state.trip.open); nearNow = null; place(); refresh(); };
  async function talkRider() {
    const { trip } = state;
    if (await reply("rider", null, ["me.stopsAirport", "me.stopsShuanglian", "me.stopsTaipei"], "You're going to Shuanglian Station. What do you ask?") !== "me.stopsShuanglian") return say("rider", "rider.notThere");
    // The ride passes Zhongshan halfway through, without a playable stop.
    const answer = trip.phase === "arrived" ? "rider.here" : trip.left > 15 ? "rider.two" : "rider.one";
    if (await choose("rider", answer, ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("rider", "thanks");
    trip.asked = true;
  }
  async function talkElder() {
    const { trip } = state;
    if (trip.seated) return say("elder", "elder.thanks");
    await reply("elder", null, ["me.offerSeat"], "She is standing, and there is an empty seat. What do you say?");
    if (await choose("elder", "elder.no", ["me.ok", "me.insist"]) === "me.ok") return; // she only refused to be polite, so she is still standing
    trip.seated = true; manners("elder", "seat"); repaint();
    await say("elder", "elder.thanks");
  }
  async function talkCrew() {
    await reply("crew", null, ["me.whereSeat"], "You have a ticket, but you don't know where to sit. What do you ask?");
    if (await choose("crew", SEAT_LINES[state.trip.seat][0], ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("crew", "thanks");
    state.trip.knows = true;
  }
  async function talkSeat(number) {
    const { trip } = state, who = `seat${number}`;
    if (trip.mine && number === trip.seat) return sitDown();
    if (trip.dispute === "here" && number === trip.seat) return settle();
    if (await reply(who, null, ["me.mySeat", "me.seat"], "Someone is sitting here. What do you say?") === "me.seat" || trip.dispute === "fined") return say(who, "seat.taken");
    if (number !== trip.seat) return say(who, SEAT_LINES[number][1]);
    // The passenger won't move. Keep calm and fetch the conductor, or lose your temper.
    let answer = await choose(who, "seat.no", ["me.myTicket", "me.getUp"]);
    if (answer === "me.myTicket") answer = await choose(who, "seat.wont", ["me.callHelp", "me.getUp"]);
    if (answer === "me.getUp") answer = await choose(who, "seat.tryMe", ["me.callHelp", "me.fight"]);
    if (answer === "me.fight") return brawl();
    trip.dispute = "fetch"; repaint();
  }
  // With the conductor beside you: a kind word settles it, and a fight ends in a fine.
  async function settle() {
    const { trip } = state, who = `seat${trip.seat}`;
    await say("chief", "chief.tickets"); await say("chief", "chief.theirs");
    let answer = await reply(who, "seat.still", ["me.slowly", "me.noQuarrel", "me.getUp"]);
    if (answer === "me.getUp") answer = await choose(who, "seat.tryMe", ["me.noQuarrel", "me.fight"]);
    if (answer === "me.fight") return brawl();
    manners(who, "calm");
    if (await choose(who, "seat.sorry", ["me.ok", "me.noProblem"]) === "me.noProblem") manners(who, "polite");
    trip.mine = true; trip.dispute = "settled"; repaint();
  }
  const FINE = 300;
  async function brawl() {
    const { trip } = state, x = fastCar().seats[trip.seat], due = Math.min(FINE, state.twd), left = state.twd - due;
    trip.dispute = "fined"; // from here on there is no way out of it
    $("actions").replaceChildren(); $("line").replaceChildren(el("p", {}, "You grab each other, and it turns into a fight."));
    $("world").insertAdjacentHTML("beforeend", `<g transform="translate(${x} 560)"><g class="brawl">${[[-70, 0, 46], [-30, -46, 50], [34, -50, 52], [76, -4, 46], [36, 38, 48], [-34, 40, 48], [0, 0, 66]].map(([dx, dy, r]) => `<circle cx="${dx}" cy="${dy}" r="${r}" fill="#efe9dc" stroke="#b9ad92" stroke-width="4"/>`).join("")}<circle r="70" fill="#efe9dc"/>${[[-62, -58, "#f0c419"], [70, -62, "#d9452f"], [88, 34, "#f0c419"], [-84, 40, "#d9452f"], [4, -14, "#f0c419"]].map(([dx, dy, colour]) => `<path transform="translate(${dx} ${dy})" d="M0-24L6-7 24-7 10 4 15 22 0 11-15 22-10 4-24-7-6-7z" fill="${colour}" stroke="#2b2136" stroke-width="3" stroke-linejoin="round"/>`).join("")}</g></g>`);
    await new Promise(done => setTimeout(done, 1800));
    document.querySelector(".brawl")?.parentNode.remove();
    try {
      await say("chief", "chief.stop");
      let change = null;
      if (due === FINE) while (change === null) change = await pay("chief", "chief.fine", FINE);
      else { await say("chief", "chief.fine"); state.twd = left; refresh(); }
      const sorry = reply("chief", "chief.stop", ["me.sorry"]);
      showChange(change);
      await sorry;
    } finally { // walking away does not get you out of the fine
      state.twd = left; repaint();
      card(el("h2", {}, "You were fined"), el("p", {}, `Fighting on a train is against the law. ${due === FINE ? `You paid a fine of NT$${FINE}` : `The fine is NT$${FINE}, so you handed over all the money you had`}, and the conductor makes you stand for the rest of the way.`), el("p", {}, "It was your seat, too. Next time, stay calm and let the conductor settle it."), closeButton("Oh no"));
    }
  }
  async function talkChief() {
    const { trip } = state;
    if (trip.dispute === "here") return settle();
    if (await reply("chief", null, ["me.inMySeat", "me.whereSeat"], "You've found the conductor. What do you say?") === "me.whereSeat") return say("chief", SEAT_LINES[trip.seat][0]);
    manners("chief", "calm");
    await say("chief", "chief.come");
    trip.dispute = "here"; trip.car = 0;
    changeCar(0, [fastCar().seats[trip.seat] - 10, 690]);
    card(el("h2", {}, "Back at your seat"), el("p", {}, "The conductor walks back through the carriages with you. The passenger still hasn't moved."), closeButton("Settle it"));
  }
  async function talkFolk() {
    const { trip } = state;
    if (trip.past?.[trip.car]) return say("folk", "folk.sure");
    await reply("folk", null, ["me.letMe"], "Suitcases are blocking the way. What do you say?");
    if (await choose("folk", "folk.sure", ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("folk", "thanks");
    trip.past = { ...trip.past, [trip.car]: true }; repaint();
  }
  // Through the end of the carriage into the one next to it.
  function changeCar(step, at = null) {
    const { trip } = state;
    trip.car = (trip.car || 0) + step;
    [x, y] = at || [carEnd(-step) + step * fastCar().way * 78, 772]; [state.x, state.y] = [x, y];
    perch = null; stop(); camera = null; repaint(); face($("me"), at ? 0 : step * fastCar().way, at ? -1 : 0);
  }
  function sitDown() {
    const { trip } = state, { seats: places, way } = fastCar(), cx = places[trip.seat];
    sitOn({ x: cx, y: 586, base: 592, view: "side", way, from: [cx, 640] });
    if (trip.bento) trip.ate = true;
    refresh();
  }
  async function talkCart() {
    const { trip } = state;
    if (trip.bento) return say("cart", "cart.paid");
    for (let heard = "cart.hello", asked = false;;) {
      const answer = await reply("cart", heard, [...(asked ? [] : ["me.inside"]), "me.takeOne", "me.noThanks"]);
      if (answer === "me.noThanks") { manners("cart", "polite"); return say("cart", "cart.never"); }
      if (answer === "me.takeOne") break;
      asked = true; heard = "cart.inside";
    }
    const change = await pay("cart", "cart.price", 100);
    trip.bento = true; refresh();
    await closing("cart", change, "me.thanksMiss");
  }
  async function talkMate() {
    if (await choose("mate", "taro.whereFrom", ["me.threeDays", "me.singaporean"]) === "me.threeDays") return say("mate", "taro.askFrom");
    await choose("mate", "mate.view", ["me.view"]);
    state.trip.chatted = true;
  }
  // The one button a small game needs. The spacebar presses it wherever the focus is, and its label says so where there is a keyboard.
  const touch = matchMedia("(hover: none) and (pointer: coarse)"), PRESS = () => touch.matches ? "tap the button" : "press the spacebar";
  const spaceButton = (label, onclick, more = "") => el("button", { type: "button", class: `main ${more}`, "data-space": "", onclick }, label, touch.matches ? null : el("kbd", {}, "Space"));
  // Lifting the suitcase: every press heaves it up a little, and it sinks between presses. After a while it sinks less, so
  // that anyone can get it up there in the end.
  const HEAVE = .075, SINK = .17, PATIENCE = 12;
  function liftCase() {
    const { trip } = state, scene = el("div", { class: "lift" }), bar = el("i"), hint = el("p", { "aria-live": "polite" }, `It's heavy! ${PRESS()[0].toUpperCase()}${PRESS().slice(1)} again and again, as fast as you can.`);
    scene.innerHTML = `<svg viewBox="0 0 360 330" aria-hidden="true">${PASAR_TRAIN.closeUp({ rect })}<g transform="translate(92 316) scale(1.3)">${figure(dress(LOOKS.me, state.wear)).side}</g><path id="arms" fill="none" stroke="${LOOKS.me.skin}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const lifted = scene.querySelector("#lifted"), arms = scene.querySelector("#arms");
    let height = 0, spent = 0, before = performance.now();
    const draw = () => {
      const base = 312 - 152 * height;
      lifted.setAttribute("transform", `translate(0 ${base})`);
      arms.setAttribute("d", `M104 206Q${134 - 10 * height} ${(206 + base - 26) / 2 + 26} 182 ${base - 26}`);
      bar.style.width = `${height * 100}%`;
    };
    const lift = spaceButton("Lift!", () => {
      if (trip.stowed) return;
      height = Math.min(1, height + HEAVE);
      draw();
      if (height < 1) return;
      trip.stowed = true; noteQuests(); repaint();
      hint.textContent = "Up it goes! Your suitcase is on the top shelf.";
      buttons.replaceChildren();
      setTimeout(() => { if (scene.isConnected && $("card").open) $("card").close(); }, 1100);
    }, "heave");
    const buttons = el("div", { class: "row" }, lift);
    const sink = now => {
      if (trip.stowed || !$("card").open || !scene.isConnected) return;
      const seconds = Math.min(.1, (now - before) / 1000);
      before = now;
      if (height) { spent += seconds; height = Math.max(0, height - SINK * Math.max(0, 1 - Math.max(0, spent - PATIENCE) / PATIENCE) * seconds); draw(); }
      requestAnimationFrame(sink);
    };
    const line = data.lines["me.heavy"];
    draw();
    card(closeCross(), el("h2", {}, "Up on the rack"), el("div", { class: "says" }, listen(line), hokkien(line), el("span", {}, line.en)), scene, el("div", { class: "meter", "aria-hidden": "true" }, bar), hint, buttons);
    lift.focus(); meet(line); speak(line);
    requestAnimationFrame(sink);
  }
  function trainQuest() {
    const { trip } = state, tick = ([want, done]) => `${done ? "✓" : "○"} ${want}`;
    if (!trip) return "";
    if (trip.phase === "arrived" && RIDES[trip.name].onward) return `This is ${goingTo()}. Get off here, or stay on for ${MRT_STOPS[RIDES[RIDES[trip.name].onward].stops.mrt][0]}.`;
    if (trip.phase === "arrived") return `You've arrived at ${goingTo()}. The doors are open: step out.`;
    if (trip.dispute === "fetch") return inCar(3) ? "The conductor is at the far end of this carriage." : `Someone won't leave your seat. Find the conductor, ${3 - (trip.car || 0)} carriage${trip.car === 2 ? "" : "s"} along.`;
    if (trip.dispute === "here") return "The conductor is with you. Settle it with the passenger in your seat.";
    return { ...(state.luggage && { mrtTaipei: [["lift your suitcase onto the rack", trip.stowed]] }), mrtAirport: [["offer your seat to the old lady", trip.seated]], redShuanglian: [["ask how many stops", trip.asked]],
      hsrTainan: [trip.dispute === "fined" ? ["your seat: you were fined", false] : ["find your seat", trip.mine]], hsrTaipei: [[trip.bento ? `eat it in your seat, number ${trip.seat}` : "buy a bento", trip.ate], ["talk to seat 7", trip.chatted]] }[trip.name]?.map(tick).join("  ") || `On the way to ${goingTo()}.`;
  }
  // ---- Helping people in the stations
  async function talkLost() {
    if (state.helped.lost) return await offerAgain("lost", "lost.thanks") && talkLost();
    if (await choose("lost", "lost.where", ["me.onLeft", "me.onRight"]) !== "me.onLeft") return say("lost", "lost.none");
    state.helped.lost = true; manners("lost", "help");
    await say("lost", "lost.thanks");
  }
  async function talkPorter() {
    if (state.helped.porter) return await offerAgain("porter", "porter.thanks") && talkPorter();
    if (!state.helped.carrying) { await reply("porter", null, ["me.help"], "He is struggling with a big suitcase. What do you say?"); await say("porter", "porter.heavy"); }
    await choose("porter", "porter.bus", ["me.ok"]);
    state.helped.carrying = true; repaint();
  }
  async function putLuggage() {
    Object.assign(state.helped, { carrying: false, porter: true }); manners("porter", "help"); repaint();
    await say("porter", "porter.thanks");
  }
  async function takeSingaporeBus(who) {
    if (shopping() || state.pasar?.stage === "home") return notNow("Not now", "Ā-mà wants to get her groceries home first.");
    if (state.clinic?.stage === "home") return notNow("Ā-mà wants to go home", "Take her up to her flat in Block 503 first.");
    const { to } = PASAR_STREET.bus;
    if (together()) return to === "clinic" ? busToClinic(who) : say("ama", "ama.notThisBus");
    if (await reply(who, own(who, "on"), ["me.ok", "me.noThanks"]) === "me.ok") ride(to === "clinic" ? "clinicAlone" : "changi");
  }
  async function takeBusFromChangi() {
    if (await reply("busChangi", "busChangi.on", ["me.ok", "me.noThanks"]) === "me.ok") ride("fromChangi");
  }
  const inTaoyuan = () => ["airportEntry", "airportBags", "airport", "airportDepart", "airportGate"].includes(state.scene);
  const inChangi = () => ["changiStop", "changi", "changiGates"].includes(state.scene);
  function changi() {
    state.checkedIn = false;
    enter("changiStop"); $("card").close();
  }
  async function checkIn() {
    if (state.checkedIn) return void await choose("checkin", "checkin.done", ["me.thanksMiss"]);
    const to = await reply("checkin", "checkin.where", ["me.goTainan", "me.goTaipei", "me.noThanks"]);
    if (to === "me.noThanks") return;
    if (to === "me.goTainan") return say("checkin", "checkin.notThere");
    await choose("checkin", "checkin.passport", ["me.passportHere"]);
    state.luggage = await choose("checkin", "checkin.luggage", ["me.yesHave", "me.noHave"]) === "me.yesHave";
    await choose("checkin", "checkin.window", ["me.window", "me.either"]);
    state.checkedIn = true; refresh();
    if (await choose("checkin", "checkin.done", ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("checkin", "thanks");
  }
  const checkInFirst = () => card(el("h2", {}, "Check in first"), el("p", {}, inTaoyuan() ? "The counter for Singapore is in the middle of the hall, under the blue sign." : "The check-in counter is on the left of the departure hall, under the purple sign."), closeCross());
  async function toGate(who) {
    if (!checked()) return checkInFirst();
    if (who === "gateLeft") return say(who, "gate.wrong");
    if (admin()) return ride("taiwan");
    await choose(who, "gate.ticket", ["me.passportHere"]);
    state.checkedIn = false;
    ride("taiwan");
  }
  // `ways` gives the ride for each destination that can be named here.
  async function takeTaxi(who, ways) {
    const to = await reply(who, own(who, "where"), [...Object.keys(ways), "me.noThanks"]);
    if (to === "me.noThanks") return;
    await say(who, own(who, "on"));
    ride(ways[to]);
  }
  async function checkInTaoyuan() {
    if (state.checkedIn) return void await choose("departures", "checkin.done", ["me.thanksMiss"]);
    if (await reply("departures", "departures.where", ["me.goSingapore", "me.noThanks"]) === "me.noThanks") return;
    await reply("departures", "departures.passport", ["me.passportHere"]);
    state.checkedIn = true; refresh();
    if (await choose("departures", "checkin.done", ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("departures", "thanks");
  }
  async function boardForSingapore() {
    if (admin()) return ride("home");
    await choose("tpeGate", "gate.ticket", ["me.passportHere"]);
    ride("home");
  }
  // Crunchy curls made of peas, with the name half hidden behind the rack
  const SNACK = 35;
  function buySnack() {
    const bag = colour => { const art = el("div", { class: "snack" }); art.innerHTML = `<svg viewBox="-50 -52 100 104" aria-hidden="true">${PASAR_AIRPORT.snack(0, 0, 1, colour)}</svg>`; return art; };
    const buy = el("button", { type: "button", class: "main", disabled: state.twd < SNACK, onclick: () => {
      state.twd -= SNACK; refresh();
      card(el("h2", {}, "Crunch"), bag("#d9452f"), el("p", {}, "Salty, garlicky, and gone in two minutes. You still didn't see what they're called."), closeCross());
    } }, `Buy a bag (NT$${SNACK})`);
    card(el("h2", {}, "The snack machine"), bag("#d9452f"), el("p", {}, "Crunchy little curls made from peas. The rack covers part of the name, whichever way you lean."), el("div", { class: "row" }, buy), closeCross());
  }
  function backToAirport() {
    Object.assign(state, { ticket: null, passed: true, twd: Math.max(state.twd, 1500) });
    enter("airport", [1408, 690]); $("card").close();
  }
  function taipeiStation(by = "byAirport") {
    Object.assign(state, { ticket: null, twd: Math.max(state.twd, 1700) });
    enter("taipeiStation", Object.values(PASAR_HSR.taipei[by])); $("card").close();
  }
  function ximen(by) {
    enter("ximen", Object.values(PASAR_XIMEN.station[by])); $("card").close();
  }
  function longshan() {
    enter("longshan"); $("card").close();
  }
  function shuanglian() {
    enter("shuanglian"); $("card").close();
  }
  async function talkGateStaff() {
    const asked = await reply("gateStaff", null, ["me.whereNight", "me.whereMarket"], "Which market are you looking for? Ask the way.");
    if (await choose("gateStaff", asked === "me.whereNight" ? "shuang.exit" : "shuang.market", ["me.ok", "me.thanksMiss"]) === "me.thanksMiss") manners("gateStaff", "thanks");
    state.helped.exit = true;
  }
  function tainanStation(at = Object.values(PASAR_HSR.tainan.byTrain)) {
    Object.assign(state, { ticket: null, twd: Math.max(state.twd, 1700) });
    enter("tainanStation", at); $("card").close();
  }
  // How to reach another place on the map from here.
  const ROADS = {
    flat: { corridor: "go out of the front door", bedroom: "go through the bedroom door" },
    bedroom: { flat: "go out of the bedroom door" },
    corridor: { flat: "go in at Ā-mà's door", deck: "take the lift down to the ground floor" },
    lift: { deck: "press 1 for the ground floor", corridor: `press ${TOP} for Ā-mà's floor` },
    deck: { corridor: `take the lift up to floor ${TOP}`, market: "walk through to the hawker centre, on the right", mart: "go into the supermarket, between the pillars" },
    mart: { deck: "go out to the void deck" },
    busStop: { market: "take the covered walkway beside Block 502 to the hawker centre", clinicStop: "cross at the lights, and take bus 99 from Block 454 to the clinic", changiStop: "cross at the lights, take bus 502 from Block 454, and change to the 36 at Promenade" },
    market: { deck: "go into the void deck at the far left", wet: "go through the doorway in the back row", busStop: "take the covered walkway at the back, on the right, to the bus stop" },
    wet: { market: "go through the doorway in the back row" },
    clinic: { clinicStop: "go out of the front doors" },
    clinicStop: { clinic: "go in at the front doors", busStop: "cross at the lights, and take bus 99 from the stop across the road" },
    changiStop: { busStop: "take bus 36 from the stop, and change to the 502 at Promenade", changi: "take the lift up to the departure hall" },
    changi: { changiStop: "take the lift down to the bus stop", changiGates: "check in, and go through to the gates" },
    changiGates: { changi: "go out through Arrivals", airportEntry: "fly to Taoyuan, from the gate on the right" },
    airportEntry: { airportBags: "show your passport, and take the escalator down to the luggage" },
    airportBags: { airport: "go out past customs" },
    airportDepart: { airport: "go back to the arrivals hall", airportGate: "check in at the counter in the middle, and go through to the gate" },
    airportGate: { airportDepart: "go back to the departure hall", changiGates: "board the plane to Singapore" },
    airport: { airportDepart: "go through to the departure hall, at the far right", taipeiStation: "buy an MRT ticket to Taipei, and go down the escalator" },
    gong: { longshan: "go out of the red front door, and walk back to the station" },
    longshan: { gong: "walk out of Exit 2, at the far right", taipeiStation: "take the MRT to Taipei, down the escalator on the left, and stay on at Ximen", ximen: "take the MRT towards Taipei, down the escalator on the left, and get off at Ximen" },
    ximen: { ximending: "walk out of Exit 6, at the far right", longshan: "take the MRT to Longshan Temple, down the first escalator", taipeiStation: "take the MRT to Taipei, down the second escalator" },
    ximending: { ximen: "go down into Ximen Station at Exit 6" },
    taipeiStation: { longshan: "take the Blue Line to Longshan Temple, down the blue escalator on the far left, and stay on at Ximen", ximen: "take the Blue Line, down the blue escalator on the far left, and get off at Ximen", shuanglian: "take the Red Line to Shuanglian, down the red escalator on the far right", airport: "take the Airport MRT, down the purple escalator on the left", tainanStation: "buy a ticket to Tainan, and go down the orange escalator in the middle" },
    shuanglian: { night: "walk out of Exit 1", morning: "walk out of Exit 2", taipeiStation: "take the MRT to Taipei, down the escalator on the left" },
    night: { shuanglian: "walk to Shuanglian Station, from the corner at the left end of the street" },
    morning: { shuanglian: "go down into Shuanglian Station at Exit 2, at the left end of the lane" },
    tainanStation: { temple: "take a taxi from the road outside", opera: "take a taxi from the road outside", taipeiStation: "buy a ticket to Taipei, and go up the escalator on the right" },
    temple: { tainanStation: "take a taxi from the road outside", opera: "take a taxi from the road outside" },
    opera: { temple: "take a taxi from the road", tainanStation: "take a taxi from the road" },
  };
  function wayTo(place) {
    if (visiting()) return state.clinic.stage === "leave" ? "Take the bus home first, from the stop across the road." : "Finish at the clinic first, then take the bus home.";
    if (state.trip) return "Finish this train ride first.";
    if (state.scene === "onBus") return "Get off the bus first.";
    if (state.scene === "onPlane") return "You have to land first.";
    if (state.scene === "platform") {
      const { station, ride: next, up } = platform();
      if (PASAR_PLATFORM.PLACES[PASAR_PLATFORM.ARRIVE[next]].station === place) return "Get on the train here, when its doors open.";
      if (station === place) return `Go ${up ? "up" : "down"} the escalator.`;
    }
    const start = state.scene === "platform" ? platform().station : state.scene, from = { [start]: null }, queue = [start]; // the fewest journeys
    for (const at of queue) for (const next of Object.keys(ROADS[at])) if (!(next in from)) { from[next] = at; queue.push(next); }
    const steps = [];
    for (let at = place; from[at]; at = from[at]) steps.unshift(ROADS[from[at]][at]);
    if (start !== state.scene) steps.unshift("go back to the station");
    if (steps.length > 4) steps.splice(3, Infinity, "look at the map again"); // a long way off: the first part is enough for now
    return steps.map((step, i) => `${i ? `Then ${step}` : step[0].toUpperCase() + step.slice(1)}.`).join(" ");
  }
  // Petting a cat is how to save. You walk up to it, kneel and stroke it, and then the save files open.
  // Moving before that gets you up again.
  let petted = 0;
  function petCat(arrived = false) {
    const [px, py] = PEOPLE.cat.spot;
    Object.assign(cat, { goal: null, rest: 8 }); // it waits for you
    if (!arrived && Math.hypot(px - x, py - y) > 3) return walkTo(px, py, "cat");
    if (Math.hypot(cat.x - x, cat.y - y) > REACH) return;
    standUp();
    face($("me"), cat.x - x, 0);
    cat.flip = Math.sign(x - cat.x) || 1;
    void $("me").getBoundingClientRect(); // so that the strokes start again
    $("me").classList.add("petting"); $("cat").classList.add("happy");
    if (PASAR_MUSIC.isOn()) Object.assign(new Audio("say-meow.mp3"), { volume: .2 * PASAR_MUSIC.loudness() }).play().catch(() => { /* no sound, but the cat is still happy */ });
    petted = setTimeout(() => { standUp(); saveFiles(); }, 2700);
  }
  function standUp() {
    clearTimeout(petted);
    $("me").classList.remove("petting"); $("cat").classList.remove("happy");
  }
  // The fruit seller is outside, by the hawker centre.
  // Through the doorway between the hawker centre and the wet market.
  function cross(scene) {
    enter(scene, [1351, 612]); // just outside the portal, which is in the middle of both
  }

  // ---- The Taipei night market
  const DISHES = { dou: { name: "tofu pudding", price: 50, taste: "sweet" }, oyster: { name: "oyster omelette", price: 80, taste: "salty" },
    chicken: { name: "popcorn chicken", price: 100, taste: "salty" }, taro: { name: "taro balls", price: 50 } };
  const QUESTIONS = ["whatIs", "sweetSalty", "inside", "isSpicy"];
  async function payStall(who, details = {}) {
    const change = await pay(who, `${who}.price`, DISHES[who].price);
    state.supper[who] = details;
    refresh();
    await closing(who, change, "me.thanksBoss");
  }
  // Ask as much as you like, one question after another, then order or turn it down.
  async function talkStall(who) {
    const left = [...QUESTIONS];
    let heard = `${who}.hello`;
    for (;;) {
      const replies = [...left.slice(0, 1).map(name => `me.${name}`), "me.takeOne", who === "oyster" && left.length < 4 ? "me.noOyster" : "me.noThanks"];
      const answer = await reply(who, heard, replies);
      if (answer === "me.noThanks" || answer === "me.noOyster") { manners(who, "polite"); return say(who, own(who, "never")); }
      if (answer === "me.takeOne") break;
      const name = answer.split(".")[1];
      left.splice(left.indexOf(name), 1);
      heard = `${who}.${name}`;
    }
    if (who === "dou") return payStall(who, { temp: await choose(who, "dou.temp", ["me.hot", "me.cold"]) === "me.hot" ? "hot" : "cold" });
    if (who === "oyster") { await choose(who, "oyster.here", ["me.here", "me.pack"]); return payStall(who); }
    return payStall(who, { spicy: await choose(who, "chicken.chilli", ["me.chilli", "me.noChilli"]) === "me.chilli" });
  }
  // They don't sell 菜頭粿, so say what the one in Singapore is like.
  const LIKE_HOME = { "me.isBlack": "taro.black", "me.hasEgg": "taro.egg", "me.isFried": "taro.fried" }, NOT_HOME = { "me.isWhite": "taro.white", "me.hasOyster": "taro.oyster" };
  let toExplain = []; // what is still to be said about the one from Singapore
  async function talkTaro() {
    await reply("taro", "taro.order", ["me.oneKway"]);
    for (let heard = "taro.none";;) {
      const asked = reply("taro", heard, ["me.notThis", ...(heard === "taro.none" ? ["me.whatIs"] : []), "me.fineThis"]);
      $("line").prepend(picture(PASAR_NIGHT.dishes.taro));
      const answer = await asked;
      if (answer === "me.fineThis") return payStall("taro");
      if (answer === "me.notThis") break;
      heard = "taro.itIs";
    }
    const left = toExplain.length ? toExplain : toExplain = Object.keys(LIKE_HOME);
    let heard = "taro.whatThen";
    while (left.length) {
      const wrong = Object.keys(NOT_HOME)[left.length % 2];
      const asked = reply("taro", heard, [wrong, ...left.slice(0, 2)].sort());
      $("line").append(el("p", { class: "goal" }, "Describe the one from Singapore: black, stir-fried, with egg."));
      const answer = await asked;
      if (NOT_HOME[answer]) return say("taro", NOT_HOME[answer]);
      left.splice(left.indexOf(answer), 1);
      heard = LIKE_HOME[answer];
    }
    await say("taro", heard);
    if (await choose("taro", "taro.whereFrom", ["me.threeDays", "me.singaporean"]) === "me.threeDays") return say("taro", "taro.askFrom");
    state.described = true; refresh();
    await say("taro", "taro.different");
    if (await reply("taro", "taro.try", ["me.takeOne", "me.noThanks"]) === "me.noThanks") return say("taro", "taro.never");
    return payStall("taro");
  }
  async function talkDiner() {
    if (state.ate) return void await offerAgain("diner", "diner.tasty"); // then it is back to the stalls
    await reply("diner", null, ["me.seat"], "You want to sit down. What do you say?");
    sitOn({ x: 1430, y: 860, base: 846, view: "back", way: 1, from: [1430, 890] });
    if (!Object.keys(state.supper).length) {
      await say("diner", "diner.free");
      return card(el("h2", {}, "You have nothing to eat yet"), el("p", {}, "The seat is free. Buy something from the stalls first."), closeCross());
    }
    await reply("diner", "diner.free", ["me.ok"]);
    await reply("diner", "diner.tasty", ["me.veryTasty"]);
    state.ate = true; refresh();
  }
  function nightMarket() {
    // Walking out and back keeps your supper so far. After eating, it's a new evening.
    const halfway = !state.ate && (state.described || Object.keys(state.supper).length);
    if (!halfway) Object.assign(state, { supper: {}, described: false, ate: false });
    state.twd = Math.max(state.twd, 500);
    enter("night"); $("card").close();
  }
  // ---- 阿媽's block: the corridor, its neighbours and the lift
  // They call out as you come near, once each time you are in the corridor. Talk to them to answer.
  const HAILS = { neighA: "neigh.eaten", neighB: "neigh.where", neighC: "neigh.ama" }, greeted = new Set();
  let hail = null;
  const hails = () => here().filter(who => HAILS[who]).map(who => {
    const line = data.lines[HAILS[who]], width = Math.max(160, 60 + plain(line).length * 30);
    return `<g class="hail" id="hail-${who}" transform="translate(${PEOPLE[who].x} ${PEOPLE[who].y - 152})"><path d="M${-width / 2}-92h${width}a12 12 0 0 1 12 12v66a12 12 0 0 1-12 12H10L0 12l-10-14H${-width / 2}a12 12 0 0 1-12-12v-66a12 12 0 0 1 12-12z" fill="#fffbea" stroke="#2b2136" stroke-width="3"/><foreignObject x="${-width / 2}" y="-90" width="${width}" height="86"><div xmlns="http://www.w3.org/1999/xhtml" class="hailed">${hokkien(line).outerHTML}<small>${line.en}</small></div></foreignObject></g>`;
  }).join("");
  function runHail(now, free) {
    if (hail && (now > hail.until || !free)) { $(`hail-${hail.who}`)?.classList.remove("shown"); hail = null; }
    if (state.scene !== "corridor" || !free || hail || !$("placeName").hidden) return;
    const who = here().find(one => HAILS[one] && !greeted.has(one) && Math.abs(PEOPLE[one].x - x) < 200);
    if (!who) return;
    greeted.add(who); hail = { who, until: now + 3600 };
    $(`hail-${who}`)?.classList.add("shown");
    const node = document.querySelector(`[data-person="${who}"] .turn`);
    if (node) { face(node, x - PEOPLE[who].x, y - PEOPLE[who].y); node.setAttribute("transform", `scale(${node.dataset.flip || 1} 1)`); }
    meet(data.lines[HAILS[who]]); // seen, and not heard: nobody makes a sound until the player talks to them
  }
  async function talkWaiting() {
    if (await reply("waiting", "waiting.bus", ["me.goClinic", "me.goAirport", "me.noThanks"]) === "me.noThanks") return;
    await say("waiting", "waiting.side");
    await reply("waiting", "waiting.light", ["me.ok", "me.thanksMiss"]);
  }
  async function talkFellow() {
    await reply("fellow", "fellow.sit", ["me.ok", "me.thanksMiss"]);
    await say("fellow", "fellow.bell");
  }
  async function greet(who) {
    greeted.add(who);
    const answers = { neighA: ["me.full", "me.hungry"], neighB: ["me.goHawker", "me.goHome"], neighC: ["me.amaFine", "me.amaCoughs"] }[who];
    const answer = await choose(who, HAILS[who], answers);
    manners(who, "greeting");
    await say(who, { "me.hungry": "neigh.withMe", "me.amaCoughs": "neigh.tea" }[answer] || { neighA: "neighA.great", neighB: "neigh.slow" }[who] || "neigh.great");
  }

  function takeLift(at) { lift = { at, to: null, gone: 0, gap: 1, stuck: false, fright: 0 }; enter("lift"); }
  const liftHint = () => lift.stuck ? "The lift has broken down, and Ā-mà is frightened. Comfort her." : lift.to ? `Going ${lift.to > lift.at ? "up" : "down"}.` : "Press a button for your floor.";
  // There are only two floors to go to, so a press shuts the doors and sets off for the other one.
  function pressButton() { talkedAt = performance.now(); lift.to = lift.at === 1 ? TOP : 1; repaint(); }
  // It shuts its doors, passes the floors and opens them again. On the way home from the clinic it breaks down halfway up.
  const LIFT_TIME = 4.5;
  function runLift(seconds, free) {
    if (state.scene !== "lift") return;
    const { at, to } = lift;
    if (free && lift.stuck && lift.fright) { lift.fright = Math.max(0, lift.fright - seconds); if (!lift.fright) return talk("fear"); }
    if (free && !lift.stuck) {
      if (!to && lift.gap < 1) { lift.gap = Math.min(1, lift.gap + 1.5 * seconds); if (lift.gap === 1) repaint(); }
      else if (to && lift.gap) lift.gap = Math.max(0, lift.gap - 1.5 * seconds);
      else if (to) {
        lift.gone = Math.min(1, lift.gone + seconds / LIFT_TIME);
        if (to === TOP && state.clinic?.stage === "home" && !state.calmed && lift.gone > .55) breakDown();
        else if (lift.gone === 1) { Object.assign(lift, { at: to, to: null, gone: 0 }); repaint(); }
      }
    }
    PASAR_BLOCK.moving(lift.gap, lift.at - 1 + (lift.to ? (lift.to - lift.at) * lift.gone : 0), lift.stuck ? "E" : lift.to ? lift.to > lift.at ? "▲" : "▼" : "");
  }
  function breakDown() {
    Object.assign(lift, { stuck: true, fright: 1.4 });
    stop(); perch = null; [x, y] = [1264, 700]; [state.x, state.y] = [x, y];
    grandma = { x: 1190, y: 696, trail: [] };
    repaint(); face($("me"), -1, 0); face($("gran"), 1, 0); place();
    $("things").classList.add("jolt");
    PASAR_MUSIC.play("stuck");
  }
  async function talkFear() {
    $("line").replaceChildren(); $("actions").replaceChildren();
    await fightFear();
    state.calmed = true; lift.stuck = false;
    PASAR_MUSIC.play("lift"); repaint();
    await say("ama", "ama.notScared");
    await say("me", "me.letsHome");
  }
  // The minigame. In the dark lift her fears come at 阿媽 from every side, and the player's torch shoots them down. Each wave
  // starts with something she is worried about, and ends with the player's answer to it. A fear that touches her fills the
  // meter. If it is full, the wave starts again, more slowly each time, so that anyone can win.
  // Each fear: its size, how many hits it takes, its speed, how much it frightens her, and its shape, drawn about 20 across from the middle.
  const FEARS = {
    spike: { r: 15, hits: 1, speed: 50, fright: 10, art: `<path d="M0-22l6 12 13-8-3 14 14 4-13 7 6 13-14-3-5 13-8-12-12 8 2-14-14-4 12-8-7-12 15 3z"/>` },
    bat: { r: 15, hits: 1, speed: 72, fright: 10, sway: 34, art: `<path d="M0-8l5-8 3 9q12-14 27-10-10 6-8 17-9-4-13 3-6-3-14 9-8-12-14-9-4-7-13-3 2-11-8-17 15-4 27 10l3-9z"/>` },
    ghost: { r: 22, hits: 2, speed: 36, fright: 16, sway: 14, art: `<path d="M-20 24V-4a20 20 0 0 1 40 0v28l-8-7-6 8-6-8-6 8-6-8z"/>` },
    door: { r: 25, hits: 3, speed: 28, fright: 20, art: `<path d="M-20-28h40v54h-40z"/><path d="M0-28v54" stroke-dasharray="6 4"/>` },
    blob: { r: 19, hits: 2, speed: 42, fright: 14, sway: 8, art: `<path d="M-22 6c-6-20 10-32 22-26 14-8 30 8 22 24 4 14-14 20-22 14-10 6-22 0-22-12z"/>` },
    giant: { r: 46, hits: 9, speed: 17, fright: 45, art: `<path transform="scale(.52)" d="M-96 74q-34-60-10-104-14-30 8-46 6 22 26 22 30-34 72-34t72 34q20 0 26-22 22 16 8 46 24 44-10 104-14-18-28 0-16-20-34 0-16-20-34 0-18-20-34 0-14-20-34 0-14-18-28 0z"/>` },
  };
  // What she says, what the player answers, and the fears in that wave.
  const WORRIES = [["ama.dark", "me.dontFear", "spike spike ghost spike blob spike"], ["ama.doorShut", "me.someoneComes", "door spike blob door spike spike door"], ["ama.cantBreathe", "me.breatheSlow", "bat ghost bat blob bat bat ghost bat"], ["ama.howLong", "me.soon", "spike blob giant bat ghost spike bat blob"]];
  const TORCH = [276, 214], HER = [234, 226], SHOT = 430, RELOAD = .17, SWING = 2.6;
  let gentle = 1;
  function fightFear() {
    return waitFor(done => {
      const scene = el("div", { class: "lift fear" }), bar = el("i"), hint = el("p", { "aria-live": "polite" }), says = el("div", { class: "says" }), buttons = el("div", { class: "row" });
      scene.innerHTML = `<svg viewBox="0 0 480 300" aria-hidden="true">${rect(0, 0, 480, 300, "#23203f")}${each(8, i => rect(i * 62, 0, 2, 250, "#35315a"))}${rect(0, 250, 480, 50, "#2c2747")}<circle id="glow" cx="246" cy="214" r="70" fill="#ffcf7a" opacity=".22"/>`
        + `<g id="beam"><path d="M0-5L170-34V34L0 5z" fill="#ffe9a8" opacity=".2"/><rect x="-4" y="-5" width="17" height="10" rx="3" fill="#e9eef0" stroke="#2b2136" stroke-width="2"/></g><g id="fears"></g>`
        + `<g id="scared" transform="translate(${HER[0]} 286) scale(.72)">${figure(LOOKS.ama).front}</g><g transform="translate(276 288) scale(.72)">${figure(dress(LOOKS.me, state.wear)).back}</g><g id="shots" fill="#fff3b8" stroke="#ffb52e" stroke-width="2"></g></svg>`;
      const view = scene.firstChild, [glow, beam, field, scared, sparks] = ["glow", "beam", "fears", "scared", "shots"].map(id => scene.querySelector(`#${id}`));
      const held = new Set();
      let fears = [], shots = [], fear = 0, wave = 0, coming = [], phase = "talk", wait = 0, reload = 0, aim = -Math.PI / 2, won = false, english = false, before = performance.now();
      const draw = () => {
        bar.style.width = `${fear}%`; bar.parentNode?.setAttribute("aria-valuenow", Math.round(fear));
        glow.setAttribute("r", (100 - fear * .6).toFixed(0)); scared.classList.toggle("shaking", fear > 45);
        beam.setAttribute("transform", `translate(${TORCH}) rotate(${(aim * 180 / Math.PI).toFixed(1)})`);
        for (const one of fears) one.node.setAttribute("transform", `translate(${one.x.toFixed(1)} ${one.y.toFixed(1)}) scale(${(one.size * (.7 + .3 * one.hits / FEARS[one.kind].hits)).toFixed(2)})`);
        for (const shot of shots) { shot.node.setAttribute("cx", shot.x.toFixed(1)); shot.node.setAttribute("cy", shot.y.toFixed(1)); }
      };
      const talk = (id, seconds) => {
        const line = data.lines[id], meaning = el("p", { class: "en", hidden: !english }, line.en);
        says.replaceChildren(listen(line), hokkien(line), el("button", { type: "button", onclick: () => { english = !english; meaning.hidden = !english; } }, "English"), meaning);
        meet(line); speak(line); phase = "talk"; wait = seconds;
      };
      const clear = () => { fears = []; shots = []; field.replaceChildren(); sparks.replaceChildren(); };
      const begin = () => { coming = WORRIES[wave][2].split(" "); talk(WORRIES[wave][0], 2.4); };
      const appear = kind => {
        const { r, hits, art } = FEARS[kind], angle = -Math.PI * (.04 + .92 * Math.random()), size = .85 + Math.random() * .4;
        const node = document.createElementNS("http://www.w3.org/2000/svg", "g");
        node.innerHTML = `<g fill="#0b0915" stroke="#a987ee" stroke-width="2.5" stroke-linejoin="round">${art}</g><g fill="#ff6a52"><circle cx="${-r * .32}" cy="-2" r="${2 + r * .07}"/><circle cx="${r * .32}" cy="-2" r="${2 + r * .07}"/></g>`;
        field.append(node);
        const one = { kind, hits, size, node, time: Math.random() * 6, far: 300 };
        one.angle = angle; place(one); fears.push(one);
      };
      const place = one => {
        const side = (FEARS[one.kind].sway || 0) * Math.sin(one.time * 3.2) * Math.min(1, one.far / 90);
        one.x = HER[0] + Math.cos(one.angle) * one.far - Math.sin(one.angle) * side; one.y = HER[1] + Math.sin(one.angle) * one.far * .86 + Math.cos(one.angle) * side;
      };
      const shoot = () => {
        if (reload > 0 || phase !== "fight") return;
        reload = RELOAD;
        // A shot that nearly points at a fear goes to it.
        const near = fears.map(one => Math.atan2(one.y - TORCH[1], one.x - TORCH[0])).filter(angle => Math.abs(angle - aim) < .15).sort((p, q) => Math.abs(p - aim) - Math.abs(q - aim))[0] ?? aim;
        const node = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        node.setAttribute("r", 6); sparks.append(node);
        shots.push({ x: TORCH[0] + Math.cos(near) * 18, y: TORCH[1] + Math.sin(near) * 18, dx: Math.cos(near), dy: Math.sin(near), node });
        PASAR_MUSIC.signal("shot");
      };
      const point = event => {
        const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(view.getScreenCTM().inverse()), angle = Math.atan2(at.y - TORCH[1], at.x - TORCH[0]);
        aim = angle > Math.PI / 2 ? -Math.PI : Math.min(0, angle);
      };
      view.addEventListener("pointermove", point);
      view.addEventListener("pointerdown", event => { event.preventDefault(); point(event); shoot(); });
      const TURN = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 }, keys = new AbortController();
      for (const type of ["keydown", "keyup"]) addEventListener(type, event => {
        if (!TURN[event.key]) return;
        event.preventDefault(); event.stopPropagation();
        if (type === "keydown") held.add(event.key); else held.delete(event.key);
      }, { capture: true, signal: keys.signal });
      const move = seconds => {
        for (const key of held) aim = Math.max(-Math.PI, Math.min(0, aim + TURN[key] * SWING * seconds));
        reload -= seconds; wait -= seconds;
        for (const shot of shots) {
          shot.x += shot.dx * SHOT * seconds; shot.y += shot.dy * SHOT * seconds;
          const hit = fears.find(one => Math.hypot(one.x - shot.x, one.y - shot.y) < FEARS[one.kind].r * one.size + 8);
          shot.gone = Boolean(hit) || shot.x < -20 || shot.x > 500 || shot.y < -20;
          if (hit && !--hit.hits) { hit.gone = true; PASAR_MUSIC.signal("pop"); }
        }
        for (const one of fears) {
          one.time += seconds; one.far -= FEARS[one.kind].speed * gentle * seconds; place(one);
          if (!one.gone && one.far < 24) { one.gone = true; fear = Math.min(100, fear + FEARS[one.kind].fright); PASAR_MUSIC.signal("fright"); }
        }
        for (const thing of [...shots, ...fears]) if (thing.gone) thing.node.remove();
        shots = shots.filter(shot => !shot.gone); fears = fears.filter(one => !one.gone);
        if (phase === "talk" && wait <= 0) { phase = "fight"; wait = 0; }
        if (phase !== "fight" && phase !== "calm") return;
        if (phase === "calm") { if (wait > 0) return; if (++wave < WORRIES.length) return begin(); return finish(); }
        if (fear >= 100) { gentle *= .6; fear = 30; clear(); hint.textContent = "The fears got to her. You hold her hand, and they come more slowly now."; coming = WORRIES[wave][2].split(" "); return talk("me.scaredToo", 2.6); }
        if (coming.length && wait <= 0) { appear(coming.shift()); wait = 1.35 / gentle; }
        else if (!coming.length && !fears.length) { talk(WORRIES[wave][1], 2.4); phase = "calm"; fear = Math.max(0, fear - 25); }
      };
      const finish = () => {
        won = true; clear(); fear = 0; draw(); buttons.replaceChildren(); says.replaceChildren();
        hint.textContent = "Her fears are gone. Ā-mà takes a long breath and smiles.";
        setTimeout(() => { if (scene.isConnected && $("card").open) $("card").close(); done(); }, 1500);
      };
      const run = now => {
        if (won || !scene.isConnected || !$("card").open) return;
        const seconds = Math.min(.05, (now - before) / 1000);
        before = now;
        move(seconds); if (!won) draw();
        requestAnimationFrame(run);
      };
      hint.textContent = `The lift has stopped, and the lights are out. Keep her fears away from Ā-mà! ${touch.matches ? "Tap them to shoot." : "Aim with ← → or the mouse, and press the spacebar to shoot."}`;
      if (!touch.matches) buttons.append(spaceButton("Shoot", shoot, "heave"));
      card(closeCross(), el("h2", {}, "Fight Ā-mà's fear"), scene, el("div", { class: "meter fearmeter", role: "meter", "aria-label": "Fear", "aria-valuemin": "0", "aria-valuemax": "100" }, bar), says, hint, buttons);
      $("card").addEventListener("close", () => { keys.abort(); if (!won) abort?.(); }, { once: true }); // she is still there to talk to
      begin(); draw(); buttons.querySelector("button")?.focus({ preventScroll: true });
      requestAnimationFrame(run);
    });
  }

  // ---- The Tainan temple
  // Each thing to set out, the line that says where it goes, and that place.
  const TASKS = [{ name: "flowers", icon: "💐", line: "helper.flowers", to: "table" }, { name: "fruit", icon: "🍊", line: "helper.fruit", to: "altar" }, { name: "lamp", icon: "🏮", line: "helper.lamp", to: "doorway" }];
  const task = () => TASKS[state.temple.placed.length];
  async function talkUncle() {
    const asked = await reply("uncle", null, ["me.whereEnter", "me.dontKnow"], "What do you want to ask?");
    await choose("uncle", asked === "me.whereEnter" ? "uncle.enter" : "uncle.askGranny", ["me.ok"]);
  }
  const wrongDoor = async () => { await say("uncle", "uncle.wrongDoor"); };
  async function talkGranny() {
    if (state.temple.prayed || state.temple.looked) return await offerAgain("granny", "granny.good") && talkGranny();
    const asked = await reply("granny", null, ["me.howWorship", "me.mayLook"], "What do you want to ask?");
    if (asked === "me.mayLook") { await choose("granny", "granny.look", ["me.ok"]); state.temple.looked = true; return refresh(); }
    let heard = "granny.incense";
    if (await choose("granny", heard, ["me.threeSticks", "me.oneStick"]) === "me.threeSticks") return say("granny", "granny.notThree");
    for (const id of ["granny.from", "granny.peace", "granny.bow"]) await choose("granny", id, ["me.ok"]);
    state.temple.incense = true; refresh();
  }
  // She has said what to do, once. Now do it in the right order.
  async function worship() {
    if (!state.temple.incense) return card(el("h2", {}, "Ask first"), el("p", {}, "You don't have any incense, and you're not sure what to do. Ask the old lady beside the incense stand."), closeCross());
    if (await reply("altar", null, ["me.askPeace", "me.howMuch", "me.singaporean"], "You hold up the incense. What do you say first?") !== "me.singaporean") return say("granny", "granny.from");
    if (await reply("altar", null, ["me.askPeace", "me.takeOne", "me.isSpicy"], "What do you say next?") !== "me.askPeace") return say("granny", "granny.peace");
    if (await bow() !== 3) return say("granny", "granny.bow");
    state.temple.prayed = true; refresh();
    await say("granny", "granny.good");
  }
  function bow() {
    return waitFor(done => {
      let times = 0;
      const count = el("output", { class: "total" }, "0");
      showWho(PEOPLE.altar.name); $("gloss").hidden = true;
      $("line").replaceChildren(el("span", {}, `Now bow, as she told you. ${PRESS()[0].toUpperCase()}${PRESS().slice(1)} for each bow.`));
      const button = spaceButton("Bow", () => { count.textContent = ++times; $("me").classList.remove("bowing"); void $("me").getBoundingClientRect(); $("me").classList.add("bowing"); });
      $("actions").replaceChildren(el("div", { class: "row" }, button, count, el("button", { type: "button", onclick: () => done(times) }, "Finish")));
      button.focus({ preventScroll: true });
    });
  }
  async function talkHelper() {
    const { placed, carrying } = state.temple;
    if (placed.length === TASKS.length) return await offerAgain("helper", "helper.praise") && talkHelper();
    if (!carrying) {
      if (!placed.length) { await reply("helper", null, ["me.help"], "He has a lot to set out. Offer to help."); await say("helper", "helper.yes"); }
      state.temple.carrying = true; refresh();
    }
    await choose("helper", task().line, ["me.ok"]);
  }
  async function putDown(where) {
    const { name, line: instruction, to } = task();
    if (where !== to) { await say("helper", "helper.notHere"); return choose("helper", instruction, ["me.ok"]); }
    state.temple.placed.push(name); state.temple.carrying = false;
    showPlaced(); refresh();
    if (state.temple.placed.length < TASKS.length) return say("helper", "helper.right");
    manners("helper", "help");
    await reply("helper", "helper.praise", ["me.thanksBrother"]);
  }
  // The missing key: the children hid it behind the ball in the female lion's mouth. `state.temple.key` is "look", "found" and then "done".
  // A close-up of a lion's mouth. The ball rolls aside in it, if `rolled`.
  function lionFace(who, rolled) {
    const box = el("div", { class: "close-up" }), key = state.temple.key === "look";
    box.innerHTML = `<svg viewBox="-36 -184 90 71" aria-hidden="true"><g class="lion">${PASAR_TEMPLE.lion({ rect, oval, each }, who === "lionF")}</g></svg>`;
    box.querySelector(".lion-key")?.classList.toggle("shown", key);
    if (rolled) setTimeout(() => box.querySelector(".lion").classList.add("aside"), 250);
    return box;
  }
  // A narrator's words, with a button for each thing you can do. Returns which one it was.
  const narrate = (who, text, ...choices) => tell(who, null, text, ...choices);
  const tell = (who, art, text, ...choices) => waitFor(done => {
    showWho(PEOPLE[who].name); $("gloss").hidden = true;
    $("line").replaceChildren(el("div", { class: "narrator" }, ...(art ? [art] : []), el("p", {}, text)));
    const buttons = (choices.length ? choices : ["Continue"]).map((choice, i) => el("button", { type: "button", class: choices.length > 1 ? "" : "main next", onclick: () => done(i) }, choice));
    $("actions").replaceChildren(el("div", { class: "row" }, ...buttons)); buttons[0].focus({ preventScroll: true });
  });
  async function talkKeeper() {
    const { temple } = state;
    if (temple.key === "done") return await offerAgain("keeper", "keeper.bless") && talkKeeper();
    if (!temple.key) {
      await narrate("keeper", "He is rattling the padlock on the donation box. It won't open.");
      await reply("keeper", "keeper.kids", ["me.help"]);
      await choose("keeper", "keeper.trust", ["me.ok"]);
      temple.key = "look"; showPlaced(); refresh();
      return void await choose("keeper", "keeper.clue", ["me.ok"]);
    }
    if (temple.key === "look") {
      await reply("keeper", "keeper.found", ["me.notYet"]);
      return void await choose("keeper", "keeper.clue", ["me.ok"]);
    }
    if (await choose("keeper", "keeper.found", ["me.foundBehind", "me.foundMouth"]) === "me.foundBehind") return say("keeper", "keeper.behind");
    await say("keeper", "keeper.mouth");
    temple.key = "done"; PASAR_MUSIC.signal("pop"); showPlaced(); refresh();
    manners("keeper", "help");
    await say("keeper", "keeper.bless");
  }
  const LIONS = {
    lionF: { look: "The lioness has one paw on her cub and a stone ball in her mouth. She has nothing to say.", paw: "You feel around the cub. Dust, and a very surprised ant." },
    lionM: { look: "The lion has one paw on a ball and another ball in his mouth. He stares straight past you.", paw: "You push the ball under his paw. It is part of the statue, and so is the paw.", mouth: "The ball rolls aside with a clunk. There's a sweet wrapper behind it. The children have been here." },
  };
  async function talkLion(who) {
    const { look, paw, mouth } = LIONS[who], lion = document.querySelector(`[data-person="${who}"]`);
    if (state.temple.key !== "look") return void await tell(who, lionFace(who), look);
    try {
      for (let text = look;;) {
        const pick = await tell(who, lionFace(who), text, "Look under the paw", "Roll the ball in the mouth", "Leave");
        if (pick === 2) return;
        if (!pick) { text = paw; continue; }
        lion.classList.add("aside");
        if (who === "lionF") {
          await tell(who, lionFace(who, true), "The ball rolls aside with a clunk. Something shines behind it. It's the key!", "Take the key");
          state.temple.key = "found"; PASAR_MUSIC.signal("pop"); showPlaced(); return refresh();
        }
        await tell(who, lionFace(who, true), mouth);
        lion.classList.remove("aside"); text = look;
      }
    } finally { lion.classList.remove("aside"); }
  }
  function showPlaced() {
    $("luckyTable")?.classList.toggle("shown", Boolean(state.lucky.done));
    for (const hidden of document.querySelectorAll("#world .lion-key")) hidden.classList.toggle("shown", state.temple.key === "look"); $("padlock")?.classList.toggle("open", state.temple.key === "done");
    for (const { name, to } of TASKS) $(`placed-${to}`)?.classList.toggle("shown", state.temple.placed.includes(name));
    $("waiting")?.classList.toggle("placed", state.temple.placed.length === TASKS.length);
  }
  // Each door goes one way, like the custom: in by the right, out by the left. `inTemple` changes once you are right through.
  let inTemple = false;
  function templeDoors(painted = false) {
    if (state.scene !== "temple") { inTemple = false; return; }
    const { room: { left, right, front }, gates } = PASAR_TEMPLE, within = x > left && x < right;
    const now = within && y <= front - 43 ? true : !within || y >= front + 14 ? false : inTemple;
    if (!painted && now === inTemple) return;
    inTemple = now;
    for (const gate of Object.values(gates)) { const at = solids.indexOf(gate); if (at >= 0) solids.splice(at, 1); }
    solids.push(inTemple ? gates.right : gates.left);
    open = null; nearNow = null;
  }
  // ---- Shuanglian morning market: the sellers chat before they sell, and a student needs vegetables with lucky names
  const LUCKY = { radish: ["a radish", "🥬"], onion: ["spring onions", "🌱"] }, GREENS = ["water spinach", "🌿"]; // `state.lucky.got` is what you have bought
  const luckyAll = () => Object.keys(LUCKY).every(what => state.lucky.got.includes(what));
  const gotLucky = what => { if (!state.lucky.got.includes(what)) state.lucky.got.push(what); PASAR_MUSIC.signal("pop"); refresh(); };
  async function talkVeg() {
    await reply("veg", "veg.hello", ["me.full", "me.notYet"]);
    await choose("veg", "taro.whereFrom", ["me.singaporean"]);
    const wants = await reply("veg", "veg.far", ["me.radish", "me.buyFish", "me.noThanks"]);
    if (wants === "me.buyFish") return say("veg", "veg.noFish");
    if (wants === "me.noThanks") { manners("veg", "polite"); return say("veg", "street.never"); }
    const cheaper = await reply("veg", "veg.price", ["me.ok", "me.cheaper"]) === "me.cheaper";
    const change = await pay("veg", cheaper ? "veg.cheaper" : "veg.price", cheaper ? 40 : 50);
    gotLucky("radish");
    const answer = reply("veg", "veg.gift", ["me.ok", "me.thanksMiss"]);
    showChange(change);
    gotLucky("onion");
    if (await answer === "me.thanksMiss") manners("veg", "thanks");
  }
  async function talkFarmer() {
    if (await reply("farmer", "farmer.hello", ["me.howMuch", "me.noThanks"]) === "me.noThanks") return say("farmer", "farmer.slow");
    const change = await pay("farmer", "farmer.price", 20);
    gotLucky("greens");
    const answer = say("farmer", "farmer.slow");
    showChange(change);
    await answer;
  }
  // Something to eat on the spot: a picture, and how it tastes.
  const taste = (title, art, text) => { const plate = el("div", { class: "snack" }); plate.innerHTML = `<svg viewBox="-50 -46 100 80" aria-hidden="true">${art}</svg>`; card(el("h2", {}, title), plate, el("p", {}, text), closeCross()); };
  async function talkKueh() {
    let answer = await reply("kueh", "kueh.hello", ["me.takeOne", "me.inSingapore", "me.noThanks"]);
    if (answer === "me.inSingapore") answer = await reply("kueh", "kueh.black", ["me.takeOne", "me.noThanks"]);
    if (answer === "me.noThanks") { manners("kueh", "polite"); return say("kueh", "street.never"); }
    const change = await pay("kueh", "kueh.price", 40);
    await closing("kueh", change, "me.thanksMiss");
    taste("Chài-thau-kuè, the white kind", PASAR_MORNING.kueh, "Two slices, crisp outside and soft inside, with sweet soy sauce. No egg, and no black sauce. Ā-mà would have something to say about it.");
  }
  async function talkSakya() {
    let heard = "sakya.hello", asked = false;
    for (;;) {
      const answer = await reply("sakya", heard, [...(asked ? [] : ["me.whatIs"]), "me.takeOne", "me.noThanks"]);
      if (answer === "me.noThanks") { manners("sakya", "polite"); return say("sakya", "street.never"); }
      if (answer === "me.takeOne") break;
      heard = "sakya.is"; asked = true;
    }
    const change = await pay("sakya", "sakya.hello", 20);
    await closing("sakya", change, "me.thanksMiss");
    taste("A custard apple", PASAR_MORNING.apple(0, -4, 34), "You break it open with your hands. It's white, creamy and full of black seeds. The fruit shares its name with siêk-khiâ, the Buddha: its bumps look like the curls on his statues.");
  }
  async function talkPupil() {
    const { lucky } = state;
    if (lucky.done) return await offerAgain("pupil", "pupil.thanks") && talkPupil();
    if (!lucky.asked) {
      await reply("pupil", "pupil.exam", ["me.help"]);
      await choose("pupil", "pupil.need", ["me.ok"]);
      lucky.asked = true; return refresh();
    }
    const greens = lucky.got.includes("greens"); // the farmer's, which are no good here: the stems are hollow
    if (!luckyAll()) {
      if (await reply("pupil", "pupil.got", greens ? ["me.notYet", "me.haveGreens"] : ["me.notYet"]) === "me.haveGreens") await say("pupil", "pupil.hollow");
      return void await choose("pupil", "pupil.need", ["me.ok"]);
    }
    await reply("pupil", "pupil.got", ["me.allHere"]);
    if (greens) await say("pupil", "pupil.hollow");
    lucky.done = true; showPlaced(); refresh();
    manners("pupil", "help");
    await reply("pupil", "pupil.why", ["me.examLuck"]);
    await say("pupil", "pupil.thanks");
  }
  const morningQuest = () => !state.lucky.asked ? "Look round the stalls. Someone by the little temple needs help." : state.lucky.done ? "Look round the stalls, or go on with your trip." : luckyAll() ? `Take them to ${called("name.pupil")}, by the little temple.` : steps(...Object.entries(LUCKY).map(([what, [name]]) => [name, state.lucky.got.includes(what)]));

  // ---- 阿公's home in Taipei. He takes “it's delicious” and “I'm full” as a yes to more cake. Only promising to come again works, and
  // that comes to you with the third one, or from his granddaughter.
  const showCakes = () => { const dish = $("cakes"); if (dish) dish.innerHTML = PASAR_GONG.plate(Math.max(1, Math.min(8, state.cakes))); };
  async function talkGong() {
    if (state.tea === "done") return await offerAgain("gong", "gong.visit") && talkGong();
    state.cakes = 1; showCakes();
    await reply("gong", "gong.come", ["me.greetGong"]);
    perch = seats.find(place => place.x === PASAR_GONG.SEAT[0]) || null; place();
    if (await choose("gong", "gong.ama", ["me.amaWell", "me.amaCough"]) === "me.amaCough") await say("gong", "gong.warm");
    for (let heard = "gong.tea";;) {
      const answer = await reply("gong", heard, ["me.tasty", "me.amFull", ...(state.cakes > 2 ? ["me.nextTime"] : [])]);
      if (answer === "me.nextTime") break;
      heard = answer === "me.tasty" ? "gong.tasty" : "gong.full";
      state.cakes++; showCakes(); PASAR_MUSIC.signal("pop");
    }
    await say("gong", "gong.promise");
    state.tea = "done"; manners("gong", "polite"); refresh();
    await say("gong", "gong.visit");
  }
  async function talkMei() {
    if (await reply("mei", "mei.warn", ["me.ok", "me.tooLate"]) === "me.tooLate") await say("mei", "mei.tip");
  }

  // ---- The opera in Tainan. `act` is what is on the stage now: 0 before and after the play, and 1 to 4 during it.
  let act = 0;
  function showAct(now = act) {
    act = now;
    for (const scene of document.querySelectorAll("#world .act")) scene.classList.toggle("on", Number(scene.dataset.act) === act);
  }
  function opera() {
    state.twd = Math.max(state.twd, 300);
    act = 0; enter("opera"); $("card").close();
  }
  // You sit beside the old lady. A narrator says what you see and the few words you catch, and she asks about it. Wrong answers only make her explain.
  const ACTS = [
    ["The drums roll. Gor-niú sings from an upstairs window. You catch lau-tièng, and not much else. Then she drops something red, right in front of Tan-sâ̰.", "fan.threw", "me.mirror", "me.lychee", "fan.lychees", "fan.likesHim"],
    ["Tan-sâ̰ is back, dressed as a man who polishes mirrors. He looks left. He looks right. He lets go of the family's best mirror. CRASH!", "fan.onPurpose", "me.notOnPurpose", "me.onPurpose", "fan.foolish", "fan.stay"],
    ["Gongs! A rich man struts in with boxes and boxes of presents. Everybody boos. The old lady boos the loudest.", "fan.rich", "me.lim", "me.tann", "fan.notHim", "fan.run"],
  ];
  async function talkFan() {
    if (state.opera === "done") return await offerAgain("fan", "fan.again") && talkFan();
    await reply("fan", null, ["me.seat"], "There's an empty chair beside her. What do you ask?");
    await say("fan", "fan.sit");
    perch = seats.find(place => place.x === PASAR_OPERA.SEAT[0] && place.base === PASAR_OPERA.SEAT[1] - .5) || null; place();
    try {
      for (const [i, [seen, question, wrong, right, corrected, agreed]] of ACTS.entries()) {
        showAct(i + 1);
        await narrate("fan", seen);
        const answer = await choose("fan", question, i % 2 ? [right, wrong] : [wrong, right]);
        await say("fan", answer === right ? agreed : corrected);
      }
      showAct(4);
      await narrate("fan", "The moon comes up, and Tan-sâ̰ and Gor-niú run away together, hand in hand. The drummer goes wild. Everyone claps, and so do you.");
      const liked = await reply("fan", "fan.good", ["me.lovedIt", "me.halfOnly"]) === "me.lovedIt";
      state.opera = "done"; refresh();
      await say("fan", liked ? "fan.again" : "fan.half");
    } finally { showAct(0); }
  }
  async function talkActor() {
    if (await reply("actor", "actor.hello", ["me.soBad", "me.noProblem"]) === "me.soBad") await say("actor", "actor.glad"); else await say("actor", "street.never");
  }
  function temple() {
    state.temple = { placed: [] }; state.twd = Math.max(state.twd, 500);
    enter("temple"); $("card").close();
  }
  const TALK = { ...Object.fromEntries(Object.keys(THINGS).map(who => [who, () => lookAt(who)])), ...Object.fromEntries(Object.keys(MACHINES).map(who => [who, () => useMachine(who)])), fear: talkFear, neighA: () => greet("neighA"), neighB: () => greet("neighB"), neighC: () => greet("neighC"), wardrobe: openWardrobe, ama: talkAma, boss: talkBoss, noodleman: talkNoodles, auntie: talkAuntie, ...Object.fromEntries(Object.keys(GROCERIES).map(who => [who, () => talkSeller(who)])), officer: talkOfficer, info: () => talkInfo("info"),
    atm: useAtm, trayRack: returnTray, clinicAtm: useAtm, atmAirport: useAtm, atmTaipei: useAtm, atmShuang: useAtm, atmTainan: useAtm, martFish: talkMartFish, martStaff: talkMartStaff, selfPay: useSelfPay, martFridge: takeFromFridge, martGreens: takeGreens, ...Object.fromEntries(Object.keys(SHELVES).slice(2).map(who => [who, () => browse(who)])), waiting: talkWaiting, fellow: talkFellow, mrt: () => buyTicket("mrt"),
    guideTaipei: () => talkInfo("guideTaipei"), guideTainan: () => talkInfo("guideTainan"), hsrTaipei: () => buyTicket("hsrTaipei"), hsrTainan: () => buyTicket("hsrTainan"),
    lost: talkLost, porter: talkPorter, taxiQueue: putLuggage, taxiStation: () => takeTaxi("taxiStation", { "me.goTemple": "toTemple", "me.goOpera": "toOpera" }), taxiOpera: () => takeTaxi("taxiOpera", { "me.goTemple": "toTemple", "me.goTaipei": "toTainanStation" }),
    gong: talkGong, mei: talkMei, veg: talkVeg, farmer: talkFarmer, kueh: talkKueh, sakya: talkSakya, pupil: talkPupil, fan: talkFan, actor: talkActor, outRight: () => say("uncle", "uncle.enter"),
    dou: () => talkStall("dou"), oyster: () => talkStall("oyster"), chicken: () => talkStall("chicken"), taro: talkTaro, diner: talkDiner,
    uncle: talkUncle, granny: talkGranny, helper: talkHelper, keeper: talkKeeper, lionF: () => talkLion("lionF"), lionM: () => talkLion("lionM"), leftDoor: wrongDoor, midDoor: wrongDoor, table: () => putDown("table"), doorway: () => putDown("doorway"),
    ...Object.fromEntries(Object.keys(ROUTES).map(who => [who, () => readRoutes(who)])), busMarket: () => takeSingaporeBus("busMarket"), departures: checkInTaoyuan, tpeGate: boardForSingapore, snacks: buySnack,
    busChangi: takeBusFromChangi, checkin: checkIn, gateLeft: () => toGate("gateLeft"), gateRight: () => toGate("gateRight"),
    gateStaff: talkGateStaff, taxiTemple: () => takeTaxi("taxiTemple", { "me.goOpera": "toOpera", "me.goTaipei": "toTainanStation" }),
    busClinic: () => busFromClinic("busClinic"), clinic: talkCounter, seat: waitTurn, nurse: alone(talkNurse), doctor: alone(talkDoctor), pharmacist: alone(talkPharmacist),
    cabin: talkCabin, flyer: talkFlyer, rider: talkRider, elder: talkElder, crew: talkCrew, chief: talkChief, folk: talkFolk, seat5: () => talkSeat(5), seat8: () => talkSeat(8), seat10: () => talkSeat(10), mate: talkMate, cart: talkCart,
    altar: () => state.temple.carrying ? putDown("altar") : worship() };

  async function talk(who) {
    if (busy || carried || performance.now() - talkedAt < 350) return; // a held Enter must not start it all again
    const way = { buttons: pressButton, down: () => toPlatform("airportMrt", false, "down"), platTaipei: () => toPlatform("taipeiHsr", false, "platTaipei"), platTainan: () => toPlatform("tainanHsr", false, "platTainan"), toAirportMrt: () => toPlatform("taipeiAirportMrt", false, "toAirportMrt"), toRedLine: () => toPlatform("taipeiRed", false, "toRedLine"), toMrt: () => toPlatform("shuanglian", false, "toMrt"), toBlueLine: () => toPlatform("taipeiBlue", false, "toBlueLine"), toBlue: () => toPlatform("longshan", false, "toBlue"), toXimenSouth: () => toPlatform("ximenSouth", false, "toXimenSouth"), toXimenNorth: () => toPlatform("ximenNorth", false, "toXimenNorth"), toXimending: () => enter("ximending"), fromXimending: () => enter("ximen", Object.values(PASAR_XIMEN.station.exit)), platUp: () => carry("platUp", leavePlatform), train0: boardHere, train1: boardHere, train2: boardHere, exit: () => walkTo(760, 960), exitOne: () => nightMarket(), exitTwo: () => enter("morning"), toShuangTwo: () => enter("shuanglian", [2400, 640]), toGong: () => enter("gong"), fromGong: () => enter("longshan", Object.values(PASAR_LONGSHAN.exit)), toShuanglian: () => enter("shuanglian", Object.values(PASAR_SHUANGLIAN.exit)), mrtDoor: atDoors, hsrDoor: atDoors, planeDoor: getOffPlane, rack: liftCase, next: () => changeCar(1), back: () => changeCar(-1), tv: watchTv, tvGong: watchTv, toWet: () => cross("wet"), toBlock: () => enter("corridor"), toBed: () => enter("bedroom"), fromBed: () => enter("flat", [1040, 650]), toFlat: () => enter("flat"), liftUp: () => shopping() ? notNow("Not yet", "Ā-mà wants to get the groceries first. There's a supermarket here, and the wet market is past the hawker centre.") : takeLift(1), liftDown: () => takeLift(TOP), liftOut: () => lift.at === 1 ? enter("deck", [PASAR_BLOCK.DECK_LIFT, 650]) : enter("corridor", [PASAR_BLOCK.LIFT_DOOR, 650]), busDoor: getOffBus, busBell: ringBell, busUp: () => climb(1), busDown: () => climb(0), toStop: () => enter("busStop"), toHawker: () => enter("market", [STOP_WAY, 650]), crossNorth: PASAR_STREET.press, crossSouth: PASAR_STREET.press, toMart: () => enter("mart"), toBags: () => carry("toBags", () => enter("airportBags")), toArrivals: () => enter("airport"), toDepartures: () => enter("airportDepart"), fromDepartures: () => enter("airport", [2440, 650]), toTpeGate: () => checked() ? enter("airportGate") : checkInFirst(), fromTpeGate: () => enter("airportDepart", [2470, 650]), changiUp: () => enter("changi", [270, 650]), changiDown: () => enter("changiStop", [900, 650]), changiIn: () => checked() ? enter("changiGates") : checkInFirst(), changiOut: () => enter("changi", [2330, 650]), clinicIn: () => enter("clinic"), clinicOut: () => enter("clinicStop", [PASAR_STREET.ENTRY, 640]), fromMart: leaveMart, toDeck: () => enter("deck"), fromDeck: () => enter("market", [DECK, 650]), toFood: () => cross("market"), cat: petCat }[who];
    if (way) { stop(); return way(); }
    busy = who;
    stop(); standUp();
    faceEachOther(who);
    document.body.classList.add("talking");
    $("panel").hidden = false;
    showWho(PEOPLE[who].name);
    $("line").replaceChildren();
    showHearts(who);
    introducing = who === guide() ? who : null;
    try {
      const parted = new Promise(done => { holding = done; }), sale = takeHeld(who), conversation = sale?.conversation || TALK[who]();
      sale?.resume();
      await Promise.race([conversation, parted]); // it ends, or waits for you to come back with the money
      if (held.has(who)) held.get(who).conversation = conversation;
    } catch (error) { if (!(error instanceof Left)) throw error; }
    finally {
      player.stop();
      introducing = abort = null; busy = false; talkedAt = performance.now();
      const node = who === "ama" && document.querySelector('[data-person="ama"] .turn');
      if (node) { face(node, 0, 1); node.setAttribute("transform", "scale(1 1)"); }
      $("panel").hidden = true;
      document.body.classList.remove("talking");
      refresh(); jot(who);
      if (!$("card").open) $("talk").focus({ preventScroll: true });
    }
  }

  // ---- Cards: welcome, signs and the ending
  function card(...children) {
    $("card").classList.remove("atlas");
    const parts = children.filter(Boolean), first = parts.filter(part => part.className === "cross");
    $("cardBody").replaceChildren(...first, ...parts.filter(part => !first.includes(part)));
    if ($("card").open) return;
    $("card").showModal();
    $("card").scrollTop = $("cardBody").scrollTop = 0; // the first button may be at the bottom of a long card
  }
  // A card that only tells you something has a cross in the corner. One that moves the story on has a button that says so.
  const closeCross = () => el("button", { type: "button", class: "cross", "aria-label": "Close", title: "Close", onclick: () => $("card").close() }, "✕");
  const closeButton = label => el("button", { type: "button", class: "main", onclick: () => $("card").close() }, label);
  const when = at => new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const words = count => `${count} word${count === 1 ? "" : "s"} met`;
  function aboutFile(file, i) {
    if (!file) return el("div", {}, el("strong", {}, `File ${i + 1}`), el("span", {}, "Empty"));
    const { hero, name, scene, met, wear } = file.state, { title, look } = HEROES[hero] || HEROES.boy; // files from before 0.8 are all the boy's
    const face = el("div", { class: `face ${hero || "boy"}` });
    face.innerHTML = `<svg viewBox="-36 -164 72 72" aria-hidden="true">${figure(look === "me" ? dress(LOOKS.me, wear) : LOOKS[look], false).front}</svg>`;
    return el("div", { class: "played" }, face, el("strong", {}, `File ${i + 1}: ${SCENES[scene].place}`), el("span", { class: "who" }, name ? `${name} · ${title}` : title), el("span", {}, `${when(file.at)} · ${words(met.length)}`));
  }
  // The save files beside a cat, which is the only place to save. The title screen can load and delete them too. Anything that would lose a game asks first.
  function saveFiles(message = "") {
    const button = (label, onclick, main = false) => el("button", { type: "button", class: main ? "main" : "", onclick }, label);
    const refused = "This browser didn't allow that. The files are as they were.";
    card(el("h2", {}, "🐾 Save your game"), el("p", { role: "status" }, message || "Pick a file to save in."),
      el("ol", { class: "files" }, ...readFiles().map((file, i) => {
        const name = `File ${i + 1}`, has = file && `${SCENES[file.state.scene].place}, saved ${when(file.at)}, with ${words(file.state.met.length)}`;
        const store = () => saveFiles(writeFile(i, { at: Date.now(), state: JSON.parse(JSON.stringify(state)) }) && keep(CURRENT, i) ? `Saved in ${name}.` : refused);
        return el("li", {}, aboutFile(file, i), el("div", { class: "row" }, ...(file ? [
          button("Save here", () => warn(`Save over ${name}?`, [`${name} already has a game in it: ${has}.`, `Your game now, with ${words(state.met.length)}, will replace it. The old game will be gone for good.`], `Keep ${name}`, "Save over it", store)),
          button("Load", () => warn(`Load ${name}?`, ["You will leave the game you are playing. Anything you did since you last saved will be lost."], "Keep playing this one", `Load ${name}`, () => loadFile(i))),
          button("Delete", () => warn(`Delete ${name}?`, [`This deletes ${has}. It will be gone for good.`], `Keep ${name}`, "Delete it", () => saveFiles(writeFile(i, null) ? `${name} deleted.` : refused))),
        ] : [button("Save here", store, true)])));
      })), closeCross());
  }
  // The safe answer comes first and has the focus, so that a stray Enter loses nothing.
  function warn(title, lines, safe, sure, act, stay = () => saveFiles("")) {
    const back = el("button", { type: "button", class: "main", onclick: stay }, safe);
    card(el("div", { class: "warning", role: "alert" }, el("h2", {}, `⚠️ ${title}`), ...lines.map(text => el("p", {}, text))),
      el("div", { class: "row" }, back, el("button", { type: "button", class: "danger", onclick: act }, sure)));
    back.focus();
  }
  // The title screen, which every visit starts from: start a new game, load a save file, or change the settings.
  // ---- Sound. A mute button and a volume slider, for everything you hear. They are on the title screen, in the column of icons and in Settings, and always agree.
  function soundControl() {
    const mute = el("button", { type: "button", class: "mute", onclick: () => { PASAR_MUSIC.mute(!PASAR_MUSIC.muted()); peek(); } });
    const slider = el("input", { type: "range", min: 0, max: 100, step: 5, "aria-label": "Volume", title: "Volume", oninput: () => { PASAR_MUSIC.setLevel(slider.value / 100); peek(); } });
    const box = el("div", { class: "sound" }, el("span", {}, slider), mute);
    let hiding = 0; // in the column of icons the slider comes out for a moment, for touch screens, which cannot hover
    const peek = () => { box.classList.add("out"); clearTimeout(hiding); hiding = setTimeout(() => box.classList.remove("out"), 4000); };
    slider.addEventListener("keydown", event => { if (event.key !== "Escape" && event.key !== "Tab") event.stopPropagation(); }); // the arrows are for the slider, not for walking
    slider.addEventListener("pointerup", () => slider.blur());
    showSound(box);
    return box;
  }
  function showSound(...boxes) {
    const silent = PASAR_MUSIC.muted() || !PASAR_MUSIC.level();
    for (const box of boxes.length ? boxes : document.querySelectorAll(".sound")) {
      const slider = box.querySelector("input"), mute = box.querySelector(".mute");
      slider.value = PASAR_MUSIC.muted() ? 0 : PASAR_MUSIC.level() * 100;
      mute.title = silent ? "Unmute" : "Mute"; mute.setAttribute("aria-label", mute.title);
      mute.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="${silent ? "M16 9.500l5 5M21 9.500l-5 5" : "M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"}"/></svg>`;
    }
    player.setVolume(PASAR_MUSIC.loudness());
    tellTv();
  }
  const tellTv = () => screen?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [Math.round(PASAR_MUSIC.loudness() * 100)] }), YOUTUBE);
  function homePage() {
    const any = readFiles().some(Boolean);
    PASAR_TITLE.show($("homeArt"), "both");
    $("homeBody").className = "title";
    $("homeBody").replaceChildren(el("h1", {}, "HokkienLang"), el("p", {}, "Speak your way through Singapore and Taiwan"),
      el("div", { class: "menu" }, el("button", { type: "button", class: "main", onclick: createCharacter }, "New game"),
        el("button", { type: "button", disabled: !any, title: any ? "" : "No saved games yet", onclick: () => loadPage() }, "Load game"),
        el("button", { type: "button", onclick: settings }, "Settings")),
      el("div", { class: "edition" }, document.querySelector(".version").textContent), soundControl());
    if (!$("home").open) $("home").showModal();
    $("home").scrollTop = 0;
    $("homeBody").querySelector(any ? "button:nth-child(2)" : ".main").focus({ preventScroll: true });
  }
  function toTitle() {
    warn("Go to the title screen?", ["Anything you did since you last saved will be lost. To save, pet a cat."], "Keep playing", "Title screen", () => {
      state = fresh(); enter("flat"); PASAR_MUSIC.play("title");
      $("card").close(); homePage();
    }, () => $("card").close());
  }
  function loadPage(message = "") {
    const files = readFiles(), last = lastPlayed(files);
    $("homeBody").className = "";
    $("homeBody").replaceChildren(el("h1", {}, "Load game"), message ? el("p", { role: "status" }, message) : "",
      el("ol", { class: "files" }, ...files.map((file, i) => file && el("li", { class: i === last ? "last" : "" }, aboutFile(file, i), i === last ? el("em", {}, "Last played") : null,
        el("div", { class: "choice" }, el("button", { type: "button", class: i === last ? "main" : "", "aria-label": `Load File ${i + 1}`, onclick: () => { loadFile(i); $("home").close(); } }, "Load"),
          el("button", { type: "button", "aria-label": `Delete File ${i + 1}`, onclick: () => deletePage(i) }, "Delete")))).filter(Boolean)),
      el("button", { type: "button", onclick: homePage }, "Back"));
    $("home").scrollTop = 0;
    $("homeBody").querySelector(".main").focus({ preventScroll: true });
  }
  function deletePage(i) {
    const name = `File ${i + 1}`, file = readFiles()[i], keepIt = el("button", { type: "button", class: "main", onclick: () => loadPage() }, `Keep ${name}`);
    $("homeBody").className = "";
    $("homeBody").replaceChildren(el("div", { class: "warning", role: "alert" }, el("h2", {}, `⚠️ Delete ${name}?`), el("p", {}, `This deletes ${SCENES[file.state.scene].place}, saved ${when(file.at)}, with ${words(file.state.met.length)}. It will be gone for good.`)),
      el("div", { class: "row" }, keepIt, el("button", { type: "button", class: "danger", onclick: () => {
        const gone = writeFile(i, null);
        if (readFiles().some(Boolean)) loadPage(gone ? `${name} deleted.` : "This browser didn't allow that. The files are as they were."); else homePage();
      } }, "Delete it")));
    keepIt.focus();
  }
  // Who you play as. Each one lives in a different place, and has a story to go with it. The girl's
  // story isn't written yet, so she can be looked at but not played: take `later` away when it is.
  const HEROES = {
    boy: { title: "Singaporean boy", look: "me", home: "singapore", about: "Stays with his grandmother, Ā-mà, in Jurong West.",
      behind: '<path d="M-80 0v-96h34V0M44 0v-112h36V0" fill="#f1e2c4"/><path d="M-80-96h34v7h-34zM44-112h36v7H44z" fill="#e58f3a"/><path d="M-74-78h7v9h-7zM-60-78h7v9h-7zM-74-56h7v9h-7zM-60-56h7v9h-7zM-74-34h7v9h-7zM-60-34h7v9h-7zM51-94h7v9h-7zM66-94h7v9h-7zM51-70h7v9h-7zM66-70h7v9h-7zM51-46h7v9h-7zM66-46h7v9h-7z" fill="#7fa9b8"/>' },
    girl: { title: "Taiwanese girl", look: "girl", home: "taipei", about: "Lives with her grandfather, Ā-kông, in Taipei.", later: "Coming soon",
      behind: '<path d="M-80 0q14-52 34-62Q-20-40-10 0zM20 0q12-40 30-46Q74-34 80 0z" fill="#8cbf8a"/><path d="M50 0v-40h22V0zM52-40l-3-14h24l-3 14zM52-54l-3-14h24l-3 14zM52-68l-3-14h24l-3 14zM52-82l-3-14h24l-3 14zM55-96h12v-9H55zM60-105h2v-18h-2z" fill="#7fae9f"/>' },
  };
  function createCharacter() {
    let hero = "boy";
    const name = el("input", { type: "text", id: "heroName", value: PASAR_NOTEBOOK.name(), maxLength: 24, placeholder: "You", autocomplete: "off", spellcheck: false });
    const start = el("button", { type: "submit", class: "main" }, "Start the story"), soon = el("p", { class: "heroSoon", role: "status" });
    // An admin character needs the password, and wears the duck hat from the start.
    const password = el("input", { type: "password", id: "adminPassword", autocomplete: "off" }), wrong = el("p", { class: "wrong", role: "status" });
    const asking = el("div", { class: "adminLock", hidden: true }, el("label", { htmlFor: "adminPassword" }, "Admin password"), password, wrong);
    const wear = () => ({ ...fresh().wear, ...(isAdmin.checked && { hat: "admin" }) });
    const isAdmin = el("input", { type: "checkbox", onchange: () => {
      asking.hidden = !isAdmin.checked; wrong.textContent = ""; password.value = ""; draw();
      if (isAdmin.checked) password.focus();
    } });
    const choose = key => {
      hero = key;
      const { home, later } = HEROES[key];
      PASAR_TITLE.show($("homeArt"), home);
      start.disabled = Boolean(later);
      soon.textContent = later ? "Her story is still being made, so you can't play as her yet." : "";
    };
    const arts = {};
    const draw = () => { for (const [key, { look, behind }] of Object.entries(HEROES)) arts[key].innerHTML = `<svg viewBox="-80 -186 160 192" aria-hidden="true">${behind}<ellipse rx="34" ry="6" fill="#1b122633"/>${figure(look === "me" ? dress(LOOKS.me, wear()) : LOOKS[look]).front}</svg>`; };
    const cards = Object.entries(HEROES).map(([key, { title, about, later }]) => {
      const art = arts[key] = el("div", { class: "heroArt" });
      return el("label", { class: `hero${later ? " later" : ""}` }, el("input", { type: "radio", name: "hero", value: key, checked: key === hero, onchange: () => choose(key) }),
        art, later ? el("em", {}, later) : null, el("strong", {}, title), el("span", {}, about));
    });
    draw();
    $("homeBody").className = "create";
    $("homeBody").replaceChildren(el("form", { onsubmit: async event => {
      event.preventDefault();
      if (HEROES[hero].later) return;
      const worn = wear();
      if (isAdmin.checked && await TliAccessGate.digestOf(password.value) !== ADMIN) { password.value = ""; wrong.textContent = "That password is not correct."; return password.focus(); }
      const called = name.value.replace(/\s*·\s*/g, " ").trim();
      if (called) PASAR_NOTEBOOK.name(called);
      $("home").close(); state = { ...fresh(), hero, name: called, wear: worn }; enter("flat"); state.begun = true; refresh();
    } }, el("h1", {}, "Who are you?"), el("fieldset", {}, el("legend", {}, "Choose your character"), el("div", { class: "heroes" }, ...cards)),
    el("label", { class: "heroName", htmlFor: "heroName" }, "Your name (optional)"), name, el("label", { class: "setting" }, isAdmin, "Admin character"), asking, soon,
    el("div", { class: "row" }, el("button", { type: "button", onclick: homePage }, "Back"), start)));
    $("home").scrollTop = 0;
    choose(hero);
    $("homeBody").querySelector("[name=hero]:checked").focus({ preventScroll: true });
  }
  function loadFile(index) {
    const file = readFiles()[index];
    state = restore(file.state);
    const spot = [state.x, state.y];
    enter(state.scene);
    if (!blocked(...spot)) { [x, y] = spot; [state.x, state.y] = spot; place(); }
    keep(CURRENT, index); // so that leaving the page comes back to this one
    $("card").close();
  }
  // Kept apart from the saved game, so it stays the same on this device whichever file is loaded.
  const leftStick = () => { try { return localStorage.getItem(LEFT_STICK) === "yes"; } catch { return false; } };
  function moveStick(left) {
    $("stage").classList.toggle("left", left);
    try { localStorage.setItem(LEFT_STICK, left ? "yes" : "no"); } catch { /* It lasts until the page is closed. */ }
  }
  const link = (text, href) => el("a", { href, target: "_blank", rel: "noreferrer" }, text);
  // The joystick is only on touch screens (see styles.css), and so is its setting.
  function settings() {
    const input = el("input", { type: "checkbox", checked: $("stage").classList.contains("left"), onchange: event => moveStick(event.target.checked) });
    const music = el("input", { type: "checkbox", checked: PASAR_MUSIC.isOn(), onchange: event => PASAR_MUSIC.turn(event.target.checked) });
    card(el("h2", {}, "Settings"), el("div", { class: "setting" }, soundControl(), "Volume"), el("label", { class: "setting" }, music, "Play music and background sound"),
      matchMedia("(pointer:coarse)").matches && el("label", { class: "setting" }, input, "Put the joystick on the left"),
      el("div", { class: "row" }, el("button", { type: "button", onclick: howToPlay }, "How to play"), el("button", { type: "button", onclick: credits }, "Credits"),
        state.begun ? el("button", { type: "button", onclick: toTitle }, "Title screen") : null), closeCross());
  }
  // Everything in the game that someone else made. The licences for the train sounds, the map outlines and the map lettering require it.
  function credits() {
    const part = (title, ...lines) => [el("h3", {}, title), ...lines.map(line => el("p", {}, ...[line].flat()))];
    card(el("h2", {}, "Credits"), el("div", { class: "credits" },
      ...part("Music", "The title screen and the markets: 《望春風》 (Spring Breeze), in two instrumental arrangements made for the game."),
      ...part("Train and station sounds", ["Recorded by Wu Tsan-Cheng (吳燦政), ", link("CC BY 3.0", "https://creativecommons.org/licenses/by/3.0/"), ", and shortened and looped for this game: ",
        ...Object.values(PASAR_MUSIC.RECORDINGS).flatMap(({ title, source }, i) => [i ? ", " : "", link(title, source)]), ". The Airport MRT uses a filtered Taipei Metro recording."], "The warning sounds and chimes were made for the game."),
      ...Object.keys(CLIPS).length ? part("Announcements", ...CLIP_CREDITS.map(([train, name, source]) => [`${train[0].toUpperCase()}${train.slice(1)}: `, link(name, source)]), "The Red and Blue Lines share Taipei Metro's closing announcement.", ["Bus bell: ", link("Myinstants", "https://www.myinstants.com/en/instant/singapore-bus-smrt-bell-53417/")]) : [],
      ...part("On TV", ["Ā-mà's TV: the trailer of 《吃饱没?》 (Eat Already?), a drama in Hokkien, by ", link("govsg on YouTube", `https://www.youtube.com/watch?v=${DRAMA}`)],
        ["Ā-kông's TV: a teaser of 《俗女養成記2》 (The Making of an Ordinary Woman 2), a drama from Taiwan, by ", link("公視台語台 on YouTube", `https://www.youtube.com/watch?v=${TAIWAN_DRAMA}`)]),
      ...part("Maps", ["Outlines of Taipei and Tainan: ", link("OpenStreetMap contributors", "https://www.openstreetmap.org/copyright")],
        ["Lettering: ", link("Caudex", "/assets/fonts/OFL-Caudex.txt"), " and ", link("LXGW WenKai TC", "/assets/fonts/OFL-LXGWWenKaiTC.txt"), ", under the SIL Open Font License"]),
      el("p", { class: "apart" }, "This game is not connected with the train or bus companies.")),
      el("div", { class: "row" }, el("button", { type: "button", onclick: settings }, "Back to settings")), closeCross());
  }
  // Every quest: its name, where it is, whether it has been started and finished, and its steps or a hint. A finished quest is
  // noted in `state.done`, because the train rides, the night market and the temple start afresh on every visit.
  const steps = (...list) => list.map(([step, done]) => `${done ? "✓" : "○"} ${step}`).join("  ");
  const herPlace = () => dining() ? "at the hawker centre" : "at home";
  const pasarHint = () => shopping() ? toPay() ? "Pay at the till or the self-checkout." : `${steps(...LIST.map(what => [GROCERIES[what].name, !wanted(what)]))}  At the wet market, the supermarket or both.` : ({ home: "Take Ā-mà and the groceries home.", cook: "Cook with Ā-mà in the kitchen.", eat: "Sit down and have the soup with Ā-mà." })[state.pasar?.stage] || "She wants to shop and cook once she has seen the doctor.";
  const QUESTS = {
    dinner: () => ({ name: "Lunch with Ā-mà", where: "Ā-mà's flat, then the Hawker Centre", begun: state.stage !== "start", done: state.stage === "done", hint: state.stage === "start" ? "Find Ā-mà and talk to her." : steps(["buy her food", state.food], ["buy her drink", state.drink], ...(state.hungry ? [["buy your own food", state.mine]] : []), ["take it to her table", false]) }),
    clinic: () => ({ name: "Take Ā-mà to the doctor", where: "The Clinic", locked: state.stage !== "done", begun: Boolean(state.clinic), done: state.clinic?.stage === "done", hint: CLINIC_QUEST[state.clinic?.stage] || "She has a cough. Talk to her after lunch." }),
    groceries: () => ({ name: "Groceries with Ā-mà", where: "The wet market, the supermarket or both", locked: !state.clinic && !state.pasar, begun: Boolean(state.pasar), done: state.pasar?.stage === "done", hint: pasarHint() }),
    lift: () => ({ name: "Fight Ā-mà's fear", where: "The lift in Block 503", locked: !lift.stuck, begun: lift.stuck, done: state.calmed, hint: "The lift has broken down, and she is frightened. Talk to her." }),
    fly: () => ({ name: "Fly to Taiwan", where: "Changi Airport", begun: state.checkedIn || state.scene === "airportEntry", done: state.passed, hint: steps(["check in", state.checkedIn || state.scene === "airportEntry"], ["find your gate", state.scene === "airportEntry"], ["show your passport in Taoyuan", state.passed]) }),
    far: () => ({ name: "Ask how far it is", where: "On the MRT to Shuanglian Station", done: state.trip?.asked, hint: "Ask a passenger how many more stops there are." }),
    offer: () => ({ name: "Give up your seat", where: "On the MRT to Taoyuan Airport", done: state.trip?.seated, hint: "An old lady is standing. She may refuse at first." }),
    rack: () => ({ name: "Put your suitcase on the rack", where: "On the MRT from Taoyuan Airport to Taipei", locked: !state.luggage, done: state.trip?.stowed, hint: "It goes on the top shelf, and it is heavy. Lift it again and again, fast." }),
    lost: () => ({ name: "Help a lost passenger", where: "Taipei Station", done: state.helped.lost, hint: "Tell them which way to go." }),
    exit: () => ({ name: "Find the right exit", where: "Shuanglian Station", done: state.helped.exit, hint: "Ask the staff the way to a market." }),
    supper: () => ({ name: "Supper at the night market", where: "Ningxia Night Market", begun: Object.keys(state.supper).length > 0 || state.described, done: state.ate, hint: steps(["something sweet", state.supper.dou], ["something salty, no oysters", state.supper.chicken], ["explain chài-thau-kuè", state.described], ["find a seat", state.ate]) }),
    seat: () => ({ name: "Get your seat back", where: "On the high-speed rail to Tainan", begun: riding("hsrTainan") && (state.trip.knows || state.trip.dispute), done: state.trip?.dispute === "settled", hint: state.trip?.dispute === "fined" ? "You were fined for fighting. Try again on another ride." : steps(["ask the attendant for your seat", state.trip?.knows], ["fetch the conductor, three carriages along", ["here", "settled"].includes(state.trip?.dispute)], ["settle it without a fight", false]) }),
    lunch: () => ({ name: "A bento on the train", where: "On the high-speed rail to Taipei", begun: state.trip?.bento, done: state.trip?.ate, hint: steps(["buy a bento", state.trip?.bento], ["eat it in your seat", state.trip?.ate]) }),
    chat: () => ({ name: "Meet the passenger in seat 7", where: "On the high-speed rail to Taipei", done: state.trip?.chatted, hint: "Say where you're from." }),
    porter: () => ({ name: "Carry an old man's suitcase", where: "Tainan Station", begun: state.helped.carrying, done: state.helped.porter, hint: state.helped.carrying ? "Take it to the taxi stand out in front." : "He is struggling with it. Offer to help." }),
    worship: () => ({ name: "Visit the temple", where: "Temple, Tainan", begun: state.temple.incense, done: state.temple.prayed || state.temple.looked, hint: state.temple.incense ? "Go to the altar, and do as she told you." : "Find the right door. Ask how to worship, or if you may look around." }),
    key: () => ({ name: "The missing key", where: "Temple, Tainan", begun: Boolean(state.temple.key), done: state.temple.key === "done", hint: state.temple.key === "found" ? `Take the key back to ${called("name.keeper")}.` : state.temple.key ? "Look for it where the children play." : "The temple keeper, inside, can't open the donation box." }),
    lucky: () => ({ name: "Vegetables for the god of exams", where: "Shuanglian Morning Market, Taipei", begun: Boolean(state.lucky.asked), done: Boolean(state.lucky.done), hint: state.lucky.asked ? morningQuest() : "A student by the little temple looks worried." }),
    tea: () => ({ name: "A fourth helping", where: "Ā-kông's home, Wanhua, Taipei", done: state.tea === "done", hint: "Sit down with Ā-kông. Then find a way to stop eating." }),
    opera: () => ({ name: "Half an opera", where: "Hai'an Road, Tainan", done: state.opera === "done", hint: "Sit beside someone who knows the story." }),
    festival: () => ({ name: "Set up the festival", where: "Temple, Tainan", begun: state.temple.placed.length > 0 || state.temple.carrying, done: state.temple.placed.length === TASKS.length, hint: `Put each thing where you are told: ${state.temple.placed.length} of ${TASKS.length} done.` }),
  };
  // Notes the finished quests, and lines up a "Quest complete" for each one that has only just been finished.
  let watched = null, were = {}, cheers = [], cheeredAt = 0;
  function noteQuests() {
    const now = Object.fromEntries(Object.entries(QUESTS).map(([key, quest]) => [key, Boolean(quest().done)]));
    if (watched !== state) { watched = state; cheers = []; $("questDone").hidden = true; } // a new or loaded game
    else for (const key of Object.keys(now)) if (now[key] && !were[key]) cheers.push(key);
    were = now;
    for (const key of Object.keys(now)) if (now[key]) state.done[key] = true;
  }
  // It comes up by itself once the player can look around, and fades away. There is nothing to close.
  function cheer(now, free) {
    const node = $("questDone");
    if (!node.hidden) { if (now > cheeredAt + 5000) node.hidden = true; return; }
    if (!free || !cheers.length || !$("placeName").hidden) return;
    const key = cheers.shift();
    cheeredAt = now;
    node.replaceChildren(el("span", {}, "✓ Quest complete"), el("strong", {}, QUESTS[key]().name), ...(OUTCOME[key]?.() || []).filter(Boolean).map(text => el("small", {}, text)));
    node.hidden = false;
  }
  // How it turned out, for the quests that have more to say.
  const OUTCOME = {
    dinner: () => {
      const manner = ["ama", "boss", "auntie"].flatMap(who => state.manners[who] || []).length;
      return [state.perfect ? manner >= 5 ? "Ā-mà got just what she asked for, and the whole market is talking about her polite grandchild." : "Ā-mà got just what she asked for." : "It isn't what Ā-mà asked for, but you're eating it together.", `Manners: ${"♥".repeat(manner)}${"♡".repeat(Math.max(0, 6 - manner))}`];
    },
    clinic: () => ["It was only a cough, and now Ā-mà knows to watch her blood pressure."],
    supper: () => [state.supper.oyster ? "The omelette was full of oysters, which you can't eat. Next time, ask lai-toè u sîh-mîh? first." : !state.supper.dou ? "You never found anything sweet." : !state.supper.chicken ? "You still want something salty without oysters." : !state.described ? "Nobody here knows yet what chài-thau-kuè is like in Singapore." : "Something sweet, something salty without oysters, and a stallholder who now knows about black chài-thau-kuè."],
    lift: () => ["She held your hand until the lights came back."],
    groceries: () => ["Fish, tofu, vegetables, and only a little salt."],
    lunch: () => ["Chicken, egg and rice. It tastes better at 300 km an hour."],
    lucky: () => ["Clever and lucky, all in one bag of vegetables."],
    opera: () => ["Half the words, and the whole story."],
    tea: () => [`You ate ${state.cakes} ${state.cakes > 1 ? "cakes" : "cake"}. Ā-kông says that was hardly anything.`],
  };
  // What a finished quest has taught the player to say, to hear again from the quest list.
  const LEARNT = {
    dinner: ["food,call,one,carrot", "me.noChilli", "me.howMuch", "drink,call,one,tea,hot", "me.again"], groceries: ["me.goPasar", "me.howMuch", "me.seven", "me.fishSoup", "me.twoLots", "me.carryIt", "me.notSalty"],
    clinic: ["me.amaDoctor", "me.amaCoughs", "me.coughThree", "me.noFever", "me.sitWell", "me.howTake", "me.howManyTimes", "me.remember"],
    lift: ["me.dontFear", "me.someoneComes", "me.breatheSlow", "me.soon", "me.letsHome"],
    supper: ["me.whatIs", "me.sweetSalty", "me.inside", "me.isSpicy", "me.noOyster", "me.notThis", "me.hasEgg", "me.takeOne", "me.noThanks", "me.singaporean", "me.seat"],
    worship: ["me.whereEnter", "me.dontKnow", "me.howWorship", "me.mayLook", "me.askPeace"], festival: ["me.help", "me.thanksBrother"], key: ["me.help", "me.notYet", "me.foundMouth"],
    lucky: ["me.radish", "me.cheaper", "me.howMuch", "me.allHere", "me.examLuck"], opera: ["me.seat", "me.onPurpose", "me.lovedIt", "me.halfOnly"],
    tea: ["me.greetGong", "me.amaWell", "me.tasty", "me.amFull", "me.nextTime"],
  };
  function questList() {
    noteQuests();
    const all = Object.entries(QUESTS).map(([key, quest]) => ({ ...quest(), key, done: Boolean(state.done[key]) }));
    const section = (title, quests, none) => [el("h3", {}, `${title} (${quests.length})`), quests.length ? el("ul", { class: "quests" }, ...quests.map(({ key, name, where, hint, done }) => el("li", { class: done ? "done" : "" }, el("strong", {}, `${done ? "✓ " : ""}${name}`), el("span", {}, where), done ? LEARNT[key] ? el("details", {}, el("summary", {}, "What you can now say"), phrases(LEARNT[key])) : null : el("p", {}, hint)))) : el("p", {}, none)];
    card(el("h2", {}, "Quests"), ...section("In progress", all.filter(quest => !quest.done && quest.begun), "Nothing started yet."),
      ...section("Available", all.filter(quest => !quest.done && !quest.begun && !quest.locked), "You've started everything there is for now."), ...section("Completed", all.filter(quest => quest.done), "None yet."), closeCross());
  }
  // Facts just written into the notebook, shown one at a time beside its button. Tapping one opens the book there.
  let notebook = null, notedAt = 0;
  const jotted = [];
  const jot = who => { const found = PASAR_NOTEBOOK.discover(state, who); jotted.push(...(found.length > 2 ? [found] : found)); }; // an old save may bring many at once
  function showNoted(now, free) {
    const node = $("noted");
    if (!node.hidden) { if (now > notedAt + 6000) node.hidden = true; return; }
    if (!free || !jotted.length) return;
    const key = jotted.shift();
    notedAt = now;
    node.replaceChildren(el("button", { type: "button", onclick: () => { node.hidden = true; notebook.open(Array.isArray(key) ? key[0] : key); } }, el("small", {}, "In your notebook"), el("strong", {}, Array.isArray(key) ? `${key.length} fun facts` : PASAR_NOTEBOOK.FACTS[key].title)));
    node.hidden = false;
  }
  // The map opens on the area you are in. Zooming out shows all three. `picked` is the place being read about.
  // The map shows the way but doesn't take you there. Only the journey that starts in Singapore can be played.
  const lineOf = spot => data.lines[spot.line] || { en: spot.name };
  // Where you are on the map: the area, the place there, and which of its dots if it has several (`more` and `rides` in map.js).
  const mapSpot = () => ({ platform: [...PASAR_MAP.find(platform().station), state.platform], flat: ["singapore", "home"], bedroom: ["singapore", "home"], corridor: ["singapore", "home"], deck: ["singapore", "home", "deck"], lift: ["singapore", "home", lift.at === 1 ? "deck" : undefined], market: ["singapore", "market"], busStop: ["singapore", "busStop"], clinicStop: ["singapore", "clinic"], mart: ["singapore", "home", "mart"], onBus: ["singapore", undefined, "bus"], onPlane: [state.flight?.name === "home" ? "taipei" : "singapore", undefined, "plane"], wet: ["singapore", "wet"], clinic: ["singapore", "clinic"], changiStop: ["singapore", "airport"], changi: ["singapore", "airport"], changiGates: ["singapore", "airport"], temple: ["tainan", "temple"], opera: ["tainan", "opera"], morning: ["taipei", "market"], gong: ["taipei", "home"], airportEntry: ["taipei", "airport"], airportBags: ["taipei", "airport"], airport: ["taipei", "airport"], airportDepart: ["taipei", "airport"], airportGate: ["taipei", "airport"], taipeiStation: ["taipei", "station"], shuanglian: ["taipei", "shuanglian"], longshan: ["taipei", "longshan"], ximen: ["taipei", "ximen"], ximending: ["taipei", "ximen", "ximending"], tainanStation: ["tainan", "station"], night: ["taipei", "night"], onMrt: ["taipei", undefined, state.trip?.line || "mrt"], onHsr: ["taipei", undefined, "hsr"] }[state.scene]);
  const localMap = () => worldMap(...mapSpot().slice(0, 2));
  // The duck hat goes straight to any place that is built. It doesn't skip the story, so not while 阿媽 is with you or waiting for something.
  function teleport(scene) {
    if (visiting() || together() || shopping() || ["home", "cook", "eat"].includes(state.pasar?.stage)) return notNow("Ā-mà needs you first", "The duck can't leave her behind. Finish what you're doing with her, and then you can go anywhere.");
    state.ticket = null; state.twd = Math.max(state.twd, 1000);
    ({ night: nightMarket, temple, opera, tainanStation })[scene]?.() ?? enter(scene);
    $("card").close();
  }
  function worldMap(area = null, picked = area ? Object.keys(PASAR_MAP.AREAS[area].places)[0] : mapSpot()[0]) {
    const { SIZE, AREAS, draw } = PASAR_MAP;
    const spots = area ? AREAS[area].places : AREAS, chosen = spots[picked], name = lineOf(chosen);
    const [hereArea, herePlace, hereDot] = mapSpot();
    const isStart = key => area ? area === hereArea && key === herePlace : key === hereArea;
    const pick = key => area ? worldMap(area, key) : worldMap(key); // an island or a city opens its own map at once
    $("homeArt").replaceChildren();
    const sheet = el("div", { class: "sheet" });
    sheet.innerHTML = draw(area || "world");
    // On the world map you pick the land itself: an island, or the shape of a city. On the closer maps you pick a scroll.
    for (const part of sheet.querySelectorAll("[data-spot]")) {
      const key = part.dataset.spot;
      part.setAttribute("aria-label", lineOf(spots[key]).en); if (key === picked) part.setAttribute("aria-current", "true");
      part.addEventListener("click", () => pick(key));
      part.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(key); } });
    }
    if (area === hereArea) { // your own dot blinks, with an arrow over it
      const [left, top] = PASAR_MAP.dot(area, herePlace, hereDot), pin = el("span", { class: "pin", "aria-hidden": "true" });
      pin.style.left = `${left / SIZE[0] * 100}%`; pin.style.top = `${top / SIZE[1] * 100}%`;
      sheet.append(pin);
    }
    sheet.append(...Object.entries(spots).map(([key, spot]) => {
      const scroll = el(area ? "button" : "div", { class: `scroll${area ? "" : " area"}${!area && isStart(key) ? " here" : ""}${area && !spot.go ? " later" : ""}${key === picked ? " picked" : ""} ${spot.label || "below"}`, ...(area ? { type: "button", "aria-pressed": String(key === picked), onclick: () => pick(key) } : { "aria-hidden": "true", onclick: () => pick(key) }) },
        el("span", { class: "paper" }, spot.line ? evenly(lineOf(spot)) : null, el("span", {}, lineOf(spot).en)));
      const [left, top] = spot.scroll || spot.at;
      scroll.style.left = `${left / SIZE[0] * 100}%`; scroll.style.top = `${top / SIZE[1] * 100}%`;
      return scroll;
    }));
    const zoomOut = () => worldMap(null, area);
    sheet.oncontextmenu = event => { event.preventDefault(); if (area) zoomOut(); };
    const words = !area ? el("div", { class: "place" }, el("p", {}, `You are in ${data.lines[AREAS[hereArea].line].en}. Pick a place to see its map.`))
      : el("div", { class: "place" }, el("div", { class: "called" }, el("div", { class: "row cardword" }, evenly(name), listen(name)), el("h3", {}, name.en)),
        el("div", { class: "about" }, isStart(picked) ? el("p", { class: "how" }, `You are here: ${SCENES[state.scene].place}`) : null, el("p", {}, chosen.about)),
        isStart(picked) ? null : el("div", { class: "onward" }, admin() && chosen.go ? el("button", { type: "button", class: "main", onclick: () => teleport(chosen.go) }, "🦆 Teleport here") : null, admin() && chosen.go ? null : el("p", { class: "soon" }, chosen.go ? wayTo(chosen.go) : "Not built yet.")));
    card(el("div", { class: "row maphead" }, area ? el("button", { type: "button", title: "You can also right-click the map", onclick: zoomOut }, "Zoom out") : null,
      el("h2", {}, area ? data.lines[AREAS[area].line].en : "World map"), closeCross()), el("div", { class: "mapbody" }, el("div", { class: "mapview" }, sheet), words));
    $("card").classList.add("atlas");
    fitMap();
    sheet.querySelector("[aria-pressed=true], [aria-current]").focus({ preventScroll: true });
  }
  // Everything in the map window shows at once: the map takes the room that the words under it leave, and the window is as wide as the
  // map. If that is too little, the words get smaller. A small map shrinks its labels too. Two screens differ: on a phone held upright a
  // whole wide map would be tiny, so it stays tall enough to read and slides sideways; on one held sideways the words go beside it.
  function fitMap() {
    const box = $("card"), sheet = box.querySelector(".sheet");
    if (!box.open || !box.classList.contains("atlas") || !sheet) return;
    const head = box.querySelector(".maphead"), body = box.querySelector(".mapbody"), words = box.querySelector(".place"), view = sheet.parentElement;
    const phone = matchMedia("(max-width:760px)").matches, beside = matchMedia("(min-width:761px) and (max-height:520px)").matches;
    const [across, down] = PASAR_MAP.SIZE, tall = width => (width - 8) * down / across + 8, wide = height => (height - 8) * across / down + 8;
    let shown;
    for (const size of ["", "tight", "tiny"]) {
      box.classList.remove("tight", "tiny");
      if (size) box.classList.add(size);
      const { paddingTop, paddingBottom, paddingLeft, paddingRight } = getComputedStyle(box);
      const most = Math.min(1320, innerWidth - (phone ? 12 : 24)) - (box.offsetWidth - box.clientWidth) - parseFloat(paddingLeft) - parseFloat(paddingRight);
      const room = innerHeight - 20 - (box.offsetHeight - box.clientHeight) - parseFloat(paddingTop) - parseFloat(paddingBottom) - head.offsetHeight - 10;
      let left;
      body.style.width = `${most}px`;
      for (let pass = 0; pass < 5; pass++) { // the words start where the map does; a narrower window can make them taller, so measure again
        left = beside ? room : room - words.offsetHeight - 10;
        shown = Math.max(120, Math.floor(Math.min(wide(left), beside ? most - 266 : phone ? Math.max(680, most) : most)));
        body.style.width = `${beside ? shown + 266 : phone ? most : shown}px`;
      }
      if (beside ? words.offsetHeight <= room : left >= (phone ? 300 : Math.min(tall(most), 340))) break;
    }
    const zoom = Math.min(1, shown / (phone ? 660 : 860));
    sheet.style.width = `${shown / zoom}px`; sheet.style.zoom = zoom;
    const middle = sheet.querySelector(".picked"); // on a phone, the picked place comes to the middle
    if (phone && middle) view.scrollLeft = parseFloat(middle.style.left) / 100 * shown - view.clientWidth / 2;
    // A scroll that would run off the edge of a small map moves back in.
    const edge = sheet.getBoundingClientRect(), shrunk = Number(sheet.style.zoom) || 1;
    for (const scroll of sheet.querySelectorAll(".scroll")) {
      scroll.style.margin = 0;
      const { left, right } = scroll.getBoundingClientRect(), over = Math.max(0, right - edge.right + 7) || Math.min(0, left - edge.left - 7);
      if (over) scroll.style.marginLeft = `${-over / shrunk}px`;
    }
  }
  // Signs that are only in English: the line with the same words. An arrow or a last number on the sign doesn't matter.
  let labels = null;
  function labelFor(text) {
    labels ||= Object.fromEntries(Object.keys(data.lines).filter(id => id.startsWith("label.")).map(id => [data.lines[id].en.toUpperCase(), id]));
    const words = text.replace(/[←→↑↓▲▼]|· [A-Z]{3}$/g, "").trim().toUpperCase();
    return labels[words] || labels[words.replace(/ \d+$/, "")];
  }
  function readSign(id) {
    const entry = data.lines[`sign.${id}`] || data.lines[id], parts = entry.g.flatMap(group => group.w.map(word => data.words[word.k]));
    meet(entry);
    card(el("h2", {}, "You read the sign"), el("div", { class: "row cardword" }, hokkien(entry), listen(entry)), el("p", {}, entry.en),
      parts.length > 1 ? el("ul", { class: "book" }, ...parts.map(word => el("li", {}, listen(word), hokkien(word), el("span", {}, word.en)))) : null, closeCross());
    speak(entry);
  }
  // What the player can now say in real life, to hear again.
  const phrases = ids => el("ul", { class: "book" }, ...ids.map(id => el("li", {}, listen(data.lines[id]), el("div", {}, hokkien(data.lines[id]), el("span", {}, data.lines[id].en)))));
  // Go to a scene's starting point.
  function enter(scene, at = [SCENES[scene].start.x, SCENES[scene].start.y]) {
    if (busy) abort?.(); // leave any conversation first
    state.scene = scene; carried = null;
    if (scene === "flat" && state.clinic?.stage === "home") state.clinic.stage = "tell";
    if (scene === "flat" && state.pasar?.stage === "home") state.pasar.stage = "cook";
    greeted.clear(); hail = null;
    setTv(null);
    if (!carriedOn) hush(); // an escalator's announcement goes on in the next room
    if (!["onMrt", "onHsr"].includes(scene)) state.trip = null;
    if (scene !== "onPlane") state.flight = null;
    if (scene !== "onBus") { state.bus = null; $("world").classList.remove("bellrung"); }
    PASAR_MUSIC.play(scene === "onMrt" && !state.trip?.line ? "airportTrain" : scene);
    [x, y] = at; [state.x, state.y] = at; perch = null;
    stop(); camera = null; nearNow = null; stepped = portalHere();
    paint(); meetGrandma(); meetCat(); face($("me"), scene === "market" ? 0 : 1, scene === "market" ? -1 : 0); place(); refresh();
    arrivedAt = 0; $("placeName").hidden = true; // its name comes up once you can look around
  }
  function fly() {
    Object.assign(state, { passed: false, ticket: null, twd: 2000 });
    enter("airportEntry"); $("card").close();
  }
  // Some trains need a ticket, which is asked for on the way down and again at the doors.
  const NEEDS = { mrtTaipei: "The MRT counter and the ticket machine are beside the escalator. They sell tickets to Taipei, where the fast trains to Tainan leave from.", hsrTainan: "Tickets for the fast train are sold in the hall, at the counter or from the machine.", hsrTaipei: "Tickets for the fast train are sold in the hall, at the counter or from the machine." };
  function hasTicket(name) {
    if (!NEEDS[name] || state.ticket || admin()) return true;
    card(el("h2", {}, "You need a ticket first"), el("p", {}, NEEDS[name]), closeCross());
    return false;
  }
  // Riding an escalator, from the landing at its foot to the end, while its announcement plays: the recording from the metro, at the
  // high-speed rail stations too, because no recording of theirs was found.
  // The ride takes `RIDE` seconds until the player goes out of sight. That is shorter than the announcement, which goes on in the next room.
  const RIDING = 125, RIDE = 2.6;
  // The announcement plays only every other time, or it gets tiresome. The rides without it go twice as fast.
  let carried = null, carriedOn = false, quiet = true;
  function carry(who, then) {
    stop(); getUp();
    quiet = !quiet;
    carried = { who, far: 0, high: 0, fade: 1, then, pace: PASAR_ESCALATOR.brink(who) / RIDE, speed: quiet ? 2 : 1 };
    if (!quiet) announce(announced("escalator.say", "clip.escalator"));
  }
  function runEscalator(seconds, free) {
    if (!carried || !free) return;
    carried.far += (carried.far < PASAR_ESCALATOR.brink(carried.who) ? carried.pace : RIDING) * carried.speed * seconds;
    const at = PASAR_ESCALATOR.along(carried.who, carried.far);
    x = at.x; Object.assign(carried, { high: at.high, fade: at.fade });
    face($("me"), at.way, 0);
    if (!at.done) return;
    const { then } = carried;
    carried = null; carriedOn = true;
    try { then(); } finally { carriedOn = false; }
  }
  function toPlatform(id, offTrain = false, who = "") {
    if (!offTrain && !hasTicket(PASAR_PLATFORM.PLACES[id].ride)) return;
    if (who) return carry(who, () => toPlatform(id));
    state.platform = id;
    berth = offTrain ? { phase: "open", left: 4, gap: 1, leaving: true } : { phase: "away", left: 1.2, gap: 0, leaving: false };
    enter("platform", offTrain ? [platformDoors()[1], 650] : [300, 690]);
    moveBerth();
    if (offTrain) face($("me"), 0, 1);
  }
  function leavePlatform() {
    const { station, at } = platform(), { arrival } = state;
    state.arrival = null;
    if (arrival) return RIDES[arrival].arrive();
    enter(station, at);
  }
  function boardHere() {
    const { ride: name } = platform();
    if (!hasTicket(name)) return;
    state.arrival = null;
    ride(name);  }
  // The train pulls in, opens its doors and waits for the player. One that brought the player leaves, and the next one comes.
  const PULL = 4.2, SPAN = 3700;
  function runPlatform(seconds, free) {
    if (state.scene !== "platform" || !free) return;
    berth.left -= seconds;
    if (berth.phase === "open") berth.gap = Math.min(1, berth.gap + 1.6 * seconds);
    if (berth.phase === "closing") berth.gap = Math.max(0, berth.gap - 1.6 * seconds);
    if (berth.phase === "away" && berth.left <= 0) Object.assign(berth, { phase: "in", left: PULL });
    else if (berth.phase === "in" && berth.left <= 0) { Object.assign(berth, { phase: "open", left: 4, leaving: false }); refresh(); }
    else if (berth.phase === "open" && berth.leaving && berth.left <= 0) berth.phase = "closing";
    else if (berth.phase === "closing" && !berth.gap) Object.assign(berth, { phase: "out", left: PULL });
    else if (berth.phase === "out" && berth.left <= 0) Object.assign(berth, { phase: "away", left: 3 });
    moveBerth();
  }
  function moveBerth() {
    const { phase, gap } = berth, far = Math.max(0, Math.min(1, berth.left / PULL)), { dir } = platform();
    const offset = phase === "away" ? -SPAN : phase === "in" ? still.matches ? -SPAN : -SPAN * far * far : phase === "out" ? still.matches ? SPAN : SPAN * (1 - far) ** 2 : 0;
    $("berth")?.setAttribute("transform", `translate(${dir * offset} 0)`);
    const speed = still.matches ? 0 : phase === "in" ? far : phase === "out" ? 1 - far : 0;
    document.querySelector("#berth .streak")?.setAttribute("opacity", Math.max(0, Math.min(1, speed * 2 - .3)));
    document.querySelectorAll("#world .sliding").forEach(leaf => leaf.setAttribute("transform", `translate(${leaf.dataset.way * PASAR_PLATFORM.SLIDE * gap} 0)`));
  }
  // How to play, as pictures. Each shows the keys, or the joystick and buttons on a touch screen, with a line of words at most.
  function howToPlay() {
    const finger = touch.matches;
    const key = (x, y, name, width = 30) => rect(x, y + 3, width, 30, "#b9a98c", 'rx="7"') + rect(x, y, width, 30, "#fff", 'rx="7" stroke="#2b2136" stroke-width="2"') + `<text x="${x + width / 2}" y="${y + 21}" font-size="16" font-weight="700" fill="#2b2136" text-anchor="middle">${name}</text>`;
    const tap = (x, y) => `<g fill="none" stroke="#f0a202" stroke-width="4"><circle cx="${x}" cy="${y}" r="9"/><circle cx="${x}" cy="${y}" r="18" opacity=".5"/></g><path transform="translate(${x - 5} ${y - 3})" d="M0 4a5 5 0 0 1 10 0v15l11 3q6 2 5 8l-2 12H3L-8 28q3-6 8-2z" fill="#fff" stroke="#2b2136" stroke-width="2.500" stroke-linejoin="round"/>`;
    const someone = (look, x, y, size, view) => `<g transform="translate(${x} ${y}) scale(${size})">${oval(0, 0, 32, 8, "#2b213633")}${figure(look)[view]}</g>`, me = dress(LOOKS.me, state.wear);
    const picture = (sky, art) => { const box = el("div", { class: "scenic", "aria-hidden": "true" }); box.innerHTML = `<svg viewBox="0 0 220 130">${rect(0, 0, 220, 130, sky)}${art}</svg>`; return box; };
    const tile = (title, art, text) => el("li", {}, art, el("strong", {}, title), el("span", {}, text));
    const tea = data.words["茶"], meaning = el("span", { class: "meaning", role: "status" }, "🔊");
    const bubble = el("div", { class: "scenic try" }, el("button", { type: "button", "aria-label": `Listen: ${plain(tea)}`, onclick: () => { meaning.textContent = tea.en; speak(tea); } }, hokkien(tea)), meaning);
    card(el("h2", {}, "How to play"), el("ul", { class: "howto" },
      tile("Walk", picture("#dff0e4", someone(me, 48, 116, .6, "side") + (finger
        ? '<circle cx="118" cy="72" r="36" fill="#2b213655" stroke="#fff" stroke-width="3"/><circle cx="130" cy="64" r="17" fill="#fff"/>' + tap(186, 62)
        : key(121, 26, "W") + key(86, 62, "A") + key(121, 62, "S") + key(156, 62, "D") + [[175, 41, 0], [203, 77, 90], [136, 112, 180], [71, 77, 270]].map(([x, y, turn]) => turn === 0 ? "" : `<path d="M-6 5L0-6 6 5z" fill="#0b6b68" transform="translate(${x} ${y}) rotate(${turn})"/>`).join("") + '<path d="M130 18l6-11 6 11z" fill="#0b6b68"/>')),
        finger ? "Use the joystick, or tap a spot." : "WASD or arrow keys, or click a spot."),
      tile("Talk", picture("#fbe3cf", someone(me, 48, 118, .58, "side") + someone(LOOKS.ama, 112, 118, .58, "front") + '<path d="M136 12h62q10 0 10 10v20q0 10-10 10h-46l-16 12 3-13q-13-1-13-9V22q0-10 10-10z" fill="#fff" stroke="#2b2136" stroke-width="2.500"/><g fill="#b8372b"><circle cx="150" cy="32" r="5"/><circle cx="167" cy="32" r="5"/><circle cx="184" cy="32" r="5"/></g>' + (finger ? tap(178, 84) : key(146, 78, "Enter", 62))),
        finger ? "Tap someone nearby." : "Press Enter, or click someone. Shift works too, and skips to the next line."),
      tile("Learn a word", bubble, `${finger ? "Tap" : "Click"} any word to hear it. Try this one!`),
      tile("Find your way", picture("#8fd0e4", '<path d="M22 92Q16 46 62 32T148 30q34 10 30 48-4 34-62 34-88 4-94-20z" fill="#8fcf6c" stroke="#efe0a5" stroke-width="4"/><path d="M52 82Q84 48 104 74T150 54" fill="none" stroke="#b8372b" stroke-width="5" stroke-dasharray="10 6"/><circle cx="52" cy="82" r="7" fill="#fff" stroke="#2b2136" stroke-width="3"/><path d="M150 54q-15-17-15-26a15 15 0 0 1 30 0q0 9-15 26z" fill="#e5322d" stroke="#2b2136" stroke-width="2.500"/><circle cx="150" cy="28" r="5.500" fill="#fff"/>' + (finger ? rect(178, 82, 34, 34, "#fff8ea", 'rx="10" stroke="#0b6b68" stroke-width="2.500"') + '<path transform="translate(183 87)" d="M3 6l6-2.500 6 2.500 6-2.500v15L15 21l-6-2.500L3 21zM9 3.500v15M15 6v15" fill="none" stroke="#0b6b68" stroke-width="2"/>' : key(180, 84, "M"))),
        finger ? "Open the map at the top right." : "Press M for the map. Right-click it to zoom out."),
      tile("Play small games", picture("#e4dcf5", rect(36, 26, 148, 20, "#fff", 'rx="10" stroke="#2b2136" stroke-width="2.500"') + rect(104, 28, 34, 16, "#7cc28a") + '<path d="M120 20v32" stroke="#b8372b" stroke-width="5" stroke-linecap="round"/>' + (finger ? rect(64, 72, 92, 36, "#0b6b68", 'rx="12"') + tap(112, 88) : key(40, 74, "Space", 140))),
        finger ? "Tap the big button." : "The spacebar presses the big button."),
      tile("Save your game", picture("#fdeec4", `<g class="happy" transform="translate(100 112) scale(1.7)">${oval(0, 0, 26, 7, "#2b213633")}${catArt("#e0913f", "#c67a2f")}</g><path transform="translate(8 -10)" d="M182 30q-9-16-18-5-6 9 18 25 24-16 18-25-9-11-18 5z" fill="#e5322d"/><path d="M40 62q-7-12-14-4-5 7 14 19 19-12 14-19-7-8-14 4z" fill="#f08a84"/>`),
        "Pet a cat. Anything you haven't saved is lost when you leave.")),
      el("div", { class: "row" }, el("button", { type: "button", onclick: settings }, "Back to settings")), closeCross());
  }

  // ---- The market: a flat map seen from the front and a little above. y is depth as well as
  // height on the screen, so whatever stands lower on the map is drawn over what is behind it.
  const HALF = { x: 19, y: 8 }; // the ground a person takes up, from the centre
  const solids = [], sprites = [];
  let x = START.x, y = START.y, route = [], pending = null, talkedAt = 0;
  let last = 0, camera = null, scale = 1, statics = [], nearNow = null; // nearNow: who the button was last set for, or null to set it again
  const keys = new Set(), stick = { x: 0, y: 0 };
  // The cats to save at, wherever pets are allowed (so not in the clinic, airports or station): coat, legs and where each wanders, starting at the first.
  const CATS = {
    flat: ["#f0e2c8", "#d4bf9a", [[720, 700], [860, 760], [980, 680], [900, 900], [700, 860], [1040, 920]]],
    bedroom: ["#f0e2c8", "#d4bf9a", [[1100, 700], [1200, 740], [1100, 820], [1300, 840], [1450, 830]]],
    corridor: ["#8f98a3", "#737c87", [[1480, 700], [1560, 720], [1420, 740], [1150, 720], [1800, 720], [1080, 700]]],
    deck: ["#2f2b33", "#1f1c22", [[1180, 700], [1300, 760], [1400, 690], [1240, 860], [1450, 880], [1120, 860]]],
    market: ["#e0913f", "#c67a2f", [[1290, 900], [1400, 930], [1351, 1000], [1250, 960], [1240, 860], [1460, 880]]],
    wet: ["#8f98a3", "#737c87", [[1450, 660], [1530, 690], [1330, 670], [1440, 860], [1450, 1000], [1200, 1010]]],
    night: ["#e0913f", "#c67a2f", [[420, 760], [520, 720], [380, 860], [500, 900], [640, 700]]],
    ximending: ["#f4f1ea", "#cfc9bb", [[1000, 720], [1300, 790], [1900, 740], [2120, 1240], [900, 1240], [1560, 980]]],
    gong: ["#8f98a3", "#737c87", [[1430, 690], [1560, 720], [1320, 680], [1480, 860], [1290, 870], [700, 720]]],
    morning: ["#e0913f", "#c67a2f", [[1060, 700], [1180, 680], [1260, 720], [1440, 700], [1640, 720], [1120, 1000]]],
    opera: ["#2f2b33", "#1f1c22", [[760, 1120], [900, 1080], [1050, 1060], [1240, 1080], [1400, 1060]]],
    temple: ["#f0e2c8", "#d4bf9a", [[1300, 1130], [1390, 1140], [1200, 1100], [1100, 1140], [1480, 1120]]],
  };
  const cat = { x: 0, y: 0, goal: null, rest: 3 };
  function meetCat() {
    if (!CATS[state.scene]) return;
    const [cx, cy] = CATS[state.scene][2][0];
    Object.assign(cat, { x: cx, y: cy, goal: null, rest: 3, flip: 1 });
  }
  const catArt = (coat, legs) => `<g class="body">${oval(0, -18, 24, 13, coat)}<circle cx="22" cy="-32" r="12" fill="${coat}"/><path d="M13-41l3-11 7 7 7-7 3 11z" fill="${coat}"/><circle class="awake" cx="26" cy="-33" r="2" fill="#2b2136"/><path class="content" d="M22-33q4 4 8 0" fill="none" stroke="#2b2136" stroke-width="2" stroke-linecap="round"/><path class="tail" d="M-22-20q-18-8-12-28" stroke="${coat}" stroke-width="6" fill="none" stroke-linecap="round"/><g class="legA">${rect(-14, -10, 6, 10, legs)}</g><g class="legB">${rect(10, -10, 6, 10, legs)}</g></g>`;
  let grandma = { x: 0, y: 0, trail: [] }; // 阿媽 while she walks with you
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const rect = (rx, ry, w, h, fill, more = "") => `<rect x="${rx}" y="${ry}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const oval = (cx, cy, rx, ry, fill, more = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
  // hides: [centre, half its width, height] of something big enough to hide a person behind it.
  const put = (base, svg, hides = null) => sprites.push({ base, svg, hides });
  const solid = (cx, base, width, depth) => solids.push([cx - width / 2, base - depth, cx + width / 2, base]);

  // A shop signboard: the name in Hanri, its reading, its English name and a picture of what is sold.
  // Hanri with each word's reading above it, as on every sign: the middle, the baseline of the Hanri and its size, made smaller
  // if it is wider than `room`.
  function ruby(id, cx, base, size, { fill = "#fff", room = Infinity, weight = 700 } = {}) {
    const all = data.lines[id].g.flatMap(group => group.w), wide = (text, px, heavy) => { measure.font = `${heavy} ${px}px "TLI Menu Hanri", "Tangliengim Hangul", "Noto Sans TC", sans-serif`; return measure.measureText(text).width; };
    const slots = all.map(word => Math.max(wide(word.b, size, weight), wide(word.r, size * .56, 400) + size * .18)), total = slots.reduce((sum, slot) => sum + slot, 0), fit = Math.min(1, room / total), px = size * fit;
    let at = cx - total * fit / 2;
    return all.map((word, i) => {
      const middle = at + slots[i] * fit / 2;
      at += slots[i] * fit;
      return `<text class="sign" lang="nan" x="${middle}" y="${base - px * .98}" font-size="${px * .56}" fill="${fill}" text-anchor="middle">${word.r}</text><text class="sign" lang="nan" x="${middle}" y="${base}" font-size="${px}" font-weight="${weight}" fill="${fill}" text-anchor="middle">${word.b}</text>`;
    }).join("");
  }
  // The same, one character at a time, for signs that set each on its own panel: [Hanri, reading].
  const characters = id => data.lines[id].g.flatMap(group => group.w).flatMap(({ b, r }) => { const sounds = r.match(/(?:[가-힣]|[\u1100-\u115f][\u1160-\u11a7][\u11a8-\u11ff]?)[^가-힣\u1100-\u11ff]*/g) || []; return [...b].map((character, i) => [character, sounds[i] || ""]); });
  // A sign: the reading on top, the Hanri, and the English unless it is `bare`, with clear space all round.
  function sign(id, cx, top, { colour, ink = "#fff", food = "", width = 216, height = 66, bare = false, rail = "" }) {
    const entry = data.lines[`sign.${id}`], size = height / 66, pad = 6 * size, left = cx - width / 2;
    const middle = food ? cx + 27 * size : cx, room = width - (food ? 78 * size : 30 * size);
    const name = hanri(`sign.${id}`), english = entry.en.toUpperCase().replace("&", "&amp;");
    if (rail) {
      const fast = id === "hsr", label = fast ? "HSR" : "MRT", long = name.length > 2;
      const train = fast
        ? '<path d="M-24 8V-9h19Q5-9 22 6Q26 10 17 10H-24Z" fill="white"/><path d="M-20-5h13l7 6h-20zm21 0 9 6H5l-7-6z" fill="currentColor"/><path d="M-24 14h46" stroke="white" stroke-width="3"/>'
        : '<rect x="-16" y="-20" width="32" height="34" rx="7" fill="white"/><path d="M-12-12h24v12h-24z" fill="currentColor"/><g fill="currentColor"><circle cx="-9" cy="7" r="3"/><circle cx="9" cy="7" r="3"/></g><path d="M-8 13l-7 8m23-8 7 8" stroke="white" stroke-width="4"/>';
      return `<g role="button" tabindex="0" data-sign="${id}" aria-label="${name} · ${label} · ${rail}" transform="translate(${cx} ${top + height / 2 - 4})" fill="white" color="${colour}">
        ${rect(-140, -43, 280, 86, colour, 'rx="8" stroke="white" stroke-width="3"')}
        <g transform="translate(-102 0)">${train}</g>
        ${ruby(`sign.${id}`, long ? 6 : -28, 21, 32, { room: long ? 158 : 108 })}
        ${long ? "" : `<text x="48" y="19" font-size="26" font-weight="800" text-anchor="middle">${label}</text>`}
        <path transform="translate(112 0) rotate(${rail === "up" ? 180 : 0})" d="M0-16V16M-12 4 0 16 12 4" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <rect class="halo" x="-145" y="-48" width="290" height="96" rx="10"/></g>`;
    }
    return `<g role="button" tabindex="0" data-sign="${id}" aria-label="Sign: ${name}">${rect(left, top - pad, width, height + pad * 2, colour, 'rx="4" stroke="#f7f3e6" stroke-width="3"')}`
      + (food ? `<circle cx="${left + 35 * size}" cy="${top + height / 2}" r="${24 * size}" fill="#fff"/><g transform="translate(${left + 35 * size} ${top + height / 2}) scale(${size * .96})">${FOODS[food]}</g>` : "")
      + (bare ? ruby(`sign.${id}`, middle, top + 53 * size, 33 * size, { fill: ink, room })
        : ruby(`sign.${id}`, middle, top + 42 * size, 26 * size, { fill: ink, room }) + `<text x="${middle}" y="${top + 59 * size}" font-size="${Math.min(11.5 * size, room / (entry.en.length * .7))}" font-weight="700" fill="${ink}" text-anchor="middle">${english}</text>`)
      + `<rect class="halo" x="${left - 5}" y="${top - pad - 5}" width="${width + 10}" height="${height + pad * 2 + 10}" rx="6"/></g>`;
  }
  const dish = (inside, soup = "#f0d9a0") => oval(0, 2, 21, 16, "#c23b2e") + oval(0, 0, 18, 12.5, soup) + inside;
  const FOODS = {
    carrot: dish([[-9, -3], [1, -5], [9, 0], [-4, 4], [5, 6]].map(([dx, dy]) => rect(dx - 4, dy - 3, 9, 7, "#e9b65c", 'rx="2" stroke="#9a5f26"')).join("") + '<path d="M-8 1l4-3M2 1l4-3M-1 8l4-2" stroke="#4d8a3a" stroke-width="2.5"/>', "#fbf3dd"),
    drinks: '<path d="M-14-10h24l-3 24h-18z" fill="#7a3b2e"/><path d="M9-5q11 0 8 8-3 6-10 5" fill="none" stroke="#7a3b2e" stroke-width="3"/><path d="M-13-10h22l-.6 5h-21z" fill="#c98f63"/>',
    porridge: dish('<path d="M-9-2l5 3M2-4l5 2M-2 5l6-2" stroke="#4d8a3a" stroke-width="2.5"/><circle cx="7" cy="4" r="4" fill="#d9a06a"/>', "#fbf8ee"),
    noodles: dish('<path d="M-14 0q5-8 10 0t10 0 8 0M-12 5q5-7 10 0t10 0M-10-5q5-5 10 0t9 0" fill="none" stroke="#e2a92e" stroke-width="3"/><circle cx="8" cy="-3" r="4.5" fill="#c4525f"/>', "#f7e3a4"),
    pudding: dish('<path d="M-11 0q11-9 22 0-11 8-22 0z" fill="#fff"/>', "#c98a3a"),
    fishball: dish('<path d="M-13-2l22 5M-12 4l20-9M-6 9l14-13M-8-7l16 13" stroke="#f3ecdd" stroke-width="2.5"/><circle cx="-6" cy="3" r="3" fill="#e58f3a"/>', "#d8c49a"),
    kueh: '<path d="M-18 6q0-18 18-18t18 18q-18 10-36 0z" fill="#d9584a"/><path d="M-10-1q10-8 20 0" fill="none" stroke="#fff" stroke-width="2"/>',
    pork: '<path d="M-16 4q-2-16 12-16 18 0 20 12 0 12-14 10-14 0-18-6z" fill="#d9707a"/><path d="M-10 3q10-12 20-3" fill="none" stroke="#f9e3df" stroke-width="4"/>',
    fish: '<path d="M-18 0q15-15 27 0l9-7v14l-9-7q-12 15-27 0z" fill="#6f95b3"/><circle cx="-10" cy="-2" r="2" fill="#fff"/>',
    greens: '<path d="M0 15q-24-4-15-27 8 5 15 0 7 5 15 0 9 23-15 27z" fill="#5d9a3f"/><path d="M-3 15h6v-18h-6z" fill="#e9f0d2"/>',
    tofu: '<path d="M-16-5l12-7 20 5-12 8z" fill="#fff" stroke="#c9b98f"/><path d="M-16-5l20 6v12l-20-6zM4 1l12-8v12l-12 8z" fill="#f3e6c4" stroke="#c9b98f"/>',
    fruit: '<path d="M-19-4h38a19 17 0 0 1-38 0z" fill="#3f7d3f"/><path d="M-15-4h30a15 13 0 0 1-30 0z" fill="#e2504a"/><path d="M-7 1v3M0 2v3M7 1v3" stroke="#2b2136" stroke-width="2"/>',
  };
  // A hand-written price card stuck among the goods.
  const price = (cx, y, value) => rect(cx - 1.5, y, 3, 20, "#8a5a34") + `<g transform="rotate(${cx % 2 ? -4 : 4} ${cx} ${y})">${rect(cx - 17, y - 20, 34, 22, "#fffdf2", 'stroke="#c23b2e" stroke-width="2"')}<text x="${cx}" y="${y - 4}" font-size="14" font-weight="800" fill="#c23b2e" text-anchor="middle">${value}</text></g>`;

  // ---- The place: 505 Jurong West Market & Food Centre, drawn from photographs and squeezed to fit.
  // It is seen from the service road: the foot of 阿媽's block and a big tree on the left, Block 506, the fruit seller and the
  // steps on the right. ROOM is the ground under the market roof, which fades when you walk in.
  const ROOM = { left: 560, right: 2142, front: 1040 };
  const line = (d, colour, width, more = "") => `<path d="${d}" stroke="${colour}" stroke-width="${width}" fill="none" ${more}/>`;
  const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const shade = (cx, cy, rx, ry) => oval(cx, cy, rx, ry, "#2b213633");

  // Four storeys of flats over a row of shops, as Blocks 503 and 504 are.
  function block(sx, top, width, shops) {
    const storey = (340 - top) / 4, bay = 94;
    let out = rect(sx, top, width, 440 - top, "#f3f0ea") + `<path d="M${sx - 12} ${top + 4}l16-22h${width - 8}l16 22z" fill="#a9553f"/>`;
    for (let f = 0; f < 4; f++) for (let i = 0; i < Math.floor(width / bay); i++) {
      const bx = sx + 10 + i * bay, by = top + f * storey + 8;
      out += i % 3 === 1 ? rect(bx, by, 74, storey * .42, "#59636e") + line(`M${bx + 24} ${by}v${storey * .42}M${bx + 49} ${by}v${storey * .42}`, "#f3f0ea", 3)
        : rect(bx, by, 84, storey * .5, "#707780") + rect(bx, by + storey * .4, 84, storey * .42, (i + f) % 2 ? "#efc3b9" : "#9dd6bf");
    }
    if (!shops) return out;
    out += rect(sx, 340, width, 100, "#4a4550") + rect(sx, 330, width, 24, "#d9d3c6");
    for (let i = 0; i < width / 140; i++) {
      out += rect(sx + i * 140 + 4, 326, 130, 24, ["#e8792b", "#a5302b", "#8a5a34", "#2f6f9f"][i % 4]) + each(7, s => rect(sx + i * 140 + 4 + s * 19, 354, 19, 18, s % 2 ? "#fff" : "#3b78b5"))
        + each(4, s => rect(sx + i * 140 + 12 + s * 31, 390 + (s % 2) * 10, 26, 50 - (s % 2) * 10, ["#e9c46a", "#d9584a", "#8fc1d9", "#f3ecdd"][(s + i) % 4]));
    }
    return out;
  }
  function backdrop() {
    let out = rect(0, 0, WIDTH, 440, "url(#sky)") + [[330, 40, 90], [1880, 60, 120], [2560, 30, 80], [1150, 22, 70]].map(([cx, cy, r]) => oval(cx, cy, r, r * .2, "#ffffffaa") + oval(cx + r * .4, cy - r * .1, r * .5, r * .2, "#ffffffaa")).join("");
    out += block(556, 30, 1164, false);
    // Block 506 and its neighbour, and the tiled roof over the walkway
    out += `<path d="M2170 440V120L2330 44 2490 120V440z" fill="#f6f4ef"/>` + line("M2158 128L2330 46 2502 128", "#8f4a38", 9)
      + `<text x="2330" y="190" font-size="66" font-weight="700" fill="#6fb39a" text-anchor="middle" letter-spacing="4">506</text>` + rect(2310, 220, 38, 30, "#59636e")
      + `<path d="M2490 440V96L2640 30V440z" fill="#ece2cc"/>` + line("M2484 104L2644 32", "#a9553f", 10) + each(2, i => rect(2530, 130 + i * 90, 64, 40, "#4d5963") + rect(2536, 176 + i * 90, 40, 24, "#fbfaf6") + `<circle cx="2550" cy="${188 + i * 90}" r="8" fill="#9aa3a8"/>`);
    out += rect(2142, 380, WIDTH - 2142, 60, "#5b5560") + each(5, i => rect(2160 + i * 108, 370, 14, 70, "#e6d9bd")) + rect(2136, 330, WIDTH - 2136, 46, "url(#rooftiles)") + rect(2136, 372, WIDTH - 2136, 7, "#8f4a38");
    // The ground outside: washed concrete, painted lines and drain covers
    out += rect(0, 440, WIDTH, 822, "url(#paving)") + rect(0, 440, WIDTH, 16, "#2b213622");
    out += line("M60 1250C120 1010 210 900 470 800S540 560 540 470", "#eee8da", 10) + line("M-10 1130C80 1000 130 960 190 800", "#eee8da", 10) + line("M2160 1180H2640", "#eee8da", 8);
    for (const [dx, dy] of [[330, 1080], [2330, 700], [1770, 1150]]) out += `<path d="M${dx} ${dy}h96l-14 40h-96z" fill="#8d8f8e"/>` + line(`M${dx + 48} ${dy}l-14 40M${dx - 7} ${dy + 20}h96`, "#77797a", 2);
    // The kerb and the car park
    out += each(Math.ceil(WIDTH / 70), i => rect(i * 70, 1262, 70, 20, i % 2 ? "#f0c419" : "#2e2c30")) + rect(0, 1282, WIDTH, HEIGHT - 1282, "#74767b") + each(17, i => rect(40 + i * 160, 1296, 5, 104, "#f4f6f7"));
    // The covered walkway to the bus stop, through the gap beside the market
    out += rect(STOP_WAY - 92, 376, 184, 64, "#cfe6f2") + rect(STOP_WAY - 92, 408, 184, 32, "#93bf76") + `<path d="M${STOP_WAY - 40} 408h80l52 60h-184z" fill="#d5ccb6"/>` + [-92, 78].map(dx => rect(STOP_WAY + dx, 366, 14, 84, "#e6d9bd")).join("");
    // Under the roof: grey tiles, the back wall and the big silver ducts over the stalls
    const { left, right, front } = ROOM, wide = right - left;
    out += rect(left, 440, wide, front - 440, "url(#floor)") + rect(left, front - 6, wide, 6, "#a9aeb0") + rect(1206, front + 6, 290, 18, "url(#bumps)");
    out += rect(left, 196, wide, 250, "url(#cream)") + rect(left - 8, 186, wide + 16, 14, "#f3ead6") + each(7, i => rect(left + 105 + i * 226, 236, 26, 80, "#b4bcc1") + rect(left + 112 + i * 226, 236, 7, 80, "#dfe4e6"))
      + rect(left, 204, wide, 32, "#b4bcc1", 'rx="12"') + rect(left, 209, wide, 8, "#e4e9eb") + each(20, i => rect(left + 60 + i * 78, 204, 4, 32, "#939ca2"));
    return out;
  }

  // The row of cooked-food stalls along the back: a lit signboard, a menu strip, then a steel counter.
  const bowl = (cx, cy, food) => oval(cx, cy, 11, 8, "#fff") + oval(cx, cy, 8, 5.5, food);
  function shop(cx, id, { colour, ink, cost = 4, goods = "", who = "", cook = "", shut = false }) {
    const menu = rect(cx - 108, 307, 216, 22, shut ? "#d8d2c4" : "#fff0a8") + each(4, i => bowl(cx - 90 + i * 53, 318, ["#e58f3a", "#c23b2e", "#86b04c", "#8a5a34"][i]) + `<text x="${cx - 76 + i * 53}" y="323" font-size="14" font-weight="700" fill="#a5281e">$${cost}</text>`);
    const posts = [-113, 105].map(dx => rect(cx + dx, 236, 8, 304, "#c3c9cc")).join("");
    const board = sign(id, cx, 239, { colour, ink, food: id });
    if (shut) return put(540, posts + rect(cx - 106, 330, 212, 210, "url(#shutter)") + rect(cx - 106, 528, 212, 12, "#8d949b") + menu + board);
    put(464, rect(cx - 106, 300, 212, 170, "#d5dcdf") + rect(cx - 106, 330, 212, 26, "#fffbe0") + rect(cx - 100, 366, 74, 5, "#929ba1") + rect(cx + 30, 366, 74, 5, "#929ba1")
      + each(4, i => rect(cx - 96 + i * 18, 348, 12, 18, ["#d9584a", "#f0c419", "#5d8a3a", "#f3ecdd"][i])) + each(3, i => `<circle cx="${cx + 46 + i * 20}" cy="378" r="9" fill="#7f888e"/>`) + cook);
    put(540, `<g ${who ? `data-talk="${who}"` : ""}>` + posts + rect(cx - 106, 446, 212, 14, "#f2f5f6") + rect(cx - 106, 460, 212, 80, "#b1babf") + rect(cx - 98, 470, 94, 60, "#c6cdd1") + rect(cx + 4, 470, 94, 60, "#c6cdd1") + rect(cx - 106, 460, 212, 5, "#8d969c") + goods + menu + "</g>" + board);
  }

  // Fixed tables with round stools: orange since the 2024 renovation, blue in the older rows.
  const TOPS = { orange: ["#f08a24", "#c96a12"], blue: ["#2f62c9", "#20468f"] };
  const steel = (cx, top, base, width = 8) => rect(cx - width / 2, top, width, base - top, "#aab2b7") + rect(cx - width / 2, top, width / 3, base - top, "#e1e6e8");
  const stool = (cx, base, [top, edge]) => shade(cx, base, 17, 6) + steel(cx, base - 26, base) + oval(cx, base - 26, 19, 8, edge) + oval(cx, base - 29, 19, 8, top);
  const seat = (cx, base, look, view) => `<g transform="translate(${cx} ${base}) scale(.8)">${sitting(look, false)[view]}</g>`;
  const meal = (cx, cy, food) => oval(cx, cy, 15, 6.5, "#c23b2e") + oval(cx, cy - 1, 11, 4.5, food);
  function table(cx, base, colour, diners = []) {
    const paint = TOPS[colour], at = [-52, 0, 52];
    solids.push([cx - 88, base - 50, cx + 88, base + 26]);
    at.forEach((dx, i) => { if (!diners.some(d => d[0] === i && d[1] === "back")) sit(cx + dx, base + 26, { view: "back" }); });
    put(base + 26, shade(cx, base, 96, 26) + at.map(dx => stool(cx + dx, base - 36, paint)).join("") + diners.filter(d => d[1] === "front").map(([i, view, look]) => seat(cx + at[i], base - 34, look, view)).join("")
      + steel(cx - 58, base - 50, base) + steel(cx + 58, base - 50, base) + `<path d="M${cx - 84} ${base - 48}l10-32h148l10 32z" fill="${paint[0]}"/>` + rect(cx - 84, base - 48, 168, 6, "#26242a")
      + diners.filter(d => !d[3]).map(([i]) => meal(cx + at[i], base - 62, "#f0d9a0")).join("") + at.map(dx => stool(cx + dx, base + 24, paint)).join("") + diners.filter(d => d[1] === "back").map(([i, view, look]) => seat(cx + at[i], base + 26, look, view)).join(""));
  }
  function column(cx, base, height = 215) {
    solid(cx, base, 34, 16);
    put(base, shade(cx, base, 30, 9) + rect(cx - 17, base - height, 34, height, "#ecd9bd") + rect(cx - 17, base - height, 34, height * .4, "#f4f1ea") + rect(cx - 19, base - height * .62, 38, 9, "#9a4f3c") + rect(cx - 19, base - 34, 38, 34, "#a85a45") + rect(cx + 7, base - height, 10, height, "#2b21361c"));
  }

  // Goods piled in baskets.
  function baskets(cx, base, width, colour, heaps, signs = "") {
    const each1 = width / heaps.length;
    solid(cx, base, width, 66);
    put(base, shade(cx, base - 4, width / 2 + 14, 16) + heaps.map((heap, i) => { const left = cx - width / 2 + i * each1; return rect(left + 2, base - 96, each1 - 4, 40, "#26282c") + each(10, n => heap(left + 14 + (n % 5) * (each1 - 28) / 4, base - 104 + Math.floor(n / 5) * 14)); }).join("")
      + heaps.map((_, i) => { const left = cx - width / 2 + i * each1; return rect(left + 1, base - 74, each1 - 2, 74, colour) + each(3, n => rect(left + 7, base - 62 + n * 20, each1 - 14, 8, "#ffffff2e")); }).join("") + signs);
  }
  const ball = (r, fill, line = "#2b213633") => (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${line}"/>`;
  const greens = (cx, cy) => `<path d="M${cx} ${cy + 8}q-16-8-10-22 6 4 10 0 4 4 10 0 6 14-10 22z" fill="#5d9a3f"/><path d="M${cx - 2} ${cy + 8}h5v-12h-5z" fill="#e9f0d2"/>`;
  // Fruit sold in the open air, under a parasol.
  function umbrella(cx, base, colour) {
    return rect(cx - 4, base - 214, 7, 150, "#8d949b") + `<path d="M${cx - 124} ${base - 186}q30-62 124-68 94 6 124 68-31-13-62 0-31-13-62 0-31-13-62 0-31-13-62 0z" fill="${colour}"/><path d="M${cx - 62} ${base - 186}q12-52 62-68 50 16 62 68-31-13-62 0-31-13-62 0z" fill="#ffffff26"/>`;
  }
  function fruitStall(cx, base, colour, heaps, width, more = "", signs = "") {
    baskets(cx, base, width, "#2e3236", heaps, signs);
    put(base + 1, umbrella(cx, base, colour) + more, [cx, 120, 250]);
  }
  const durian = (cx, cy, r = 14, spikes = 11) => `<path d="M${Array.from({ length: spikes * 2 }, (_, i) => { const turn = Math.PI * i / spikes, reach = i % 2 ? r * .74 : r; return `${(cx + Math.sin(turn) * reach * .86).toFixed(1)} ${(cy - Math.cos(turn) * reach).toFixed(1)}`; }).join("L")}z" fill="#97993a" stroke="#6f7428"/>` + line(`M${cx} ${cy - r}v${-r * .35}`, "#6d5644", r * .22);
  const melon = (cx, cy) => oval(cx, cy, 17, 13, "#3f7d3f") + line(`M${cx - 9} ${cy - 10}q-5 10 0 20M${cx} ${cy - 12}v24M${cx + 9} ${cy - 10}q5 10 0 20`, "#a9cf7a", 3);
  function tree(cx, base) {
    solid(cx, base, 60, 26);
    put(base, shade(cx, base + 20, 250, 60) + `<path d="M${cx - 17} ${base}q8-90-6-170h46q-14 90-4 170z" fill="#6d5644"/>` + line(`M${cx} ${base - 130}l-84-84M${cx + 6} ${base - 130}l92-80`, "#6d5644", 16)
      + [[-170, -220, 88, 58], [168, -224, 92, 60], [-80, -272, 110, 66], [90, -280, 112, 66], [0, -230, 130, 62], [0, -318, 96, 46]].map(([dx, dy, rx, ry], i) => oval(cx + dx, base + dy, rx, ry, ["#47723a", "#4f7d40", "#578a46"][i % 3])).join("")
      + each(34, i => `<circle cx="${cx - 220 + (i * 67) % 440}" cy="${base - 320 + (i * 43) % 130}" r="${3 + i % 3}" fill="${i % 4 ? "#6fa055" : "#e9c53b"}"/>`), [cx, 250, 380]);
  }

  // Street furniture
  function discLamp(cx, base) {
    solid(cx, base, 18, 12);
    put(base, shade(cx, base - 2, 18, 6) + rect(cx - 5, base - 236, 10, 236, "#3f474c") + oval(cx, base - 236, 34, 9, "#3f474c") + oval(cx, base - 231, 24, 5, "#fff3c4"));
  }
  const lantern = (cx, top, r = 17) => line(`M${cx} ${top - 10}v10`, "#6a2a22", 2) + oval(cx, top + r * .85, r, r * .85, "#d9352b") + line(`M${cx - r * .5} ${top + 3}q-6 ${r * .8} 0 ${r * 1.4}M${cx + r * .5} ${top + 3}q6 ${r * .8} 0 ${r * 1.4}`, "#f27a5e", 2) + rect(cx - r * .4, top - 2, r * .8, 5, "#e0b14a") + rect(cx - r * .4, top + r * 1.6, r * .8, 5, "#e0b14a") + line(`M${cx} ${top + r * 1.8}v13`, "#e0b14a", 3);
  // A string of fairy lights sagging from one point to another, with lanterns on it.
  function string(ax, ay, bx, by, lanterns, sag = 46) {
    const bulbs = Math.max(5, Math.round(Math.hypot(bx - ax, by - ay) / 14));
    const at = t => [ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(Math.PI * t) * sag];
    return line(`M${ax} ${ay}Q${(ax + bx) / 2} ${(ay + by) / 2 + sag * 2} ${bx} ${by}`, "#4a4a4a", 2) + each(bulbs, i => { const [px, py] = at((i + 1) / (bulbs + 1)); return line(`M${px} ${py}v${12 + (i * 7) % 16}`, "#6b6b60", 1.5) + `<circle cx="${px}" cy="${py + 12 + (i * 7) % 16}" r="2.4" fill="#fff0a8"/>`; })
      + lanterns.map(t => lantern(at(t)[0], at(t)[1] + 10)).join("");
  }
  function hedge(cx, base, width, depth) { solid(cx, base, width, depth); put(base, rect(cx - width / 2, base - depth - 30, width, depth + 30, "url(#leaves)", 'rx="10"') + rect(cx - width / 2, base - 8, width, 8, "#b9ad97")); }
  function rail(cx, top, base) {
    solid(cx, base, 8, base - top);
    put(base, [top, (top + base) / 2, base].map(py => rect(cx - 3, py - 58, 6, 58, "#b9c0c4")).join("") + line(`M${cx} ${top - 58}V${base - 58}`, "#dfe4e6", 7) + line(`M${cx} ${top - 32}V${base - 32}`, "#b9c0c4", 5));
  }
  function pot(cx, base) {
    solid(cx, base, 36, 16);
    put(base, shade(cx, base - 2, 24, 7) + [[-14, -52], [14, -54], [0, -70]].map(([dx, dy]) => oval(cx + dx, base + dy, 15, 22, "#4d7a4a")).join("") + `<path d="M${cx - 20} ${base - 36}h40l-6 36h-28z" fill="#b5533c"/>`);
  }
  // The real sign is in English, Mandarin, Malay and Tamil, so it stays that way. Its card gives the Hokkien.
  function placeSign(cx, base) {
    solid(cx, base, 370, 36);
    const row = (dy, size, value) => `<text x="${cx}" y="${base + dy}" font-size="${size}" font-weight="700" fill="#1d1b1f" text-anchor="middle">${value}</text>`;
    put(base, rect(cx - 160, base - 72, 320, 54, "#8d7a6b") + rect(cx - 185, base - 24, 370, 24, "#b98c7b") + rect(cx - 185, base - 24, 370, 6, "#d0a594") + [-166, 156].map(dx => rect(cx + dx, base - 188, 10, 176, "#f3f3f0") + oval(cx + dx + 5, base - 188, 7, 4, "#d5d8d8")).join("")
      + `<g role="button" tabindex="0" data-sign="market" aria-label="Sign: Jurong West 505 Market and Food Centre">${rect(cx - 154, base - 180, 308, 112, "#f8ef1c", 'stroke="#2a2a26" stroke-width="3"')}${row(-158, 20, "JURONG WEST 505")}${line(`M${cx - 154} ${base - 152}h308`, "#2a2a26", 2)}${row(-135, 17, "MARKET &amp; FOOD CENTRE")}<g letter-spacing="5">${row(-115, 16, "巴刹与熟食中心")}</g>${row(-95, 17, "PASAR &amp; PUSAT PENJAJA")}${row(-76, 13, "சந்தை மற்றும் உணவு நிலையம்")}`
      + `<rect class="halo" x="${cx - 162}" y="${base - 188}" width="324" height="128" rx="8"/></g>`, [cx, 175, 190]);
  }
  function roof() {
    const { left, right, front } = ROOM, wide = right - left, eave = front - 215;
    return `<g id="roof">${rect(left - 14, 176, wide + 28, 520, "url(#metal)")}${rect(left - 14, 176, wide + 28, 12, "#eceeec")}${rect(left + 60, 330, wide - 120, 74, "#dfe3e2")}${each(12, i => rect(left + 84 + i * 122, 342, 74, 50, "#c7dfea"))}${rect(left + 60, 404, wide - 120, 14, "#2b213633")}`
      + each(9, i => { const vx = left + 100 + i * 172; return `<path d="M${vx - 24} 694v-12a24 20 0 0 1 48 0v12z" fill="#f1f2f0"/>` + line(`M${vx - 12} 694v-26M${vx} 694v-31M${vx + 12} 694v-26`, "#c3c8c8", 3); })
      + rect(left - 20, 692, wide + 40, 22, "#e3e5e3") + rect(left - 20, 710, wide + 40, 5, "#a9aeae") + rect(left - 14, 715, wide + 28, 112, "#eadbb8") + rect(left - 14, 770, wide + 28, 34, "#e6c867") + each(9, i => rect(left - 14 + i * 201, 715, 3, 112, "#c9b98f"))
      + rect(left - 18, 756, wide + 36, 13, "#f7d417") + rect(left - 18, 768, wide + 36, 4, "#b99a10") + `<path d="M${left - 14} 804h${wide + 28}l10 26h-${wide + 48}z" fill="#ffe02e"/>` + rect(left - 24, 828, wide + 48, 4, "#c9a80f")
      + rect(left, eave + 6, wide, 209, "url(#under)", 'pointer-events="none"') + [1042, 1660].map(cx => lantern(cx, eave + 18, 20)).join("") + `</g>`;
  }

  // People, drawn from the front, the back and the side. The side faces right and is flipped for left.
  const sideHair = colour => `<path d="M12-153q-40-8-38 26q2 22 16 24q-3-22 6-31q12-1 24-9q0-8-8-10z" fill="${colour}"/>`;
  const curls = list => `<g fill="#3a2a33">${list.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join("")}</g>`;
  const LOOKS = {
    ama: { shirt: "#a35d8c", legs: "#5a4a63", skin: "#e2ac80",
      front: '<path d="M-26-126q-2-30 26-30t26 30q-10-16-26-16t-26 16z" fill="#d9d9e0"/><circle cx="0" cy="-159" r="10" fill="#d9d9e0"/><g fill="none" stroke="#5b4b50" stroke-width="2"><circle cx="-9" cy="-126" r="7"/><circle cx="9" cy="-126" r="7"/></g><g fill="#ffd7e8"><circle cx="-10" cy="-80" r="4"/><circle cx="8" cy="-70" r="4"/><circle cx="-4" cy="-54" r="4"/></g>',
      back: '<circle cx="0" cy="-130" r="26" fill="#d9d9e0"/><circle cx="0" cy="-153" r="11" fill="#c4c4cf"/>', side: sideHair("#d9d9e0") + '<circle cx="-12" cy="-154" r="10" fill="#c4c4cf"/><circle cx="16" cy="-126" r="7" fill="none" stroke="#5b4b50" stroke-width="2"/>' },
    boss: { shirt: "#f4f1e8", legs: "#46506b", skin: "#cf9566",
      front: '<path d="M-17-84h34l4 50h-42z" fill="#2f6f8f"/><path d="M-26-134q4-24 26-24t26 24z" fill="#c23b2e"/><path d="M-26-136h60v6h-60z" fill="#9d2c22"/>',
      back: '<circle cx="0" cy="-130" r="25" fill="#2b2136"/><path d="M-26-132q4-26 26-26t26 26z" fill="#c23b2e"/>', side: sideHair("#2b2136") + '<path d="M-24-134q4-26 28-26t24 26z" fill="#c23b2e"/><path d="M4-137h40v6h-40z" fill="#9d2c22"/>' },
    auntie: { shirt: "#e58f3a", legs: "#46506b", skin: "#e2ac80",
      front: '<path d="M-17-84h34l4 50h-42z" fill="#fff3d6"/>' + curls([[-20, -138, 11], [-9, -150, 12], [8, -151, 12], [20, -139, 11]]),
      back: curls([[0, -130, 25], [-20, -134, 11], [20, -134, 11], [-10, -150, 12], [10, -150, 12]]), side: curls([[-18, -122, 11], [-20, -138, 12], [-8, -150, 12], [8, -152, 11]]) },
    me: { shirt: "#2f9e8f", legs: "#46506b", skin: "#dba47a",
      front: '<path d="M-26-124q-4-32 26-32t26 32q-6-14-18-18-14 8-34 18z" fill="#2b2136"/><path d="M-19-97v44M19-97v44" stroke="#f0a202" stroke-width="7"/>',
      back: '<circle cx="0" cy="-130" r="26" fill="#2b2136"/><rect x="-21" y="-98" width="42" height="52" rx="10" fill="#f0a202"/><rect x="-14" y="-72" width="28" height="18" rx="5" fill="#d98a00"/>', side: sideHair("#2b2136") + '<rect x="-30" y="-96" width="20" height="48" rx="8" fill="#f0a202"/>',
      seated: { front: '<path d="M-26-124q-4-32 26-32t26 32q-6-14-18-18-14 8-34 18z" fill="#2b2136"/>', back: '<circle cx="0" cy="-130" r="26" fill="#2b2136"/>', side: sideHair("#2b2136") } },
  };
  // What is in the wardrobe. A hat is drawn over the hair, from the front, the back and the side.
  const dome = (colour, band, cx = 0) => `<path d="M${cx - 27}-136q4-27 27-27t27 27z" fill="${colour}"/><path d="M${cx - 27}-139h54v6h-54z" fill="${band}"/>`;
  const bucket = cx => `<path d="M${cx - 20}-140l4-22q16-7 32 0l4 22z" fill="#e9dcb4"/><path d="M${cx - 20}-147h40v7h-40z" fill="#b8502f"/><path d="M${cx - 21}-141h42l14 11q-35-9-70 0z" fill="#d9c98f"/>`;
  const star = (cx, cy, r) => `<path d="M${Array.from({ length: 10 }, (_, i) => [cx + (i % 2 ? r * .42 : r) * Math.sin(i * Math.PI / 5), cy - (i % 2 ? r * .42 : r) * Math.cos(i * Math.PI / 5)].map(n => n.toFixed(1)).join(" ")).join("L")}z" fill="#ffd75e"/>`;
  const duck = dx => `<path d="M${dx - 29}-133q-3-36 29-36t29 36q-29-9-58 0z" fill="#ffd23f" stroke="#d9a21b" stroke-width="2" stroke-linejoin="round"/><path d="M${dx - 2}-168q-4-10 5-14-1 7 4 7 6-1 7 4-7 5-16 3z" fill="#ffd23f" stroke="#d9a21b" stroke-width="2" stroke-linejoin="round"/>`; // a round yellow head with a tuft
  const CLOTHES = {
    top: { title: "Shirt", choices: { teal: { name: "Teal shirt", colour: "#2f9e8f" }, red: { name: "Red shirt", colour: "#d9452f" }, blue: { name: "Blue shirt", colour: "#3b78b5" }, pink: { name: "Pink shirt", colour: "#d98fa6" }, white: { name: "White shirt", colour: "#f4f1e8" }, black: { name: "Black shirt", colour: "#3a3d45" } } },
    legs: { title: "Trousers", choices: { navy: { name: "Navy trousers", colour: "#46506b" }, brown: { name: "Brown trousers", colour: "#7a5a3f" }, green: { name: "Green trousers", colour: "#56704a" }, grey: { name: "Grey trousers", colour: "#8a8f98" } } },
    bag: { title: "Backpack", choices: { yellow: { name: "Yellow backpack", colour: "#f0a202", dark: "#d98a00" }, red: { name: "Red backpack", colour: "#c8372b", dark: "#9d2c22" }, blue: { name: "Blue backpack", colour: "#33587a", dark: "#22405a" }, none: { name: "No backpack" } } },
    hat: { title: "Hat", choices: { none: { name: "No hat" },
      cap: { name: "Red cap", art: { front: dome("#c8372b", "#9d2c22") + '<path d="M-25-136q25-7 50 0l5 6q-30-7-60 0z" fill="#9d2c22"/>', back: dome("#c8372b", "#9d2c22"), side: dome("#c8372b", "#9d2c22", 2) + '<path d="M18-139h28q3 3 0 6h-28z" fill="#9d2c22"/>' } },
      sun: { name: "Sun hat", art: { front: bucket(0), back: bucket(0), side: bucket(3) } },
      admin: { name: "Duck hat", art: { front: duck(0) + '<g fill="#26242a"><circle cx="-11" cy="-149" r="3.6"/><circle cx="11" cy="-149" r="3.6"/></g><g fill="#fff"><circle cx="-10" cy="-150.500" r="1.2"/><circle cx="12" cy="-150.500" r="1.2"/></g><path d="M-21-138q21-13 42 0 6 8-5 10-16-6-32 0-11-2-5-10z" fill="#f58a1f" stroke="#b85f10" stroke-width="2" stroke-linejoin="round"/><path d="M-4-139v2M4-139v2" stroke="#b85f10" stroke-width="2" stroke-linecap="round"/>',
        back: duck(0) + '<path d="M-8-136q8-14 16 0-8 7-16 0z" fill="#ffe27a" stroke="#d9a21b" stroke-width="2"/>', side: duck(0) + '<circle cx="13" cy="-149" r="3.6" fill="#26242a"/><circle cx="14" cy="-150.500" r="1.2" fill="#fff"/><path d="M20-141q20-5 28 4 3 6-6 7-14 1-23-2z" fill="#f58a1f" stroke="#b85f10" stroke-width="2" stroke-linejoin="round"/><path d="M36-137h3" stroke="#b85f10" stroke-width="2" stroke-linecap="round"/><path d="M-27-136q-12-2-12-12 8 2 13 2z" fill="#ffe27a" stroke="#d9a21b" stroke-width="2" stroke-linejoin="round"/>' } } } },
  };
  function dress(look, wear = fresh().wear) {
    const [top, legs, bag, hat] = ["top", "legs", "bag", "hat"].map(part => CLOTHES[part].choices[wear[part]] || {});
    const bare = look.seated, views = (from, packed) => Object.fromEntries(["front", "back", "side"].map(view => [view, (packed ? from[view].replaceAll("#f0a202", bag.colour).replaceAll("#d98a00", bag.dark) : bare[view]) + (hat.art?.[view] || "")]));
    return { ...look, shirt: top.colour || look.shirt, legs: legs.colour || look.legs, ...views(look, bag.colour), seated: views(look, bag.colour) };
  }
  const myself = () => { const look = dress(LOOKS.me, state.wear); return person(look, kneeling(look) + Object.entries(sitting(look)).map(([view, svg]) => `<g class="view sit-${view}">${svg}</g>`).join("")); };
  const uniform = (shirt, hair, scarf) => ({ ...passer(shirt, hair, "#e2ac80"), front: passer(shirt, hair, "#e2ac80").front + `<path d="M-13-100l13 14 13-14z" fill="${scarf}"/>` });
  const passer = (shirt, hair, skin) => ({ shirt, skin, legs: "#46506b", front: `<path d="M-26-124q-4-32 26-32t26 32q-6-14-18-18-14 8-34 18z" fill="${hair}"/>`, back: `<circle cx="0" cy="-130" r="26" fill="${hair}"/>`, side: sideHair(hair) });
  const long = look => ({ ...look, front: look.front + '<path d="M-26-134q-9 28-3 48 8 4 11-2-7-22-3-44zM26-134q9 28 3 48-8 4-11-2 7-22 3-44z" fill="#3a2622"/>' });
  // The Taiwanese girl, for the character screen
  LOOKS.girl = { shirt: "#e8746a", legs: "#3f5a8a", skin: "#eec3a0",
    front: '<path d="M-27-122q-5-36 27-36t27 36q-5-16-14-20-20 4-40 0-4 6 0 20z" fill="#33262e"/><path d="M-13-143h26l-2 9h-22z" fill="#33262e"/><path d="M-27-124q-12 14-9 40 10 2 14-6-5-14-3-32zM27-124q12 14 9 40-10 2-14-6 5-14 3-32z" fill="#33262e"/><circle cx="-29" cy="-116" r="4.5" fill="#f2c55f"/><circle cx="29" cy="-116" r="4.5" fill="#f2c55f"/><path d="M-19-97v44M19-97v44" stroke="#5b8fc4" stroke-width="7"/>' };
  LOOKS.officer = { ...uniform("#33475b", "#2b2136", "#d9b63c") };
  LOOKS.officer.front += '<path d="M-27-138q6-22 27-22t27 22z" fill="#33475b"/><path d="M-29-139h58v6h-58z" fill="#1f2c3a"/>';
  LOOKS.info = long(uniform("#f4f7f9", "#3a2622", "#1f8a86"));
  LOOKS.mrt = long(uniform("#7a3f98", "#3a2622", "#f4e6fa"));
  LOOKS.rider = long(passer("#c65d7b", "#3a2622", "#e2ac80"));
  LOOKS.elder = { ...LOOKS.ama, shirt: "#6f7f4a" };
  LOOKS.neighA = long(passer("#d98fa6", "#b9b9c3", "#dba47a"));
  LOOKS.neighB = passer("#f4f1e8", "#8d8a90", "#d2a075");
  LOOKS.neighC = long(passer("#4d8a5a", "#3a2622", "#e2ac80"));
  LOOKS.cabin = long(uniform("#2f3d63", "#3a2622", "#f0c419"));
  LOOKS.flyer = long(passer("#c9607a", "#b9b9c3", "#e2ac80"));
  LOOKS.crew = long(uniform("#5a4a63", "#3a2622", "#d9641e"));
  LOOKS.chief = uniform("#26324f", "#2b2136", "#f0c419");
  LOOKS.folk = passer("#d9833f", "#5b3a29", "#dba47a");
  LOOKS.cart = long(uniform("#d9641e", "#3a2622", "#fff0e4"));
  LOOKS.mate = passer("#5b8fc4", "#b9b9c3", "#d2a075");
  LOOKS.seat5 = passer("#7a9a5a", "#5b3a29", "#dba47a");
  LOOKS.seat8 = passer("#e0a22e", "#2b2136", "#dba47a");
  LOOKS.seat10 = passer("#a35d8c", "#2b2136", "#e2ac80");
  LOOKS.gateStaff = long(uniform("#5b7fb0", "#3a2622", "#c9303a"));
  LOOKS.guideTaipei = long(uniform("#f3f6f8", "#3a2622", "#2f6f9f"));
  LOOKS.hsrTaipei = long(uniform("#d9641e", "#3a2622", "#fff0e4"));
  LOOKS.guideTainan = uniform("#fdf3e0", "#2b2136", "#b8502f");
  LOOKS.hsrTainan = uniform("#d9641e", "#2b2136", "#fff0e4");
  LOOKS.lost = passer("#8b6fb0", "#b9b9c3", "#dba47a");
  LOOKS.porter = passer("#7a8a5a", "#d9d9e0", "#d2a075");
  const apron = colour => `<path d="M-17-84h34l4 50h-42z" fill="${colour}"/>`, cap = colour => `<path d="M-26-134q4-24 26-24t26 24z" fill="${colour}"/><path d="M-28-137h56v6h-56z" fill="${colour}"/>`;
  const cook = (shirt, hair, front, hat = "") => { const look = passer(shirt, hair, "#e2ac80"); return { ...look, front: apron(front) + look.front + hat }; };
  LOOKS.dou = long(cook("#f4f1e8", "#3a2622", "#2f7a9e"));
  LOOKS.oyster = cook("#f0b63a", "#2b2136", "#b8372b", cap("#b8372b"));
  LOOKS.chicken = long(cook("#4d8a5a", "#3a2622", "#f0c776"));
  LOOKS.taro = cook("#dfe6ea", "#b9b9c3", "#3f7d4a", cap("#3f7d4a"));
  LOOKS.uncle = passer("#dfe6ea", "#b9b9c3", "#d2a075");
  LOOKS.granny = { ...LOOKS.ama, shirt: "#5a7a9c" };
  LOOKS.helper = { ...passer("#d9452f", "#2b2136", "#dba47a"), front: passer("#d9452f", "#2b2136", "#dba47a").front + '<path d="M-26-138h52v8h-52z" fill="#f0c419"/>' };
  LOOKS.keeper = passer("#f4f1e8", "#b9b9c3", "#d2a075");
  LOOKS.keeper.front += '<path d="M-24-97l14-8 3 69h-20zM24-97l-14-8-3 69h20z" fill="#d99a26"/><path d="M-8-120q8-5 16 0" fill="none" stroke="#b9b9c3" stroke-width="4" stroke-linecap="round"/>';
  // 阿公 in Taipei: white hair round a bald head, glasses, and a cardigan over his vest
  LOOKS.gong = { shirt: "#8a5a3c", legs: "#5b5f66", skin: "#dfb38c",
    front: '<path d="M-26-124q-5-10 0-20 4 8 5 18zM26-124q5-10 0-20-4 8-5 18z" fill="#eceaf0"/><path d="M-12-149q12-6 24 0" stroke="#eceaf0" stroke-width="3" fill="none"/><g fill="none" stroke="#3a3034" stroke-width="2.5"><circle cx="-9" cy="-126" r="8"/><circle cx="9" cy="-126" r="8"/></g><path d="M-16-138q6-4 11 0M5-138q5-4 11 0" stroke="#eceaf0" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M-10-99L0-70 10-99z" fill="#f7f3e8"/><path d="M0-70v34" stroke="#5f3a24" stroke-width="2.5"/><g fill="#f0d9a0"><circle cx="5" cy="-62" r="2.5"/><circle cx="5" cy="-48" r="2.5"/></g>', back: '<path d="M-26-118q-4-26 6-30 20 8 40 0 10 4 6 30-26 14-52 0z" fill="#eceaf0"/>', side: '<path d="M-20-140q8 16 22 12l-2 18q-18 2-20-30z" fill="#eceaf0"/>' };
  LOOKS.mei = { ...LOOKS.girl, back: "", side: "" };
  LOOKS.veg = long(cook("#d9707a", "#5b3a29", "#3f7d4a"));
  LOOKS.kueh = cook("#f0b63a", "#3a2622", "#fff3d6", cap("#d9452f"));
  LOOKS.sakya = passer("#5d4a52", "#2b2136", "#d2a075"); LOOKS.sakya.front += cap("#2f5a3a");
  // A bamboo hat, a towel round his neck, and sleeves for the sun
  LOOKS.farmer = passer("#8fa9b5", "#b9b9c3", "#c98f63");
  LOOKS.farmer.front += '<path d="M-46-138Q-20-150 0-172q20 22 46 34-46 16-92 0z" fill="#e2c477" stroke="#a8843c" stroke-width="2"/><path d="M-24-144L0-170 24-144M-10-139L0-170 10-139" fill="none" stroke="#a8843c" stroke-width="1.5"/><path d="M-20-98q20 14 40 0l-3 9q-17 11-34 0z" fill="#fff"/>';
  // A school uniform, and glasses
  LOOKS.pupil = { ...passer("#f4f7f9", "#2b2136", "#e2ac80"), legs: "#33475b" };
  LOOKS.pupil.front += '<g fill="none" stroke="#33363d" stroke-width="2.5"><circle cx="-9" cy="-126" r="8"/><circle cx="9" cy="-126" r="8"/><path d="M-1-126h2"/></g><path d="M-16-98v44M16-98v44" stroke="#3b5f9a" stroke-width="6"/><path d="M-4-99h8l3 26-7 8-7-8z" fill="#33475b"/>';
  LOOKS.fan = { ...LOOKS.ama, shirt: "#7a5aa0" };
  // The villain of the play, in his robe, with his hat off and a paper cup of tea
  LOOKS.actor = { ...passer("#8e1f2c", "#26242e", "#eebd9a"), legs: "#33363d" };
  LOOKS.actor.front += '<path d="M-25-97q25-16 50 0l9 76h-68z" fill="#8e1f2c"/><path d="M-9-102L0-82 9-102M0-82v61" stroke="#e2b93b" stroke-width="5" fill="none"/><path d="M-33-28h66l1 8h-68z" fill="#e2b93b"/><path d="M-12-136q12-6 24 0l-3 17q-9 7-18 0z" fill="#fff"/><circle cx="-8" cy="-128" r="2.8" fill="#26202a"/><circle cx="8" cy="-128" r="2.8" fill="#26202a"/><path d="M-15-139l10 4M15-139l-10 4" stroke="#26202a" stroke-width="3.5" stroke-linecap="round"/><path d="M-3-117q-10 1-13 9M3-117q10 1 13 9" stroke="#26202a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M20-70h16l-3 24H23z" fill="#fff" stroke="#c9c4ae" stroke-width="1.5"/><path d="M28-70l6-16" stroke="#d9452f" stroke-width="3"/>';
  // He frowns over his moustache, with a towel round his neck
  LOOKS.noodleman = cook("#8fa3ad", "#6f6b73", "#3a5a78");
  LOOKS.noodleman.front += '<path d="M-10-121h20v12h-20z" fill="#e2ac80"/><path d="M-17-137l12 5M17-137l-12 5" stroke="#3a2a33" stroke-width="4" stroke-linecap="round"/><path d="M-10-117q10-6 20 0" fill="none" stroke="#6f6b73" stroke-width="5" stroke-linecap="round"/><path d="M-7-108q7-5 14 0" fill="none" stroke="#7a3b2e" stroke-width="2.5" stroke-linecap="round"/><path d="M-20-98q20 14 40 0l-3 9q-17 11-34 0z" fill="#fff"/>';
  LOOKS.fishmonger = cook("#5b7fa6", "#2b2136", "#2f3b4c");
  LOOKS.butcher = cook("#f4f1e8", "#b9b9c3", "#c8372b");
  LOOKS.grocer = long(cook("#d9707a", "#3a2622", "#5d9a3f"));
  LOOKS.tofu = long(cook("#e8c25a", "#3a2622", "#f3ecdd"));
  LOOKS.waiting = long(passer("#c9607a", "#3a2622", "#e2ac80"));
  LOOKS.fellow = long(passer("#4d8a5a", "#5b3a29", "#dba47a"));
  LOOKS.martFish = cook("#1f8a4a", "#3a2a33", "#1f5f92", cap("#1f5f92"));
  LOOKS.martStaff = cook("#1f8a4a", "#4a2f27", "#2b3a4a");
  LOOKS.cashier = cook("#1f8a4a", "#2b2136", "#f0c419", cap("#1f8a4a"));
  LOOKS.fruiter = cook("#e58f3a", "#2b2136", "#3f7d3f", cap("#e2c044"));
  LOOKS.departures = long(uniform("#1f6f8f", "#3a2622", "#ffd75e"));
  const coat = look => ({ ...look, front: look.front + '<path d="M-24-97l14-6 10 22 10-22 14 6 5 63h-24V-70h-10v36h-24z" fill="#fdfefe"/>', side: look.side + '<path d="M-15-98q7-6 12-6l-2 68h-15z" fill="#fdfefe"/>' });
  LOOKS.clinic = long(uniform("#1f8a7a", "#3a2622", "#e3f3ee"));
  LOOKS.nurse = { ...uniform("#cdbfe6", "#2b2136", "#8a6fb5") };
  LOOKS.doctor = coat(passer("#5b8fc4", "#4a4a52", "#dba47a"));
  LOOKS.doctor.front += '<path d="M-11-98q-3 26 11 28 14-2 11-28" fill="none" stroke="#2b2136" stroke-width="3.5"/><circle cy="-66" r="5" fill="#8d989e"/>';
  LOOKS.pharmacist = coat(long(passer("#7fbf9a", "#3a2622", "#e2ac80")));
  LOOKS.checkin = long(uniform("#6b4a9c", "#3a2622", "#f0c419"));
  LOOKS.diner = passer("#e0a22e", "#2b2136", "#dba47a");
  function figure(look, legs = true) {
    const { shirt, skin } = look;
    const feet = (a, b) => legs ? `<g class="legA">${rect(a, -40, 12, 40, look.legs, 'rx="5"')}</g><g class="legB">${rect(b, -40, 12, 40, look.legs, 'rx="5"')}</g>` : "";
    const arms = `<path d="M-24-94l-10 44M24-94l10 44" stroke="${skin}" stroke-width="10" stroke-linecap="round"/>`;
    const trunk = `<path d="M-24-98q24-16 48 0l4 62h-56z" fill="${shirt}"/>`, head = (cx = 0) => `<circle cx="${cx}" cy="-128" r="25" fill="${skin}"/>`;
    return {
      front: `${feet(-15, 3)}${trunk}${arms}${head()}<circle cx="-8" cy="-126" r="2.6" fill="#2b2136"/><circle cx="9" cy="-126" r="2.6" fill="#2b2136"/><path d="M-6-114q7 6 13 0" stroke="#7a3b2e" stroke-width="2.5" fill="none" stroke-linecap="round"/>${look.front}`,
      back: `${feet(-15, 3)}${arms}${trunk}${head()}${look.back}`,
      side: `${feet(-9, -3)}<path d="M-15-98q15-12 30 0l5 62h-40z" fill="${shirt}"/>${head(3)}<circle cx="16" cy="-127" r="2.6" fill="#2b2136"/><path d="M13-114q6 4 10-1" stroke="#7a3b2e" stroke-width="2.5" fill="none" stroke-linecap="round"/>${look.side}<path class="arm" d="M0-92l3 42" stroke="${skin}" stroke-width="10" stroke-linecap="round"/>`,
    };
  }
  // On one knee, seen from the side, stroking a cat: the upper body of the side view leaning over, with an arm that reaches out.
  const kneeling = look => {
    const leg = d => `<path d="${d}" fill="none" stroke="${look.legs}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<g class="view kneeling">${leg("M-12-26L-4-7H-30")}<g class="lean"><g transform="translate(-10 18) rotate(24 0 -36)"><path d="M-15-98q15-12 30 0l5 62h-40z" fill="${look.shirt}"/><circle cx="3" cy="-128" r="25" fill="${look.skin}"/><circle cx="16" cy="-125" r="2.6" fill="#2b2136"/><path d="M11-115q7 6 12-2" stroke="#7a3b2e" stroke-width="2.5" fill="none" stroke-linecap="round"/>${look.side}</g></g>${leg("M-10-25L14-29V-7H20")}`
      + `<g class="lean"><g transform="translate(9 -68)"><path class="stroking" d="M0 0H42" stroke="${look.skin}" stroke-width="10" stroke-linecap="round"/></g></g></g>`;
  };
  // Sitting down. From the side, the back rests against the seat, the thighs lie along it, the shins hang over the edge and the hands are in the lap.
  // From the front, the knees come towards you. From behind, the seat hides the legs. A backpack stays on.
  // This is the one sitting pose for everybody. Without `low`, the legs are left out, for people behind a table.
  const sitting = (look, low = true) => {
    const { shirt, skin, legs } = look, { front, side, back } = look.seated || look, SHOE = "#33303a";
    const limb = (d, width, colour, more = "") => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
    const shoe = (x, y) => `<path d="M${x - 7} ${y}v-9h12q11 1 12 9z" fill="${SHOE}"/>`, face = '<path d="M13-114q6 4 10-1" stroke="#7a3b2e" stroke-width="2.5" fill="none" stroke-linecap="round"/>', far = 'opacity=".99" style="filter:brightness(.82)"';
    const head = `<circle cx="0" cy="-128" r="25" fill="${skin}"/>`;
    return {
      front: `<path d="M-23-98q23-16 46 0l3 58h-52z" fill="${shirt}"/>${head}<circle cx="-8" cy="-126" r="2.6" fill="#2b2136"/><circle cx="9" cy="-126" r="2.6" fill="#2b2136"/><path d="M-6-114q7 6 13 0" stroke="#7a3b2e" stroke-width="2.5" fill="none" stroke-linecap="round"/>${front}`
        + (low ? [-12, 12] : []).map(x => limb(`M${x}-37V-10`, 13, legs) + limb(`M${x * .9}-46L${x * 1.08}-36`, 19, legs) + `<path d="M${x - 8} 2v-5q0-7 8-7t8 7v5z" fill="${SHOE}"/>`).join("") + limb("M-23-92L-31-68L-14-50", 9, skin) + limb("M23-92L31-68L14-50", 9, skin),
      back: limb("M-23-92L-31-66L-24-50", 9, skin) + limb("M23-92L31-66L24-50", 9, skin) + `<path d="M-24-98q24-16 48 0l4 62h-56z" fill="${shirt}"/>${head}${back}`,
      side: (low ? `<g class="legs-down">${limb("M-6-47L44-47L47-12", 14, legs, far) + shoe(48, -3)}</g>` : "") + `<g transform="translate(-7 0) rotate(-11 0 -40)"><path d="M-15-98q14-12 29 0l7 62h-40q-4-30 4-62z" fill="${shirt}"/><g transform="rotate(9 0 -100)"><circle cx="3" cy="-128" r="25" fill="${skin}"/><circle cx="16" cy="-127" r="2.6" fill="#2b2136"/>${face}${side}</g></g>`
        + (low ? `<g class="legs-down">${limb("M-10-43L40-43L41-8", 16, legs) + shoe(42, 1)}</g><g class="legs-up">${limb("M-10-45L88-49", 16, legs) + `<path d="M88-41v-24q11 0 13 9v15z" fill="${SHOE}"/>`}</g>` : "") + limb("M-18-90L-17-64L14-56", 9, skin),
    };
  };
  const sitter = (cx, base, look, view = "front") => `<g transform="translate(${cx} ${base}) scale(.8)">${sitting(look)[view]}</g>`;
  const person = (look, more = "") => oval(0, 0, 32, 9, "#2b213655") + `<g class="body">${Object.entries(figure(look)).map(([view, svg]) => `<g class="view ${view}">${svg}</g>`).join("")}${more}</g>`;
  function stand(who, returned = false) {
    const { x: px, y: py, name, called: known = name } = PEOPLE[who];
    const svg = `<g role="button" tabindex="0" data-person="${who}" aria-label="Talk to ${known}" transform="translate(${px} ${py})"><rect class="halo" x="-40" y="-164" width="80" height="172" rx="18"/><g class="turn face-front">${person(LOOKS[who])}</g></g>`;
    return returned ? svg : put(py, svg);
  }

  // A name tag under each person, on the front of the counter for those behind one. PEOPLE's `tag` is [y, base line, x].
  const measure = document.createElement("canvas").getContext("2d");
  const label = (name, cx, top) => {
    const [first, title] = name.includes(" · ") ? name.split(" · ") : ["", name];
    measure.font = "700 14px system-ui, sans-serif";
    const width = 18 + Math.max(first.length * 18, measure.measureText(title).width), height = first ? 43 : 24;
    return `<g class="nametag" pointer-events="none" text-anchor="middle">${rect(cx - width / 2, top, width, height, "#1b1226", 'rx="7" opacity=".82"')}${first ? `<text class="sign" lang="nan" x="${cx}" y="${top + 19}" font-size="18" font-weight="700" fill="#ffe08a">${first}</text>` : ""}<text x="${cx}" y="${top + height - 7}" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#fff">${title.replace("&", "&amp;")}</text></g>`;
  };
  // The ground under a roof that fades when you walk in: `#roof` in that scene. Until then no bubble under it shows, or it would poke through.
  const roofed = () => ({ market: ROOM, temple: PASAR_TEMPLE.room })[state.scene];
  const beneath = (px, py) => { const room = roofed(); return Boolean(room) && px > room.left && px < room.right && py < room.front; };
  const underRoof = who => beneath(PEOPLE[who].x, PEOPLE[who].y) ? " under" : "";
  const isPerson = who => !PEOPLE[who].portal && (!PEOPLE[who].action || who === "diner");
  function nameTags() {
    for (const who of here().filter(who => isPerson(who) && ready(who))) {
      const { x: cx, y: base, tag } = PEOPLE[who], [top, depth, middle = cx] = tag || (base === 504 ? [474, 542] : [base + 5, base + 1]);
      put(depth, label(PEOPLE[who].name, middle, top));
    }
  }
  const MARKS = `<g class="new"><path d="M0-43a11 11 0 0 0-6 20v4H6v-4a11 11 0 0 0-6-20z" fill="#ffd23f" stroke="#2b2136" stroke-width="2.5" stroke-linejoin="round"/><path d="M-4-14H4M-3-29l3 3 3-3M0-26v6" fill="none" stroke="#2b2136" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></g>`
    + `<g class="busy">${[-12, 0, 12].map(cx => `<circle cx="${cx}" cy="-26" r="4.5" fill="#fff"/>`).join("")}</g><text class="end" y="-16" font-size="29" font-weight="900" fill="#b8372b" text-anchor="middle">!</text>`;
  function questBubbles() {
    return here().filter(who => isPerson(who) || who === "fear" || who === "seat" || who === "rack" || who === "next" || /^(?:bus|taxi)/.test(who) && !["taxiQueue", "busBell", "busDoor", "busUp", "busDown"].includes(who)).map(who => {
      const { x: cx, y: base } = PEOPLE[who], [bx, by] = who === "seat" ? [cx, 846] : who === "rack" ? [cx, 424] : who === "next" ? [cx - fastCar().way * 48, 730] : /^(?:bus|taxi)/.test(who) ? [cx - 96, base - 86] : [cx, base - (who === "mate" ? 200 : 134)]; // clear of the seat number
      return `<g class="quest${underRoof(who)}" data-quest="${who}" transform="translate(${bx} ${by})"><g class="bob"><path d="M-17-46h34a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H8L0 4l-8-10h-9a8 8 0 0 1-8-8v-24a8 8 0 0 1 8-8z" stroke="#2b2136" stroke-width="3" stroke-linejoin="round"/>${MARKS}</g></g>`;
    }).join("");
  }
  function showQuests() {
    document.querySelectorAll("[data-quest]").forEach(node => {
      const mark = questMark(node.dataset.quest);
      node.classList.toggle("wanted", Boolean(mark)); node.classList.toggle("again", repeated(node.dataset.quest));
      if (mark) node.dataset.mark = mark; // it keeps its last mark as it fades
      document.querySelector(`[data-bubble="${node.dataset.quest}"]`)?.classList.toggle("covered", Boolean(mark));
    });
  }

  function paintMarket() {
    const steam = (cx, cy) => [0, 1.1].map(delay => `<circle class="steam" cx="${cx + delay * 16}" cy="${cy}" r="8" fill="#fff" style="animation-delay:${delay}s"/>`).join("");
    const at = (cx, base, look, view) => `<g transform="translate(${cx} ${base}) scale(.8)">${figure(look)[view]}</g>`;
    const [uncle, aunt, girl, youth] = [["#5b7fa6", "#b9b9c2", "#d9a271"], ["#c9607a", "#3a2a33", "#e2ac80"], ["#f0c9d2", "#2b2136", "#dba47a"], ["#33363d", "#2b2136", "#c98f63"]].map(colours => passer(...colours));

    // Cooked-food stalls, left to right.
    solids.push([ROOM.left, 440, ROOM.right, 540]);
    const [s1, s2, s3, s4, s5, s6, s7] = Array.from({ length: 7 }, (_, i) => ROOM.left + 113 + i * 226);
    shop(s1, "pudding", { colour: "#8a5a94", shut: true });
    doorway(s4, "toWet", "#1f5f92", rect(s4 - 88, 300, 176, 240, "#dfeaec") + each(5, i => line(`M${s4 - 88} ${330 + i * 44}h176`, "#b9cdd2", 2)) + each(4, i => line(`M${s4 - 44 + i * 44} 300v240`, "#b9cdd2", 2)) + [-44, 40].map(dx => lamp(s4 + dx, 300)).join("") + rect(s4 - 88, 470, 176, 70, "#8fb3c4") + each(4, i => greens(s4 - 60 + i * 40, 462)), sign("wet", s4, 239, { colour: "#1f5f92", width: 216 }));
    shop(s2, "drinks", { colour: "#fdfcf4", ink: "#2b2136", cost: 1, who: "auntie",
      goods: rect(s2 + 58, 334, 46, 112, "#2e3338") + each(12, i => rect(s2 + 63 + (i % 3) * 13, 342 + Math.floor(i / 3) * 25, 10, 18, ["#d9352b", "#f0c419", "#3b78b5", "#5d9a3f"][(i + Math.floor(i / 3)) % 4])) + rect(s2 - 98, 412, 28, 34, "#c9ced1", 'rx="5"') + rect(s2 - 64, 428, 14, 18, "#fff") + rect(s2 - 46, 428, 14, 18, "#7a3b2e") + steam(s2 - 86, 404) });
    shop(s3, "porridge", { colour: "#2f7a3c", cost: 3, cook: at(s3 + 6, 504, uncle, "front"), goods: rect(s3 - 92, 414, 52, 32, "#8d969c", 'rx="6"') + oval(s3 - 66, 415, 26, 6, "#f7f2e3") + steam(s3 - 74, 406) + each(4, i => bowl(s3 + 46 + i * 15, 440, "#f7f2e3")) });
    shop(s5, "noodles", { colour: "#ffd92e", ink: "#a5281e", cook: at(s5 - 6, 504, aunt, "front"), goods: rect(s5 + 34, 392, 66, 54, "#eaf4f7", 'stroke="#aab2b7" stroke-width="3"') + each(6, i => oval(s5 + 50 + (i % 3) * 17, 412 + Math.floor(i / 3) * 22, 8, 7, "#f0cf6a")) });
    shop(s6, "carrot", { colour: "#c8372b", who: "boss", goods: `<path d="M${s6 + 30} 428h72l-8 18h-56z" fill="#26242a"/>` + oval(s6 + 66, 428, 36, 8, "#3a383e") + oval(s6 + 66, 427, 28, 5, "#e8c27a") + rect(s6 - 98, 426, 46, 20, "#e9dcc0") + each(4, i => oval(s6 - 90 + i * 10, 426, 5, 6, "#d9a271")) + steam(s6 + 58, 416) });
    shop(s7, "fishball", { colour: "#e8792b", who: "noodleman", // a pot, a tray of fishballs, and noodles of every width
      goods: rect(s7 - 98, 404, 58, 42, "#8d969c", 'rx="6"') + oval(s7 - 69, 405, 29, 7, "#f7f2e3") + each(4, i => `<circle cx="${s7 - 84 + i * 10}" cy="404" r="5" fill="#fff" stroke="#d3c9b0"/>`) + steam(s7 - 76, 396) + rect(s7 + 36, 384, 66, 62, "#eaf4f7", 'stroke="#aab2b7" stroke-width="3"') + each(3, r => each(4, i => `<circle cx="${s7 + 46 + i * 15}" cy="${398 + r * 18}" r="6" fill="${["#fff", "#f0cf6a", "#f7f2e3"][r]}" stroke="#c9b98a"/>`)) });

    // Tables
    table(1660, 740, "orange", [[0, "front", girl], [2, "back", uncle]]); table(1915, 740, "orange", [[1, "front", aunt]]);
    table(1660, 920, "blue", [[1, "back", youth]]); table(1915, 920, "blue", [[0, "front", uncle], [1, "front", aunt]]);
    table(720, 760, "orange", [[1, "front", youth]]); table(1000, 760, "orange", [[0, "back", girl], [2, "front", uncle]]);
    table(720, 940, "blue", [[2, "front", girl]]); table(TABLE.x, TABLE.y, "blue", dining() ? [[1, "front", LOOKS.ama, state.stage !== "done"]] : []);
    if (dining()) put(TABLE.y + 27, `<g role="button" tabindex="0" data-person="ama" aria-label="Talk to Ā-mà"><rect class="halo" x="${TABLE.x - 40}" y="${TABLE.y - 160}" width="80" height="92" rx="16"/></g>`);
    solid(1150, 850, 70, 26);
    put(850, `<g data-person="trayRack">` + shade(1150, 848, 44, 10) + rect(1117, 750, 66, 100, "#c3c9cc") + each(4, i => rect(1121, 757 + i * 23, 58, 17, "#7f888e") + rect(1125, 765 + i * 23, 50, 7, ["#f08a24", "#5d9a3f", "#f08a24", "#c23b2e"][i])) + rect(1108, 714, 84, 28, "#fff", 'stroke="#c23b2e" stroke-width="3"') + `<text x="1150" y="733" font-size="13" font-weight="700" fill="#1d1b1f" text-anchor="middle">Tray Return</text>` + "</g>");
    for (const [sx, base, look, view] of [[1125, 590, girl, "back"], [860, 868, aunt, "side"], [1577, 592, youth, "back"]]) {
      solid(sx, base, 40, 14);
      put(base, shade(sx, base, 28, 8) + at(sx, base, look, view) + `<path d="M${sx + 22} ${base - 44}q8-10 16 0l4 26q-12 6-24 0z" fill="#d9352b"/>`);
    }
    column(1196, 624); column(1506, 624);
    put(541, string(1196, 412, 1506, 412, [.1, .9], 26));
    // Outside: the 505 sign
    placeSign(START.x, 1140);
    solid(1566, 1140, 34, 14);
    put(1140, shade(1566, 1138, 24, 7) + rect(1556, 1092, 20, 46, "#cf4f55") + oval(1566, 1092, 14, 9, "#e0656a") + rect(1548, 1104, 36, 10, "#e0656a") + rect(1552, 1132, 28, 7, "#b13f45") + oval(1566, 1083, 6, 5, "#b13f45"));
    // The cash machine, on the way in from the car park
    cashMachine(ATM, 1140, "atm");
    // The foot of 阿媽's block, and the way in to its void deck
    const deck = PASAR_BLOCK.lobby({ rect, oval, line, each, put, solid, solids }, DECK, 444);
    // The fruit seller in the open space by Block 506
    fruitStall(2262, 730, "#3f9b5f", [durian, durian], 166, rect(2186, 548, 5, 182, "#8d949b") + durian(2188, 546, 40, 17) + [-8, 8].map(dx => `<path d="M${2188 + dx} 525q${dx * 1.6} 21 0 42q${-dx * 1.6}-21 0-42z" fill="#f6dc6a" stroke="#d9b93f"/>`).join(""), price(2246, 622, "$15") + price(2306, 622, "$22"));
    fruitStall(2532, 730, "#58ad72", [melon, melon], 176, "", sign("fruit", 2532, 666, { colour: "#e0651f", food: "fruit", width: 170, height: 56 }) + price(2484, 622, "$5") + price(2582, 622, "$5"));
    solid(2212, 806, 40, 14);
    here().filter(who => who !== "ama" && !PEOPLE[who].action && ready(who)).forEach(who => stand(who));
    return outside() + deck;
  }

  // The wet market is all indoors: tiled walls, a low ceiling with lights and fans, and a wet concrete floor.
  function wetHall() {
    const left = 500, right = 2196, front = 1168;
    solids.push([0, 0, left, HEIGHT], [right, 0, WIDTH, HEIGHT], [0, 440, WIDTH, 540], [0, front, WIDTH, HEIGHT]);
    for (let i = 0; i < 6; i++) column(ROOM.left + 20 + i * 308.4, ROOM.front);
    return rect(0, 0, WIDTH, HEIGHT, "#26242f") + rect(left, 60, right - left, 480, "#e6eeee") + each(22, i => line(`M${left + i * 80} 130v410`, "#cbd8d8", 2)) + each(10, i => line(`M${left} ${150 + i * 40}h${right - left}`, "#cbd8d8", 2)) + rect(left, 440, right - left, 100, "#4d9a8a", 'opacity=".55"')
      + rect(left, 60, right - left, 66, "#b9c2c4") + each(7, i => rect(540 + i * 240, 84, 170, 12, "#fffef0", 'rx="6"')) + each(3, i => rect(820 + i * 520, 60, 6, 78, "#7f888e") + oval(823 + i * 520, 140, 15, 8, "#f4f6f6") + `<path d="M${810 + i * 520} 140l-84-8q-6 8 0 14zM${836 + i * 520} 140l84-8q6 8 0 14z" fill="#aab4b7"/>`)
      + rect(left, 540, right - left, front - 540, "#b4bebd") + each(15, i => line(`M${left + i * 120} 540v${front - 540}`, "#a3aeae", 2)) + each(6, i => line(`M${left} ${620 + i * 100}h${right - left}`, "#a3aeae", 2))
      + rect(left - 16, 60, 16, front - 44, "#8d9a9b") + rect(right, 60, 16, front - 44, "#8d9a9b") + rect(left - 16, front, right - left + 32, 18, "#8d9a9b");
  }
  // What stands around the hawker centre: the columns and roof, the tree, and the steps by Block 506.
  function outside() {
    put(ROOM.front, roof());
    for (let i = 0; i < 6; i++) column(ROOM.left + 20 + i * 308.4, ROOM.front);
    tree(330, 990); // clear of the void deck
    pot(500, 568);
    discLamp(500, 1090);
    put(1091, string(500, 862, ROOM.left + 6, 716, [], 24));
    hedge(2186, 1100, 76, 120); hedge(2606, 1100, 68, 120);
    rail(2232, 1000, 1100); rail(2400, 1000, 1100); rail(2564, 1000, 1100);
    solid(2570, 940, 96, 16);
    put(940, `<g transform="translate(100 40)">` + shade(2470, 898, 56, 8) + [2438, 2502].map(wx => `<circle cx="${wx}" cy="878" r="20" fill="none" stroke="#26242a" stroke-width="4"/>`).join("") + line("M2438 878l18-30h34l12 30M2456 848l16 30h-34M2472 878l18-30M2452 840h12M2488 848l-4-12h14", "#2f6f9f", 4) + "</g>");
    const steps = each(5, i => rect(2232, 1000 + i * 20, 332, 14, i % 2 ? "#d8cbb0" : "#cfc1a5") + rect(2232, 1014 + i * 20, 332, 6, "#8f8776"));
    return backdrop() + steps;
  }
  const lamp = (cx, top) => line(`M${cx} ${top}v26`, "#4a4a4a", 2) + `<path d="M${cx - 20} ${top + 46}q4-22 20-22t20 22z" fill="#d9352b"/>` + oval(cx, top + 47, 12, 5, "#fff2b8") + oval(cx, top + 56, 30, 16, "#ffe9a0", 'opacity=".28"');
  // A bus waiting at the kerb in Singapore with its stop by the front door. It faces right, as traffic keeps left.
  // Singapore's has a shelter with a bench too, on the left (`side` -1) or the right of the bus.
  // A taxi waiting by the kerb in Tainan, facing left, as traffic keeps right, with the sign of the stand behind it
  function taxiStand(who) {
    const { x: cx } = PEOPLE[who];
    solid(cx - 190, 1232, 20, 12);
    put(1232, `<g transform="translate(${cx - 190} 1232)">${PASAR_TRANSPORT.stand}</g>`);
    put(1372, `<g role="button" tabindex="0" data-person="${who}" aria-label="Taxi" transform="translate(${cx} 1372)"><rect class="halo" x="-170" y="-150" width="340" height="160" rx="18"/>${PASAR_TRANSPORT.TAXI}</g>`);
  }
  function busStop(who, side = 1) {
    const { x: cx } = PEOPLE[who], stop = PASAR_TRANSPORT.STOPS[who];
    const at = cx - side * 100; // the bus stands along the shelter, with its front door by the pole
    solid(at, 1196, 304, 34);
    for (let i = 0; i < 4; i++) sit(at - 97 + i * 64, 1187, { base: 1196 });
    put(1196, `<g transform="translate(${at} 1196)">${stop.indoors ? PASAR_TRANSPORT.bench : PASAR_TRANSPORT.shelter(stop.name)}</g>`);
    solid(cx + side * 130, 1204, 20, 12);
    put(1204, `<g transform="translate(${cx + side * 130} 1204)">${PASAR_TRANSPORT.pole(stop)}</g>`);
    put(1372, `<g role="button" tabindex="0" data-person="${who}" aria-label="Bus" transform="translate(${cx} 1372)"><rect class="halo" x="-178" y="-206" width="356" height="214" rx="18"/><g transform="scale(-1 1)">${PASAR_TRANSPORT.BUSES.singapore}</g></g>`);
  }
  function doorway(cx, who, colour, view, board) {
    put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="${PEOPLE[who].action}"><rect class="halo" x="${cx - 104}" y="300" width="208" height="244" rx="8"/>${view}` + rect(cx - 106, 300, 18, 240, "#8d989e") + rect(cx + 88, 300, 18, 240, "#8d989e") + rect(cx - 106, 296, 212, 14, colour) + "</g>" + board);
  }
  // A tiled wet market stall, with the seller behind the counter under red lamps.
  function wetCounter(cx, id, who, colour, goods, cost) {
    put(464, rect(cx - 158, 250, 316, 210, "#eef4f5") + each(5, i => line(`M${cx - 158} ${290 + i * 36}h316`, "#cfdde0", 2)) + each(7, i => line(`M${cx - 118 + i * 40} 250v210`, "#cfdde0", 2)));
    put(540, `<g data-talk="${who}">` + rect(cx - 158, 440, 316, 14, "#f7fbfb") + rect(cx - 158, 454, 316, 86, "#dbe7ea") + each(2, row => each(8, i => rect(cx - 156 + i * 39.5, 460 + row * 39, 36, 36, (i + row) % 2 ? colour : "#f3f8f8", 'opacity=".75"'))) + goods + [-100, 100].map(dx => lamp(cx + dx, 244)).join("")
      + [-166, 158].map(dx => rect(cx + dx, 236, 8, 304, "#aab6bb")).join("") + "</g>" + sign(id, cx, 168, { colour, food: id, width: 316, height: 74 }) + price(cx + 118, 424, cost));
  }
  // Like the bank machines at hawker centres in Singapore: a tall booth in the bank's colour with a lit sign, a wing on each side
  // to hide the keypad, a camera above, and a yellow line on the ground to queue behind. The bank is made up.
  // In Taiwan it is the post office's, in its green, with its name on a board over it.
  function cashMachine(cx, base, who, post = false) {
    const [BODY, DARK, WING, SCREEN] = post ? ["#0b7a43", "#075c31", "#3aa86c", "#0b4a2b"] : ["#1d4f91", "#163a6c", "#2f6bb5", "#0f2f66"];
    const board = post ? `<g data-sign="post">${rect(-72, -326, 144, 62, BODY, 'rx="8" stroke="#2b2136" stroke-width="3"')}${rect(-72, -272, 144, 8, "#f0c419")}${ruby("sign.post", 0, -280, 30)}</g>` : "";
    solid(cx, base, 132, 40);
    const art = oval(0, 0, 84, 10, "#2b213633") + rect(-66, -224, 132, 222, BODY, 'rx="6" stroke="#2b2136" stroke-width="3"') + rect(-66, -20, 132, 18, DARK) + rect(-72, -262, 144, 48, BODY, 'rx="8" stroke="#2b2136" stroke-width="3"') + rect(-64, -255, 128, 34, "#fdfefe", 'rx="4"')
      + (post ? `<g transform="translate(-42 -238)">${rect(-14, -10, 28, 20, BODY, 'rx="3"')}<path d="M-13-8L0 3 13-8" stroke="#f0c419" stroke-width="3" fill="none"/></g>` : `<g transform="translate(-42 -238)"><circle r="12" fill="#d9352b"/><path d="M-7 3h14M-5 3v-6M0 3v-6M5 3v-6M-8-4L0-9l8 5z" stroke="#fff" stroke-width="2.500" fill="none"/></g>`) + `<text x="18" y="-228" font-size="28" font-weight="800" fill="${BODY}" text-anchor="middle" letter-spacing="2">ATM</text>`
      + `<circle cx="0" cy="-206" r="6" fill="#1b1a20"/><circle cx="0" cy="-206" r="2.500" fill="#5b7fa6"/>` + rect(-46, -196, 92, 150, "#cfd6d9", 'rx="5" stroke="#2b2136" stroke-width="2"')
      + rect(-30, -188, 60, 46, SCREEN, 'rx="3" stroke="#6b767c" stroke-width="3"') + rect(-24, -182, 34, 5, "#ffd92e") + each(3, i => rect(-24, -172 + i * 9, 18, 5, "#9fd0ff") + rect(6, -172 + i * 9, 18, 5, "#9fd0ff")) + each(3, i => rect(-41, -177 + i * 12, 7, 7, "#8d989e", 'rx="1.500"') + rect(34, -177 + i * 12, 7, 7, "#8d989e", 'rx="1.500"'))
      + rect(-40, -134, 46, 38, "#7f8b90", 'rx="3"') + each(12, i => rect(-37 + (i % 3) * 11, -131 + Math.floor(i / 3) * 8.500, 9, 6, "#f3f6f7", 'rx="1"')) + each(3, i => rect(-3, -131 + i * 8.500, 7, 6, ["#d9352b", "#f0c419", "#3f9a52"][i], 'rx="1"')) + rect(14, -132, 26, 15, "#1b1a20", 'rx="3"') + rect(18, -126, 18, 3, "#5dff8a") + rect(14, -110, 26, 9, "#1b1a20", 'rx="2"') + rect(18, -107, 18, 10, "#fff") + rect(-38, -86, 76, 16, "#1b1a20", 'rx="3"') + rect(-32, -80, 64, 5, "#5b6468") + rect(-38, -62, 76, 8, "#aab4b9", 'rx="2"')
      + [-74, 62].map(dx => rect(dx, -196, 12, 194, WING, 'rx="4" stroke="#2b2136" stroke-width="2"')).join("");
    put(base - 26, rect(cx - 60, base + 72, 120, 8, "#f0c419", 'opacity=".9"') + [-12, 8].map(dx => oval(cx + dx, base + 98, 5, 10, "#f0c419", 'opacity=".9"')).join(""));
    put(base, `<g role="button" tabindex="0" data-person="${who}" aria-label="Cash machine" transform="translate(${cx} ${base})"><rect class="halo" x="-80" y="${post ? -332 : -268}" width="160" height="${post ? 340 : 276}" rx="12"/>${art}${board}</g>`);
  }
  function paintWet() {
    const at = (cx, base, look, view) => `<g transform="translate(${cx} ${base}) scale(.8)">${figure(look)[view]}</g>`;
    const looks = [["#5b7fa6", "#b9b9c2", "#d9a271"], ["#c9607a", "#3a2a33", "#e2ac80"], ["#7a9a5a", "#b9b9c2", "#dba47a"], ["#e0a22e", "#2b2136", "#c98f63"]].map(colours => passer(...colours));
    solids.push([ROOM.left, 440, ROOM.right, 540]);
    const fish = (fx, fy, colour) => `<path d="M${fx - 20} ${fy}q16-10 32 0l9-7v14l-9-7q-16 10-32 0z" fill="${colour}"/>`;
    wetCounter(740, "fish", "fishmonger", "#1f5f92", `<path d="M590 442l10-24h112l6 24zM764 442l6-24h30l8 24z" fill="#f4fbfd"/>` + each(6, i => fish(622 + (i % 3) * 36, 424 + Math.floor(i / 3) * 12, i % 2 ? "#7f9db3" : "#e08c7a")), "$8");
    wetCounter(1080, "pork", "butcher", "#c8372b", line("M936 372H1040", "#7f888e", 4) + each(3, i => line(`M${952 + i * 36} 372v12`, "#7f888e", 2) + `<path d="M${940 + i * 36} 384h24v36q-12 12-24 0z" fill="${i % 2 ? "#d9707a" : "#c4525f"}"/><path d="M${940 + i * 36} 384h7v40l-7-6z" fill="#f9e3df"/>`) + rect(1112, 430, 60, 12, "#b98550"), "$5");
    wetCounter(1623, "greens", "grocer", "#3a6b2c", `<g transform="translate(203 0)">` + each(5, i => greens(1284 + i * 24, 430)) + each(3, i => greens(1296 + i * 24, 418)) + each(4, i => `<circle cx="${1474 + i * 17}" cy="432" r="9" fill="#e2703a"/>`) + "</g>", "$2");
    wetCounter(1963, "tofu", "tofu", "#7a4a28", `<g transform="translate(203 0)">` + each(6, i => rect(1614 + (i % 3) * 38, 428 - Math.floor(i / 3) * 14, 34, 13, "#fffaf0", 'stroke="#d9c9a5"')) + each(3, i => rect(1812 + i * 18, 430, 15, 12, "#d9a94e")) + "</g>", "$1");
    doorway(1351, "toFood", "#e07a1f", rect(1263, 300, 176, 240, "#f3e3c4") + [[1296, "#d9452f"], [1352, "#2f7a3c"], [1408, "#ffd92e"]].map(([dx, colour]) => rect(dx - 24, 330, 48, 20, colour) + rect(dx - 24, 350, 48, 44, "#fff6d8") + rect(dx - 24, 394, 48, 22, "#b1babf")).join("") + rect(1263, 460, 176, 80, "#d3d7d7") + rect(1288, 476, 60, 9, "#f08a24") + rect(1314, 485, 7, 26, "#aab2b7") + rect(1368, 492, 60, 9, "#2f62c9") + rect(1394, 501, 7, 26, "#aab2b7"),
      sign("hawker", 1351, 239, { colour: "#e07a1f", width: 216 }));

    // Islands of baskets, crates and drains down the wet aisle
    baskets(800, 790, 270, "#e9e9e4", [greens, ball(10, "#e2703a"), greens], price(755, 686, "$2") + price(846, 686, "$3"));
    baskets(1180, 790, 270, "#3b68a8", [ball(9, "#8a4a5c"), ball(10, "#e8c25a"), ball(9, "#c23b2e")], price(1136, 686, "$2") + price(1225, 686, "$1"));
    baskets(1560, 790, 270, "#c23b2e", [ball(9, "#f3ecdd"), ball(10, "#d9a271"), ball(9, "#f3ecdd")], price(1515, 686, "$3"));
    baskets(980, 960, 240, "#5d8a3a", [greens, ball(10, "#5d9a3f")]); baskets(1700, 960, 240, "#e0a22e", [ball(11, "#f0a02c"), ball(10, "#a9cf7a")]);
    for (const [cx, base, stack] of [[2060, 800, 3], [1330, 950, 2]]) { solid(cx, base, 84, 34); put(base, shade(cx, base - 2, 54, 11) + each(stack, i => rect(cx - 42, base - 32 - i * 30, 84, 28, i % 2 ? "#3b78b5" : "#d9584a") + each(3, k => rect(cx - 36 + k * 26, base - 25 - i * 30, 20, 8, "#00000026")))); }
    for (const [sx, base, look, view] of [[920, 610, looks[1], "back"], [1790, 612, looks[0], "back"], [1240, 872, looks[2], "side"], [2010, 930, looks[3], "front"], [620, 1130, looks[1], "side"]]) {
      solid(sx, base, 40, 14);
      put(base, shade(sx, base, 28, 8) + at(sx, base, look, view) + `<path d="M${sx + 22} ${base - 44}q8-10 16 0l4 26q-12 6-24 0z" fill="${sx % 4 ? "#d9352b" : "#3b78b5"}"/>`);
    }
    here().filter(who => !PEOPLE[who].action).forEach(who => stand(who));
    return wetHall() + rect(ROOM.left, 540, ROOM.right - ROOM.left, ROOM.front - 546, "#7fa9b8", 'opacity=".16"') + [[700, 640, 90], [1240, 660, 120], [1820, 640, 100], [1450, 900, 130], [780, 1000, 100]].map(([cx, cy, w]) => oval(cx, cy, w, w * .14, "#eef8fb", 'opacity=".55"')).join("") + rect(ROOM.left, 856, ROOM.right - ROOM.left, 12, "#7d898e") + each(60, i => rect(ROOM.left + 8 + i * 26, 858, 14, 8, "#59656a"));
  }
  // Empty seats. `perch` is the one you are on: you are drawn there, but stay where you stood, so that you can walk off again.
  // `base` is where the seat comes in the order of drawing, and `from` is where to stand to sit down.
  const seats = [];
  let perch = null;
  function sit(cx, cy, { base = cy, view = "front", way = 1, from = [cx, base + 44], see = null, rest = null } = {}) { seats.push({ x: cx, y: cy, base, view, way, from, see, rest }); }
  // How far you are from a seat: from the usual spot, or from the seat itself if you come from another side.
  const seatGap = ({ from, x: sx, base }) => Math.min(Math.hypot(from[0] - x, (from[1] - y) * 1.3), Math.hypot((sx - x) * .9, Math.max(0, Math.abs(base - 14 - y) - 24) * 1.6));
  const nearSeat = () => seats.filter(place => seatGap(place) < 54 && !(grandma.seat && grandma.seat.x === place.x && grandma.seat.y === place.y)).sort((a, b) => seatGap(a) - seatGap(b))[0];
  function sitOn(place) { stop(); standUp(); perch = place; nearNow = null; }
  function getUp() { perch = null; feetUp = false; nearNow = null; }
  // Where seats face each other, you can put your feet on the empty one. The game has an opinion about that.
  let feetUp = false;
  const canRest = () => Boolean(perch?.rest) && !(grandma.seat && grandma.seat.x === perch.rest && grandma.seat.base === perch.base);
  function putFeetUp() {
    if (canNap()) return nap();
    if (!canRest()) return;
    feetUp = !feetUp; nearNow = null; place();
    if (feetUp) card(el("h2", {}, "That's gross"), el("p", {}, "People sit there! You've walked all over the hawker centre in those shoes."), closeCross());
  }
  // The button at the bottom, and Enter.
  function useButton() {
    if (carried || performance.now() - talkedAt < 350) return;
    if (belted()) return notNow("Stay in your seat", "The seat belt sign is on.");
    if (perch) return getUp();
    const who = nearest(), place = !who && nearSeat();
    if (who) talk(who); else if (place) sitOn(place);
  }
  function paint() {
    solids.length = sprites.length = seats.length = 0;
    open = null;
    const ground = state.scene === "market" ? paintMarket() : state.scene === "wet" ? paintWet()
      : { night: PASAR_NIGHT, airport: PASAR_AIRPORT, airportEntry: PASAR_AIRPORT.entry, airportBags: PASAR_AIRPORT.bags, airportDepart: PASAR_AIRPORT.departures, airportGate: PASAR_AIRPORT.boarding, taipeiStation: PASAR_HSR.taipei, shuanglian: PASAR_SHUANGLIAN, longshan: PASAR_LONGSHAN, ximen: PASAR_XIMEN.station, ximending: PASAR_XIMEN.street, tainanStation: PASAR_HSR.tainan, temple: PASAR_TEMPLE, morning: PASAR_MORNING, opera: PASAR_OPERA, gong: PASAR_GONG, onMrt: metroCar(), onHsr: fastCar(), changi: PASAR_CHANGI, changiStop: PASAR_CHANGI.stop, changiGates: PASAR_CHANGI.gates, clinic: PASAR_CLINIC, busStop: PASAR_STREET, clinicStop: { paint: t => PASAR_STREET.paint(t, true) }, mart: PASAR_MART, onBus: { paint: t => PASAR_BUS.paint(t, state.bus) }, onPlane: PASAR_PLANE, flat: PASAR_FLAT, bedroom: PASAR_FLAT.bedroom, corridor: PASAR_BLOCK.corridor, deck: PASAR_BLOCK.deck, lift: PASAR_BLOCK.lift, platform: PASAR_PLATFORM }[state.scene].paint({ cashMachine, lift, action: who => PEOPLE[who].action, where: who => PEOPLE[who], plan: platform(), ruby, characters, tv: state.tv, rect, oval, line, each, put, solid, solids, sign, stand, table, string, lantern, busStop, taxiStand, here, seated: seat, sitter, sit, trip: state.trip || {}, flight: state.flight || { phase: "boarding" }, helped: state.helped, person: who => LOOKS[who], traveller: (shirt, hair) => passer(shirt, hair, "#e2ac80"),
        at: (cx, base, drawing, view, size = .8) => `<g transform="translate(${cx} ${base}) scale(${size})" class="face-${view}">${typeof drawing === "string" ? drawing : person(drawing)}</g>` });
    for (const who of here()) if (who in { atmAirport: 1, atmTaipei: 1, atmShuang: 1, atmTainan: 1 }) cashMachine(PEOPLE[who].x, PEOPLE[who].y, who, true);
    for (const who of here()) if (PEOPLE[who].portal && !PEOPLE[who].plain) put(PEOPLE[who].y + 1, `<g data-person="${who}" transform="translate(0 ${PEOPLE[who].y - 540})">${who in PASAR_ESCALATOR.spots ? PASAR_ESCALATOR.landing(who) : portalArt(PEOPLE[who].x)}</g>`);
    for (const who of here().filter(key => THINGS[key])) { const { box: [bx, by, w, h], name } = PEOPLE[who]; put(by + h + 2, `<g role="button" tabindex="0" data-person="${who}" aria-label="${name}"><rect class="halo" x="${bx}" y="${by}" width="${w}" height="${h}" rx="8"/></g>`); }
    nameTags();
    sprites.sort((a, b) => a.base - b.base);

    const bubbles = here().filter(who => !PEOPLE[who].action || ["diner", "down", "platform"].includes(who)).map(who => [who, PEOPLE[who]]).map(([who, spot]) => `<g class="bubble${underRoof(who)}" data-bubble="${who}" transform="translate(${spot.x + 62} ${spot.y - 128})"><path d="M-26-22h52a9 9 0 0 1 9 9v22a9 9 0 0 1-9 9h-38l-16 12 3-14a9 9 0 0 1-10-7v-22a9 9 0 0 1 9-9z" fill="#fff" stroke="#2b2136" stroke-width="3"/><g fill="#b8372b"><circle cx="-12" cy="-2" r="4"/><circle cx="1" cy="-2" r="4"/><circle cx="14" cy="-2" r="4"/></g></g>`).join("");
    const [coat, legs] = CATS[state.scene] || [];
    const fade = (id, ...stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([offset, colour, opacity = 1]) => `<stop offset="${offset}" stop-color="${colour}" stop-opacity="${opacity}"/>`).join("")}</linearGradient>`;
    const pattern = (id, width, height, body) => `<pattern id="${id}" width="${width}" height="${height}" patternUnits="userSpaceOnUse">${body}</pattern>`;
    const ribs = (id, wall, dark, light) => pattern(id, 22, 22, rect(0, 0, 22, 22, wall) + rect(0, 0, 3, 22, dark) + rect(3, 0, 3, 22, light));
    $("world").setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
    $("world").innerHTML = `<defs><clipPath id="sink"><rect id="sinking" x="-300" y="-400" width="600" height="400"/></clipPath>${fade("sky", [0, "#8cc3ea"], [.6, "#cfe6f2"], [1, "#fde6c8"])}${fade("under", [0, "#1d1b22", .72], [1, "#1d1b22", .12])}`
      + ribs("metal", "#cdd0cd", "#b3b8b6", "#e2e4e1") + ribs("cream", "#e4d8bd", "#cbbd9c", "#f0e7d2")
      + pattern("floor", 96, 52, rect(0, 0, 96, 52, "#c3c7c8") + rect(1, 1, 46, 24, "#d9dcdc") + rect(49, 1, 46, 24, "#d3d7d7") + rect(1, 27, 46, 24, "#d3d7d7") + rect(49, 27, 46, 24, "#dcdfdf"))
      + pattern("paving", 64, 64, rect(0, 0, 64, 64, "#cbbca2") + each(18, i => `<circle cx="${(i * 37) % 64}" cy="${(i * 23 + 7) % 64}" r="1.6" fill="${i % 2 ? "#b8a88c" : "#dccfb8"}"/>`))
      + pattern("bumps", 18, 18, rect(0, 0, 18, 18, "#e5b93c") + `<circle cx="9" cy="9" r="4.5" fill="#f3d06a"/>`)
      + pattern("shutter", 20, 14, rect(0, 0, 20, 14, "#b9bfc1") + rect(0, 11, 20, 3, "#979fa3"))
      + pattern("rooftiles", 20, 16, rect(0, 0, 20, 16, "#c26a4e") + `<path d="M0 16q10-14 20 0" fill="#a9553f"/>`)
      + fade("portal", [0, "#6a4be0", 0], [.4, "#6d7dff", .42], [1, "#57c4ff", .82]) + fade("nightsky", [0, "#14122b"], [1, "#4a3a6e"]) + pattern("asphalt", 90, 90, rect(0, 0, 90, 90, "#46415a") + each(20, i => `<circle cx="${(i * 37) % 90}" cy="${(i * 23 + 7) % 90}" r="1.5" fill="${i % 2 ? "#3a354d" : "#575170"}"/>`))
      + pattern("hall", 80, 60, rect(0, 0, 80, 60, "#a8604a") + rect(1, 1, 78, 28, "#bd7258") + rect(-39, 31, 78, 28, "#b56a50") + rect(41, 31, 78, 28, "#c07a60"))
      + pattern("terrazzo", 120, 120, rect(0, 0, 120, 120, "#dfe5e8") + rect(0, 0, 118, 118, "#e9eef0") + each(16, i => `<circle cx="${(i * 41) % 116}" cy="${(i * 29 + 11) % 116}" r="1.8" fill="${i % 2 ? "#cdd6da" : "#f7fafb"}"/>`))
      + pattern("leaves", 26, 22, rect(0, 0, 26, 22, "#4d7a3a") + oval(7, 7, 7, 5, "#6fa055") + oval(19, 16, 7, 5, "#5d8f47")) + `</defs>`
      + `<g aria-hidden="true">${ground}</g><g id="things">${sprites.map(sprite => `<g>${sprite.svg}</g>`).join("")}`
      + `<g id="cat" role="button" tabindex="0" data-person="cat" aria-label="Pet the cat to save"${CATS[state.scene] ? "" : " hidden"}><rect class="halo" x="-36" y="-56" width="80" height="64" rx="18"/>${oval(0, 0, 26, 7, "#2b213644")}${catArt(coat, legs)}</g>`
      + `<g id="gran" class="face-front" aria-hidden="true"${together() ? "" : " hidden"}>${person(LOOKS.ama, Object.entries(sitting(LOOKS.ama)).map(([view, svg]) => `<g class="view sit-${view}">${svg}</g>`).join(""))}<g id="granTag">${label(PEOPLE.ama.name, 0, 8)}</g></g>`
      + `<g id="me" class="face-front" aria-hidden="true">${myself()}</g></g><g aria-hidden="true">${bubbles}${questBubbles()}${hails()}</g>`;
    for (const node of $("world").querySelectorAll("text")) if (/[A-Za-z]{2}/.test(node.textContent) && !node.closest("[data-sign], .nametag") && labelFor(node.textContent)) node.classList.add("sign-word");
    if (onStreet()) PASAR_STREET.show();
    showPlaced(); showQuests(); showAct(); showCakes();
    if (onTrain() && state.trip) openDoors(state.trip.open);
    if (state.scene === "onPlane" && state.flight) planeGate();
    templeDoors(true);
    if (state.scene === "airportEntry") cleared() ? openBarrier() : solids.push(PASAR_AIRPORT.gate);
    statics = [...$("things").children].slice(0, sprites.length).map((node, index) => ({ node, base: sprites[index].base, hides: sprites[index].hides }));
  }

  function openBarrier() {
    const at = solids.indexOf(PASAR_AIRPORT.gate);
    if (at >= 0) solids.splice(at, 1);
    open = null;
    $("barrier")?.setAttribute("opacity", ".15");
  }

  // ---- Walking
  // gap: extra room to leave around things, so that a planned route never clips a corner.
  const blocked = (px, py, gap = 0) => px < 40 || px > WIDTH - 40 || py < 476 || py > 1250
    || solids.some(([l, t, r, b]) => px + HALF.x + gap > l && px - HALF.x - gap < r && py + HALF.y + gap > t && py - HALF.y - gap < b);
  // Ground that planned routes keep off, so that walking past a portal doesn't take you through it.
  const atPortal = (who, py, gap) => PEOPLE[who].front ? py > PEOPLE[who].y - gap + 40 : py < 540 + gap; // some are at the front of the scene
  const byPortal = (px, py) => here().some(who => PEOPLE[who].portal && atPortal(who, py, 52) && Math.abs(px - PEOPLE[who].spot[0]) < 54);
  function clear(ax, ay, bx, by, gap = 4, around = false) {
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
    for (let i = 0; i <= steps; i++) {
      const px = ax + (bx - ax) * i / Math.max(1, steps), py = ay + (by - ay) * i / Math.max(1, steps);
      if (blocked(px, py, gap) || around && byPortal(px, py)) return false;
    }
    return true;
  }
  // The way round things to a point, or as near to it as someone can stand.
  const CELL = 24, COLUMNS = WIDTH / CELL, ROWS = Math.floor(HEIGHT / CELL);
  const middle = cell => [(cell % COLUMNS + .5) * CELL, (Math.floor(cell / COLUMNS) + .5) * CELL];
  let open = null;
  function findRoute(tx, ty, fromX = x, fromY = y) {
    open ||= Array.from({ length: COLUMNS * ROWS }, (_, cell) => !blocked(...middle(cell), 4));
    const around = !byPortal(tx, ty), free = open.map((usable, cell) => usable && !(around && byPortal(...middle(cell))));
    const from = new Int32Array(open.length).fill(-1);
    const distance = (cell, px, py) => Math.hypot(middle(cell)[0] - px, middle(cell)[1] - py);
    const closest = (px, py, usable) => { let best = -1; for (let cell = 0; cell < open.length; cell++) if (usable(cell) && (best < 0 || distance(cell, px, py) < distance(best, px, py))) best = cell; return best; };
    const start = closest(fromX, fromY, cell => free[cell]);
    const queue = [start];
    from[start] = start;
    for (let at = 0; at < queue.length; at++) {
      const cell = queue[at], column = cell % COLUMNS;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = cell + dc + dr * COLUMNS;
        if (column + dc < 0 || column + dc >= COLUMNS || next < 0 || next >= open.length || !free[next] || from[next] >= 0) continue;
        from[next] = cell;
        queue.push(next);
      }
    }
    let cell = closest(tx, ty, other => from[other] >= 0);
    const points = blocked(tx, ty) || !clear(...middle(cell), tx, ty, 0, around) ? [] : [[tx, ty]];
    for (; cell !== start; cell = from[cell]) points.unshift(middle(cell));
    points.unshift(middle(start));
    // Cut the corners: always head for the furthest point in a straight, open line.
    const path = [];
    let [px, py] = [fromX, fromY];
    for (let i = 0; i < points.length;) {
      let furthest = i;
      for (let j = points.length - 1; j > i; j--) if (clear(px, py, ...points[j], 4, around)) { furthest = j; break; }
      path.push(points[furthest]);
      [px, py] = points[furthest];
      i = furthest + 1;
    }
    return path;
  }
  function walkTo(tx, ty, who = null) { route = findRoute(tx, ty); pending = who; }
  function stop() { route = []; pending = null; keys.clear(); stick.x = stick.y = 0; }
  // Portals: step inside one and you go through, or the staff there speak to you, without pressing anything. You have
  // to step out before the same one works again. The floor in front of the doorway is where each one stands.
  let stepped = null;
  const portalHere = () => here().find(who => PEOPLE[who].portal && Math.abs(x - PEOPLE[who].spot[0]) < 40 && atPortal(who, y, 40));
  function stepIn() {
    const who = portalHere();
    if (!who) { stepped = null; return; }
    if (who === stepped || performance.now() - talkedAt < 350) return;
    stepped = who; stop();
    talk(who);
  }
  const portalArt = cx => oval(cx, 562, 56, 16, "#5a3bd6", 'opacity=".6"') + `<g class="portal"><path d="M${cx - 44} 562q-10-70 6-128h76q16 58 6 128z" fill="url(#portal)"/>${[[44, 13, 0], [33, 9.5, .5], [21, 6, 1]].map(([rx, ry, delay]) => oval(cx, 562, rx, ry, "none", `stroke="#eaf8ff" stroke-width="3.5" class="ring" style="animation-delay:-${delay}s"`)).join("")}${each(7, i => `<circle class="spark" cx="${cx - 36 + i * 12}" cy="${552 - (i % 3) * 8}" r="${2.4 + i % 2}" fill="#fff" style="animation-delay:-${i * .37}s"/>`)}</g>`;
  function approach(who) {
    if (who === "cat") return petCat();
    if (nearest() === who) return talk(who);
    walkTo(PEOPLE[who].spot[0], PEOPLE[who].spot[1], who);
  }
  // The cat comes last, so that it never gets in the way of talking to someone.
  const nearest = () => here().filter(who => ready(who) && !THINGS[who]).sort((a, b) => (a === "cat") - (b === "cat")).find(who => {
    const [px, py] = PEOPLE[who].near || PEOPLE[who].spot;
    return Math.hypot(px - x, (py - y) * 1.3) < REACH;
  }) || nearThing();
  // The closest thing in the flat, unless a seat is closer.
  function nearThing() {
    const gap = who => Math.hypot(PEOPLE[who].spot[0] - x, (PEOPLE[who].spot[1] - y) * 1.3), who = here().filter(key => THINGS[key] && gap(key) < 62).sort((a, b) => gap(a) - gap(b))[0], place = who && nearSeat();
    return place && seatGap(place) < gap(who) ? undefined : who;
  }

  function face(node, dx, dy) {
    const view = Math.abs(dx) >= Math.abs(dy) * .9 ? "side" : dy < 0 ? "back" : "front";
    if (!node.classList.contains(`face-${view}`)) { node.classList.remove("face-side", "face-back", "face-front"); node.classList.add(`face-${view}`); }
    node.dataset.flip = view === "side" && dx < 0 ? -1 : 1;
  }
  function faceEachOther(who) {
    const other = PEOPLE[who], dx = other.x - x, dy = other.y - y;
    face($("me"), dx, dy);
    const node = document.querySelector(`[data-person="${who}"] .turn`);
    if (!node) return;
    if (who === "ama") face(node, -dx, -dy);
    node.setAttribute("transform", `scale(${node.dataset.flip || 1} 1)`);
  }
  function move(seconds) {
    let dx = stick.x, dy = stick.y;
    for (const key of keys) { dx += KEYS[key][0]; dy += KEYS[key][1]; }
    const length = Math.hypot(dx, dy);
    let distance = SPEED * seconds;
    if (length > .15) { route = []; pending = null; dx /= length; dy = dy / length * .8; }
    else {
      while (route.length && Math.hypot(route[0][0] - x, route[0][1] - y) < 1) route.shift();
      if (!route.length) return false;
      dx = route[0][0] - x; dy = route[0][1] - y;
      const left = Math.hypot(dx, dy);
      dx /= left; dy /= left;
      distance = Math.min(distance, left);
    }
    const before = [x, y];
    if (!blocked(x + dx * distance, y)) x += dx * distance;
    if (!blocked(x, y + dy * distance)) y += dy * distance;
    face($("me"), dx, dy);
    const moved = Math.hypot(x - before[0], y - before[1]) > .01;
    if (!moved && route.length) stop();
    return moved;
  }
  function wander(seconds) {
    if (still.matches || !CATS[state.scene]) return;
    if (!cat.goal) {
      cat.rest -= seconds;
      if (cat.rest > 0) return;
      const spots = CATS[state.scene][2].filter(([cx, cy]) => clear(cat.x, cat.y, cx, cy));
      cat.goal = spots[Math.floor(Math.random() * spots.length)] || null;
      cat.rest = 2 + Math.random() * 5;
      if (!cat.goal) return;
    }
    const dx = cat.goal[0] - cat.x, dy = cat.goal[1] - cat.y, left = Math.hypot(dx, dy);
    if (left < 2) { cat.goal = null; return; }
    cat.x += dx / left * Math.min(left, 70 * seconds);
    cat.y += dy / left * Math.min(left, 70 * seconds);
    if (Math.abs(dx) > 4) cat.flip = Math.sign(dx);
  }

  // 阿媽 follows in your footsteps, a little way behind.
  // The road by the bus stop can be crossed only on the green man. Whoever is on it already can always get off.
  function runStreet(seconds) {
    if (!onStreet()) return;
    const { gate, TOP, FOOT, green, run, bus } = PASAR_STREET, onRoad = py => py > TOP - HALF.y && py < FOOT + HALF.y, before = bus.phase;
    run(seconds, [[x, y], ...(together() ? [[grandma.x, grandma.y]] : [])].filter(([, py]) => onRoad(py)), Boolean(busy));
    if (bus.phase !== before) { nearNow = null; showQuests(); }
    const at = solids.indexOf(gate), shut = !green() && !onRoad(y);
    if (shut === at >= 0) return;
    if (shut) solids.push(gate); else solids.splice(at, 1);
    open = null;
  }
  function meetGrandma() {
    const [dx, dy] = [[-64, 0], [64, 0], [0, 48], [0, -48]].find(([ox, oy]) => !blocked(x + ox, y + oy)) || [0, 0];
    grandma = { x: x + dx, y: y + dy, trail: [], idle: 0, seat: null, sat: false };
  }
  // When you stop for a moment, 阿媽 takes a seat nearby if there is one, and gets up when you go on. On a bus she sits down at once and stays there
  // until it stops, and at the clinic she comes to the nurse and the doctor with you. True while she is sitting, or on her way to a seat.
  let paced = [0, 0];
  function wantsSeat(seconds) {
    if (state.scene === "onBus") return state.bus?.phase === "run";
    if (state.scene === "clinic" && ["nurse", "doctor"].includes(state.clinic?.stage)) return false;
    const still = Math.hypot(x - paced[0], y - paced[1]) < 1;
    paced = [x, y];
    grandma.idle = still ? grandma.idle + seconds : 0;
    if (onStreet() && y > 640 && y < 1062) return false; // she won't cross the road for a bench
    return grandma.seat ? still || Math.hypot(x - grandma.seat.x, y - grandma.seat.y) < 230 : grandma.idle > 1.4;
  }
  function rest(seconds) {
    if (!wantsSeat(seconds)) {
      if (!grandma.seat) return false;
      const [sx, sy] = grandma.seat.from;
      if (grandma.sat) [grandma.x, grandma.y] = [sx, sy];
      Object.assign(grandma, { seat: null, sat: false, idle: 0, trail: findRoute(x, y, grandma.x, grandma.y) });
      return false;
    }
    if (!grandma.seat) {
      const far = place => Math.hypot(place.from[0] - grandma.x, place.from[1] - grandma.y);
      const place = seats.filter(place => place !== perch && far(place) < 520 && !(perch && perch.x === place.x && perch.y === place.y)).sort((a, b) => far(a) - far(b))[0];
      if (!place) return false;
      Object.assign(grandma, { seat: place, sat: false, trail: [...findRoute(...place.from, grandma.x, grandma.y), place.from] });
    }
    if (grandma.sat) return true;
    let left = SPEED * .75 * seconds;
    while (left > 0 && grandma.trail.length) {
      const dx = grandma.trail[0][0] - grandma.x, dy = grandma.trail[0][1] - grandma.y, far = Math.hypot(dx, dy), step = Math.min(far, left);
      if (far > .5) { grandma.x += dx / far * step; grandma.y += dy / far * step; face($("gran"), dx, dy); }
      if (step >= far) grandma.trail.shift();
      left -= Math.max(step, .5);
    }
    grandma.sat = !grandma.trail.length;
    $("gran").classList.toggle("walking", !grandma.sat);
    return true;
  }
  function follow(seconds) {
    if (!together() || lift.stuck && state.scene === "lift") return;
    if (rest(seconds)) return;
    const { trail } = grandma, latest = trail.at(-1);
    if (!latest || Math.hypot(x - latest[0], y - latest[1]) > 6) trail.push([x, y]);
    let left = SPEED * 1.1 * seconds, moved = false;
    while (left > 0 && trail.length && Math.hypot(x - grandma.x, (y - grandma.y) * 1.3) > 66) {
      const dx = trail[0][0] - grandma.x, dy = trail[0][1] - grandma.y, far = Math.hypot(dx, dy), step = Math.min(far, left);
      if (far > .5) { grandma.x += dx / far * step; grandma.y += dy / far * step; face($("gran"), dx, dy); moved = true; }
      if (step >= far) trail.shift();
      left -= Math.max(step, .5);
    }
    $("gran").classList.toggle("walking", moved);
  }

  // Put the moving figures in the right place among the things that stand still.
  function layer() {
    let above = null, aboveNext = null;
    for (const [node, base] of [[$("me"), perch ? perch.base + .1 : y], [$("cat"), cat.y], [$("gran"), grandma.sat ? grandma.seat.base + .1 : grandma.y]].sort((a, b) => b[1] - a[1])) {
      const next = statics.find(item => item.base > base)?.node || null;
      const target = above && aboveNext === next ? above : next;
      if (node.nextSibling !== target) $("things").insertBefore(node, target);
      above = node; aboveNext = next;
    }
  }
  function seeThrough() {
    const room = SCENES[state.scene].room || ROOM;
    const inside = x > room.left - 10 && x < room.right + 10 && y < room.front;
    $("roof")?.classList.toggle("open", inside);
    $("world").classList.toggle("covered", Boolean(roofed()) && !inside); // nobody's marks show through the roof
    for (const { node, base, hides } of statics) {
      if (hides) node.classList.toggle("hiding", y < base && y > base - hides[2] && Math.abs(x - hides[0]) < hides[1]);
    }
  }
  function look(seconds) {
    const width = $("stage").clientWidth, height = $("stage").clientHeight;
    const size = Math.max(height / VIEW, width / WIDTH);
    if (size !== scale || !camera) { scale = size; $("world").style.width = `${WIDTH * scale}px`; $("world").style.height = `${HEIGHT * scale}px`; }
    // While talking, keep both people in the part of the market above the panel.
    const covered = busy ? $("panel").offsetHeight + 12 : 0;
    const seen = (height - covered) / scale, other = busy ? PEOPLE[busy] : null;
    const sight = !busy && perch?.see; // a seat with a view, such as the sofa in front of the TV
    document.body.classList.toggle("watching", Boolean(sight));
    const target = act ? [Math.max(0, Math.min(WIDTH - width / scale, PASAR_OPERA.SEE[0] - width / scale / 2)), PASAR_OPERA.SEE[1]] : sight ? [Math.max(0, Math.min(WIDTH - width / scale, sight[0] - width / scale / 2)), Math.max(0, Math.min(HEIGHT - seen, sight[1] - seen / 2))] : [
      Math.max(0, Math.min(WIDTH - width / scale, (other ? (x + other.x) / 2 : x) - width / scale / 2)),
      Math.max(0, Math.min(HEIGHT - seen, (other ? (y + other.y) / 2 : y) - (busy ? 65 : 130) - seen / 2)),
    ];
    const ease = !camera || still.matches ? 1 : Math.min(1, seconds * 7);
    camera = camera ? camera.map((value, axis) => value + (target[axis] - value) * ease) : target;
    $("world").style.transform = `translate(${-camera[0] * scale}px, ${-camera[1] * scale}px)`;
    if (screen) {
      const { x: left, y: top, width: wide, height: high } = (state.scene === "gong" ? PASAR_GONG : PASAR_FLAT).SCREEN;
      Object.assign(screen.style, { width: `${wide * scale}px`, height: `${high * scale}px`, transform: `translate(${(left - camera[0]) * scale}px, ${(top - camera[1]) * scale}px)` });
    }
  }
  function place() {
    $("me").setAttribute("transform", perch ? `translate(${perch.x} ${perch.y}) scale(${.8 * perch.way} .8)` : `translate(${x} ${y - (carried?.high || 0)}) scale(${.8 * ($("me").dataset.flip || 1)} .8)`);
    $("me").style.opacity = carried ? carried.fade : ""; // into the floor above, or out of sight below the edge of the floor
    if (carried?.high < 0) { $("sinking").setAttribute("height", 400 + (PASAR_ESCALATOR.EDGE - y + carried.high) / .8); $("me").setAttribute("clip-path", "url(#sink)"); } else $("me").removeAttribute("clip-path");
    if (!canRest()) feetUp = false;
    $("me").classList.toggle("sitting", Boolean(perch)); $("me").classList.toggle("feet-up", feetUp); $("me").dataset.seat = perch?.view || "";
    $("cat").setAttribute("transform", `translate(${cat.x} ${cat.y}) scale(${cat.flip || 1} 1)`);
    const chair = grandma.sat ? grandma.seat : null;
    $("gran").setAttribute("transform", chair ? `translate(${chair.x} ${chair.y}) scale(${.8 * chair.way} .8)` : `translate(${grandma.x} ${grandma.y}) scale(${.8 * ($("gran").dataset.flip || 1)} .8)`);
    $("gran").classList.toggle("sitting", Boolean(chair)); $("gran").dataset.seat = chair?.view || "";
    $("granTag").setAttribute("transform", `scale(${1.25 * (chair ? chair.way : $("gran").dataset.flip || 1)} 1.25)`);
    layer(); seeThrough();
    const near = busy || perch || nearest() || nearSeat(), seat = near?.from;
    const rest = !busy && (canRest() || canNap()); if ($("feet").hidden === rest) $("feet").hidden = !rest;
    $("feet").textContent = canNap() ? "Sleep until you land" : feetUp ? "Take your feet off the seat" : "Put your feet on the other seat";
    const now = seat ? `${near === perch} ${seat}` : near && near + (PEOPLE[near].action || "");
    if (now === nearNow) return;
    nearNow = now;
    $("talk").disabled = !near;
    $("talk").textContent = seat ? perch ? "Get up" : "Sit down" : near ? PEOPLE[near].action || `Talk to ${PEOPLE[near].called || PEOPLE[near].name}` : "Talk";
    document.querySelectorAll("[data-bubble]").forEach(node => node.classList.toggle("near", node.dataset.bubble === near));
  }
  // The name of the map you are on, large for a moment as you arrive. It stays in the top left corner.
  let arrivedAt = 0;
  function showPlaceName(now, free) {
    const node = $("placeName");
    if (arrivedAt) { if (!node.hidden && now > arrivedAt + 3400) node.hidden = true; return; }
    if (!free) return;
    arrivedAt = now;
    node.replaceChildren(...placeName(), el("strong", {}, SCENES[state.scene].place));
    node.hidden = false;
  }
  // A train is named after where it goes: 高鐵 → 台南車頭.
  const placeName = () => [hokkien(data.lines[SCENES[state.scene].line]), ...(state.trip && onTrain() ? [el("span", { class: "to" }, "→"), hokkien(data.lines[state.scene === "onHsr" ? HSR_STOPS[state.trip.to][1] : MRT_STOPS[state.trip.to][1]])] : [])];
  function tick(now) {
    const seconds = Math.min(.05, (now - last) / 1000);
    last = now;
    const paused = busy || $("card").open || $("home").open || $("notebook").open;
    if (belted()) stop();
    const moving = !paused && !carried && move(seconds);
    if (moving) { state.x = x; state.y = y; standUp(); if (perch) getUp(); }
    $("me").classList.toggle("walking", Boolean(moving));
    wander(seconds); follow(seconds);
    $("cat").classList.toggle("walking", Boolean(cat.goal));
    place(); look(seconds);
    if (!paused && !carried) stepIn();
    const free = !busy && !$("card").open && !$("home").open && !$("notebook").open;
    templeDoors(); runEscalator(seconds, free); runTrain(seconds, free); runPlatform(seconds, free); runStreet(seconds); runBus(seconds, free); runPlane(seconds, free); runLift(seconds, free); runHail(now, free); runOverhead(now, free && (carried || showing || $("placeName").hidden)); showPlaceName(now, free && $("questDone").hidden); cheer(now, free); showNoted(now, free && $("placeName").hidden && $("questDone").hidden);
    if (!paused && !busy && !carried && pending && !route.length) { const who = pending; pending = null; if (who.from) { if (seatGap(who) < 54) sitOn(who); } else if (who === "cat") petCat(true); else if (nearest() === who) talk(who); }
    requestAnimationFrame(tick);
  }

  const templeQuest = () => {
    const { placed, carrying, prayed, looked, incense, key } = state.temple;
    if (carrying) return `You're carrying the ${task().name}. Put it where he said, or ask him again.`;
    if (incense && !prayed) return "Go to the altar, and do as she told you.";
    if (placed.length && placed.length < TASKS.length) return `Go back to ${called("name.helper")} for the next thing.`;
    if (["look", "found"].includes(key)) return key === "found" ? `Take the key back to ${called("name.keeper")}.` : "Look for the key where the children play.";
    const wants = [["worship or look around", prayed || looked], ["help set up", placed.length === TASKS.length], ["find the key", key === "done"]];
    return wants.every(([, done]) => done) ? "Leave when you're ready. Which door was for going out?" : `In the temple: ${wants.map(([want, done]) => `${done ? "✓" : "○"} ${want}`).join("  ")}`;
  };
  const nightQuest = () => {
    const wants = [["sweet", state.supper.dou], ["salty, no oysters", state.supper.chicken], ["explain chài-thau-kuè", state.described]];
    if (state.ate) return "Go back to Shuanglian Station when you're ready.";
    return wants.every(([, done]) => done) ? "Now find a seat at a shared table." : `Ask the stalls: ${wants.map(([want, done]) => `${done ? "✓" : "○"} ${want}`).join("  ")}`;
  };
  const CLINIC_QUEST = { bus: "Take Ā-mà to the clinic on bus 99.", counter: "Register at the counter, inside on the left.", wait: "Sit down and listen for your number.", nurse: "It's your turn. See the nurse.",
    doctor: "See the doctor. Which side did the nurse say?", medicine: "Get the medicine from the pharmacy.", leave: "Take bus 99 back with Ā-mà, from across the road.", home: "Take Ā-mà home.", tell: "You're home. Tell Ā-mà what the doctor said." };
  const airportQuest = () => !cleared() ? "Show your passport at the desk." : state.scene === "airportEntry" ? "Go down to the luggage hall." : state.scene === "airportBags" ? "Go out past customs." : state.scene === "airportGate" ? "Board the plane to Singapore." : state.scene === "airportDepart" ? checked() ? "Go to the gate. Which side did she say?" : "Check in for Singapore, or go back for the MRT." : state.ticket ? "Take the MRT to Taipei." : "Find your way to Taipei.";
  const STATION_QUEST = { taipeiStation: "Go on to the night market, to Ā-kông's, or to Tainan.", tainanStation: "Go on to the temple, or north to Taipei." };
  const platformHint = () => berth.leaving ? "Go to the station." : `${berth.phase === "open" ? "Get on" : "Wait for"} the train to ${platform().to[1]}.${platform().via ? ` It stops at ${platform().via}.` : ""}`;
  const stationQuest = () => state.helped.carrying ? "Carry the old man's suitcase to where he said." : state.ticket ? `Take the fast train to ${CITY[state.ticket]}.` : STATION_QUEST[state.scene];
  function refresh() {
    showQuests(); noteQuests();
    if (state.begun) jot();
    const { purse, sign: money, place: english } = SCENES[state.scene];
    document.querySelector("h1").replaceChildren(el("span", { class: "name" }, ...placeName()), el("span", { class: "english" }, english));
    $("wallet").replaceChildren(`${money}${state[purse]}`, ...(state.scene === "mart" ? [" · ", cdc(), ` $${inVouchers()}`] : []));
    $("bookCount").textContent = state.met.length;
    $("quest").textContent = state.tray && ["market", "wet"].includes(state.scene) ? "Clear the table: take your tray to the rack." : state.scene === "platform" ? platformHint() : state.scene === "lift" ? liftHint() : state.scene === "onMrt" || state.scene === "onHsr" ? trainQuest() : state.scene === "onBus" ? busQuest() : state.scene === "onPlane" ? planeQuest() : !["clinic", "clinicStop"].includes(state.scene) && (shopping() || state.pasar?.stage === "home") || ["cook", "eat"].includes(state.pasar?.stage) && state.scene === "flat" && state.clinic?.stage !== "tell" ? pasarHint() : state.scene === "clinic" && !visiting() ? clinicHint() : state.scene === "shuanglian" ? state.helped.exit ? "Go out of the exit you were told." : "Ask the staff the way to the night market or the morning market." : (["clinic", "clinicStop", "market", "busStop", "deck", "flat", "bedroom", "corridor"].includes(state.scene) || together()) && CLINIC_QUEST[state.clinic?.stage] ? CLINIC_QUEST[state.clinic.stage] : inTaoyuan() ? airportQuest() : STATION_QUEST[state.scene] ? stationQuest() : inChangi() ? (state.checkedIn ? "Go to your gate. Which side did she say?" : "Check in for Taipei.") : state.scene === "night" ? nightQuest() : state.scene === "temple" ? templeQuest() : state.scene === "morning" ? morningQuest() : state.scene === "ximen" ? "Go out of Exit 6, or take the next train." : state.scene === "ximending" ? "Walk over the rainbow, or go back to Ximen Station." : state.scene === "longshan" ? state.tea === "done" ? "Take the MRT back to Taipei Station." : "Walk out of Exit 2 to Ā-kông's home." : state.scene === "gong" ? state.tea ? "Look around, or go back to Longshan Temple Station." : "Say hello to Ā-kông." : state.scene === "opera" ? state.opera ? "Stay and look around, or take the bus." : "Find a seat beside someone who knows the story." : state.scene === "mart" ? unpaid() ? "Pay at the till or the self-checkout." : "Look around, and take what you like from the shelves." : state.scene === "wet" ? "Ask about something, then buy it if you like." : state.stage === "start" ? "Find Ā-mà (Grandma) and talk to her." : state.stage === "done" ? state.clinic ? "Take the bus to Changi Airport." : `Talk to Ā-mà${state.scene === amaAt() ? "" : `, who is ${herPlace()}`}, or take the bus to Changi Airport.`
      : state.food && state.drink && !yoursToBuy() ? "Take lunch to Ā-mà, at her table." : state.food && state.drink ? "Buy something for yourself." : "Buy what Ā-mà asked for.";
    if (state.scene === "temple") return $("bag").replaceChildren(...(state.temple.incense && !state.temple.prayed ? [el("span", {}, "🕯️ incense")] : []), ...(state.temple.carrying ? [el("span", {}, `${task().icon} ${task().name}`)] : []), ...(state.temple.key === "found" ? [el("span", {}, "🗝️ key")] : []));
    if (state.scene === "morning") return $("bag").replaceChildren(...(state.lucky.done ? [] : state.lucky.got.map(what => LUCKY[what] || GREENS).map(([name, icon]) => el("span", {}, `${icon} ${name}`))));
    if (state.scene === "night") return $("bag").replaceChildren(...Object.keys(state.supper).map(who => el("span", {}, `🍽️ ${DISHES[who].name}`)));
    if (state.scene === "clinic" || ["home", "tell"].includes(state.clinic?.stage)) return $("bag").replaceChildren(...(["leave", "home", "tell"].includes(state.clinic?.stage) ? [el("span", {}, "💊 Medicine")] : []), ...inBag().map(text => el("span", {}, text)));
    if (state.scene === "onPlane") return $("bag").replaceChildren(el("span", {}, "🎫 Boarding pass"), ...(state.luggage && state.flight?.name !== "home" ? [el("span", {}, "🧳 Your suitcase is in the hold")] : []));
    if (inChangi()) return $("bag").replaceChildren(...(state.checkedIn ? [el("span", {}, "🎫 Boarding pass")] : []));
    if (state.scene === "onMrt" || state.scene === "onHsr") return $("bag").replaceChildren(...(state.trip?.bento && !state.trip.ate ? [el("span", {}, "🍱 Bento")] : []), ...(heavyCase() && !state.trip.stowed ? [el("span", {}, "🧳 Your suitcase")] : []));
    if (inTaoyuan() || state.scene === "platform" || STATION_QUEST[state.scene]) return $("bag").replaceChildren(...(inTaoyuan() && state.checkedIn ? [el("span", {}, "🎫 Boarding pass")] : []), ...(state.helped.carrying ? [el("span", {}, "🧳 His suitcase")] : []), ...(state.ticket ? [el("span", {}, `🎫 ${CITY[state.ticket]}`)] : []));
    const carrying = state.stage !== "done"; // 阿媽 has eaten it by then
    $("bag").replaceChildren(...[carrying && state.food && `${dishOf(state.food)} ${state.food.count} × ${FOOD[state.food.item]}`, carrying && state.mine && `${dishOf(state.mine)} ${FOOD[state.mine.item]} (yours)`, state.tray && "🍽️ Your tray", carrying && state.drink && `🥤 ${state.drink.count} × ${state.drink.item}`, ...inBag()].filter(Boolean).map(text => el("span", {}, text)));
  }

  const KEYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  // The ball in a stone lion's mouth rolls away from the cursor, and settles again.
  function rollBall(event) {
    const mouth = event.target.closest(".lion-mouth"), lion = mouth?.closest(".lion");
    if (!lion || lion.matches(".rolling, .aside")) return;
    const { left, width } = mouth.getBoundingClientRect();
    lion.style.setProperty("--roll", (event.clientX < left + width / 2 ? 1 : -1) * lion.dataset.flip);
    lion.classList.add("rolling");
    lion.querySelector(".lion-ball").addEventListener("animationend", () => lion.classList.remove("rolling"), { once: true });
  }
  function controls() {
    $("world").addEventListener("pointerover", rollBall);
    const pad = $("stick"), knob = pad.firstElementChild;
    const push = event => {
      const box = pad.getBoundingClientRect(), radius = box.width / 2;
      let dx = (event.clientX - box.left - radius) / radius, dy = (event.clientY - box.top - radius) / radius;
      const length = Math.hypot(dx, dy);
      if (length > 1) { dx /= length; dy /= length; }
      knob.style.transform = `translate(${dx * radius * .55}px, ${dy * radius * .55}px)`;
      [stick.x, stick.y] = length < .2 ? [0, 0] : [dx, dy];
    };
    const release = () => { stick.x = stick.y = 0; knob.style.transform = ""; };
    pad.addEventListener("pointerdown", event => { pad.setPointerCapture(event.pointerId); push(event); });
    pad.addEventListener("pointermove", event => { if (pad.hasPointerCapture(event.pointerId)) push(event); });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(type, release);
    $("talk").onclick = useButton; $("feet").onclick = putFeetUp;
    $("leave").onclick = () => abort?.();
    notebook = PASAR_NOTEBOOK.create({ el, hokkien, listen, data: () => data, state: () => state, place: () => SCENES[state.scene].place });
    $("bookButton").onclick = () => { stop(); $("noted").hidden = true; notebook.open(); };
    $("questButton").onclick = questList;
    $("settingsButton").onclick = settings;
    $("tools").append(soundControl()); PASAR_MUSIC.onChange(() => showSound());
    $("stage").classList.toggle("left", leftStick());
    $("mapButton").onclick = localMap;
    $("card").addEventListener("cancel", event => { if (!state.begun && !$("home").open) event.preventDefault(); });
    $("home").addEventListener("cancel", event => event.preventDefault());
    $("home").addEventListener("close", () => PASAR_TITLE.clear($("homeArt")));
    const act = target => {
      const label = target.closest?.("text.sign-word");
      if (label) return readSign(labelFor(label.textContent)), true;
      const signNode = target.closest?.("[data-sign]"), who = target.closest?.("[data-person], [data-talk]")?.dataset;
      if (signNode) readSign(signNode.dataset.sign);
      else if (who) approach(who.person || who.talk);
      return Boolean(signNode || who);
    };
    $("world").addEventListener("click", event => {
      if (busy || act(event.target)) return;
      const box = $("world").getBoundingClientRect();
      const px = (event.clientX - box.left) / scale, py = (event.clientY - box.top) / scale;
      const place = seats.find(({ x: cx, y: cy }) => Math.abs(px - cx) < 30 && py > cy - 64 && py < cy + 8);
      if (place) walkTo(...place.from, place); else walkTo(px, py);
    });
    for (const type of ["keydown", "keyup"]) addEventListener(type, event => { // the button of a small game; holding the key down counts once
      const button = event.key === " " && document.querySelector("dialog[open] [data-space], #panel:not([hidden]) [data-space]");
      if (!button || event.target.matches?.("input, textarea") || button.disabled) return;
      event.preventDefault(); event.stopPropagation();
      if (type === "keydown" && !event.repeat) button.click();
    }, true);
    // Shift by itself talks to whoever is near, and goes on to the next line. It counts when it is let go, so that Shift with another key doesn't.
    let shifted = false;
    addEventListener("keydown", event => { if (!event.repeat) shifted = event.key === "Shift" && !event.ctrlKey && !event.altKey && !event.metaKey; });
    addEventListener("keyup", event => {
      if (event.key !== "Shift" || !shifted || $("card").open || $("home").open || $("notebook").open) return;
      shifted = false;
      if (busy) $("actions").querySelector("button.next")?.click(); else useButton();
    });
    addEventListener("keydown", event => {
      if (busy && event.key === "Escape" && !$("card").open) return abort?.();
      if (busy || $("card").open || $("home").open || $("notebook").open || event.ctrlKey || event.metaKey || event.altKey) return;
      if (KEYS[event.code]) { event.preventDefault(); keys.add(event.code); }
      else if (event.code === "KeyM") localMap();
      else if ((event.key === "Enter" || event.key === " ") && !event.repeat) {
        if (event.target.closest?.("#world") && act(event.target)) event.preventDefault();
        else if (event.target === document.body && (perch || nearest() || nearSeat())) { event.preventDefault(); useButton(); }
      }
    });
    addEventListener("keyup", event => keys.delete(event.code));
    addEventListener("blur", () => {
      keys.clear(); release();
      setTimeout(() => { if (screen && document.activeElement === screen) { screen.blur(); window.focus(); } }); // a click on the TV must not take the keyboard away
    });
    addEventListener("resize", fitMap);
    addEventListener("resize", () => PASAR_TITLE.fit($("homeArt")));
    // Focusing a person or sign with the keyboard must not scroll the stage under the camera.
    $("stage").addEventListener("scroll", () => { $("stage").scrollTop = $("stage").scrollLeft = 0; });
    // The Back button can bring the page back as it was left. Start again from the home page instead.
    addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  }

  async function start() {
    data = await window.PASAR_LINES; // gate.js downloads them with the scripts
    addClips();
    // Everyone's own name goes before what they do: "阿興 · Hawker".
    for (const [who, person] of Object.entries(PEOPLE)) if (data.lines[`name.${who}`]) { person.name = `${hanri(`name.${who}`)} · ${person.name}`; person.called = called(`name.${who}`); }
    paint(); controls(); refresh();
    PASAR_MUSIC.play("title");
    PASAR_MUSIC.start(() => screen ? 0 : (player.isPlaying() ? .15 : busy ? .4 : 1) * (state.trip && onTrain() ? .4 + .6 * state.trip.speed / FASTEST[state.scene] : 1)); // low in a conversation, and lower while someone speaks
    ({ x, y } = blocked(state.x, state.y) ? SCENES[state.scene].start : state);
    meetGrandma(); meetCat();
    stepped = portalHere();
    face($("me"), 0, -1);
    requestAnimationFrame(now => { last = now; tick(now); });
    homePage();
  }
  window.PASAR_READY = start().catch(error => { console.error(error); $("quest").textContent = "The game could not be loaded. Please reload the page."; });
})();
