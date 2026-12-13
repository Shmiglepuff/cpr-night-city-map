/**
 * Lightweight native pin creation on the Night City WebGL canvas:
 * Click "+ Pin" -> click anywhere on the canvas -> Foundry native DialogV2
 * prompt (Name, Category, Notes, GM-only) -> creates native JournalEntryPage + Note.
 */

import { MODULE_ID, SETTINGS_KEYS, SOCKET_CHANNEL } from "../data/constants.js";
import { PIN_CATEGORIES } from "../data/categories.js";
import {
  buildLocationPageData,
  buildNoteData,
  ensureNightCityMap,
  ensureNotesDisplayEnabled,
  findNightCityJournal,
  findNightCityScene,
  isViewingNightCity,
  openNightCityScene,
} from "./night-city-scene.js";

let placementAbort = null;

/**
 * Check whether the current user is permitted to drop new custom map pins.
 *
 * @returns {boolean}
 */
export function canUserAddPins() {
  if (game.user?.isGM) return true;
  return Boolean(game.settings.get(MODULE_ID, SETTINGS_KEYS.ALLOW_PLAYER_PINS));
}

/**
 * Check whether interactive crosshair pin placement mode is currently armed.
 *
 * @returns {boolean}
 */
export function isPlacingPin() {
  return placementAbort !== null;
}

/**
 * Cancel active crosshair placement mode cleanly.
 */
export function cancelPinPlacement() {
  placementAbort?.abort();
  placementAbort = null;
  document.body.classList.remove("cpr-ncm-placing");
  Hooks.callAll("cprNcmSyncTopBar");
}

/**
 * Arm one-shot crosshair placement mode directly on Foundry's WebGL canvas.
 */
export async function startPinPlacement() {
  if (!canUserAddPins()) {
    ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noPermission"));
    return;
  }

  if (placementAbort) {
    cancelPinPlacement();
    return;
  }

  if (!isViewingNightCity()) {
    const opened = await openNightCityScene();
    if (!opened) return;
  }

  await ensureNotesDisplayEnabled();

  const board = document.getElementById("board");
  if (!board) return;

  placementAbort = new AbortController();
  const { signal } = placementAbort;
  document.body.classList.add("cpr-ncm-placing");
  Hooks.callAll("cprNcmSyncTopBar");
  ui.notifications?.info(game.i18n.localize("CPR_NCM.toast.clickToPlace"));

  board.addEventListener(
    "pointerdown",
    async (event) => {
      if (event.button === 2) {
        event.preventDefault();
        cancelPinPlacement();
        return;
      }
      if (event.button !== 0) return;

      event.preventDefault();
      event.stopPropagation();

      const coords =
        typeof canvas?.canvasCoordinatesFromClient === "function"
          ? canvas.canvasCoordinatesFromClient({
              x: event.clientX,
              y: event.clientY,
            })
          : {
              x: canvas?.mousePosition?.x ?? 1344,
              y: canvas?.mousePosition?.y ?? 756,
            };

      cancelPinPlacement();
      await promptAndCreatePin(Math.round(coords.x), Math.round(coords.y));
    },
    { capture: true, signal },
  );

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        cancelPinPlacement();
      }
    },
    { signal },
  );
}

/**
 * Open Foundry's native DialogV2 to name & categorize the new pin, then create
 * the native JournalEntryPage + Map Note on the Night City Scene.
 *
 * @param {number} x
 * @param {number} y
 */
export async function promptAndCreatePin(x, y) {
  const isGM = Boolean(game.user?.isGM);
  const categoryOptions = PIN_CATEGORIES.map((cat) => {
    const label = foundry.utils.escapeHTML(game.i18n.localize(cat.labelKey));
    return `<option value="${cat.id}">${label}</option>`;
  }).join("");

  const gmCheckbox = isGM
    ? `
      <div class="form-group">
        <label for="ncm-dlg-gm">${foundry.utils.escapeHTML(game.i18n.localize("CPR_NCM.dialog.gmOnly"))}</label>
        <div class="form-fields">
          <input id="ncm-dlg-gm" type="checkbox" name="gmOnly" />
        </div>
      </div>
    `
    : "";

  const content = `
    <div class="cpr-ncm-dialog-form">
      <div class="form-group">
        <label for="ncm-dlg-name">${foundry.utils.escapeHTML(game.i18n.localize("CPR_NCM.dialog.name"))}</label>
        <div class="form-fields">
          <input id="ncm-dlg-name" type="text" name="name" placeholder="${foundry.utils.escapeHTML(game.i18n.localize("CPR_NCM.dialog.namePlaceholder"))}" required autofocus />
        </div>
      </div>
      <div class="form-group">
        <label for="ncm-dlg-cat">${foundry.utils.escapeHTML(game.i18n.localize("CPR_NCM.dialog.category"))}</label>
        <div class="form-fields">
          <select id="ncm-dlg-cat" name="category">${categoryOptions}</select>
        </div>
      </div>
      <div class="form-group stacked">
        <label for="ncm-dlg-notes">${foundry.utils.escapeHTML(game.i18n.localize("CPR_NCM.dialog.notes"))}</label>
        <textarea id="ncm-dlg-notes" name="notes" rows="3" placeholder="${foundry.utils.escapeHTML(game.i18n.localize("CPR_NCM.dialog.notesPlaceholder"))}"></textarea>
      </div>
      ${gmCheckbox}
    </div>
  `;

  const result = await foundry.applications.api.DialogV2.prompt({
    window: {
      title: game.i18n.localize("CPR_NCM.dialog.title"),
      icon: "fa-solid fa-location-dot",
    },
    content,
    ok: {
      label: game.i18n.localize("CPR_NCM.dialog.create"),
      icon: "fa-solid fa-plus",
      callback: (_event, button) => {
        const form = button.form;
        const name = String(form.elements.name?.value ?? "").trim();
        if (!name) return null;
        return {
          name,
          category: String(form.elements.category?.value ?? "note"),
          notes: String(form.elements.notes?.value ?? "").trim(),
          gmOnly: Boolean(form.elements.gmOnly?.checked),
        };
      },
    },
    rejectClose: false,
  });

  if (!result) return;

  await createNativePin({
    ...result,
    x,
    y,
    authorId: game.user.id,
  });
}

/**
 * Create a native Foundry `JournalEntryPage` + `Note` on the Night City Scene
 * (directly as GM, or via socket relay to the active GM when initiated by a player).
 *
 * @param {object} payload
 * @returns {Promise<object|null>}
 */
export async function createNativePin(payload) {
  if (game.user?.isGM) {
    return createNativePinAsGM(payload);
  }

  if (!canUserAddPins()) {
    ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noPermission"));
    return null;
  }

  if (!game.users?.activeGM) {
    ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noActiveGm"));
    return null;
  }

  game.socket.emit(SOCKET_CHANNEL, {
    type: "createPin",
    senderId: game.user.id,
    pin: {
      name: payload.name,
      category: payload.category,
      notes: payload.notes,
      x: payload.x,
      y: payload.y,
    },
  });

  ui.notifications?.info(
    game.i18n.format("CPR_NCM.toast.pinCreated", { name: payload.name }),
  );
  return null;
}

/**
 * Execute native JournalEntryPage + Note creation on the GM client.
 *
 * @param {object} payload
 * @returns {Promise<NoteDocument|null>}
 */
export async function createNativePinAsGM(payload) {
  let scene = findNightCityScene();
  let journal = findNightCityJournal();
  if (!scene || !journal) {
    ({ scene, journal } = await ensureNightCityMap({ seedMissingPins: false }));
  }
  if (!scene || !journal) return null;

  const pageData = buildLocationPageData({
    name: payload.name,
    notes: payload.notes,
    category: payload.category,
    gmOnly: Boolean(payload.gmOnly),
    authorId: payload.authorId ?? game.user.id,
  });

  const [createdPage] = await journal.createEmbeddedDocuments(
    "JournalEntryPage",
    [pageData],
  );
  if (!createdPage) return null;

  const noteData = buildNoteData({
    entryId: journal.id,
    pageId: createdPage.id,
    x: payload.x,
    y: payload.y,
    name: createdPage.name,
    category: payload.category,
    authorId: payload.authorId ?? game.user.id,
  });

  const [createdNote] = await scene.createEmbeddedDocuments("Note", [noteData]);
  ui.notifications?.info(
    game.i18n.format("CPR_NCM.toast.pinCreated", { name: createdPage.name }),
  );
  return createdNote ?? null;
}
