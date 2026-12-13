/**
 * Core constants for the Native Canvas Night City Map module (Foundry VTT v14).
 */

export const MODULE_ID = "cpr-night-city-map";
export const SOCKET_CHANNEL = `module.${MODULE_ID}`;

export const DEFAULT_MAP_IMAGE = `modules/${MODULE_ID}/assets/night-city-map.jpg`;

/**
 * Exact 2:1 coordinate scale of the 1344x756 cartographic artwork so native
 * Foundry Map Notes (44px SVG icons) and text labels render razor-sharp.
 */
export const SCENE_WIDTH = 2688;
export const SCENE_HEIGHT = 1512;

export const FLAGS = Object.freeze({
  IS_SCENE: "isNightCityScene",
  IS_JOURNAL: "isNightCityJournal",
  LOCATION_ID: "locationId",
  DISTRICT_LABEL: "districtLabel",
  AUTHOR_ID: "authorId",
});

export const SETTINGS_KEYS = Object.freeze({
  ALLOW_PLAYER_PINS: "allowPlayerPins",
  SHOW_TOP_BAR_BUTTON: "showTopBarButton",
  CUSTOM_MAP_IMAGE: "customMapImage",
  SHOW_DISTRICT_LABELS: "showDistrictLabels",
});
