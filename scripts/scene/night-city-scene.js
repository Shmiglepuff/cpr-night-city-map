/**
 * Native Foundry VTT v14 Scene, JournalEntry, Map Notes, and District Drawings
 * manager for Night City. Uses Foundry's WebGL canvas directly — zero heavy HTML apps.
 */

import {
  DEFAULT_MAP_IMAGE,
  FLAGS,
  MODULE_ID,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  SETTINGS_KEYS,
} from "../data/constants.js";
import { getCategory } from "../data/categories.js";
import { DISTRICT_LABELS, NIGHT_CITY_LOCATIONS } from "../data/locations.js";

/** Remembers the last non-Night-City scene id so the top bar toggles back smoothly. */
let lastOtherSceneId = null;

/**
 * Determine whether the active language is Russian.
 *
 * @param {string} [lang]
 * @returns {"ru"|"en"}
 */
export function resolveLang(lang) {
  const code = String(lang ?? globalThis.game?.i18n?.lang ?? "en").toLowerCase();
  return code.startsWith("ru") ? "ru" : "en";
}

/**
 * Find the world's Night City Scene by module flag.
 *
 * @returns {Scene|null}
 */
export function findNightCityScene() {
  return (
    game.scenes?.find((s) => Boolean(s.getFlag(MODULE_ID, FLAGS.IS_SCENE))) ??
    null
  );
}

/**
 * Find the world's Night City Locations JournalEntry by module flag.
 *
 * @returns {JournalEntry|null}
 */
export function findNightCityJournal() {
  return (
    game.journal?.find((j) => Boolean(j.getFlag(MODULE_ID, FLAGS.IS_JOURNAL))) ??
    null
  );
}

/**
 * Check whether the user is currently viewing the Night City Scene.
 *
 * @returns {boolean}
 */
export function isViewingNightCity() {
  const viewed = canvas?.scene ?? game.scenes?.viewed ?? null;
  return Boolean(viewed?.getFlag(MODULE_ID, FLAGS.IS_SCENE));
}

/**
 * Escape arbitrary text safely for Journal HTML content.
 *
 * @param {unknown} text
 * @returns {string}
 */
function escapeText(text) {
  if (typeof globalThis.foundry?.utils?.escapeHTML === "function") {
    return globalThis.foundry.utils.escapeHTML(String(text ?? ""));
  }
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Build native Foundry `Drawing` text labels for Night City districts.
 *
 * @param {"ru"|"en"} lang
 * @returns {Array<object>}
 */
export function buildDistrictDrawings(lang = "en", authorId = null) {
  const author = authorId || globalThis.game?.user?.id || undefined;
  return DISTRICT_LABELS.map((d) => ({
    ...(author ? { author } : {}),
    x: d.x,
    y: d.y,
    shape: {
      type: "r",
      width: d.width,
      height: 56,
    },
    strokeWidth: 0,
    strokeAlpha: 0,
    fillType: 0,
    fillAlpha: 0,
    text: d[lang] ?? d.en,
    fontFamily: "Tektur",
    fontSize: d.fontSize,
    textColor: d.color,
    textAlpha: 0.72,
    locked: true,
    flags: {
      [MODULE_ID]: {
        [FLAGS.DISTRICT_LABEL]: d.id,
      },
    },
  }));
}

/**
 * Build a Foundry VTT v14 native `Scene` creation payload (with v14 `levels`
 * schema, gridless km scale, disabled fog, global bright illumination, and
 * observer ownership for all players).
 *
 * @param {object} [options]
 * @param {string} [options.imageSrc]
 * @param {"ru"|"en"} [options.lang]
 * @param {boolean} [options.showDistrictLabels=true]
 * @returns {object}
 */
export function buildNightCitySceneData(options = {}) {
  const lang = resolveLang(options.lang);
  const imageSrc =
    String(options.imageSrc || DEFAULT_MAP_IMAGE).trim() || DEFAULT_MAP_IMAGE;
  const showLabels = options.showDistrictLabels !== false;

  const title = lang === "ru" ? "Найт-Сити" : "Night City";
  const levelName = lang === "ru" ? "Карта города" : "City Map";
  const observer = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OBSERVER ?? 2;
  const fogDisabled = globalThis.CONST?.FOG_EXPLORATION_MODES?.DISABLED ?? 0;
  const gridless = globalThis.CONST?.GRID_TYPES?.GRIDLESS ?? 0;

  return {
    name: title,
    navName: title,
    navigation: true,
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    padding: 0,
    initial: {
      x: Math.round(SCENE_WIDTH / 2),
      y: Math.round(SCENE_HEIGHT / 2),
      scale: 0.65,
    },
    grid: {
      type: gridless,
      size: 100,
      distance: 0.5,
      units: "km",
      alpha: 0,
    },
    tokenVision: false,
    fog: {
      mode: fogDisabled,
    },
    environment: {
      darknessLevel: 0,
      globalLight: {
        enabled: true,
        bright: true,
      },
    },
    levels: [
      {
        name: levelName,
        elevation: { bottom: 0, top: 20 },
        background: {
          src: imageSrc,
          color: "#05070c",
          tint: "#ffffff",
        },
      },
    ],
    drawings: showLabels
      ? buildDistrictDrawings(lang, options.authorId)
      : [],
    ownership: {
      default: observer,
    },
    flags: {
      [MODULE_ID]: {
        [FLAGS.IS_SCENE]: true,
      },
    },
  };
}

/**
 * Build a Foundry `JournalEntryPage` payload for a Night City map location.
 *
 * @param {object} options
 * @param {string} options.name
 * @param {string} [options.district]
 * @param {string} [options.notes]
 * @param {string} [options.category]
 * @param {string} [options.locationId]
 * @param {boolean} [options.gmOnly]
 * @param {string} [options.authorId]
 * @returns {object}
 */
export function buildLocationPageData(options) {
  const observer = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OBSERVER ?? 2;
  const none = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.NONE ?? 0;
  const owner = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;

  const districtHtml = options.district
    ? `<p><em>${escapeText(options.district)}</em></p>`
    : "";
  const bodyHtml = options.notes
    ? `<p>${escapeText(options.notes).replaceAll("\n", "<br>")}</p>`
    : "<p></p>";

  const ownership = { default: options.gmOnly ? none : observer };
  if (options.authorId) {
    ownership[options.authorId] = owner;
  }

  return {
    name: String(options.name || "Night City Marker").trim().slice(0, 120),
    type: "text",
    text: {
      content: `${districtHtml}${bodyHtml}`,
      format: 1,
    },
    ownership,
    flags: {
      [MODULE_ID]: {
        [FLAGS.LOCATION_ID]: options.locationId ?? "",
        [FLAGS.AUTHOR_ID]: options.authorId ?? "",
        category: options.category ?? "note",
      },
    },
  };
}

/**
 * Build a Foundry VTT v14 native `Note` (Map Pin) payload linked to a JournalEntry page.
 *
 * @param {object} options
 * @param {string} options.entryId
 * @param {string} options.pageId
 * @param {number} options.x
 * @param {number} options.y
 * @param {string} options.name
 * @param {string} [options.category]
 * @param {string} [options.locationId]
 * @param {string} [options.authorId]
 * @returns {object}
 */
export function buildNoteData(options) {
  const cat = getCategory(options.category);
  const bottomAnchor = globalThis.CONST?.TEXT_ANCHOR_POINTS?.BOTTOM ?? 1;

  return {
    entryId: options.entryId,
    pageId: options.pageId,
    x: Math.round(Math.min(SCENE_WIDTH, Math.max(0, Number(options.x) || 0))),
    y: Math.round(Math.min(SCENE_HEIGHT, Math.max(0, Number(options.y) || 0))),
    iconSize: 44,
    texture: {
      src: cat.icon,
      tint: "#ffffff",
    },
    text: String(options.name || "").trim().slice(0, 120),
    fontFamily: "Jost",
    fontSize: 22,
    textAnchor: bottomAnchor,
    textColor: "#edf4ff",
    global: true,
    flags: {
      [MODULE_ID]: {
        [FLAGS.LOCATION_ID]: options.locationId ?? "",
        [FLAGS.AUTHOR_ID]: options.authorId ?? "",
        category: cat.id,
      },
    },
  };
}

/**
 * Ensure the world has a native Night City Scene, linked JournalEntry, and
 * starter Map Notes. Runs safely on the single active GM client.
 *
 * @param {{ seedMissingPins?: boolean }} [options]
 * @returns {Promise<{ scene: Scene|null, journal: JournalEntry|null }>}
 */
export async function ensureNightCityMap({ seedMissingPins = true } = {}) {
  let scene = findNightCityScene();
  let journal = findNightCityJournal();

  if (!game.user?.isGM) {
    return { scene, journal };
  }

  const lang = resolveLang();
  const observer = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
  const customImage = String(
    game.settings.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_MAP_IMAGE) || "",
  ).trim();
  const showLabels = Boolean(
    game.settings.get(MODULE_ID, SETTINGS_KEYS.SHOW_DISTRICT_LABELS),
  );

  if (!journal) {
    const journalName =
      lang === "ru" ? "Найт-Сити — Локации" : "Night City — Locations";
    journal = await JournalEntry.create({
      name: journalName,
      ownership: { default: observer },
      flags: {
        [MODULE_ID]: {
          [FLAGS.IS_JOURNAL]: true,
        },
      },
    });
  }

  const createdFreshScene = !scene;
  if (!scene) {
    scene = await Scene.create(
      buildNightCitySceneData({
        imageSrc: customImage || DEFAULT_MAP_IMAGE,
        lang,
        showDistrictLabels: showLabels,
        authorId: game.user?.id,
      }),
    );
  }

  if (scene && journal && (createdFreshScene || (seedMissingPins && scene.notes.size === 0))) {
    await seedStarterLocations(scene, journal, lang);
  }

  return { scene, journal };
}

/**
 * Populate starter Night City landmarks as native Journal pages + Map Notes,
 * skipping any `locationId` already present on the scene.
 *
 * @param {Scene} scene
 * @param {JournalEntry} journal
 * @param {"ru"|"en"} [lang]
 * @returns {Promise<number>} Number of newly created pins
 */
export async function seedStarterLocations(scene, journal, lang = resolveLang()) {
  const existingNoteIds = new Set(
    scene.notes
      .map((n) => n.getFlag(MODULE_ID, FLAGS.LOCATION_ID))
      .filter(Boolean),
  );

  const missing = NIGHT_CITY_LOCATIONS.filter(
    (loc) => !existingNoteIds.has(loc.id),
  );
  if (missing.length === 0) return 0;

  const existingPagesByLoc = new Map();
  for (const page of journal.pages) {
    const locId = page.getFlag(MODULE_ID, FLAGS.LOCATION_ID);
    if (locId) existingPagesByLoc.set(locId, page);
  }

  const pagesToCreate = [];
  for (const loc of missing) {
    if (!existingPagesByLoc.has(loc.id)) {
      pagesToCreate.push(
        buildLocationPageData({
          name: loc.name[lang] ?? loc.name.en,
          district: loc.district[lang] ?? loc.district.en,
          notes: loc.notes[lang] ?? loc.notes.en,
          category: loc.category,
          locationId: loc.id,
          gmOnly: false,
        }),
      );
    }
  }

  if (pagesToCreate.length > 0) {
    const createdPages = await journal.createEmbeddedDocuments(
      "JournalEntryPage",
      pagesToCreate,
    );
    for (const page of createdPages) {
      const locId = page.getFlag(MODULE_ID, FLAGS.LOCATION_ID);
      if (locId) existingPagesByLoc.set(locId, page);
    }
  }

  const notesToCreate = missing
    .map((loc) => {
      const page = existingPagesByLoc.get(loc.id);
      if (!page) return null;
      return buildNoteData({
        entryId: journal.id,
        pageId: page.id,
        x: loc.x,
        y: loc.y,
        name: loc.name[lang] ?? loc.name.en,
        category: loc.category,
        locationId: loc.id,
      });
    })
    .filter(Boolean);

  if (notesToCreate.length > 0) {
    await scene.createEmbeddedDocuments("Note", notesToCreate);
  }
  return notesToCreate.length;
}

/**
 * Update the Night City Scene background image when the GM changes the setting.
 *
 * @param {string} imageSrc
 * @returns {Promise<void>}
 */
export async function syncSceneBackground(imageSrc) {
  if (!game.user?.isGM) return;
  const scene = findNightCityScene();
  if (!scene) return;
  const src = String(imageSrc || DEFAULT_MAP_IMAGE).trim() || DEFAULT_MAP_IMAGE;
  const level = scene.initialLevel ?? scene.levels?.contents?.[0];
  if (level) {
    await level.update({ "background.src": src });
  }
}

/**
 * Toggle visibility of native district text drawings on the Night City Scene.
 *
 * @param {boolean} show
 * @returns {Promise<void>}
 */
export async function syncDistrictLabels(show) {
  if (!game.user?.isGM) return;
  const scene = findNightCityScene();
  if (!scene) return;
  const existing = scene.drawings.filter((d) =>
    Boolean(d.getFlag(MODULE_ID, FLAGS.DISTRICT_LABEL)),
  );
  if (show && existing.length === 0) {
    await scene.createEmbeddedDocuments(
      "Drawing",
      buildDistrictDrawings(resolveLang(), game.user?.id),
    );
    return;
  }
  if (existing.length > 0) {
    await scene.updateEmbeddedDocuments(
      "Drawing",
      existing.map((d) => ({ _id: d.id, hidden: !show })),
    );
  }
}

/**
 * Ensure native Foundry Map Notes pins are visible when viewing Night City.
 */
export async function ensureNotesDisplayEnabled() {
  try {
    if (!game.settings.get("core", "notesDisplayToggle")) {
      await game.settings.set("core", "notesDisplayToggle", true);
    }
  } catch {
    // Ignore if setting is unavailable during early initialization.
  }
}

/**
 * Open the Night City Scene on Foundry's native WebGL canvas, or return to the
 * previous scene if already viewing Night City.
 *
 * @returns {Promise<Scene|null>}
 */
export async function toggleNightCityScene() {
  if (isViewingNightCity()) {
    const backScene =
      (lastOtherSceneId && game.scenes.get(lastOtherSceneId)) ||
      game.scenes.active ||
      game.scenes.find((s) => !s.getFlag(MODULE_ID, FLAGS.IS_SCENE));
    if (backScene) {
      await backScene.view();
      return backScene;
    }
    return null;
  }

  return openNightCityScene();
}

/**
 * Switch Foundry's native canvas straight to the Night City Scene.
 *
 * @returns {Promise<Scene|null>}
 */
export async function openNightCityScene() {
  const current = canvas?.scene ?? game.scenes?.viewed ?? null;
  if (current && !current.getFlag(MODULE_ID, FLAGS.IS_SCENE)) {
    lastOtherSceneId = current.id;
  }

  const { scene } = await ensureNightCityMap({ seedMissingPins: true });
  if (!scene) {
    ui.notifications?.warn(game.i18n.localize("CPR_NCM.toast.sceneNotReady"));
    return null;
  }

  await ensureNotesDisplayEnabled();
  await scene.view();
  return scene;
}
