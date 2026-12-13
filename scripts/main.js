/**
 * Module entrypoint for `cpr-night-city-map` (Foundry VTT v14).
 * Wires settings, keybindings, UI hooks, templates, starter pins, socket sync,
 * and exposes a clean public API at `game.modules.get("cpr-night-city-map").api`.
 */

import { MODULE_ID } from "./data/constants.js";
import { registerModuleSettings } from "./settings.js";
import { registerKeybindings, registerUiHooks } from "./hooks.js";
import {
  ensureStarterPinsSeeded,
  getStoredPins,
} from "./state/pin-store.js";
import {
  broadcastPing,
  deletePin,
  registerSocketListener,
  savePin,
} from "./state/socket-sync.js";
import NightCityMapApp from "./app/night-city-map-app.js";

const TEMPLATE_PATHS = [
  `modules/${MODULE_ID}/templates/night-city-map.hbs`,
  `modules/${MODULE_ID}/templates/partials/toolbar.hbs`,
  `modules/${MODULE_ID}/templates/partials/sidebar.hbs`,
  `modules/${MODULE_ID}/templates/partials/tactical-stage.hbs`,
  `modules/${MODULE_ID}/templates/partials/piggyback-stage.hbs`,
  `modules/${MODULE_ID}/templates/partials/pin-drawer.hbs`,
];

Hooks.once("init", () => {
  registerModuleSettings();
  registerKeybindings();
  registerUiHooks();

  foundry.applications.handlebars.loadTemplates(TEMPLATE_PATHS);

  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    mod.api = Object.freeze({
      open: (options) => NightCityMapApp.open(options),
      toggle: () => NightCityMapApp.toggle(),
      focusPin: (pinId) => NightCityMapApp.open({ focusPinId: pinId }),
      getPins: () => getStoredPins(),
      addPin: (pin) => savePin(pin),
      deletePin: (pinId) => deletePin(pinId),
      ping: (payload) => broadcastPing(payload),
      AppClass: NightCityMapApp,
    });
  }
});

Hooks.once("ready", async () => {
  registerSocketListener();
  await ensureStarterPinsSeeded();
  Hooks.callAll("cprNcmSyncTopBar");
});
