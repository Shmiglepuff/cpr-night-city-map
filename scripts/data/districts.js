/**
 * Canonical Night City districts with virtual canvas polygons (2400x1800),
 * visual styling, sub-district callouts, and point-in-polygon detection.
 */

export const DISTRICTS = Object.freeze([
  {
    id: "dogtown",
    labelKey: "CPR_NCM.district.dogtown",
    threatKey: "CPR_NCM.threat.combatZone",
    color: "#ff2a55",
    fill: "rgba(255, 42, 85, 0.22)",
    center: { x: 1185, y: 1565 },
    polygon: [
      [1045, 1465],
      [1315, 1455],
      [1360, 1615],
      [1235, 1680],
      [1035, 1655],
    ],
    subDistricts: [
      { name: "EBM Petrochem Stadium", x: 1245, y: 1520 },
      { name: "Black Sapphire", x: 1125, y: 1595 },
    ],
  },
  {
    id: "city-center",
    labelKey: "CPR_NCM.district.cityCenter",
    threatKey: "CPR_NCM.threat.corporate",
    color: "#00f0ff",
    fill: "rgba(0, 240, 255, 0.16)",
    center: { x: 1045, y: 860 },
    polygon: [
      [860, 705],
      [1190, 690],
      [1245, 835],
      [1215, 1020],
      [905, 1030],
      [835, 885],
    ],
    subDistricts: [
      { name: "Downtown", x: 1015, y: 768 },
      { name: "Corpo Plaza", x: 1060, y: 938 },
    ],
  },
  {
    id: "morro-rock",
    labelKey: "CPR_NCM.district.morroRock",
    threatKey: "CPR_NCM.threat.orbital",
    color: "#38bdf8",
    fill: "rgba(56, 189, 248, 0.16)",
    center: { x: 405, y: 880 },
    polygon: [
      [255, 765],
      [430, 700],
      [560, 825],
      [525, 1030],
      [350, 1075],
      [225, 945],
    ],
    subDistricts: [{ name: "Orbital Air Spaceport", x: 405, y: 925 }],
  },
  {
    id: "watson",
    labelKey: "CPR_NCM.district.watson",
    threatKey: "CPR_NCM.threat.moderate",
    color: "#fcee0a",
    fill: "rgba(252, 238, 10, 0.13)",
    center: { x: 1095, y: 425 },
    polygon: [
      [755, 165],
      [1240, 145],
      [1470, 325],
      [1425, 625],
      [1185, 660],
      [855, 665],
      [685, 515],
      [710, 315],
    ],
    subDistricts: [
      { name: "Northside", x: 965, y: 265 },
      { name: "Arasaka Waterfront", x: 785, y: 495 },
      { name: "Little China", x: 1015, y: 540 },
      { name: "Kabuki", x: 1300, y: 475 },
    ],
  },
  {
    id: "westbrook",
    labelKey: "CPR_NCM.district.westbrook",
    threatKey: "CPR_NCM.threat.highSecurity",
    color: "#ff2a85",
    fill: "rgba(255, 42, 133, 0.14)",
    center: { x: 1585, y: 745 },
    polygon: [
      [1455, 470],
      [1870, 425],
      [1945, 745],
      [1810, 1030],
      [1290, 1015],
      [1275, 660],
    ],
    subDistricts: [
      { name: "Japantown", x: 1410, y: 745 },
      { name: "Charter Hill", x: 1625, y: 865 },
      { name: "North Oak", x: 1745, y: 565 },
    ],
  },
  {
    id: "heywood",
    labelKey: "CPR_NCM.district.heywood",
    threatKey: "CPR_NCM.threat.moderate",
    color: "#ff8c1a",
    fill: "rgba(255, 140, 26, 0.14)",
    center: { x: 1110, y: 1210 },
    polygon: [
      [840, 1060],
      [1370, 1055],
      [1365, 1345],
      [1180, 1375],
      [825, 1365],
    ],
    subDistricts: [
      { name: "Wellsprings", x: 930, y: 1205 },
      { name: "The Glen", x: 1110, y: 1215 },
      { name: "Vista Del Rey", x: 1280, y: 1185 },
    ],
  },
  {
    id: "santo-domingo",
    labelKey: "CPR_NCM.district.santoDomingo",
    threatKey: "CPR_NCM.threat.industrial",
    color: "#a855f7",
    fill: "rgba(168, 85, 247, 0.14)",
    center: { x: 1645, y: 1255 },
    polygon: [
      [1390, 1055],
      [1860, 1055],
      [1965, 1315],
      [1850, 1500],
      [1425, 1455],
      [1385, 1295],
    ],
    subDistricts: [
      { name: "Arroyo", x: 1545, y: 1185 },
      { name: "Rancho Coronado", x: 1735, y: 1365 },
    ],
  },
  {
    id: "pacifica",
    labelKey: "CPR_NCM.district.pacifica",
    threatKey: "CPR_NCM.threat.combatZone",
    color: "#00ff9d",
    fill: "rgba(0, 255, 157, 0.13)",
    center: { x: 915, y: 1515 },
    polygon: [
      [710, 1395],
      [1355, 1380],
      [1390, 1650],
      [1015, 1685],
      [690, 1615],
    ],
    subDistricts: [
      { name: "West Wind Estate", x: 825, y: 1545 },
      { name: "Coastview", x: 1015, y: 1435 },
    ],
  },
  {
    id: "badlands",
    labelKey: "CPR_NCM.district.badlands",
    threatKey: "CPR_NCM.threat.outskirts",
    color: "#d97706",
    fill: "rgba(217, 119, 6, 0.08)",
    center: { x: 2135, y: 885 },
    polygon: [
      [1260, 55],
      [2345, 55],
      [2345, 1745],
      [1245, 1745],
      [1400, 1650],
      [1880, 1525],
      [1995, 1290],
      [1975, 725],
      [1895, 400],
      [1485, 310],
    ],
    subDistricts: [
      { name: "Oil Fields", x: 1625, y: 210 },
      { name: "Rocky Ridge", x: 2145, y: 745 },
      { name: "Red Peaks", x: 2150, y: 1210 },
      { name: "Biotechnica Flats", x: 1720, y: 1655 },
    ],
  },
]);

const DISTRICT_MAP = new Map(DISTRICTS.map((d) => [d.id, d]));

/**
 * Ray-casting point-in-polygon test.
 *
 * @param {number} x
 * @param {number} y
 * @param {Array<[number, number]>} polygon
 * @returns {boolean}
 */
export function isPointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Detect which Night City district contains the given virtual coordinates.
 * Order in DISTRICTS ensures inner enclaves (e.g. Dogtown inside Pacifica)
 * take priority before broader outer zones.
 *
 * @param {number} x
 * @param {number} y
 * @returns {string} District id (or `"badlands"` / `"del-coronado-bay"` fallback)
 */
export function detectDistrict(x, y) {
  for (const district of DISTRICTS) {
    if (isPointInPolygon(x, y, district.polygon)) {
      return district.id;
    }
  }
  return x < 820 ? "bay" : "badlands";
}

/**
 * Look up a district definition by id.
 *
 * @param {string} id
 * @returns {object|null}
 */
export function getDistrict(id) {
  return DISTRICT_MAP.get(id) ?? null;
}
