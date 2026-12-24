/**
 * Core constants for the Three.js 3D Night City Interactive Map (Foundry VTT v14).
 */

export const MODULE_ID = "cpr-night-city-map";
export const SOCKET_CHANNEL = `module.${MODULE_ID}`;
export const MAP_ASSET_VERSION = "4.16.0";
export const DEFAULT_MAP_IMAGE = `modules/${MODULE_ID}/assets/night-city-map.jpg`;
export const OVERVIEW_IMAGE = `modules/${MODULE_ID}/assets/overview.webp`;
export const TACTICAL_MAP_IMAGE = `modules/${MODULE_ID}/assets/night-city-map-tactical.jpg`;

export const SETTINGS_KEYS = Object.freeze({
  MOOD: "cityMood",
  PLAN: "operationPlan",
  LAYERS: "publicLayers",
  MODE: "displayMode",
  ECONOMY: "economy",
  PINS: "pins",
  PINS_SEEDED: "pinsSeeded",
  SEED_VERSION: "seedVersion",
  ALLOW_PLAYER_PINS: "allowPlayerPins",
  SHOW_TOP_BAR_BUTTON: "showTopBarButton",
  CUSTOM_MAP_IMAGE: "customMapImage",
  DISTRICT_PALETTE: "districtPalette",
});
