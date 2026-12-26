/**
 * Module settings registration for Foundry VTT v14.
 */

import { rebaseCalendar } from "./calendar.js";
import { MODULE_ID, SETTINGS_KEYS } from "./data/constants.js";
import nightCityOverlay from "./ui/map-loader.js";

export function registerModuleSettings() {
  const update=()=>nightCityOverlay.refreshAtlas();
  for(const [key,type,value] of [
    ["atlasView",Object,{}],["atlasColors",Object,{}],["cityZones",Array,[]],
    ["cityEpoch",Number,Date.UTC(2077,0,1)/1000],["travelRules",Object,{}]
  ])game.settings.register(MODULE_ID,key,{
    scope:key==="atlasView"?"client":"world",config:false,type,default:value,
    ...(key==="atlasView"?{}:{onChange:()=>{if(key==="cityEpoch")rebaseCalendar();update();}}),
  });
  game.settings.register(MODULE_ID, SETTINGS_KEYS.MODE, {
    scope: "client",
    config: false,
    type: String,
    default: "agent",
  });
  game.settings.register(MODULE_ID, SETTINGS_KEYS.ECONOMY, {
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    name: "CPR_NCM.map.economy",
    hint: "CPR_NCM.map.economyHint",
    onChange: (value) => nightCityOverlay.engine?.setEconomy(value),
  });
  game.settings.register(MODULE_ID, SETTINGS_KEYS.MOOD, {
    scope: "world",
    config: false,
    type: String,
    default: "normal",
    onChange: () => nightCityOverlay.refreshMood(),
  });
  game.settings.register(MODULE_ID, SETTINGS_KEYS.PLAN, {
    scope: "world",
    config: false,
    type: Array,
    default: [],
    onChange: () => nightCityOverlay.refreshPlan(),
  });
  game.settings.register(MODULE_ID, SETTINGS_KEYS.LAYERS, {
    scope: "world",
    config: false,
    type: Object,
    default: { story: false, archive: false },
    onChange: () => nightCityOverlay.refreshPins(),
  });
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
