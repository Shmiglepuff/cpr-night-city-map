/**
 * Pin schema normalization, permission checks, search/filtering, JSON import/export,
 * and Foundry World Setting persistence (with GM socket relay for players).
 */

import {
  MAP_HEIGHT,
  MAP_WIDTH,
  MODULE_ID,
  PERMISSION_MODES,
  PIN_STATUSES,
  SETTINGS_KEYS,
} from "../data/constants.js";
import { isValidCategory } from "../data/categories.js";
import { detectDistrict } from "../data/districts.js";
import { buildStarterPins } from "../data/starter-pins.js";

const VALID_STATUS_IDS = new Set(PIN_STATUSES.map((s) => s.id));
const MAX_IMPORT_PINS = 1000;

/**
 * Clamp a numeric coordinate into the virtual map range.
 *
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clampCoord(value, min, max) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return Math.round((min + max) / 2);
  return Math.round(Math.min(max, Math.max(min, numeric)));
}

/**
 * Generate a collision-resistant identifier for a new pin.
 *
 * @returns {string}
 */
export function generatePinId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `pin-${globalThis.crypto.randomUUID().slice(0, 12)}`;
  }
  return `pin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Validate an optional CSS hex color string (`#rrggbb` or `#rgb`).
 *
 * @param {unknown} raw
 * @returns {string}
 */
export function sanitizeHexColor(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : "";
}

/**
 * Normalize and sanitize a raw pin record into a strict canonical shape.
 *
 * @param {object} raw
 * @param {object} [userContext]
 * @param {string} [userContext.userId]
 * @param {string} [userContext.userName]
 * @param {boolean} [userContext.isGM]
 * @returns {object}
 */
export function normalizePin(raw = {}, userContext = {}) {
  const x = clampCoord(raw.x, 0, MAP_WIDTH);
  const y = clampCoord(raw.y, 0, MAP_HEIGHT);
  const now = Date.now();
  const name = String(raw.name ?? "")
    .trim()
    .slice(0, 120);
  const notes = String(raw.notes ?? "").slice(0, 4000);
  const category = isValidCategory(raw.category) ? raw.category : "note";
  const status = VALID_STATUS_IDS.has(raw.status) ? raw.status : "active";
  const district =
    typeof raw.district === "string" && raw.district.trim()
      ? raw.district.trim().slice(0, 40)
      : detectDistrict(x, y);

  // Only GMs may mark pins as GM-only; players always create visible pins.
  const gmOnly = userContext.isGM === false ? false : Boolean(raw.gmOnly);

  return {
    id:
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim().slice(0, 64)
        : generatePinId(),
    name: name || "Unnamed Marker",
    x,
    y,
    category,
    district,
    status,
    notes,
    color: sanitizeHexColor(raw.color),
    gmOnly,
    linkedUuid: String(raw.linkedUuid ?? "")
      .trim()
      .slice(0, 160),
    linkedName: String(raw.linkedName ?? "")
      .trim()
      .slice(0, 120),
    linkedType: String(raw.linkedType ?? "")
      .trim()
      .slice(0, 40),
    authorId:
      typeof raw.authorId === "string" && raw.authorId.trim()
        ? raw.authorId.trim()
        : (userContext.userId ?? "unknown"),
    authorName:
      typeof raw.authorName === "string" && raw.authorName.trim()
        ? raw.authorName.trim().slice(0, 80)
        : (userContext.userName ?? "Unknown"),
    createdAt: Number.isFinite(Number(raw.createdAt))
      ? Number(raw.createdAt)
      : now,
    updatedAt: now,
  };
}

/**
 * Check whether the user can create new pins under the configured permission mode.
 *
 * @param {{ isGM?: boolean, id?: string }} user
 * @param {string} permissionMode
 * @returns {boolean}
 */
export function canCreatePin(user, permissionMode) {
  if (!user) return false;
  if (user.isGM) return true;
  return (
    permissionMode === PERMISSION_MODES.PLAYER_OWN ||
    permissionMode === PERMISSION_MODES.COLLABORATIVE
  );
}

/**
 * Check whether the user can edit, move, or delete an existing pin.
 *
 * @param {{ isGM?: boolean, id?: string }} user
 * @param {object} pin
 * @param {string} permissionMode
 * @returns {boolean}
 */
export function canModifyPin(user, pin, permissionMode) {
  if (!user || !pin) return false;
  if (user.isGM) return true;
  if (pin.gmOnly) return false;
  if (permissionMode === PERMISSION_MODES.COLLABORATIVE) return true;
  if (permissionMode === PERMISSION_MODES.PLAYER_OWN) {
    return Boolean(user.id && pin.authorId === user.id);
  }
  return false;
}

/**
 * Filter pins for visibility, search text, category toggles, district, status, and GM filter.
 *
 * @param {Array<object>} pins
 * @param {object} filters
 * @param {boolean} isGM
 * @returns {Array<object>}
 */
export function filterPins(pins, filters = {}, isGM = false) {
  const query = String(filters.query ?? "")
    .trim()
    .toLowerCase();
  const activeCategories = filters.categories;
  const district = filters.district || "all";
  const status = filters.status || "all";
  const gmFilter = filters.gmFilter || "all";

  return pins.filter((pin) => {
    if (pin.gmOnly && !isGM) return false;
    if (isGM && gmFilter === "gm-only" && !pin.gmOnly) return false;
    if (isGM && gmFilter === "public" && pin.gmOnly) return false;

    if (
      activeCategories instanceof Set &&
      activeCategories.size > 0 &&
      !activeCategories.has(pin.category)
    ) {
      return false;
    }

    if (district !== "all" && pin.district !== district) return false;
    if (status !== "all" && pin.status !== status) return false;

    if (query) {
      const haystack =
        `${pin.name} ${pin.notes} ${pin.district} ${pin.category} ${pin.linkedName} ${pin.authorName}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Upsert a pin into a list immutably.
 *
 * @param {Array<object>} pins
 * @param {object} normalizedPin
 * @returns {Array<object>}
 */
export function upsertPinInList(pins, normalizedPin) {
  const next = [...pins];
  const idx = next.findIndex((p) => p.id === normalizedPin.id);
  if (idx >= 0) {
    next[idx] = {
      ...next[idx],
      ...normalizedPin,
      createdAt: next[idx].createdAt ?? normalizedPin.createdAt,
      authorId: next[idx].authorId || normalizedPin.authorId,
      authorName: next[idx].authorName || normalizedPin.authorName,
    };
  } else {
    next.push(normalizedPin);
  }
  return next;
}

/**
 * Remove a pin from a list immutably.
 *
 * @param {Array<object>} pins
 * @param {string} pinId
 * @returns {Array<object>}
 */
export function removePinFromList(pins, pinId) {
  return pins.filter((p) => p.id !== pinId);
}

/**
 * Serialize pins into a portable JSON backup string.
 *
 * @param {Array<object>} pins
 * @returns {string}
 */
export function exportPinsToJson(pins) {
  return JSON.stringify(
    {
      module: MODULE_ID,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      pins,
    },
    null,
    2,
  );
}

/**
 * Parse and sanitize an imported JSON pin payload (accepts either `{ pins: [...] }`
 * or a raw JSON array of pins).
 *
 * @param {string} jsonText
 * @param {object} [userContext]
 * @returns {Array<object>}
 */
export function parseImportedPins(jsonText, userContext = {}) {
  const parsed = JSON.parse(jsonText);
  const list = Array.isArray(parsed) ? parsed : parsed?.pins;
  if (!Array.isArray(list)) {
    throw new Error("Invalid pin export format: expected an array of pins.");
  }
  if (list.length > MAX_IMPORT_PINS) {
    throw new Error(`Import exceeds maximum limit of ${MAX_IMPORT_PINS} pins.`);
  }
  const seenIds = new Set();
  return list.map((entry) => {
    const normalized = normalizePin(entry, userContext);
    if (seenIds.has(normalized.id)) {
      normalized.id = generatePinId();
    }
    seenIds.add(normalized.id);
    return normalized;
  });
}

/**
 * Read current pins from Foundry World Settings.
 *
 * @returns {Array<object>}
 */
export function getStoredPins() {
  const raw = game.settings.get(MODULE_ID, SETTINGS_KEYS.PINS);
  return Array.isArray(raw) ? raw : [];
}

/**
 * Read the world's configured player permission mode.
 *
 * @returns {string}
 */
export function getPermissionMode() {
  return (
    game.settings.get(MODULE_ID, SETTINGS_KEYS.PLAYER_PERMISSION) ||
    PERMISSION_MODES.PLAYER_OWN
  );
}

/**
 * Persist a full pin array directly (GM-only world setting write).
 *
 * @param {Array<object>} pins
 * @returns {Promise<Array<object>>}
 */
export async function saveAllPinsAsGM(pins) {
  await game.settings.set(MODULE_ID, SETTINGS_KEYS.PINS, pins);
  return pins;
}

/**
 * Seed the canonical starter Night City landmarks on the very first GM launch.
 *
 * @returns {Promise<void>}
 */
export async function ensureStarterPinsSeeded() {
  if (game.users.activeGM !== game.user) return;
  const alreadySeeded = game.settings.get(MODULE_ID, SETTINGS_KEYS.PINS_SEEDED);
  if (alreadySeeded) return;

  const existing = getStoredPins();
  if (existing.length === 0) {
    await saveAllPinsAsGM(buildStarterPins());
  }
  await game.settings.set(MODULE_ID, SETTINGS_KEYS.PINS_SEEDED, true);
}

/**
 * Restore canonical starter landmarks (either merging missing ones or replacing all).
 *
 * @param {{ replace?: boolean }} [options]
 * @returns {Promise<Array<object>>}
 */
export async function restoreStarterPins({ replace = false } = {}) {
  const starters = buildStarterPins();
  if (replace) {
    return saveAllPinsAsGM(starters);
  }
  const existing = getStoredPins();
  const existingIds = new Set(existing.map((p) => p.id));
  const merged = [...existing];
  for (const starter of starters) {
    if (!existingIds.has(starter.id)) merged.push(starter);
  }
  return saveAllPinsAsGM(merged);
}
