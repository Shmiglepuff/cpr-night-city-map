/**
 * Full-screen frameless WebGL2 3D Night City overlay.
 * 98% pure interactive 3D cityscape with ultra-minimal translucent corner HUD
 * controls, guaranteed CSS loading, capture-phase Escape close, and fail-safe cleanup.
 */

import {
  DEFAULT_MAP_IMAGE,
  MODULE_ID,
  SETTINGS_KEYS,
} from "../data/constants.js";
import { getCategory } from "../data/categories.js";
import { NightCity3DEngine } from "../engine/night-city-3d-engine.js";
import {
  canUserCreatePin,
  canUserModifyPin,
  getVisiblePins,
  resolveLang,
} from "../state/pin-store.js";
import {
  broadcastPing,
  deletePin,
  onMapPing,
  savePin,
} from "../state/socket-sync.js";
import {
  confirmDeletePin,
  openLinkedDocument,
  showPinDialog,
} from "./pin-dialogs.js";

/**
 * Ensure the module stylesheet is present in `<head>` even if Foundry cached an
 * older `module.json` manifest across a hot reload without a server restart.
 */
function ensureStylesheetLoaded() {
  const id = "cpr-ncm-runtime-css";
  if (document.getElementById(id)) return;
  const href = `modules/${MODULE_ID}/styles/night-city-map.css`;
  const alreadyLinked = [...document.styleSheets].some((sheet) =>
    sheet.href?.includes("night-city-map.css"),
  );
  if (alreadyLinked) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

/**
 * Check whether an open Foundry DialogV2 modal is currently rendered above the map.
 */
function hasOpenDialog() {
  if (document.querySelector("dialog[open]")) return true;
  const instances = globalThis.foundry?.applications?.instances;
  if (!instances) return false;
  for (const app of instances.values()) {
    if (app?.rendered && app.element?.classList?.contains("dialog")) {
      return true;
    }
  }
  return false;
}

/**
 * Singleton full-screen 3D Night City overlay controller.
 */
class NightCity3DOverlay {
  constructor() {
    this.isOpen = false;
    this.rootEl = null;
    this.engine = null;
    this.selectedPinId = null;
    this.movingPinId = null;
    this.isTopView = false;
    this._pingUnsub = null;
    this._keyHandler = null;
  }

  /**
   * Open the 3D Night City Map overlay (or focus a specific pin).
   *
   * @param {{ focusPinId?: string }} [options]
   */
  open(options = {}) {
    if (this.isOpen && this.rootEl?.isConnected) {
      if (options.focusPinId) this.focusPin(options.focusPinId);
      return;
    }

    // Clean any stale DOM from a prior abnormal termination
    this.close();
    ensureStylesheetLoaded();

    this.isOpen = true;
    this.selectedPinId = null;
    this.movingPinId = null;
    this.isTopView = false;

    // Register Escape in capture phase BEFORE mounting WebGL so nothing can trap the user
    this._keyHandler = (event) => {
      if (event.key !== "Escape") return;
      if (hasOpenDialog()) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      if (this.movingPinId || this.engine?.placeMode) {
        this.#clearPlacementModes();
        return;
      }
      if (this.selectedPinId) {
        this.selectedPinId = null;
        this.#renderSelectedCard();
        this.refreshPins();
        return;
      }
      this.close();
    };
    window.addEventListener("keydown", this._keyHandler, { capture: true });

    try {
      this.#mountDom();
      this.#mountEngine();
      this.refreshPins();
    } catch (error) {
      console.error("[cpr-night-city-map] Failed to initialize 3D map:", error);
      ui.notifications?.error(
        `Night City 3D Map error: ${error?.message ?? error}`,
      );
      this.close();
      return;
    }

    this._pingUnsub = onMapPing((ping) => {
      this.engine?.spawnPing(ping);
      if (ping.focus) {
        this.engine?.flyToPixel(ping.x, ping.y, 44);
      }
    });

    if (options.focusPinId) {
      this.focusPin(options.focusPinId);
    }

    Hooks.callAll("cprNcmSyncTopBar");
  }

  /**
   * Close and cleanly dispose all WebGL & DOM resources without ever throwing.
   */
  close() {
    this.isOpen = false;
    this.selectedPinId = null;
    this.movingPinId = null;

    if (this._keyHandler) {
      window.removeEventListener("keydown", this._keyHandler, { capture: true });
      this._keyHandler = null;
    }

    try {
      this._pingUnsub?.();
    } catch {
      // ignore
    }
    this._pingUnsub = null;

    try {
      this.engine?.dispose();
    } catch (error) {
      console.warn("[cpr-night-city-map] WebGL dispose warning:", error);
    }
    this.engine = null;

    this.rootEl?.remove();
    this.rootEl = null;

    // Belt-and-suspenders: remove any orphaned overlay element
    for (const orphan of document.querySelectorAll(".ncm3d-overlay")) {
      orphan.remove();
    }

    try {
      Hooks.callAll("cprNcmSyncTopBar");
    } catch {
      // ignore outside Foundry
    }
  }

  toggle() {
    if (this.isOpen && this.rootEl?.isConnected) {
      this.close();
    } else {
      this.open();
    }
  }

  /**
   * Fly camera smoothly down into 3D close-up on a specific pin.
   *
   * @param {string} pinId
   */
  focusPin(pinId) {
    const pin = getVisiblePins().find((p) => p.id === pinId);
    if (!pin) return;
    this.selectedPinId = pin.id;
    this.engine?.flyToPixel(pin.x, pin.y, 34);
    this.refreshPins();
    this.#renderSelectedCard();
  }

  /**
   * Sync 3D beacons & active card whenever Foundry World Settings update.
   */
  refreshPins() {
    if (!this.isOpen || !this.engine) return;
    const pins = getVisiblePins();
    if (
      this.selectedPinId &&
      !pins.some((p) => p.id === this.selectedPinId)
    ) {
      this.selectedPinId = null;
    }
    this.engine.setPins(pins, this.selectedPinId);
    this.#renderSelectedCard();
  }

  #mountDom() {
    const esc = (k) => foundry.utils.escapeHTML(game.i18n.localize(k));
    const allowPlayers = Boolean(
      game.settings.get(MODULE_ID, SETTINGS_KEYS.ALLOW_PLAYER_PINS),
    );
    const canCreate = canUserCreatePin(game.user, allowPlayers);

    const root = document.createElement("div");
    root.className = "ncm3d-overlay";
    // Critical inline fallback layout guarantees overlay & close button work even before stylesheet loads
    root.style.position = "fixed";
    root.style.inset = "0";
    root.style.zIndex = "95";
    root.style.background = "#04070e";
    root.style.overflow = "hidden";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", game.i18n.localize("CPR_NCM.controls.openMap"));

    root.innerHTML = `
      <div class="ncm3d-viewport" data-ncm3d-viewport style="position:absolute;inset:0;"></div>

      <div class="ncm3d-hud-top-left" style="position:absolute;top:14px;left:16px;z-index:10;pointer-events:none;">
        <span class="ncm3d-logo">NIGHT CITY <span class="ncm3d-logo-tag">3D</span></span>
      </div>

      <div class="ncm3d-hud-top-right" role="toolbar" aria-label="${esc("CPR_NCM.controls.openMap")}" style="position:absolute;top:14px;right:16px;z-index:10;display:flex;gap:6px;align-items:center;">
        ${
          canCreate
            ? `<button type="button" class="ncm3d-pill ncm3d-pill-accent" data-ncm-act="place">
                 <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                 <span>${esc("CPR_NCM.controls.addPin")}</span>
               </button>`
            : ""
        }
        <button type="button" class="ncm3d-pill" data-ncm-act="toggleAngle" title="${esc("CPR_NCM.controls.angleHint")}">
          <i class="fa-solid fa-cube" aria-hidden="true"></i>
          <span data-ncm-angle-label>3D</span>
        </button>
        <button type="button" class="ncm3d-pill ncm3d-pill-icon" data-ncm-act="zoomIn" aria-label="${esc("CPR_NCM.controls.zoomIn")}" title="${esc("CPR_NCM.controls.zoomIn")}">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
        </button>
        <button type="button" class="ncm3d-pill ncm3d-pill-icon" data-ncm-act="zoomOut" aria-label="${esc("CPR_NCM.controls.zoomOut")}" title="${esc("CPR_NCM.controls.zoomOut")}">
          <i class="fa-solid fa-minus" aria-hidden="true"></i>
        </button>
        <button type="button" class="ncm3d-pill ncm3d-pill-icon" data-ncm-act="reset" aria-label="${esc("CPR_NCM.controls.reset")}" title="${esc("CPR_NCM.controls.reset")}">
          <i class="fa-solid fa-compass" aria-hidden="true"></i>
        </button>
        <button type="button" class="ncm3d-pill ncm3d-pill-close" data-ncm-act="close" title="${esc("CPR_NCM.controls.closeHint")}">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          <span>${esc("CPR_NCM.controls.close")}</span>
        </button>
      </div>

      <div class="ncm3d-mode-banner" data-ncm-banner hidden></div>
      <div class="ncm3d-pin-card" data-ncm-card hidden></div>

      <div class="ncm3d-hud-hint">${esc("CPR_NCM.controls.hint")}</div>
    `;

    // Prevent canvas pointer capture from interfering with any HUD button click
    root.addEventListener("pointerdown", (event) => {
      if (event.target.closest("[data-ncm-act]")) {
        event.stopPropagation();
      }
    });

    root.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-ncm-act]");
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      this.#handleAction(btn.dataset.ncmAct);
    });

    document.body.appendChild(root);
    this.rootEl = root;
  }

  #mountEngine() {
    const container = this.rootEl.querySelector("[data-ncm3d-viewport]");
    const customImg = String(
      game.settings.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE) || "",
    ).trim();

    this.engine = new NightCity3DEngine({
      container,
      mapImageUrl: customImg || DEFAULT_MAP_IMAGE,
      lang: resolveLang(),
      onSelectPin: (pinId) => {
        this.focusPin(pinId);
      },
      onGroundClick: async (coords, event) => {
        if (event.altKey) {
          broadcastPing({
            x: coords.x,
            y: coords.y,
            label: coords.district,
            color: "#00f0ff",
          });
          return;
        }

        if (this.movingPinId) {
          const pin = getVisiblePins().find((p) => p.id === this.movingPinId);
          this.#clearPlacementModes();
          if (!pin) return;
          const res = await savePin({
            ...pin,
            x: coords.x,
            y: coords.y,
            district: coords.district,
          });
          if (!res.ok) this.#warnError(res.reason);
          else this.refreshPins();
          return;
        }

        if (this.engine?.placeMode || event.shiftKey) {
          this.#clearPlacementModes();
          const created = await showPinDialog(
            { x: coords.x, y: coords.y, district: coords.district },
            false,
          );
          if (!created) return;
          const res = await savePin(created);
          if (!res.ok) {
            this.#warnError(res.reason);
            return;
          }
          this.selectedPinId = res.pin.id;
          this.refreshPins();
          this.engine?.flyToPixel(res.pin.x, res.pin.y, 34);
          return;
        }

        if (this.selectedPinId) {
          this.selectedPinId = null;
          this.#renderSelectedCard();
          this.refreshPins();
        }
      },
    });
  }

  async #handleAction(action) {
    if (action === "close") {
      this.close();
      return;
    }
    if (action === "reset") {
      this.isTopView = false;
      this.engine?.cameraRig.reset();
      const lbl = this.rootEl?.querySelector("[data-ncm-angle-label]");
      if (lbl) lbl.textContent = "3D";
      return;
    }
    if (action === "zoomIn") {
      this.engine?.cameraRig.zoomBy(0.75);
      return;
    }
    if (action === "zoomOut") {
      this.engine?.cameraRig.zoomBy(1.32);
      return;
    }
    if (action === "toggleAngle") {
      this.isTopView = !this.isTopView;
      this.engine?.cameraRig.setViewPreset(this.isTopView ? "top" : "3d");
      const lbl = this.rootEl?.querySelector("[data-ncm-angle-label]");
      if (lbl) lbl.textContent = this.isTopView ? "2D" : "3D";
      return;
    }
    if (action === "place") {
      const next = !this.engine?.placeMode;
      this.#clearPlacementModes();
      if (next) {
        this.engine?.setPlaceMode(true);
        this.#setBanner(game.i18n.localize("CPR_NCM.toast.clickToPlace"));
        this.rootEl
          ?.querySelector('[data-ncm-act="place"]')
          ?.classList.add("is-active");
      }
      return;
    }

    const pin = getVisiblePins().find((p) => p.id === this.selectedPinId);
    if (!pin) return;

    if (action === "cardClose") {
      this.selectedPinId = null;
      this.refreshPins();
      return;
    }
    if (action === "ping") {
      const cat = getCategory(pin.category);
      broadcastPing({
        x: pin.x,
        y: pin.y,
        label: pin.name,
        color: cat.color,
        focus: true,
      });
      return;
    }
    if (action === "openDoc" && pin.linkedUuid) {
      await openLinkedDocument(pin.linkedUuid);
      return;
    }
    if (action === "move") {
      this.#clearPlacementModes();
      this.movingPinId = pin.id;
      this.engine?.setPlaceMode(true);
      this.#setBanner(
        game.i18n.format("CPR_NCM.toast.clickToMove", { name: pin.name }),
      );
      return;
    }
    if (action === "edit") {
      const updated = await showPinDialog(pin, true);
      if (!updated) return;
      const res = await savePin(updated);
      if (!res.ok) this.#warnError(res.reason);
      else this.refreshPins();
      return;
    }
    if (action === "delete") {
      const ok = await confirmDeletePin(pin.name);
      if (!ok) return;
      const res = await deletePin(pin.id);
      if (!res.ok) {
        this.#warnError(res.reason);
        return;
      }
      this.selectedPinId = null;
      this.refreshPins();
    }
  }

  #clearPlacementModes() {
    this.movingPinId = null;
    this.engine?.setPlaceMode(false);
    this.#setBanner("");
    this.rootEl
      ?.querySelector('[data-ncm-act="place"]')
      ?.classList.remove("is-active");
  }

  #setBanner(text) {
    const el = this.rootEl?.querySelector("[data-ncm-banner]");
    if (!el) return;
    if (!text) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.hidden = false;
      el.textContent = text;
    }
  }

  #renderSelectedCard() {
    const card = this.rootEl?.querySelector("[data-ncm-card]");
    if (!card) return;
    const pin = getVisiblePins().find((p) => p.id === this.selectedPinId);
    if (!pin) {
      card.hidden = true;
      card.innerHTML = "";
      return;
    }

    const esc = (v) => foundry.utils.escapeHTML(String(v ?? ""));
    const cat = getCategory(pin.category);
    const allowPlayers = Boolean(
      game.settings.get(MODULE_ID, SETTINGS_KEYS.ALLOW_PLAYER_PINS),
    );
    const canModify = canUserModifyPin(game.user, pin, allowPlayers);

    card.style.setProperty("--ncm-accent", cat.color);
    card.innerHTML = `
      <div class="ncm3d-card-head">
        <div>
          <strong class="ncm3d-card-title">${esc(pin.name)}</strong>
          <span class="ncm3d-card-meta">${esc(game.i18n.localize(cat.labelKey))} · ${esc(pin.district)}</span>
        </div>
        <button type="button" class="ncm3d-card-x" data-ncm-act="cardClose" aria-label="${esc(game.i18n.localize("CPR_NCM.controls.close"))}">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      ${pin.notes ? `<p class="ncm3d-card-notes">${esc(pin.notes)}</p>` : ""}
      <div class="ncm3d-card-actions">
        <button type="button" class="ncm3d-mini" data-ncm-act="ping">
          <i class="fa-solid fa-satellite-dish" aria-hidden="true"></i>
          <span>${esc(game.i18n.localize("CPR_NCM.action.ping"))}</span>
        </button>
        ${
          pin.linkedUuid
            ? `<button type="button" class="ncm3d-mini ncm3d-mini-cyan" data-ncm-act="openDoc">
                 <i class="fa-solid fa-up-right-from-square" aria-hidden="true"></i>
                 <span>${esc(pin.linkedName || game.i18n.localize("CPR_NCM.action.openDoc"))}</span>
               </button>`
            : ""
        }
        ${
          canModify
            ? `<button type="button" class="ncm3d-mini" data-ncm-act="move">
                 <i class="fa-solid fa-arrows-up-down-left-right" aria-hidden="true"></i>
                 <span>${esc(game.i18n.localize("CPR_NCM.action.move"))}</span>
               </button>
               <button type="button" class="ncm3d-mini" data-ncm-act="edit">
                 <i class="fa-solid fa-pen" aria-hidden="true"></i>
                 <span>${esc(game.i18n.localize("CPR_NCM.action.edit"))}</span>
               </button>
               <button type="button" class="ncm3d-mini ncm3d-mini-danger" data-ncm-act="delete" aria-label="${esc(game.i18n.localize("CPR_NCM.action.delete"))}">
                 <i class="fa-solid fa-trash" aria-hidden="true"></i>
               </button>`
            : ""
        }
      </div>
    `;
    card.hidden = false;
  }

  #warnError(reason) {
    ui.notifications?.warn(
      game.i18n.localize(
        reason === "no-gm"
          ? "CPR_NCM.toast.noActiveGm"
          : "CPR_NCM.toast.noPermission",
      ),
    );
  }
}

const nightCityOverlay = new NightCity3DOverlay();
export default nightCityOverlay;
