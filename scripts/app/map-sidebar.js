/**
 * Left Command Sidebar view-model builder & GM file utilities
 * (FilePicker custom background map selection, JSON export download, JSON import reader).
 */

import { PIN_STATUSES } from "../data/constants.js";
import { getCategory, PIN_CATEGORIES } from "../data/categories.js";
import { DISTRICTS } from "../data/districts.js";
import { exportPinsToJson } from "../state/pin-store.js";
import { localizeDistrict } from "./map-pins-layer.js";

/**
 * Build the sidebar Handlebars context with per-category counts and decorated pin rows.
 *
 * @param {object} options
 * @param {Array<object>} options.allVisiblePins - All pins visible to current user (pre-filter)
 * @param {Array<object>} options.filteredPins - Filtered pins matching active search/chips
 * @param {object} options.filters
 * @param {object} options.layers
 * @param {string|null} options.selectedPinId
 * @param {boolean} options.isGM
 * @param {string} options.customMapImage
 * @param {boolean} options.isTactical
 * @returns {object}
 */
export function buildSidebarContext({
  allVisiblePins,
  filteredPins,
  filters,
  layers,
  selectedPinId,
  isGM,
  customMapImage,
  isTactical,
}) {
  const counts = new Map();
  for (const pin of allVisiblePins) {
    counts.set(pin.category, (counts.get(pin.category) || 0) + 1);
  }

  const categoryChips = PIN_CATEGORIES.map((cat) => ({
    ...cat,
    label: game.i18n.localize(cat.labelKey),
    count: counts.get(cat.id) || 0,
    active:
      filters.categories.size === 0 || filters.categories.has(cat.id),
    selected: filters.categories.has(cat.id),
  }));

  const districtOptions = [
    {
      id: "all",
      label: game.i18n.localize("CPR_NCM.filter.allDistricts"),
      selected: filters.district === "all",
    },
    ...DISTRICTS.map((d) => ({
      id: d.id,
      label: game.i18n.localize(d.labelKey),
      selected: filters.district === d.id,
    })),
    {
      id: "bay",
      label: game.i18n.localize("CPR_NCM.district.bay"),
      selected: filters.district === "bay",
    },
  ];

  const statusOptions = [
    {
      id: "all",
      label: game.i18n.localize("CPR_NCM.filter.allStatuses"),
      selected: filters.status === "all",
    },
    ...PIN_STATUSES.map((s) => ({
      id: s.id,
      label: game.i18n.localize(s.labelKey),
      selected: filters.status === s.id,
    })),
  ];

  const pinItems = [...filteredPins]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((pin) => {
      const cat = getCategory(pin.category);
      const statusObj =
        PIN_STATUSES.find((s) => s.id === pin.status) ?? PIN_STATUSES[0];
      return {
        ...pin,
        accentColor: pin.color || cat.color,
        categoryIcon: cat.icon,
        categoryLabel: game.i18n.localize(cat.labelKey),
        districtLabel: localizeDistrict(pin.district),
        statusColor: statusObj.color,
        statusLabel: game.i18n.localize(statusObj.labelKey),
        isSelected: pin.id === selectedPinId,
      };
    });

  const gmFilterOptions = [
    {
      id: "all",
      label: game.i18n.localize("CPR_NCM.filter.visibilityAll"),
      selected: filters.gmFilter === "all",
    },
    {
      id: "public",
      label: game.i18n.localize("CPR_NCM.filter.visibilityPublic"),
      selected: filters.gmFilter === "public",
    },
    {
      id: "gm-only",
      label: game.i18n.localize("CPR_NCM.filter.visibilityGmOnly"),
      selected: filters.gmFilter === "gm-only",
    },
  ];

  return {
    query: filters.query,
    gmFilter: filters.gmFilter,
    gmFilterOptions,
    hasActiveCategoryFilter: filters.categories.size > 0,
    categoryChips,
    districtOptions,
    statusOptions,
    pins: pinItems,
    totalCount: allVisiblePins.length,
    filteredCount: pinItems.length,
    layers,
    isGM,
    isTactical,
    hasCustomMap: Boolean(customMapImage),
    customMapImage,
  };
}

/**
 * Open Foundry v14's FilePicker to select a custom high-res Night City map image.
 *
 * @param {string} currentPath
 * @returns {Promise<string|null>}
 */
export function pickCustomMapImage(currentPath = "") {
  const FilePickerCls =
    foundry?.applications?.apps?.FilePicker?.implementation ??
    globalThis.FilePicker;
  if (!FilePickerCls) return Promise.resolve(null);

  return new Promise((resolve) => {
    let settled = false;
    const fp = new FilePickerCls({
      type: "image",
      current: currentPath,
      callback: (path) => {
        settled = true;
        resolve(path || null);
      },
    });
    const origClose = fp.close?.bind(fp);
    if (origClose) {
      fp.close = async (...args) => {
        if (!settled) resolve(null);
        return origClose(...args);
      };
    }
    fp.render({ force: true });
  });
}

/**
 * Trigger a browser download of all campaign pins as a timestamped JSON file.
 *
 * @param {Array<object>} pins
 */
export function downloadPinsJson(pins) {
  const content = exportPinsToJson(pins);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `night-city-pins-${stamp}.json`;

  if (typeof foundry?.utils?.saveDataToFile === "function") {
    foundry.utils.saveDataToFile(content, "application/json", filename);
    return;
  }

  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Prompt the user to choose a local `.json` file and read its text content.
 *
 * @returns {Promise<string|null>}
 */
export function promptJsonFileUpload() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        resolve(await file.text());
      } catch {
        resolve(null);
      }
    });
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}
