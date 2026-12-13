/**
 * Core module constants, virtual canvas dimensions, and configuration defaults.
 */

export const MODULE_ID = "cpr-night-city-map";
export const SOCKET_CHANNEL = `module.${MODULE_ID}`;
export const APP_ID = "cpr-night-city-map-app";

export const DEFAULT_PIGGYBACK_URL =
  "https://maps.piggyback.com/cyberpunk-2077/maps/night-city";

/** Virtual coordinate space for the tactical Night City vector atlas & custom images. */
export const MAP_WIDTH = 2400;
export const MAP_HEIGHT = 1800;

export const VIEWPORT_LIMITS = Object.freeze({
  minScale: 0.45,
  maxScale: 4.5,
  zoomStep: 1.24,
  wheelStep: 1.14,
  dragThresholdPx: 5,
});

export const VIEW_MODES = Object.freeze({
  TACTICAL: "tactical",
  PIGGYBACK: "piggyback",
});

export const PERMISSION_MODES = Object.freeze({
  GM_ONLY: "gm",
  PLAYER_OWN: "own",
  COLLABORATIVE: "all",
});

export const PIN_STATUSES = Object.freeze([
  { id: "active", labelKey: "CPR_NCM.status.active", color: "#00f0ff" },
  { id: "rumor", labelKey: "CPR_NCM.status.rumor", color: "#fcee0a" },
  { id: "hostile", labelKey: "CPR_NCM.status.hostile", color: "#ff003c" },
  { id: "completed", labelKey: "CPR_NCM.status.completed", color: "#00ff9d" },
]);

export const DEFAULT_LAYERS = Object.freeze({
  grid: true,
  districts: true,
  highways: true,
  ncart: true,
  labels: true,
  pinLabels: true,
});

export const SETTINGS_KEYS = Object.freeze({
  PINS: "pins",
  PINS_SEEDED: "pinsSeeded",
  PLAYER_PERMISSION: "playerPermission",
  CUSTOM_MAP_IMAGE: "customMapImage",
  PIGGYBACK_URL: "piggybackUrl",
  DEFAULT_VIEW_MODE: "defaultViewMode",
  SHOW_PIN_LABELS: "showPinLabels",
  SHOW_TOP_BAR_BUTTON: "showTopBarButton",
});
