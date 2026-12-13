/**
 * Module settings registration for Foundry VTT v14.
 */

import { MODULE_ID, SETTINGS_KEYS } from "./data/constants.js";
import {
  syncDistrictLabels,
  syncSceneBackground,
} from "./scene/night-city-scene.js";

/**
 * Register concise module settings during Foundry `init`.
 */
export function registerModuleSettings() {
  game.settings.register(MODULE_ID, SETTINGS_KEYS.ALLOW_PLAYER_PINS, {
    name: "CPR_NCM.settings.allowPlayerPins.name",
    hint: "CPR_NCM.settings.allowPlayerPins.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => Hooks.callAll("cprNcmSyncTopBar"),
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.SHOW_DISTRICT_LABELS, {
    name: "CPR_NCM.settings.showDistrictLabels.name",
    hint: "CPR_NCM.settings.showDistrictLabels.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: (value) => {
      syncDistrictLabels(Boolean(value));
    },
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE, {
    name: "CPR_NCM.settings.customMapImage.name",
    hint: "CPR_NCM.settings.customMapImage.hint",
    scope: "world",
    config: true,
    type: String,
    default: "",
    filePicker: "image",
    onChange: (value) => {
      syncSceneBackground(value);
    },
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.SHOW_TOP_BAR_BUTTON, {
    name: "CPR_NCM.settings.showTopBarButton.name",
    hint: "CPR_NCM.settings.showTopBarButton.hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => Hooks.callAll("cprNcmSyncTopBar"),
  });
}
