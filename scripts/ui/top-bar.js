/**
 * Minimalist top-bar HUD dock inside Foundry v14 `#ui-top`:
 * - On any battlemap/scene: single sleek "Night City Map" toggle button
 * - While viewing the Night City Scene: "Back" button + "+ Pin" quick-place button
 */

import { MODULE_ID, SETTINGS_KEYS } from "../data/constants.js";
import {
  isViewingNightCity,
  toggleNightCityScene,
} from "../scene/night-city-scene.js";
import {
  canUserAddPins,
  cancelPinPlacement,
  isPlacingPin,
  startPinPlacement,
} from "../scene/pin-creator.js";

const TOP_BAR_SELECTOR = "[data-cpr-ncm-topbar]";

/**
 * Mount or update the minimal top-bar pill inside `#ui-top`.
 */
export function syncTopBarDock() {
  const uiTop = document.getElementById("ui-top");
  if (!uiTop) return;

  const showTopBar = Boolean(
    game.settings.get(MODULE_ID, SETTINGS_KEYS.SHOW_TOP_BAR_BUTTON),
  );
  const existing = uiTop.querySelector(TOP_BAR_SELECTOR);
  if (!showTopBar) {
    existing?.remove();
    return;
  }

  let dock = existing;
  if (!dock || dock.dataset.cprNcmOwner !== MODULE_ID) {
    existing?.remove();
    dock = document.createElement("div");
    dock.className = "cpr-ncm-topbar-dock";
    dock.dataset.cprNcmTopbar = "true";
    dock.dataset.cprNcmOwner = MODULE_ID;
    uiTop.prepend(dock);
  }

  const onMap = isViewingNightCity();
  const placing = isPlacingPin();
  const canAdd = onMap && canUserAddPins();

  dock.replaceChildren();

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = `cpr-ncm-topbar-btn${onMap ? " is-active" : ""}`;
  toggleBtn.setAttribute("aria-pressed", onMap ? "true" : "false");
  toggleBtn.title = game.i18n.localize("CPR_NCM.controls.topBarTooltip");

  const icon = document.createElement("i");
  icon.className = onMap
    ? "fa-solid fa-arrow-left"
    : "fa-solid fa-map-location-dot";
  icon.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.textContent = game.i18n.localize(
    onMap ? "CPR_NCM.controls.backToScene" : "CPR_NCM.controls.openMap",
  );

  toggleBtn.append(icon, label);
  toggleBtn.addEventListener("click", () => {
    cancelPinPlacement();
    toggleNightCityScene();
  });
  dock.append(toggleBtn);

  if (canAdd) {
    const pinBtn = document.createElement("button");
    pinBtn.type = "button";
    pinBtn.className = `cpr-ncm-topbar-btn cpr-ncm-topbar-pin${placing ? " is-placing" : ""}`;
    pinBtn.setAttribute("aria-pressed", placing ? "true" : "false");
    pinBtn.title = game.i18n.localize("CPR_NCM.controls.addPinTooltip");

    const pinIcon = document.createElement("i");
    pinIcon.className = placing
      ? "fa-solid fa-xmark"
      : "fa-solid fa-location-dot";
    pinIcon.setAttribute("aria-hidden", "true");

    const pinLabel = document.createElement("span");
    pinLabel.textContent = game.i18n.localize(
      placing ? "CPR_NCM.controls.cancelPin" : "CPR_NCM.controls.addPin",
    );

    pinBtn.append(pinIcon, pinLabel);
    pinBtn.addEventListener("click", () => {
      startPinPlacement();
    });
    dock.append(pinBtn);
  }
}
