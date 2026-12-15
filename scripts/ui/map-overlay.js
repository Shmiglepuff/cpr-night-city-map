/**
 * Full-screen frameless WebGL2 3D Night City overlay.
 * 98% pure interactive 3D cityscape with ultra-minimal translucent corner HUD
 * controls, guaranteed CSS loading, capture-phase Escape close, and fail-safe cleanup.
 */

import {
  DEFAULT_MAP_IMAGE,
  MAP_ASSET_VERSION,
  MODULE_ID,
  SETTINGS_KEYS,
  TACTICAL_MAP_IMAGE,
} from "../data/constants.js";
import { getCategory, PIN_CATEGORIES } from "../data/categories.js";
import { NightCity3DEngine } from "../engine/night-city-3d-engine.js";
import {
  getCp2077CategoryStyle,
  getPinLodTier,
  resolveCp2077IconColor,
} from "../engine/pins-3d.js";
import {
  canUserCreatePin,
  canUserModifyPin,
  getStoredPins,
  getVisiblePins,
  mergeMissingStarterPins,
  resolveLang,
  saveAllPinsAsGM,
} from "../state/pin-store.js";
import {
  DEFAULT_DISTRICT_PALETTE,
  DISTRICT_PALETTE_ORDER,
  DISTRICT_PALETTE_PRESETS,
  getStoredDistrictPalette,
  normalizeDistrictPalette,
  saveDistrictPalette,
} from "../state/district-palettes.js";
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
  const href = `modules/${MODULE_ID}/styles/night-city-map.css?v=${MAP_ASSET_VERSION}`;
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
 * Render a miniature 1:1 SVG matching the exact 3D map icon silhouette for a category.
 *
 * @param {string} categoryId
 * @returns {string}
 */
function renderCategoryGlyphSvg(categoryId) {
  const paths = {
    ripperdoc:
      '<path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
    fixer:
      '<polygon points="12,2.5 14.8,9.2 21.5,12 14.8,14.8 12,21.5 9.2,14.8 2.5,12 9.2,9.2" fill="currentColor"/>',
    gig: '<polygon points="10.2,4.5 13.8,4.5 13.1,14 10.9,14" fill="currentColor"/><circle cx="12" cy="18.2" r="2" fill="currentColor"/>',
    club: '<path d="M4.5 5.5h15L12 13zM12 13v6.5M8 19.5h8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 8.5l4-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    corp: '<path d="M8 20.5V8.5L12 4l4 4.5v12zM4.5 20.5v-8L8 10.5M19.5 20.5v-8L16 10.5M12 5v15.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
    gang: '<path d="M6.5 13.5a5.8 5.8 0 1 1 11 0l-1.5 2.5v3.5h-8V16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="9.8" cy="11.2" r="1.4" fill="currentColor"/><circle cx="14.2" cy="11.2" r="1.4" fill="currentColor"/>',
    safehouse:
      '<path d="M4 11.5L12 4.5l8 7M6.5 10v9.5h11V10" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/><rect x="10.2" y="13.5" width="3.6" height="6" fill="currentColor"/>',
    vendor:
      '<polygon points="12,3.5 19.5,7.8 19.5,16.2 12,20.5 4.5,16.2 4.5,7.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4.5 7.8L12 12l7.5-4.2M12 12v8.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    transit:
      '<path d="M6 11.5l6-6 6 6M6 16.5l6-6 6 6M7 20h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    landmark:
      '<polygon points="12,3 15,9 21,12 15,15 12,21 9,15 3,12 9,9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
    note: '<circle cx="12" cy="12" r="5.5" fill="none" stroke="currentColor" stroke-width="2.1"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
  };
  return `<svg class="ncm3d-glyph-svg" viewBox="0 0 24 24" aria-hidden="true">${paths[categoryId] ?? paths.note}</svg>`;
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
    this.mapStyle = "diorama";
    this.sidebarOpen = true;
    this.paletteOpen = false;
    this.districtPalette = { ...DEFAULT_DISTRICT_PALETTE };
    this.searchQuery = "";
    this.enabledCategories = new Set(PIN_CATEGORIES.map((c) => c.id));
    this.onlyKeyPins = false;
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
      if (this.paletteOpen) {
        this.paletteOpen = false;
        this.#renderPalettePopover();
        return;
      }
      if (
        document.activeElement?.matches?.("[data-ncm-search-input]") &&
        this.searchQuery
      ) {
        this.searchQuery = "";
        document.activeElement.value = "";
        this.refreshPins();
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
      this.districtPalette = getStoredDistrictPalette();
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
   * Return visible pins matching the active category checkboxes, key-only toggle & search query.
   */
  #getFilteredPins() {
    const query = this.searchQuery.trim().toLowerCase();
    return getVisiblePins().filter((pin) => {
      if (!this.enabledCategories.has(pin.category)) {
        return false;
      }
      if (this.onlyKeyPins && getPinLodTier(pin) !== 1) {
        return false;
      }
      if (!query) return true;
      const hay = `${pin.name} ${pin.district} ${pin.notes}`.toLowerCase();
      return hay.includes(query);
    });
  }

  /**
   * Live-sync district colors when Foundry world settings update (e.g. GM changes palette).
   */
  refreshDistrictPalette() {
    this.districtPalette = getStoredDistrictPalette();
    this.engine?.setDistrictPalette?.(this.districtPalette);
    if (this.paletteOpen) this.#renderPalettePopover();
  }

  /**
   * Sync 3D beacons, active card & left filter sidebar whenever filters or settings change.
   */
  refreshPins() {
    if (!this.isOpen || !this.engine) return;
    const filtered = this.#getFilteredPins();
    const allVisible = getVisiblePins();
    if (
      this.selectedPinId &&
      !allVisible.some((p) => p.id === this.selectedPinId)
    ) {
      this.selectedPinId = null;
    }
    const allCategoriesEnabled =
      this.enabledCategories.size === PIN_CATEGORIES.length;
    const hasActiveFilter =
      !allCategoriesEnabled ||
      this.onlyKeyPins ||
      Boolean(this.searchQuery.trim());
    this.engine.setPins(filtered, this.selectedPinId, hasActiveFilter);
    this.#renderSelectedCard();
    this.#renderSidebar();
    const badge = this.rootEl?.querySelector("[data-ncm-pin-count]");
    if (badge) badge.textContent = String(filtered.length);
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

      <div class="ncm3d-hud-top-left" style="position:absolute;top:14px;left:16px;z-index:10;display:flex;align-items:center;gap:6px;">
        <span class="ncm3d-logo">NIGHT CITY_ <span class="ncm3d-logo-tag">3D</span></span>
        <button type="button" class="ncm3d-pill ncm3d-pill-icon ncm3d-sidebar-toggle ${this.sidebarOpen ? "is-active" : ""}" data-ncm-act="toggleSidebar" aria-expanded="${this.sidebarOpen ? "true" : "false"}" aria-controls="ncm3d-left-sidebar" aria-label="${esc("CPR_NCM.controls.sidebarHint")}" title="${esc("CPR_NCM.controls.sidebarHint")}">
          <i class="fa-solid fa-sliders" aria-hidden="true"></i>
        </button>
      </div>

      <aside id="ncm3d-left-sidebar" class="ncm3d-left-sidebar" data-ncm-sidebar aria-label="${esc("CPR_NCM.controls.sidebarTitle")}" ${this.sidebarOpen ? "" : "hidden"}>
        <div class="ncm3d-sidebar-search">
          <label for="ncm3d-search-input" class="ncm3d-sr-only">${esc("CPR_NCM.controls.searchHint")}</label>
          <input id="ncm3d-search-input" type="search" class="ncm3d-search-input" data-ncm-search-input value="${foundry.utils.escapeHTML(this.searchQuery)}" placeholder="${esc("CPR_NCM.controls.searchPlaceholder")}" autocomplete="off" />
        </div>
        <div class="ncm3d-sidebar-body" data-ncm-sidebar-body></div>
      </aside>

      <div class="ncm3d-hud-top-right" role="toolbar" aria-label="${esc("CPR_NCM.controls.openMap")}" style="position:absolute;top:14px;right:16px;z-index:10;display:flex;gap:6px;align-items:center;">
        <button type="button" class="ncm3d-pill ${this.sidebarOpen ? "is-active" : ""}" data-ncm-act="toggleSearch" title="${esc("CPR_NCM.controls.searchHint")}">
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <span data-ncm-pin-count>0</span>
        </button>
        ${
          canCreate
            ? `<button type="button" class="ncm3d-pill ncm3d-pill-accent" data-ncm-act="place">
                 <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                 <span>${esc("CPR_NCM.controls.addPin")}</span>
               </button>`
            : ""
        }
        <button type="button" class="ncm3d-pill ncm3d-pill-icon" data-ncm-act="togglePalette" title="${esc("CPR_NCM.controls.paletteHint")}">
          <i class="fa-solid fa-palette" aria-hidden="true"></i>
        </button>
        <button type="button" class="ncm3d-pill ncm3d-pill-icon" data-ncm-act="toggleMapStyle" title="${esc("CPR_NCM.controls.mapStyleHint")}">
          <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
        </button>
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

      <div class="ncm3d-palette-popover" data-ncm-palette-pop hidden></div>
      <div class="ncm3d-mode-banner" data-ncm-banner hidden></div>
      <div class="ncm3d-pin-card" data-ncm-card hidden></div>

      <div class="ncm3d-hud-hint">${esc("CPR_NCM.controls.hint")}</div>
    `;

    // Prevent canvas pointer capture from interfering with HUD buttons, sidebar or popovers
    root.addEventListener("pointerdown", (event) => {
      if (
        event.target.closest(
          "[data-ncm-act], [data-ncm-sidebar], [data-ncm-palette-pop], [data-ncm-card]",
        )
      ) {
        event.stopPropagation();
      }
    });

    root.addEventListener("wheel", (event) => {
      if (
        event.target.closest(
          "[data-ncm-sidebar], [data-ncm-palette-pop], [data-ncm-card]",
        )
      ) {
        event.stopPropagation();
      }
    });

    root.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-ncm-act]");
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      this.#handleAction(btn.dataset.ncmAct, btn);
    });

    const searchInput = root.querySelector("[data-ncm-search-input]");
    if (searchInput) {
      searchInput.addEventListener("input", (event) => {
        this.searchQuery = event.currentTarget.value;
        this.refreshPins();
      });
    }

    const sidebar = root.querySelector("[data-ncm-sidebar]");
    if (sidebar) {
      sidebar.addEventListener("change", (event) => {
        const box = event.target.closest("[data-ncm-cat-check]");
        if (!box) return;
        const catId = box.dataset.ncmCatCheck;
        if (box.checked) {
          this.enabledCategories.add(catId);
        } else {
          this.enabledCategories.delete(catId);
        }
        this.refreshPins();
      });

      sidebar.addEventListener("dblclick", (event) => {
        const row = event.target.closest("[data-ncm-cat-row]");
        if (!row) return;
        event.preventDefault();
        this.#soloCategory(row.dataset.ncmCatRow);
      });
    }

    document.body.appendChild(root);
    this.rootEl = root;
  }

  #mountEngine() {
    const container = this.rootEl.querySelector("[data-ncm3d-viewport]");
    const customImg = String(
      game.settings.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE) || "",
    ).trim();

    const baseImg =
      customImg ||
      (this.mapStyle === "tactical" ? TACTICAL_MAP_IMAGE : DEFAULT_MAP_IMAGE);
    const sep = baseImg.includes("?") ? "&" : "?";
    const mapImageUrl = `${baseImg}${sep}v=${MAP_ASSET_VERSION}`;

    this.engine = new NightCity3DEngine({
      container,
      mapImageUrl,
      lang: resolveLang(),
      districtPalette: this.districtPalette,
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

  async #handleAction(action, target = null) {
    if (action === "close") {
      this.close();
      return;
    }
    if (action === "toggleSidebar") {
      this.sidebarOpen = !this.sidebarOpen;
      this.#renderSidebar();
      return;
    }
    if (action === "toggleSearch") {
      this.sidebarOpen = !this.sidebarOpen;
      this.#renderSidebar(this.sidebarOpen);
      return;
    }
    if (action === "togglePalette") {
      this.paletteOpen = !this.paletteOpen;
      this.#renderPalettePopover();
      return;
    }
    if (action === "applyPreset") {
      const presetId = target?.dataset?.preset;
      const preset = DISTRICT_PALETTE_PRESETS[presetId];
      if (!preset) return;
      this.districtPalette = normalizeDistrictPalette(preset.colors);
      this.engine?.setDistrictPalette?.(this.districtPalette);
      await saveDistrictPalette(this.districtPalette);
      this.#renderPalettePopover();
      return;
    }
    if (action === "resetPalette") {
      this.districtPalette = { ...DEFAULT_DISTRICT_PALETTE };
      this.engine?.setDistrictPalette?.(this.districtPalette);
      await saveDistrictPalette(this.districtPalette);
      this.#renderPalettePopover();
      return;
    }
    if (action === "filterAll") {
      this.enabledCategories = new Set(PIN_CATEGORIES.map((c) => c.id));
      this.onlyKeyPins = false;
      this.refreshPins();
      return;
    }
    if (action === "filterKeyOnly") {
      this.onlyKeyPins = !this.onlyKeyPins;
      if (this.onlyKeyPins && this.enabledCategories.size === 0) {
        this.enabledCategories = new Set(PIN_CATEGORIES.map((c) => c.id));
      }
      this.refreshPins();
      return;
    }
    if (action === "filterNone") {
      this.enabledCategories.clear();
      this.onlyKeyPins = false;
      this.refreshPins();
      return;
    }
    if (action === "soloCat") {
      const cat = target?.dataset?.cat;
      if (cat) this.#soloCategory(cat);
      return;
    }
    if (action === "flyPin") {
      const pinId = target?.dataset?.pinId;
      if (pinId) this.focusPin(pinId);
      return;
    }
    if (action === "restoreStarters") {
      if (!game.user?.isGM) return;
      const { pins, addedCount } = mergeMissingStarterPins(
        getStoredPins(),
        resolveLang(),
      );
      if (addedCount > 0) {
        await saveAllPinsAsGM(pins);
      }
      ui.notifications?.info(
        game.i18n.format("CPR_NCM.toast.restoredCount", { count: addedCount }),
      );
      this.refreshPins();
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
    if (action === "toggleMapStyle") {
      this.mapStyle =
        this.mapStyle === "diorama"
          ? "satellite"
          : this.mapStyle === "satellite"
            ? "tactical"
            : "diorama";
      const nextImg =
        this.mapStyle === "tactical" ? TACTICAL_MAP_IMAGE : DEFAULT_MAP_IMAGE;
      this.engine?.setMapImage(
        `${nextImg}?v=${MAP_ASSET_VERSION}`,
        this.mapStyle === "diorama",
      );
      this.rootEl
        ?.querySelector('[data-ncm-act="toggleMapStyle"]')
        ?.classList.toggle("is-active", this.mapStyle !== "diorama");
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

  #soloCategory(catId) {
    const isAlreadySolo =
      this.enabledCategories.size === 1 &&
      this.enabledCategories.has(catId) &&
      !this.onlyKeyPins;
    if (isAlreadySolo) {
      this.enabledCategories = new Set(PIN_CATEGORIES.map((c) => c.id));
    } else {
      this.enabledCategories = new Set([catId]);
      this.onlyKeyPins = false;
    }
    this.refreshPins();
  }

  #renderSidebar(focusInput = false) {
    const sidebar = this.rootEl?.querySelector("[data-ncm-sidebar]");
    const body = this.rootEl?.querySelector("[data-ncm-sidebar-body]");
    const sideBtn = this.rootEl?.querySelector('[data-ncm-act="toggleSidebar"]');
    const searchBtn = this.rootEl?.querySelector('[data-ncm-act="toggleSearch"]');

    sideBtn?.classList.toggle("is-active", this.sidebarOpen);
    sideBtn?.setAttribute("aria-expanded", this.sidebarOpen ? "true" : "false");
    searchBtn?.classList.toggle("is-active", this.sidebarOpen);

    if (!sidebar || !body) return;
    if (!this.sidebarOpen) {
      sidebar.hidden = true;
      return;
    }

    sidebar.hidden = false;

    const esc = (v) => foundry.utils.escapeHTML(String(v ?? ""));
    const allVisible = getVisiblePins();
    const filtered = this.#getFilteredPins().sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    // Count total visible pins per category
    const counts = new Map();
    for (const pin of allVisible) {
      counts.set(pin.category, (counts.get(pin.category) ?? 0) + 1);
    }

    const allChecked =
      this.enabledCategories.size === PIN_CATEGORIES.length &&
      !this.onlyKeyPins;
    const soloHint = game.i18n.localize("CPR_NCM.controls.soloHint");

    const filterRows = PIN_CATEGORIES.map((c) => {
      const checked = this.enabledCategories.has(c.id);
      const count = counts.get(c.id) ?? 0;
      const style = getCp2077CategoryStyle(c.id, false);
      const label = game.i18n.localize(c.labelKey);
      return `
        <div class="ncm3d-filter-row ${checked ? "is-checked" : ""}" style="--ncm-cat:${style.color};--ncm-fill:${style.fill};--ncm-glyph:${style.glyphColor}" data-ncm-cat-row="${c.id}" title="${esc(soloHint)}">
          <label class="ncm3d-filter-label" for="ncm-cat-${c.id}">
            <input id="ncm-cat-${c.id}" type="checkbox" class="ncm3d-checkbox" data-ncm-cat-check="${c.id}" ${checked ? "checked" : ""} />
            <span class="ncm3d-cat-glyph ncm3d-shape-${style.shape} ${style.isSolid ? "is-solid" : ""}" aria-hidden="true">${renderCategoryGlyphSvg(c.id)}</span>
            <span class="ncm3d-cat-name">${esc(label)}</span>
          </label>
          <button type="button" class="ncm3d-cat-count" data-ncm-act="soloCat" data-cat="${c.id}" title="${esc(soloHint)}" aria-label="${esc(label)} (${count})">${count}</button>
        </div>
      `;
    }).join("");

    const locRows = filtered
      .map((pin) => {
        const mapColor = resolveCp2077IconColor(pin.category, Boolean(pin.gmOnly));
        const sel = pin.id === this.selectedPinId ? "is-selected" : "";
        const isKey = getPinLodTier(pin) === 1;
        return `
          <button type="button" class="ncm3d-search-row ${sel} ${isKey ? "is-key-pin" : ""}" style="--ncm-cat:${mapColor}" data-ncm-act="flyPin" data-pin-id="${esc(pin.id)}">
            <span class="ncm3d-row-dot" aria-hidden="true"></span>
            <span class="ncm3d-row-text">
              <strong>${esc(pin.name)}</strong>
              <small>${esc(pin.district)}</small>
            </span>
          </button>
        `;
      })
      .join("");

    const gmRestore = game.user?.isGM
      ? `<button type="button" class="ncm3d-mini ncm3d-restore-btn" data-ncm-act="restoreStarters">
           <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
           <span>${esc(game.i18n.localize("CPR_NCM.controls.restoreStarters"))}</span>
         </button>`
      : "";

    body.innerHTML = `
      <div class="ncm3d-quick-bar">
        <button type="button" class="ncm3d-quick-btn ${allChecked ? "is-active" : ""}" data-ncm-act="filterAll">${esc(game.i18n.localize("CPR_NCM.controls.filterAll"))}</button>
        <button type="button" class="ncm3d-quick-btn ${this.onlyKeyPins ? "is-active" : ""}" data-ncm-act="filterKeyOnly">${esc(game.i18n.localize("CPR_NCM.controls.filterKeyOnly"))}</button>
        <button type="button" class="ncm3d-quick-btn ${this.enabledCategories.size === 0 ? "is-active" : ""}" data-ncm-act="filterNone">${esc(game.i18n.localize("CPR_NCM.controls.filterNone"))}</button>
      </div>
      <div class="ncm3d-filter-list" role="group" aria-label="${esc(game.i18n.localize("CPR_NCM.controls.sidebarTitle"))}">${filterRows}</div>
      <div class="ncm3d-loc-head">
        <span>${esc(game.i18n.localize("CPR_NCM.controls.locationsHeader"))}</span>
        <span class="ncm3d-loc-count">${filtered.length} / ${allVisible.length}</span>
      </div>
      <div class="ncm3d-search-list">${locRows || `<div class="ncm3d-search-empty">${esc(game.i18n.localize("CPR_NCM.controls.noResults"))}</div>`}</div>
      ${gmRestore}
    `;

    if (focusInput) {
      this.rootEl?.querySelector("[data-ncm-search-input]")?.focus();
    }
  }

  #renderPalettePopover() {
    const pop = this.rootEl?.querySelector("[data-ncm-palette-pop]");
    const toggleBtn = this.rootEl?.querySelector('[data-ncm-act="togglePalette"]');
    toggleBtn?.classList.toggle("is-active", this.paletteOpen);
    if (!pop) return;

    if (!this.paletteOpen) {
      pop.hidden = true;
      return;
    }

    const lang = resolveLang();
    const esc = (v) => foundry.utils.escapeHTML(String(v ?? ""));

    const presetsHtml = Object.values(DISTRICT_PALETTE_PRESETS)
      .map(
        (p) =>
          `<button type="button" class="ncm3d-cat-pill" data-ncm-act="applyPreset" data-preset="${esc(p.id)}">${esc(p[lang] ?? p.en)}</button>`,
      )
      .join("");

    const rowsHtml = DISTRICT_PALETTE_ORDER.map((d) => {
      const val = this.districtPalette[d.id] || DEFAULT_DISTRICT_PALETTE[d.id];
      return `
        <label class="ncm3d-palette-row">
          <span class="ncm3d-palette-name">${esc(d[lang] ?? d.en)}</span>
          <span class="ncm3d-palette-ctrl">
            <code class="ncm3d-palette-hex" data-ncm-hex="${esc(d.id)}">${esc(val.toUpperCase())}</code>
            <input type="color" class="ncm3d-palette-input" data-ncm-dist-color="${esc(d.id)}" value="${esc(val)}" aria-label="${esc(d[lang] ?? d.en)}" />
          </span>
        </label>
      `;
    }).join("");

    pop.hidden = false;
    pop.innerHTML = `
      <div class="ncm3d-palette-head">
        <strong>${esc(game.i18n.localize("CPR_NCM.controls.paletteTitle"))}</strong>
        <button type="button" class="ncm3d-mini" data-ncm-act="resetPalette">
          <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
          <span>${esc(game.i18n.localize("CPR_NCM.controls.paletteReset"))}</span>
        </button>
      </div>
      <div class="ncm3d-cat-row">${presetsHtml}</div>
      <div class="ncm3d-palette-list">${rowsHtml}</div>
    `;

    for (const input of pop.querySelectorAll("[data-ncm-dist-color]")) {
      const distId = input.dataset.ncmDistColor;
      input.addEventListener("input", (event) => {
        const hex = String(event.currentTarget.value || "").toLowerCase();
        this.districtPalette = normalizeDistrictPalette({
          ...this.districtPalette,
          [distId]: hex,
        });
        const hexEl = pop.querySelector(`[data-ncm-hex="${distId}"]`);
        if (hexEl) hexEl.textContent = hex.toUpperCase();
        this.engine?.setDistrictPalette?.(this.districtPalette);
      });
      input.addEventListener("change", async () => {
        await saveDistrictPalette(this.districtPalette);
      });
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
