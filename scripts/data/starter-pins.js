/**
 * Iconic starter Night City landmarks seeded once on first launch so the map
 * immediately feels alive and useful at the table.
 */

export const STARTER_PINS = Object.freeze([
  {
    id: "nc-afterlife",
    name: "Afterlife",
    x: 1120,
    y: 590,
    category: "fixer",
    district: "watson",
    status: "active",
    notes:
      "Legendary merc bar in Little China run by Rogue Amendiares. Primary hub for high-stakes edgerunner contracts, fixer booths, and street intel.",
    gmOnly: false,
  },
  {
    id: "nc-viks-clinic",
    name: "Viktor's Clinic & Misty's Esoterica",
    x: 995,
    y: 525,
    category: "ripperdoc",
    district: "watson",
    status: "active",
    notes:
      "Trusted back-alley ripperdoc clinic beneath Misty's Esoterica in Little China. Clean chrome installations, no corporate telemetry.",
    gmOnly: false,
  },
  {
    id: "nc-lizzies-bar",
    name: "Lizzie's Bar",
    x: 1270,
    y: 445,
    category: "club",
    district: "watson",
    status: "active",
    notes:
      "Mox-controlled neon braindance club in Kabuki. Safe neutral ground for runners who respect house rules.",
    gmOnly: false,
  },
  {
    id: "nc-totentanz",
    name: "Totentanz",
    x: 935,
    y: 255,
    category: "gang",
    district: "watson",
    status: "hostile",
    notes:
      "Maelstrom chrome-heavy industrial club in Northside. Heavy firepower, loud music, zero NCPD presence.",
    gmOnly: false,
  },
  {
    id: "nc-regina-office",
    name: "Regina Jones — Fixer Tower",
    x: 1215,
    y: 535,
    category: "fixer",
    district: "watson",
    status: "active",
    notes:
      "Former media turned Watson fixer operating near Kabuki Roundabout. Specializes in cyberpsycho containment and corporate leaks.",
    gmOnly: false,
  },
  {
    id: "nc-konpeki-plaza",
    name: "Konpeki Plaza",
    x: 780,
    y: 465,
    category: "corp",
    district: "watson",
    status: "hostile",
    notes:
      "Ultra-luxury Arasaka hotel on the Waterfront. Heavy netrunner ICE, biometric checkpoints, and armed executive security.",
    gmOnly: false,
  },
  {
    id: "nc-arasaka-tower",
    name: "Arasaka Tower",
    x: 1055,
    y: 915,
    category: "corp",
    district: "city-center",
    status: "hostile",
    notes:
      "Monolithic Arasaka megacorp citadel anchoring Corpo Plaza. Restricted airspace, elite counter-intel, and subterranean vault subnets.",
    gmOnly: false,
  },
  {
    id: "nc-night-corp",
    name: "Night Corp & Militech Plaza",
    x: 1010,
    y: 805,
    category: "corp",
    district: "city-center",
    status: "active",
    notes:
      "Heart of Downtown corporate espionage and municipal infrastructure contracts.",
    gmOnly: false,
  },
  {
    id: "nc-trauma-tower",
    name: "Trauma Team International Hub",
    x: 1145,
    y: 845,
    category: "ripperdoc",
    district: "city-center",
    status: "active",
    notes:
      "AV-4 medevac dispatch pads and Platinum-tier rapid surgical trauma center.",
    gmOnly: false,
  },
  {
    id: "nc-clouds",
    name: "Clouds (Megabuilding H8)",
    x: 1415,
    y: 720,
    category: "club",
    district: "westbrook",
    status: "active",
    notes:
      "High-altitude Tyger Claws controlled dollhouse and behavioral-chip lounge overlooking Japantown.",
    gmOnly: false,
  },
  {
    id: "nc-wakako-parlor",
    name: "Wakako's Pachinko Parlor",
    x: 1370,
    y: 830,
    category: "fixer",
    district: "westbrook",
    status: "active",
    notes:
      "Jig-Jig Street entrance parlor run by Wakako Okada. Direct channel to Westbrook jobs and Tyger Claws truce negotiations.",
    gmOnly: false,
  },
  {
    id: "nc-north-oak-sign",
    name: "North Oak Estates",
    x: 1755,
    y: 555,
    category: "landmark",
    district: "westbrook",
    status: "rumor",
    notes:
      "Gated hillside mansions for Night City's wealthiest execs, rockerboys, and media stars.",
    gmOnly: false,
  },
  {
    id: "nc-el-coyote",
    name: "El Coyote Cojo",
    x: 1110,
    y: 1205,
    category: "club",
    district: "heywood",
    status: "active",
    notes:
      "Beloved Heywood neighborhood bar in The Glen. Neutral Valentinos territory with strong drinks and loyal locals.",
    gmOnly: false,
  },
  {
    id: "nc-embers",
    name: "Embers",
    x: 1235,
    y: 1125,
    category: "landmark",
    district: "heywood",
    status: "rumor",
    notes:
      "Exclusive white-tablecloth restaurant in Vista Del Rey favored for clandestine corpo meetings.",
    gmOnly: false,
  },
  {
    id: "nc-delamain-hq",
    name: "Delamain HQ",
    x: 1285,
    y: 1265,
    category: "transit",
    district: "heywood",
    status: "active",
    notes:
      "Automated armored combat-cab dispatch depot and AI server core.",
    gmOnly: false,
  },
  {
    id: "nc-el-capitan",
    name: "Red Dirt & Arroyo Docks",
    x: 1565,
    y: 1190,
    category: "vendor",
    district: "santo-domingo",
    status: "active",
    notes:
      "Industrial night-market corridor in Arroyo for surplus vehicles, black-market ammo, and 6th Street contacts.",
    gmOnly: false,
  },
  {
    id: "nc-gim",
    name: "Grand Imperial Mall",
    x: 965,
    y: 1455,
    category: "gang",
    district: "pacifica",
    status: "hostile",
    notes:
      "Abandoned mega-mall in Coastview contested by Animals and Voodoo Boys netrunners.",
    gmOnly: false,
  },
  {
    id: "nc-black-sapphire",
    name: "Black Sapphire & Stadium Market",
    x: 1180,
    y: 1555,
    category: "gig",
    district: "dogtown",
    status: "hostile",
    notes:
      "Walled Dogtown Combat Zone black market & high-roller tower under Barghest militia rule. Rare black-chrome hardware available.",
    gmOnly: false,
  },
  {
    id: "nc-morro-spaceport",
    name: "NCX — Morro Rock Spaceport",
    x: 410,
    y: 880,
    category: "transit",
    district: "morro-rock",
    status: "active",
    notes:
      "Orbital Air launchpad island handling Crystal Palace & Tycho shuttles. Tight customs and orbital security.",
    gmOnly: false,
  },
  {
    id: "nc-sunset-motel",
    name: "Sunset Motel (Nomad Staging)",
    x: 2135,
    y: 890,
    category: "safehouse",
    district: "badlands",
    status: "active",
    notes:
      "Roadside Badlands layover for Aldecaldos convoys, smugglers, and off-grid extractions.",
    gmOnly: false,
  },
]);

/**
 * Return cloned starter pin records stamped with metadata.
 *
 * @returns {Array<object>}
 */
export function buildStarterPins() {
  const now = Date.now();
  return STARTER_PINS.map((pin) => ({
    ...pin,
    color: "",
    linkedUuid: "",
    linkedName: "",
    linkedType: "",
    authorId: "system",
    authorName: "Night City Atlas",
    createdAt: now,
    updatedAt: now,
  }));
}
