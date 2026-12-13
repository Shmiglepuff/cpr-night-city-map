/**
 * Module settings registration for Foundry VTT v14.
 */

import {
  APP_ID,
  DEFAULT_PIGGYBACK_URL,
  MODULE_ID,
  PERMISSION_MODES,
  SETTINGS_KEYS,
  VIEW_MODES,
} from "./data/constants.js";

/**
 * Notify the open Night City Map window whenever world/client settings update.
 */
function notifyOpenApp() {
  const app = foundry.applications.instances?.get(APP_ID);
  app?.refreshFromSettings?.();
  Hooks.callAll("cprNcmSyncTopBar");
}

/**
 * Register all world & client settings during Foundry `init`.
 */
export function registerModuleSettings() {
  game.settings.register(MODULE_ID, SETTINGS_KEYS.PINS, {
    scope: "world",
    config: false,
    type: Array,
    default: [],
    onChange: notifyOpenApp,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.PINS_SEEDED, {
    scope: "world",
    config: false,
    type: Boolean,
    default: false,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.PLAYER_PERMISSION, {
    name: "CPR_NCM.settings.playerPermission.name",
    hint: "CPR_NCM.settings.playerPermission.hint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      [PERMISSION_MODES.GM_ONLY]: "CPR_NCM.settings.playerPermission.gm",
      [PERMISSION_MODES.PLAYER_OWN]: "CPR_NCM.settings.playerPermission.own",
      [PERMISSION_MODES.COLLABORATIVE]: "CPR_NCM.settings.playerPermission.all",
    },
    default: PERMISSION_MODES.PLAYER_OWN,
    onChange: notifyOpenApp,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE, {
    name: "CPR_NCM.settings.customMapImage.name",
    hint: "CPR_NCM.settings.customMapImage.hint",
    scope: "world",
    config: true,
    type: String,
    default: "",
    filePicker: "image",
    onChange: notifyOpenApp,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.PIGGYBACK_URL, {
    name: "CPR_NCM.settings.piggybackUrl.name",
    hint: "CPR_NCM.settings.piggybackUrl.hint",
    scope: "world",
    config: true,
    type: String,
    default: DEFAULT_PIGGYBACK_URL,
    onChange: notifyOpenApp,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.DEFAULT_VIEW_MODE, {
    name: "CPR_NCM.settings.defaultViewMode.name",
    hint: "CPR_NCM.settings.defaultViewMode.hint",
    scope: "client",
    config: true,
    type: String,
    choices: {
      [VIEW_MODES.TACTICAL]: "CPR_NCM.mode.tactical",
      [VIEW_MODES.PIGGYBACK]: "CPR_NCM.mode.piggyback",
    },
    default: VIEW_MODES.TACTICAL,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.SHOW_PIN_LABELS, {
    name: "CPR_NCM.settings.showPinLabels.name",
    hint: "CPR_NCM.settings.showPinLabels.hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: notifyOpenApp,
  });

  game.settings.register(MODULE_ID, SETTINGS_KEYS.SHOW_TOP_BAR_BUTTON, {
    name: "CPR_NCM.settings.showTopBarButton.name",
    hint: "CPR_NCM.settings.showTopBarButton.hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => {
      Hooks.callAll("cprNcmSyncTopBar");
    },
  });
}
