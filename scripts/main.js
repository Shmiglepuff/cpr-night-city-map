/**
 * Entrypoint for `cpr-night-city-map` v3.0.0 — Real-Time 3D WebGL2 Night City
 * Interactive Map built with Three.js for Foundry VTT v14.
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
import nightCityOverlay from "./ui/map-overlay.js";
import { syncTopBarDock } from "./ui/top-bar.js";

Hooks.once("init", () => {
  registerModuleSettings();
  registerKeybindings();
  registerUiHooks();

  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    mod.api = Object.freeze({
      open: (opts) => nightCityOverlay.open(opts),
      close: () => nightCityOverlay.close(),
      toggle: () => nightCityOverlay.toggle(),
      focusPin: (pinId) => nightCityOverlay.open({ focusPinId: pinId }),
      getPins: () => getStoredPins(),
      savePin: (pin) => savePin(pin),
      deletePin: (pinId) => deletePin(pinId),
      ping: (payload) => broadcastPing(payload),
    });
  }
});

Hooks.once("ready", async () => {
  registerSocketListener();
  await ensureStarterPinsSeeded();
  syncTopBarDock();
});
