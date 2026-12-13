/**
 * Foundry VTT v14 lifecycle, Scene Controls, and keybinding hooks.
 */

import { MODULE_ID } from "./data/constants.js";
import {
  ensureNotesDisplayEnabled,
  isViewingNightCity,
  toggleNightCityScene,
} from "./scene/night-city-scene.js";
import { cancelPinPlacement, startPinPlacement } from "./scene/pin-creator.js";
import { syncTopBarDock } from "./ui/top-bar.js";

/**
 * Register the `Shift + M` keybinding to jump straight to Night City and back.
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
      cancelPinPlacement();
      toggleNightCityScene();
      return true;
    },
    precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL,
  });
}

/**
 * Attach Foundry v14 UI and canvas lifecycle hooks.
 */
export function registerUiHooks() {
  Hooks.on("ready", () => {
    syncTopBarDock();
  });

  Hooks.on("cprNcmSyncTopBar", () => {
    syncTopBarDock();
  });

  Hooks.on("canvasReady", async () => {
    cancelPinPlacement();
    if (isViewingNightCity()) {
      await ensureNotesDisplayEnabled();
    }
    syncTopBarDock();
  });

  Hooks.on("getSceneControlButtons", (controls) => {
    if (!controls || typeof controls !== "object") return;

    const openTool = {
      name: "night-city-map",
      order: 99,
      title: "CPR_NCM.controls.openMap",
      icon: "fa-solid fa-map-location-dot",
      button: true,
      visible: true,
      onChange: () => {
        toggleNightCityScene();
      },
    };

    if (controls.tokens?.tools) {
      controls.tokens.tools["night-city-map"] = { ...openTool };
    }

    if (controls.notes?.tools) {
      controls.notes.tools["night-city-map"] = { ...openTool };
      controls.notes.tools["night-city-add-pin"] = {
        name: "night-city-add-pin",
        order: 100,
        title: "CPR_NCM.controls.addPin",
        icon: "fa-solid fa-location-dot",
        button: true,
        visible: true,
        onChange: () => {
          startPinPlacement();
        },
      };
    }
  });
}
