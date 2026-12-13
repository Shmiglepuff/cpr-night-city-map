/**
 * Pin Inspector & Editor Drawer helpers: prepares view-model data for the
 * Handlebars drawer partial, extracts Foundry drag-and-drop UUIDs, and opens
 * linked Foundry documents (Actors, Journals, Scenes, Items).
 */

import { PIN_STATUSES } from "../data/constants.js";
import { getCategory, PIN_CATEGORIES } from "../data/categories.js";
import { DISTRICTS } from "../data/districts.js";
import { localizeDistrict } from "./map-pins-layer.js";

/**
 * Resolve a Foundry document safely by UUID using v14's `foundry.utils.fromUuid`.
 *
 * @param {string} uuid
 * @returns {Promise<object|null>}
 */
export async function resolveLinkedDocument(uuid) {
  if (!uuid || typeof uuid !== "string") return null;
  try {
    const loader = foundry?.utils?.fromUuid ?? globalThis.fromUuid;
    if (typeof loader !== "function") return null;
    return await loader(uuid.trim());
  } catch {
    return null;
  }
}

/**
 * Open a linked Foundry document (renders sheet for Actor/Item/JournalEntry, or views Scene).
 *
 * @param {string} uuid
 * @returns {Promise<boolean>}
 */
export async function openLinkedDocument(uuid) {
  const doc = await resolveLinkedDocument(uuid);
  if (!doc) {
    ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.linkNotFound"));
    return false;
  }
  if (doc.documentName === "Scene") {
    await doc.view();
    return true;
  }
  if (doc.sheet) {
    await doc.sheet.render({ force: true });
    return true;
  }
  return false;
}

/**
 * Extract `{ uuid, name, type }` from a Foundry sidebar drag-and-drop event.
 *
 * @param {DragEvent} event
 * @returns {Promise<{ uuid: string, name: string, type: string }|null>}
 */
export async function extractDroppedDocument(event) {
  const raw = event.dataTransfer?.getData("text/plain");
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed?.uuid) return null;
  const doc = await resolveLinkedDocument(parsed.uuid);
  return {
    uuid: parsed.uuid,
    name: doc?.name || parsed.name || parsed.uuid,
    type: doc?.documentName || parsed.type || "Document",
  };
}

/**
 * Build the Handlebars template context for the right-side Pin Drawer
 * (either `"view"` dossier mode or `"edit"` / `"create"` form mode).
 *
 * @param {object} options
 * @param {"closed"|"view"|"edit"} options.drawerMode
 * @param {object|null} options.pin
 * @param {boolean} options.isNew
 * @param {boolean} options.isGM
 * @param {boolean} options.canEdit
 * @param {boolean} options.canDelete
 * @returns {object}
 */
export function buildDrawerContext({
  drawerMode,
  pin,
  isNew,
  isGM,
  canEdit,
  canDelete,
}) {
  if (drawerMode === "closed" || !pin) {
    return { open: false, mode: "closed" };
  }

  const cat = getCategory(pin.category);
  const statusObj =
    PIN_STATUSES.find((s) => s.id === pin.status) ?? PIN_STATUSES[0];

  const categories = PIN_CATEGORIES.map((c) => ({
    ...c,
    label: game.i18n.localize(c.labelKey),
    selected: c.id === pin.category,
  }));

  const districts = [
    ...DISTRICTS.map((d) => ({
      id: d.id,
      label: game.i18n.localize(d.labelKey),
      selected: d.id === pin.district,
    })),
    {
      id: "bay",
      label: game.i18n.localize("CPR_NCM.district.bay"),
      selected: pin.district === "bay",
    },
  ];

  const statuses = PIN_STATUSES.map((s) => ({
    ...s,
    label: game.i18n.localize(s.labelKey),
    selected: s.id === pin.status,
  }));

  return {
    open: true,
    mode: drawerMode,
    isEdit: drawerMode === "edit",
    isView: drawerMode === "view",
    isNew: Boolean(isNew),
    isGM: Boolean(isGM),
    canEdit: Boolean(canEdit),
    canDelete: Boolean(canDelete),
    pin: {
      ...pin,
      accentColor: pin.color || cat.color,
      hasCustomColor: Boolean(pin.color),
      colorInputValue: pin.color || cat.color,
      categoryIcon: cat.icon,
      categoryLabel: game.i18n.localize(cat.labelKey),
      districtLabel: localizeDistrict(pin.district),
      statusLabel: game.i18n.localize(statusObj.labelKey),
      statusColor: statusObj.color,
    },
    categories,
    districts,
    statuses,
  };
}
