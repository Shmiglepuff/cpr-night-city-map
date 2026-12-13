/**
 * Foundry VTT v14 UI integration hooks:
 * - Centered top-bar launcher docked inside `#ui-top` (always visible above canvas)
 * - Scene Controls toolbar buttons (Tokens & Notes layers via v14 Record API)
 * - Scene & Journal sidebar directory launch buttons (deduplicated with system integration)
 * - Keybinding (`Shift + M`) for instant map toggle
 */

import { APP_ID, MODULE_ID, SETTINGS_KEYS } from "./data/constants.js";
import { getStoredPins } from "./state/pin-store.js";
import NightCityMapApp from "./app/night-city-map-app.js";

const LAUNCH_BUTTON_SELECTOR = "[data-cpr-ncm-launch]";
const TOP_BAR_SELECTOR = "[data-cpr-ncm-topbar]";

/**
 * Compute how many pins are visible to the current user for the top-bar badge.
 *
 * @returns {number}
 */
function countVisiblePins() {
  const isGM = Boolean(game.user?.isGM);
  return getStoredPins().filter((pin) => !pin.gmOnly || isGM).length;
}

/**
 * Mount or synchronize the docked top-bar Night City Map launcher in `#ui-top`.
 * Replaces any placeholder injected by the system hook so there is always at most
 * one top-bar launcher with live pin count & open-state highlighting.
 */
export function syncTopBarLauncher() {
  const uiTop = document.getElementById("ui-top");
  if (!uiTop) return;

  const enabled = Boolean(
    game.settings.get(MODULE_ID, SETTINGS_KEYS.SHOW_TOP_BAR_BUTTON),
  );
  const existing = uiTop.querySelector(TOP_BAR_SELECTOR);

  if (!enabled) {
    existing?.remove();
    return;
  }

  let wrapper = existing;
  if (!wrapper || wrapper.dataset.cprNcmOwner !== MODULE_ID) {
    existing?.remove();
    wrapper = document.createElement("div");
    wrapper.className = "cpr-ncm-topbar-dock";
    wrapper.dataset.cprNcmTopbar = "true";
    wrapper.dataset.cprNcmOwner = MODULE_ID;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "cpr-ncm-topbar-btn";
    button.title = game.i18n.localize("CPR_NCM.controls.topBarTooltip");

    const dot = document.createElement("span");
    dot.className = "cpr-ncm-topbar-dot";
    dot.setAttribute("aria-hidden", "true");

    const icon = document.createElement("i");
    icon.className = "fa-solid fa-map-location-dot";
    icon.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.className = "cpr-ncm-topbar-label";
    label.textContent = game.i18n.localize("CPR_NCM.controls.openMap");

    const count = document.createElement("span");
    count.className = "cpr-ncm-topbar-count";
    count.dataset.cprNcmTopbarCount = "true";

    button.append(dot, icon, label, count);
    button.addEventListener("click", async () => {
      const openApp = foundry.applications.instances?.get(APP_ID);
      if (openApp?.rendered) {
        if (openApp.minimized) {
          await openApp.maximize();
          openApp.bringToFront?.();
          return;
        }
        await openApp.close();
        return;
      }
      await NightCityMapApp.open();
    });

    wrapper.append(button);
    uiTop.prepend(wrapper);
  }

  const button = wrapper.querySelector(".cpr-ncm-topbar-btn");
  const countEl = wrapper.querySelector("[data-cpr-ncm-topbar-count]");
  const isOpen = Boolean(foundry.applications.instances?.get(APP_ID)?.rendered);

  if (button) {
    button.classList.toggle("is-open", isOpen);
    button.setAttribute("aria-pressed", isOpen ? "true" : "false");
  }
  if (countEl) {
    countEl.textContent = String(countVisiblePins());
  }
}

/**
 * Inject a stylized Night City Map quick-launch button into a sidebar directory footer.
 * Deduplicated so both the standalone module and the system hook never render duplicates.
 *
 * @param {HTMLElement|jQuery} html
 */
function injectDirectoryLaunchButton(html) {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(LAUNCH_BUTTON_SELECTOR)) return;

  const container = root.querySelector(".directory-footer") ?? root;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cpr-ncm-launch-btn";
  button.dataset.cprNcmLaunch = "true";

  const icon = document.createElement("i");
  icon.className = "fa-solid fa-map-location-dot";
  icon.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.textContent = game.i18n.localize("CPR_NCM.controls.openMap");

  button.append(icon, label);
  button.addEventListener("click", () => {
    NightCityMapApp.open();
  });

  container.append(button);
}

/**
 * Register the `Shift + M` keybinding during Foundry `init`.
 */
export function registerKeybindings() {
  game.keybindings.register(MODULE_ID, "toggleNightCityMap", {
    name: "CPR_NCM.keybinding.toggleName",
    hint: "CPR_NCM.keybinding.toggleHint",
    editable: [
      {
        key: "KeyM",
        modifiers: [foundry.helpers.interaction.KeyboardManager.MODIFIER_KEYS.SHIFT],
      },
    ],
    onDown: () => {
      NightCityMapApp.toggle();
      return true;
    },
    precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL,
  });
}

/**
 * Attach Foundry v14 UI hooks for `#ui-top`, Scene Controls, and Sidebar Directories.
 */
export function registerUiHooks() {
  Hooks.on("ready", () => {
    syncTopBarLauncher();
  });

  Hooks.on("cprNcmSyncTopBar", () => {
    syncTopBarLauncher();
  });

  Hooks.on("getSceneControlButtons", (controls) => {
    if (!controls || typeof controls !== "object") return;

    const toolConfig = {
      name: "night-city-map",
      order: 99,
      title: "CPR_NCM.controls.openMap",
      icon: "fa-solid fa-map-location-dot",
      button: true,
      visible: true,
      onChange: () => {
        NightCityMapApp.open();
      },
    };

    if (controls.tokens?.tools) {
      controls.tokens.tools["night-city-map"] = { ...toolConfig };
    }
    if (controls.notes?.tools) {
      controls.notes.tools["night-city-map"] = { ...toolConfig };
    }
  });

  Hooks.on("renderSceneDirectory", (_app, html) => {
    injectDirectoryLaunchButton(html);
  });

  Hooks.on("renderJournalDirectory", (_app, html) => {
    injectDirectoryLaunchButton(html);
  });
}
