/**
 * Module settings registration for Foundry VTT v14.
 */

import { MODULE_ID, SETTINGS_KEYS } from "./data/constants.js";
import nightCityOverlay from "./ui/map-overlay.js";

export function registerModuleSettings() {
  game.settings.register(MODULE_ID, SETTINGS_KEYS.PINS, {
    scope: "world",
    config: false,
    type: Array,
    default: [],
    onChange: () => {
      nightCityOverlay.refreshPins();
    },
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.PINS_SEEDED, {
    scope: "world",
    config: false,
    type: Boolean,
    default: false,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.SEED_VERSION, {
    scope: "world",
    config: false,
    type: Number,
    default: 0,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.ALLOW_PLAYER_PINS, {
    name: "CPR_NCM.settings.allowPlayerPins.name",
    hint: "CPR_NCM.settings.allowPlayerPins.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE, {
    name: "CPR_NCM.settings.customMapImage.name",
    hint: "CPR_NCM.settings.customMapImage.hint",
    scope: "world",
    config: true,
    type: String,
    default: "",
    filePicker: "image",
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

  game.settings.register(MODULE_ID, SETTINGS_KEYS.DISTRICT_PALETTE, {
    scope: "world",
    config: false,
    type: Object,
    default: {},
    onChange: () => {
      nightCityOverlay.refreshDistrictPalette();
    },
  });
}
