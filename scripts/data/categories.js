/**
 * Curated Cyberpunk RED / Night City marker categories with Font Awesome icons
 * and neon visual accents.
 */

export const PIN_CATEGORIES = Object.freeze([
  {
    id: "fixer",
    icon: "fa-solid fa-handshake",
    color: "#fcee0a",
    labelKey: "CPR_NCM.category.fixer",
  },
  {
    id: "gig",
    icon: "fa-solid fa-crosshairs",
    color: "#ff003c",
    labelKey: "CPR_NCM.category.gig",
  },
  {
    id: "ripperdoc",
    icon: "fa-solid fa-staff-snake",
    color: "#00f0ff",
    labelKey: "CPR_NCM.category.ripperdoc",
  },
  {
    id: "club",
    icon: "fa-solid fa-martini-glass-citrus",
    color: "#ff2a85",
    labelKey: "CPR_NCM.category.club",
  },
  {
    id: "corp",
    icon: "fa-solid fa-building-shield",
    color: "#38bdf8",
    labelKey: "CPR_NCM.category.corp",
  },
  {
    id: "gang",
    icon: "fa-solid fa-skull",
    color: "#ff6b1a",
    labelKey: "CPR_NCM.category.gang",
  },
  {
    id: "safehouse",
    icon: "fa-solid fa-house-lock",
    color: "#00ff9d",
    labelKey: "CPR_NCM.category.safehouse",
  },
  {
    id: "vendor",
    icon: "fa-solid fa-cart-shopping",
    color: "#a855f7",
    labelKey: "CPR_NCM.category.vendor",
  },
  {
    id: "ncpd",
    icon: "fa-solid fa-shield-halved",
    color: "#60a5fa",
    labelKey: "CPR_NCM.category.ncpd",
  },
  {
    id: "transit",
    icon: "fa-solid fa-train-subway",
    color: "#2dd4bf",
    labelKey: "CPR_NCM.category.transit",
  },
  {
    id: "landmark",
    icon: "fa-solid fa-monument",
    color: "#f59e0b",
    labelKey: "CPR_NCM.category.landmark",
  },
  {
    id: "note",
    icon: "fa-solid fa-thumbtack",
    color: "#e2e8f0",
    labelKey: "CPR_NCM.category.note",
  },
]);

const CATEGORY_MAP = new Map(PIN_CATEGORIES.map((cat) => [cat.id, cat]));

/**
 * Look up a category definition by id, falling back to `"note"`.
 *
 * @param {string} id
 * @returns {{ id: string, icon: string, color: string, labelKey: string }}
 */
export function getCategory(id) {
  return CATEGORY_MAP.get(id) ?? CATEGORY_MAP.get("note");
}

/**
 * Check whether a category identifier is recognized.
 *
 * @param {string} id
 * @returns {boolean}
 */
export function isValidCategory(id) {
  return CATEGORY_MAP.has(id);
}
