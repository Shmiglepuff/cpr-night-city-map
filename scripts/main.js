/**
 * Entrypoint for `cpr-night-city-map` v2.0.0 — Native Foundry VTT v14 Canvas
 * Night City Interactive Map with bespoke cartographic art & native Map Notes.
 */

import { MODULE_ID } from "./data/constants.js";
import { registerModuleSettings } from "./settings.js";
import { registerKeybindings, registerUiHooks } from "./hooks.js";
import {
  ensureNightCityMap,
  findNightCityJournal,
  findNightCityScene,
  openNightCityScene,
  seedStarterLocations,
  toggleNightCityScene,
} from "./scene/night-city-scene.js";
import { createNativePin, startPinPlacement } from "./scene/pin-creator.js";
import { registerSocketListener } from "./scene/socket-sync.js";
import { syncTopBarDock } from "./ui/top-bar.js";

Hooks.once("init", () => {
  registerModuleSettings();
  registerKeybindings();
  registerUiHooks();

  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    mod.api = Object.freeze({
      open: () => openNightCityScene(),
      toggle: () => toggleNightCityScene(),
      placePin: () => startPinPlacement(),
      createPin: (pin) => createNativePin(pin),
      getScene: () => findNightCityScene(),
      getJournal: () => findNightCityJournal(),
      ensureMap: (opts) => ensureNightCityMap(opts),
      restoreLandmarks: async () => {
        const { scene, journal } = await ensureNightCityMap({
          seedMissingPins: false,
        });
        if (!scene || !journal) return 0;
        return seedStarterLocations(scene, journal);
      },
    });
  }
});

Hooks.once("ready", async () => {
  registerSocketListener();
  if (game.users.activeGM === game.user) {
    await ensureNightCityMap({ seedMissingPins: true });
  }
  syncTopBarDock();
});
