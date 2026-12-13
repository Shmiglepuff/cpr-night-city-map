/**
 * Singleton Foundry VTT v14 ApplicationV2 window hosting the interactive
 * Night City Tactical Atlas (with editable campaign pins) and the live
 * Piggyback Cyberpunk 2077 interactive map view.
 */

import {
  APP_ID,
  DEFAULT_LAYERS,
  DEFAULT_PIGGYBACK_URL,
  MAP_HEIGHT,
  MAP_WIDTH,
  MODULE_ID,
  SETTINGS_KEYS,
  VIEWPORT_LIMITS,
  VIEW_MODES,
} from "../data/constants.js";
import { getCategory } from "../data/categories.js";
import { detectDistrict } from "../data/districts.js";
import { buildNightCitySvg } from "../data/night-city-svg.js";
import {
  canCreatePin,
  canModifyPin,
  clampCoord,
  filterPins,
  getPermissionMode,
  getStoredPins,
  parseImportedPins,
  restoreStarterPins,
  saveAllPinsAsGM,
} from "../state/pin-store.js";
import {
  broadcastPing,
  deletePin,
  onMapPing,
  savePin,
} from "../state/socket-sync.js";
import { MapViewportController } from "./map-viewport.js";
import {
  localizeDistrict,
  renderPinsLayer,
  spawnRadarPing,
} from "./map-pins-layer.js";
import {
  buildDrawerContext,
  extractDroppedDocument,
  openLinkedDocument,
  resolveLinkedDocument,
} from "./pin-editor-panel.js";
import {
  buildSidebarContext,
  downloadPinsJson,
  pickCustomMapImage,
  promptJsonFileUpload,
} from "./map-sidebar.js";
import { announceStatus, enhanceToolbars } from "./toolbar-a11y.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Interactive Night City Atlas & Piggyback 2077 Live Map window.
 */
export default class NightCityMapApp extends HandlebarsApplicationMixin(
  ApplicationV2,
) {
  static DEFAULT_OPTIONS = {
    id: APP_ID,
    classes: ["cpr-ncm-window"],
    tag: "div",
    position: {
      width: 1260,
      height: 820,
    },
    window: {
      icon: "fa-solid fa-map-location-dot",
      title: "CPR_NCM.window.title",
      resizable: true,
      minimizable: true,
    },
    actions: {
      switchMode: NightCityMapApp.#onSwitchMode,
      toggleSidebar: NightCityMapApp.#onToggleSidebar,
      togglePlaceMode: NightCityMapApp.#onTogglePlaceMode,
      toggleDragLock: NightCityMapApp.#onToggleDragLock,
      zoomIn: NightCityMapApp.#onZoomIn,
      zoomOut: NightCityMapApp.#onZoomOut,
      fitView: NightCityMapApp.#onFitView,
      reloadPiggyback: NightCityMapApp.#onReloadPiggyback,
      openPiggybackExternal: NightCityMapApp.#onOpenPiggybackExternal,
      toggleCategory: NightCityMapApp.#onToggleCategory,
      clearFilters: NightCityMapApp.#onClearFilters,
      selectPin: NightCityMapApp.#onSelectPin,
      quickPingPin: NightCityMapApp.#onQuickPingPin,
      createPinCenter: NightCityMapApp.#onCreatePinCenter,
      startEditPin: NightCityMapApp.#onStartEditPin,
      cancelEditPin: NightCityMapApp.#onCancelEditPin,
      closeDrawer: NightCityMapApp.#onCloseDrawer,
      deletePin: NightCityMapApp.#onDeletePin,
      pingSelectedPin: NightCityMapApp.#onPingSelectedPin,
      centerSelectedPin: NightCityMapApp.#onCenterSelectedPin,
      openLinkedDoc: NightCityMapApp.#onOpenLinkedDoc,
      clearLinkedDoc: NightCityMapApp.#onClearLinkedDoc,
      pickCustomMap: NightCityMapApp.#onPickCustomMap,
      resetCustomMap: NightCityMapApp.#onResetCustomMap,
      exportPins: NightCityMapApp.#onExportPins,
      importPins: NightCityMapApp.#onImportPins,
      restoreStarters: NightCityMapApp.#onRestoreStarters,
      pickCoordsOnMap: NightCityMapApp.#onPickCoordsOnMap,
    },
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/night-city-map.hbs`,
      scrollable: [".ncm-pin-list", ".ncm-drawer-scroll"],
    },
  };

  /**
   * Open (or focus) the singleton Night City Map window.
   *
   * @param {{ mode?: string, focusPinId?: string }} [options]
   * @returns {Promise<NightCityMapApp>}
   */
  static async open(options = {}) {
    let app = foundry.applications.instances.get(APP_ID);
    const viewportW = typeof window !== "undefined" ? window.innerWidth : 1440;
    const viewportH = typeof window !== "undefined" ? window.innerHeight : 900;
    const width = Math.min(1260, Math.max(760, viewportW - 80));
    const height = Math.min(820, Math.max(540, viewportH - 86));
    const left = Math.max(16, Math.round((viewportW - width) / 2));
    const top = 46;

    if (!app) {
      app = new NightCityMapApp({
        ...options,
        position: { width, height, left, top },
      });
    } else if (options.mode && Object.values(VIEW_MODES).includes(options.mode)) {
      app.viewMode = options.mode;
    }

    if (app.minimized) {
      await app.maximize();
    }

    await app.render({ force: true });
    app.setPosition?.({ top, left, width, height });
    app.bringToFront?.();

    if (options.focusPinId) {
      app.focusPin(options.focusPinId);
    }
    return app;
  }

  /**
   * Toggle the Night City Map window open or closed.
   *
   * @returns {Promise<void>}
   */
  static async toggle() {
    const existing = foundry.applications.instances.get(APP_ID);
    if (existing?.rendered) {
      await existing.close();
      return;
    }
    await NightCityMapApp.open();
  }

  constructor(options = {}) {
    super(options);
    const defaultMode =
      game.settings.get(MODULE_ID, SETTINGS_KEYS.DEFAULT_VIEW_MODE) ||
      VIEW_MODES.TACTICAL;
    this.viewMode =
      options.mode && Object.values(VIEW_MODES).includes(options.mode)
        ? options.mode
        : defaultMode;

    this.sidebarOpen = true;
    this.placeMode = false;
    this.pickingCoords = false;
    this.dragLocked = false;
    this.selectedPinId = null;
    this.drawerMode = "closed";
    this.draftPin = null;
    this.isDraftNew = false;

    this.filters = {
      query: "",
      categories: new Set(),
      district: "all",
      status: "all",
      gmFilter: "all",
    };

    const showLabels = Boolean(
      game.settings.get(MODULE_ID, SETTINGS_KEYS.SHOW_PIN_LABELS),
    );
    this.layers = { ...DEFAULT_LAYERS, pinLabels: showLabels };

    this._viewport = null;
    this._viewportSnapshot = null;
    this._renderAbort = null;
    this._pingUnsub = null;
    this._pendingFocus = null;
  }

  /** @inheritDoc */
  async _prepareContext() {
    const isGM = Boolean(game.user?.isGM);
    const permissionMode = getPermissionMode();
    const allPins = getStoredPins();
    const visibleToUser = allPins.filter((pin) => !pin.gmOnly || isGM);
    const filteredPins = filterPins(allPins, this.filters, isGM);

    const customMapImage = String(
      game.settings.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE) || "",
    ).trim();
    const piggybackUrl = String(
      game.settings.get(MODULE_ID, SETTINGS_KEYS.PIGGYBACK_URL) ||
        DEFAULT_PIGGYBACK_URL,
    ).trim();

    let activePin = null;
    if (this.drawerMode === "edit" && this.draftPin) {
      activePin = this.draftPin;
    } else if (this.selectedPinId) {
      activePin =
        visibleToUser.find((p) => p.id === this.selectedPinId) ?? null;
      if (!activePin && this.drawerMode === "view") {
        this.drawerMode = "closed";
        this.selectedPinId = null;
      }
    }

    const canCreate = canCreatePin(game.user, permissionMode);
    const canEditActive = activePin
      ? this.isDraftNew
        ? canCreate
        : canModifyPin(game.user, activePin, permissionMode)
      : false;

    const isTactical = this.viewMode === VIEW_MODES.TACTICAL;
    const isPiggyback = this.viewMode === VIEW_MODES.PIGGYBACK;

    return {
      isGM,
      canCreate,
      viewMode: this.viewMode,
      isTactical,
      isPiggyback,
      sidebarOpen: this.sidebarOpen,
      placeMode: this.placeMode,
      pickingCoords: this.pickingCoords,
      dragLocked: this.dragLocked,
      mapWidth: MAP_WIDTH,
      mapHeight: MAP_HEIGHT,
      customMapImage,
      hasCustomMap: Boolean(customMapImage),
      piggybackUrl,
      vectorSvg:
        isTactical && !customMapImage ? buildNightCitySvg(this.layers) : "",
      zoomPercent: Math.round((this._viewportSnapshot?.scale ?? 1) * 100),
      layers: this.layers,
      sidebar: buildSidebarContext({
        allVisiblePins: visibleToUser,
        filteredPins,
        filters: this.filters,
        layers: this.layers,
        selectedPinId: this.selectedPinId,
        isGM,
        customMapImage,
        isTactical,
      }),
      drawer: buildDrawerContext({
        drawerMode: this.drawerMode,
        pin: activePin,
        isNew: this.isDraftNew,
        isGM,
        canEdit: canEditActive,
        canDelete: canEditActive && !this.isDraftNew,
      }),
    };
  }

  /** @inheritDoc */
  _onRender(context, options) {
    super._onRender(context, options);

    this._renderAbort?.abort();
    this._renderAbort = new AbortController();
    const { signal } = this._renderAbort;

    this._viewport?.destroy();
    this._viewport = null;

    enhanceToolbars(this.element, signal);
    this.#wireSidebarInputs(signal);
    this.#wireDrawerForm(signal);

    if (this.viewMode === VIEW_MODES.TACTICAL) {
      this.#mountTacticalCanvas(signal);
    } else {
      this.#wirePiggybackFrame(signal);
    }

    if (!this._pingUnsub) {
      this._pingUnsub = onMapPing((ping) => this.#handleIncomingPing(ping));
    }

    if (this._pendingFocus && this.viewMode === VIEW_MODES.TACTICAL) {
      const target = this._pendingFocus;
      this._pendingFocus = null;
      window.requestAnimationFrame(() => {
        this._viewport?.flyTo(target.x, target.y, target.scale ?? 1.55);
      });
    }

    Hooks.callAll("cprNcmSyncTopBar");
  }

  /** @inheritDoc */
  async _onClose(options) {
    this._renderAbort?.abort();
    this._renderAbort = null;
    this._viewport?.destroy();
    this._viewport = null;
    this._pingUnsub?.();
    this._pingUnsub = null;
    const result = await super._onClose(options);
    Hooks.callAll("cprNcmSyncTopBar");
    return result;
  }

  /**
   * Select and fly smoothly to a pin by its id.
   *
   * @param {string} pinId
   */
  focusPin(pinId) {
    const isGM = Boolean(game.user?.isGM);
    const pin = getStoredPins().find(
      (p) => p.id === pinId && (!p.gmOnly || isGM),
    );
    if (!pin) return;

    this.selectedPinId = pin.id;
    this.drawerMode = "view";
    this.draftPin = null;
    this.isDraftNew = false;

    if (this.viewMode !== VIEW_MODES.TACTICAL) {
      this.viewMode = VIEW_MODES.TACTICAL;
      this._pendingFocus = { x: pin.x, y: pin.y, scale: 1.55 };
      this.render();
      return;
    }

    this._pendingFocus = { x: pin.x, y: pin.y, scale: 1.55 };
    this.render();
  }

  /**
   * Re-render when world settings change externally (e.g. another user edited pins).
   */
  refreshFromSettings() {
    if (!this.rendered) return;
    if (this.drawerMode === "edit") {
      // Only refresh pins layer in-place so the user's open edit form is never wiped mid-typing.
      this.#refreshPinsLayerInPlace();
      return;
    }
    this.render();
  }

  /* -------------------------------------------- */
  /*  Tactical Canvas & Pins Mounting             */
  /* -------------------------------------------- */

  #mountTacticalCanvas(signal) {
    const viewportEl = this.element.querySelector("[data-ncm-viewport]");
    const stageEl = this.element.querySelector("[data-ncm-stage]");
    if (!viewportEl || !stageEl) return;

    const zoomLabel = this.element.querySelector("[data-ncm-zoom-readout]");
    const coordReadout = this.element.querySelector("[data-ncm-coords]");
    const districtReadout = this.element.querySelector("[data-ncm-district]");

    this._viewport = new MapViewportController({
      viewportEl,
      stageEl,
      onTransform: (state) => {
        this._viewportSnapshot = state;
        if (zoomLabel) {
          zoomLabel.textContent = `${Math.round(state.scale * 100)}%`;
        }
      },
      onCursorMove: (coords) => {
        const cx = clampCoord(coords.x, 0, MAP_WIDTH);
        const cy = clampCoord(coords.y, 0, MAP_HEIGHT);
        if (coordReadout) coordReadout.textContent = `X:${cx}  Y:${cy}`;
        if (districtReadout) {
          districtReadout.textContent = localizeDistrict(
            detectDistrict(cx, cy),
          );
        }
      },
      onMapClick: (coords, event) => {
        const cx = clampCoord(coords.x, 0, MAP_WIDTH);
        const cy = clampCoord(coords.y, 0, MAP_HEIGHT);

        if (this.pickingCoords && this.draftPin) {
          this.pickingCoords = false;
          this.draftPin.x = cx;
          this.draftPin.y = cy;
          this.draftPin.district = detectDistrict(cx, cy);
          this.render();
          return;
        }

        if (this.placeMode || event.shiftKey) {
          this.#beginCreatePinAt(cx, cy);
          return;
        }

        if (event.altKey) {
          broadcastPing({
            x: cx,
            y: cy,
            label: localizeDistrict(detectDistrict(cx, cy)),
            color: "#00f0ff",
          });
        }
      },
      onMapContextMenu: (coords) => {
        const cx = clampCoord(coords.x, 0, MAP_WIDTH);
        const cy = clampCoord(coords.y, 0, MAP_HEIGHT);
        this.#beginCreatePinAt(cx, cy);
      },
    });

    if (this._viewportSnapshot) {
      this._viewport.restore(this._viewportSnapshot);
    } else {
      window.requestAnimationFrame(() => this._viewport?.fitToView(false));
    }

    this.#refreshPinsLayerInPlace(signal);
  }

  #refreshPinsLayerInPlace(signal = this._renderAbort?.signal) {
    const pinsLayerEl = this.element?.querySelector("[data-ncm-pins-layer]");
    if (!pinsLayerEl || !this._viewport) return;

    const isGM = Boolean(game.user?.isGM);
    const permissionMode = getPermissionMode();
    const filteredPins = filterPins(getStoredPins(), this.filters, isGM);
    const coordReadout = this.element.querySelector("[data-ncm-coords]");

    renderPinsLayer({
      containerEl: pinsLayerEl,
      pins: filteredPins,
      selectedPinId: this.selectedPinId,
      showLabels: this.layers.pinLabels,
      dragLocked: this.dragLocked,
      canDragPin: (pin) => canModifyPin(game.user, pin, permissionMode),
      eventToMapCoords: (event) => this._viewport.eventToMapCoords(event),
      onSelectPin: (pinId) => {
        this.selectedPinId = pinId;
        this.drawerMode = "view";
        this.draftPin = null;
        this.isDraftNew = false;
        this.render();
      },
      onEditPin: (pinId) => this.#openEditorForPin(pinId),
      onMovePin: (pinId, x, y) => this.#commitPinMove(pinId, x, y),
      onDragCoords: ({ x, y }) => {
        if (coordReadout) coordReadout.textContent = `X:${x}  Y:${y}`;
      },
      signal,
    });
  }

  #wirePiggybackFrame(signal) {
    const frame = this.element.querySelector("[data-ncm-piggyback-frame]");
    const loader = this.element.querySelector("[data-ncm-piggyback-loader]");
    if (!frame || !loader) return;
    frame.addEventListener(
      "load",
      () => {
        loader.classList.add("is-hidden");
      },
      { once: true, signal },
    );
  }

  #wireSidebarInputs(signal) {
    const searchInput = this.element.querySelector("[data-ncm-search]");
    if (searchInput) {
      let timer = null;
      searchInput.addEventListener(
        "input",
        (event) => {
          this.filters.query = event.currentTarget.value;
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            const caret = searchInput.selectionStart;
            this.render().then(() => {
              const next = this.element?.querySelector("[data-ncm-search]");
              if (next) {
                next.focus();
                if (caret !== null) next.setSelectionRange(caret, caret);
              }
            });
          }, 140);
        },
        { signal },
      );
    }

    const districtSelect = this.element.querySelector("[data-ncm-filter-district]");
    districtSelect?.addEventListener(
      "change",
      (event) => {
        this.filters.district = event.currentTarget.value;
        this.render();
      },
      { signal },
    );

    const statusSelect = this.element.querySelector("[data-ncm-filter-status]");
    statusSelect?.addEventListener(
      "change",
      (event) => {
        this.filters.status = event.currentTarget.value;
        this.render();
      },
      { signal },
    );

    const gmFilterSelect = this.element.querySelector("[data-ncm-filter-gm]");
    gmFilterSelect?.addEventListener(
      "change",
      (event) => {
        this.filters.gmFilter = event.currentTarget.value;
        this.render();
      },
      { signal },
    );

    const layerInputs = this.element.querySelectorAll("[data-ncm-layer]");
    for (const input of layerInputs) {
      input.addEventListener(
        "change",
        (event) => {
          const key = event.currentTarget.dataset.ncmLayer;
          if (!key) return;
          this.layers[key] = event.currentTarget.checked;
          if (key === "pinLabels") {
            game.settings.set(
              MODULE_ID,
              SETTINGS_KEYS.SHOW_PIN_LABELS,
              this.layers.pinLabels,
            );
          }
          this.render();
        },
        { signal },
      );
    }
  }

  #wireDrawerForm(signal) {
    const form = this.element.querySelector("[data-ncm-pin-form]");
    if (!form) return;

    form.addEventListener(
      "submit",
      async (event) => {
        event.preventDefault();
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }
        await this.#submitPinForm(form);
      },
      { signal },
    );

    // Sync draft object live so picking coordinates or toggling options preserves typed fields
    form.addEventListener(
      "input",
      () => {
        if (!this.draftPin) return;
        this.#syncFormIntoDraft(form);
      },
      { signal },
    );

    // Category radio picker visual update
    form.addEventListener(
      "change",
      (event) => {
        if (event.target.name === "category" && this.draftPin) {
          this.draftPin.category = event.target.value;
        }
      },
      { signal },
    );

    // Drag-and-drop Foundry document linker (Actor, JournalEntry, Scene, Item)
    const dropZone = form.querySelector("[data-ncm-dropzone]");
    if (dropZone) {
      dropZone.addEventListener(
        "dragover",
        (event) => {
          event.preventDefault();
          dropZone.classList.add("is-dragover");
        },
        { signal },
      );
      dropZone.addEventListener(
        "dragleave",
        () => dropZone.classList.remove("is-dragover"),
        { signal },
      );
      dropZone.addEventListener(
        "drop",
        async (event) => {
          event.preventDefault();
          dropZone.classList.remove("is-dragover");
          const dropped = await extractDroppedDocument(event);
          if (!dropped || !this.draftPin) return;
          this.#syncFormIntoDraft(form);
          this.draftPin.linkedUuid = dropped.uuid;
          this.draftPin.linkedName = dropped.name;
          this.draftPin.linkedType = dropped.type;
          if (!this.draftPin.name.trim()) {
            this.draftPin.name = dropped.name;
          }
          announceStatus(
            this.element,
            game.i18n.format("CPR_NCM.toast.docLinked", { name: dropped.name }),
          );
          this.render();
        },
        { signal },
      );
    }
  }

  #syncFormIntoDraft(form) {
    const fd = new FormData(form);
    const useCustomColor = form.querySelector('[name="useCustomColor"]')?.checked;
    this.draftPin = {
      ...this.draftPin,
      name: String(fd.get("name") ?? ""),
      category: String(fd.get("category") ?? this.draftPin.category ?? "note"),
      district: String(fd.get("district") ?? this.draftPin.district ?? "watson"),
      status: String(fd.get("status") ?? "active"),
      x: clampCoord(fd.get("x"), 0, MAP_WIDTH),
      y: clampCoord(fd.get("y"), 0, MAP_HEIGHT),
      notes: String(fd.get("notes") ?? ""),
      color: useCustomColor ? String(fd.get("color") ?? "") : "",
      gmOnly: Boolean(form.querySelector('[name="gmOnly"]')?.checked),
      linkedUuid: String(fd.get("linkedUuid") ?? "").trim(),
      linkedName: String(fd.get("linkedName") ?? "").trim(),
      linkedType: String(fd.get("linkedType") ?? "").trim(),
    };
  }

  async #submitPinForm(form) {
    this.#syncFormIntoDraft(form);
    if (this.draftPin.linkedUuid && !this.draftPin.linkedName) {
      const doc = await resolveLinkedDocument(this.draftPin.linkedUuid);
      if (doc) {
        this.draftPin.linkedName = doc.name || this.draftPin.linkedUuid;
        this.draftPin.linkedType = doc.documentName || "Document";
      } else {
        this.draftPin.linkedName = this.draftPin.linkedUuid;
        this.draftPin.linkedType = "Document";
      }
    }
    const result = await savePin(this.draftPin);
    if (!result.ok) {
      this.#notifyMutationError(result.reason);
      return;
    }
    this.selectedPinId = result.pin.id;
    this.drawerMode = "view";
    this.draftPin = null;
    this.isDraftNew = false;
    this.placeMode = false;
    this.pickingCoords = false;

    const msg = game.i18n.format("CPR_NCM.toast.pinSaved", {
      name: result.pin.name,
    });
    announceStatus(this.element, msg);
    ui.notifications?.info(msg);
    this.render();
  }

  #beginCreatePinAt(x, y) {
    const permissionMode = getPermissionMode();
    if (!canCreatePin(game.user, permissionMode)) {
      ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noPermission"));
      return;
    }

    this.placeMode = false;
    this.pickingCoords = false;
    this.isDraftNew = true;
    this.drawerMode = "edit";
    this.draftPin = {
      id: "",
      name: "",
      x: clampCoord(x, 0, MAP_WIDTH),
      y: clampCoord(y, 0, MAP_HEIGHT),
      category: "gig",
      district: detectDistrict(x, y),
      status: "active",
      notes: "",
      color: "",
      gmOnly: false,
      linkedUuid: "",
      linkedName: "",
      linkedType: "",
    };
    this.render().then(() => {
      this.element?.querySelector('[name="name"]')?.focus();
    });
  }

  #openEditorForPin(pinId) {
    const pin = getStoredPins().find((p) => p.id === pinId);
    if (!pin) return;
    if (!canModifyPin(game.user, pin, getPermissionMode())) {
      ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noPermission"));
      return;
    }
    this.selectedPinId = pin.id;
    this.draftPin = { ...pin };
    this.isDraftNew = false;
    this.drawerMode = "edit";
    this.render().then(() => {
      this.element?.querySelector('[name="name"]')?.focus();
    });
  }

  async #commitPinMove(pinId, x, y) {
    const pin = getStoredPins().find((p) => p.id === pinId);
    if (!pin) return;
    const updated = {
      ...pin,
      x,
      y,
      district: detectDistrict(x, y),
    };
    const result = await savePin(updated);
    if (!result.ok) {
      this.#notifyMutationError(result.reason);
      this.render();
      return;
    }
    announceStatus(
      this.element,
      game.i18n.format("CPR_NCM.toast.pinMoved", {
        name: updated.name,
        district: localizeDistrict(updated.district),
      }),
    );
    this.render();
  }

  #handleIncomingPing(ping) {
    if (!this.rendered) return;
    if (this.viewMode !== VIEW_MODES.TACTICAL) return;
    const pingLayer = this.element?.querySelector("[data-ncm-ping-layer]");
    spawnRadarPing(pingLayer, ping);
    if (ping.focus) {
      this._viewport?.flyTo(ping.x, ping.y, Math.max(this._viewport.state.scale, 1.45));
    }
  }

  #notifyMutationError(reason) {
    if (reason === "no-gm") {
      ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noActiveGm"));
    } else {
      ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noPermission"));
    }
  }

  /* -------------------------------------------- */
  /*  ApplicationV2 Action Handlers               */
  /* -------------------------------------------- */

  static #onSwitchMode(_event, target) {
    const mode = target.dataset.mode;
    if (!Object.values(VIEW_MODES).includes(mode) || this.viewMode === mode) {
      return;
    }
    this.viewMode = mode;
    this.placeMode = false;
    this.pickingCoords = false;
    this.render();
  }

  static #onToggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
    this.render();
  }

  static #onTogglePlaceMode() {
    if (!canCreatePin(game.user, getPermissionMode())) {
      ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.noPermission"));
      return;
    }
    if (this.viewMode !== VIEW_MODES.TACTICAL) {
      this.viewMode = VIEW_MODES.TACTICAL;
    }
    this.placeMode = !this.placeMode;
    this.pickingCoords = false;
    this.render();
  }

  static #onToggleDragLock() {
    this.dragLocked = !this.dragLocked;
    this.render();
  }

  static #onZoomIn() {
    this._viewport?.zoomBy(VIEWPORT_LIMITS.zoomStep);
  }

  static #onZoomOut() {
    this._viewport?.zoomBy(1 / VIEWPORT_LIMITS.zoomStep);
  }

  static #onFitView() {
    this._viewport?.fitToView(true);
  }

  static #onReloadPiggyback() {
    const frame = this.element?.querySelector("[data-ncm-piggyback-frame]");
    const loader = this.element?.querySelector("[data-ncm-piggyback-loader]");
    if (!frame) return;
    loader?.classList.remove("is-hidden");
    frame.src = frame.src;
  }

  static #onOpenPiggybackExternal() {
    const url =
      game.settings.get(MODULE_ID, SETTINGS_KEYS.PIGGYBACK_URL) ||
      DEFAULT_PIGGYBACK_URL;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  static #onToggleCategory(_event, target) {
    const cat = target.dataset.category;
    if (!cat) return;
    if (this.filters.categories.has(cat)) {
      this.filters.categories.delete(cat);
    } else {
      this.filters.categories.add(cat);
    }
    this.render();
  }

  static #onClearFilters() {
    this.filters.query = "";
    this.filters.categories.clear();
    this.filters.district = "all";
    this.filters.status = "all";
    this.filters.gmFilter = "all";
    this.render();
  }

  static #onSelectPin(_event, target) {
    const pinId = target.dataset.pinId;
    if (!pinId) return;
    this.selectedPinId = pinId;
    this.drawerMode = "view";
    this.draftPin = null;
    this.isDraftNew = false;

    const pin = getStoredPins().find((p) => p.id === pinId);
    if (pin && this.viewMode === VIEW_MODES.TACTICAL) {
      this._pendingFocus = { x: pin.x, y: pin.y, scale: Math.max(this._viewportSnapshot?.scale ?? 1.25, 1.35) };
    }
    this.render();
  }

  static #onQuickPingPin(event, target) {
    event.stopPropagation();
    const pinId = target.dataset.pinId;
    const pin = getStoredPins().find((p) => p.id === pinId);
    if (!pin) return;
    const cat = getCategory(pin.category);
    broadcastPing({
      x: pin.x,
      y: pin.y,
      pinId: pin.id,
      label: pin.name,
      color: pin.color || cat.color,
      focus: true,
    });
  }

  static #onCreatePinCenter() {
    let x = Math.round(MAP_WIDTH / 2);
    let y = Math.round(MAP_HEIGHT / 2);
    if (this._viewport && this.element) {
      const vp = this.element.querySelector("[data-ncm-viewport]");
      if (vp) {
        const rect = vp.getBoundingClientRect();
        const center = this._viewport.eventToMapCoords({
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height / 2,
        });
        x = clampCoord(center.x, 0, MAP_WIDTH);
        y = clampCoord(center.y, 0, MAP_HEIGHT);
      }
    }
    this.#beginCreatePinAt(x, y);
  }

  static #onStartEditPin() {
    if (this.selectedPinId) {
      this.#openEditorForPin(this.selectedPinId);
    }
  }

  static #onCancelEditPin() {
    this.pickingCoords = false;
    this.draftPin = null;
    this.isDraftNew = false;
    this.drawerMode = this.selectedPinId ? "view" : "closed";
    this.render();
  }

  static #onCloseDrawer() {
    this.pickingCoords = false;
    this.drawerMode = "closed";
    this.draftPin = null;
    this.isDraftNew = false;
    this.selectedPinId = null;
    this.render();
  }

  static async #onDeletePin() {
    const pinId = this.draftPin?.id || this.selectedPinId;
    if (!pinId) return;
    const pin = getStoredPins().find((p) => p.id === pinId);
    if (!pin) return;

    const DialogV2 = foundry.applications.api.DialogV2;
    const confirmed = DialogV2
      ? await DialogV2.confirm({
          window: {
            title: game.i18n.localize("CPR_NCM.confirm.deleteTitle"),
          },
          content: `<p>${game.i18n.format("CPR_NCM.confirm.deleteBody", {
            name: foundry.utils.escapeHTML(pin.name),
          })}</p>`,
          modal: true,
        })
      : window.confirm(
          game.i18n.format("CPR_NCM.confirm.deleteBody", { name: pin.name }),
        );

    if (!confirmed) return;

    const result = await deletePin(pinId);
    if (!result.ok) {
      this.#notifyMutationError(result.reason);
      return;
    }

    this.selectedPinId = null;
    this.draftPin = null;
    this.drawerMode = "closed";
    const msg = game.i18n.format("CPR_NCM.toast.pinDeleted", {
      name: pin.name,
    });
    announceStatus(this.element, msg);
    ui.notifications?.info(msg);
    this.render();
  }

  static #onPingSelectedPin() {
    const pin = getStoredPins().find((p) => p.id === this.selectedPinId);
    if (!pin) return;
    const cat = getCategory(pin.category);
    broadcastPing({
      x: pin.x,
      y: pin.y,
      pinId: pin.id,
      label: pin.name,
      color: pin.color || cat.color,
      focus: true,
    });
    announceStatus(
      this.element,
      game.i18n.format("CPR_NCM.toast.pingSent", { name: pin.name }),
    );
  }

  static #onCenterSelectedPin() {
    const pin = getStoredPins().find((p) => p.id === this.selectedPinId);
    if (!pin) return;
    if (this.viewMode !== VIEW_MODES.TACTICAL) {
      this.viewMode = VIEW_MODES.TACTICAL;
      this._pendingFocus = { x: pin.x, y: pin.y, scale: 1.65 };
      this.render();
      return;
    }
    this._viewport?.flyTo(pin.x, pin.y, 1.65);
  }

  static async #onOpenLinkedDoc(_event, target) {
    const uuid = target.dataset.uuid;
    if (!uuid) return;
    await openLinkedDocument(uuid);
  }

  static #onClearLinkedDoc() {
    if (!this.draftPin) return;
    const form = this.element?.querySelector("[data-ncm-pin-form]");
    if (form) this.#syncFormIntoDraft(form);
    this.draftPin.linkedUuid = "";
    this.draftPin.linkedName = "";
    this.draftPin.linkedType = "";
    this.render();
  }

  static #onPickCoordsOnMap() {
    if (!this.draftPin) return;
    const form = this.element?.querySelector("[data-ncm-pin-form]");
    if (form) this.#syncFormIntoDraft(form);
    if (this.viewMode !== VIEW_MODES.TACTICAL) {
      this.viewMode = VIEW_MODES.TACTICAL;
    }
    this.pickingCoords = true;
    this.placeMode = false;
    this.render();
  }

  static async #onPickCustomMap() {
    if (!game.user?.isGM) return;
    const current = game.settings.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE);
    const chosen = await pickCustomMapImage(current);
    if (!chosen) return;
    await game.settings.set(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE, chosen);
    ui.notifications?.info(game.i18n.localize("CPR_NCM.toast.customMapUpdated"));
    this.render();
  }

  static async #onResetCustomMap() {
    if (!game.user?.isGM) return;
    await game.settings.set(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE, "");
    ui.notifications?.info(game.i18n.localize("CPR_NCM.toast.customMapReset"));
    this.render();
  }

  static #onExportPins() {
    const isGM = Boolean(game.user?.isGM);
    const pins = getStoredPins().filter((p) => !p.gmOnly || isGM);
    downloadPinsJson(pins);
    ui.notifications?.info(
      game.i18n.format("CPR_NCM.toast.exported", { count: pins.length }),
    );
  }

  static async #onImportPins() {
    if (!game.user?.isGM) return;
    const jsonText = await promptJsonFileUpload();
    if (!jsonText) return;
    try {
      const imported = parseImportedPins(jsonText, {
        userId: game.user.id,
        userName: game.user.name,
        isGM: true,
      });
      const existing = getStoredPins();
      const map = new Map(existing.map((p) => [p.id, p]));
      for (const pin of imported) {
        map.set(pin.id, pin);
      }
      await saveAllPinsAsGM([...map.values()]);
      ui.notifications?.info(
        game.i18n.format("CPR_NCM.toast.imported", { count: imported.length }),
      );
      this.render();
    } catch (error) {
      ui.notifications?.error(
        game.i18n.format("CPR_NCM.toast.importError", {
          error: error?.message ?? "JSON",
        }),
      );
    }
  }

  static async #onRestoreStarters() {
    if (!game.user?.isGM) return;
    await restoreStarterPins({ replace: false });
    ui.notifications?.info(game.i18n.localize("CPR_NCM.toast.startersRestored"));
    this.render();
  }
}
