/**
 * Foundry VTT v14 UI integration hooks:
 * - Scene Controls toolbar buttons (Tokens & Notes layers via v14 Record API)
 * - Scene & Journal sidebar directory launch buttons (deduplicated with system integration)
 * - Keybinding (`Shift + M`) for instant map toggle
 */

import { MODULE_ID } from "./data/constants.js";
import NightCityMapApp from "./app/night-city-map-app.js";

const LAUNCH_BUTTON_SELECTOR = "[data-cpr-ncm-launch]";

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
 * Attach Foundry v14 UI hooks for Scene Controls and Sidebar Directories.
 */
export function registerUiHooks() {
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
