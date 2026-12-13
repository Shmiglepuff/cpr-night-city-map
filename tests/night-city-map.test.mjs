import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_MAP_IMAGE,
  MODULE_ID,
  SCENE_HEIGHT,
  SCENE_WIDTH,
} from "../scripts/data/constants.js";
import {
  getCategory,
  isValidCategory,
  PIN_CATEGORIES,
} from "../scripts/data/categories.js";
import { DISTRICT_LABELS, NIGHT_CITY_LOCATIONS } from "../scripts/data/locations.js";
import {
  buildDistrictDrawings,
  buildLocationPageData,
  buildNightCitySceneData,
  buildNoteData,
} from "../scripts/scene/night-city-scene.js";

const rootDir = path.resolve(import.meta.dirname, "..");

describe("Assets & Pin Categories Integrity", () => {
  it("bundles the main Night City artwork image and all 11 SVG pin icons on disk", () => {
    const mapRel = DEFAULT_MAP_IMAGE.replace(`modules/${MODULE_ID}/`, "");
    const mapAbs = path.join(rootDir, mapRel);
    assert.ok(fs.existsSync(mapAbs), `Missing map image at ${mapAbs}`);
    assert.ok(fs.statSync(mapAbs).size > 100_000, "Map image should be high quality");

    assert.equal(PIN_CATEGORIES.length, 11);
    for (const cat of PIN_CATEGORIES) {
      const rel = cat.icon.replace(`modules/${MODULE_ID}/`, "");
      const abs = path.join(rootDir, rel);
      assert.ok(fs.existsSync(abs), `Missing SVG icon: ${abs}`);
      const svg = fs.readFileSync(abs, "utf8");
      assert.ok(svg.includes("<svg") && svg.includes("</svg>"));
    }

    assert.equal(getCategory("nonexistent").id, "note");
    assert.equal(isValidCategory("ripperdoc"), true);
  });
});

describe("Night City Locations & District Labels", () => {
  it("keeps all 20 starter locations inside canvas bounds with bilingual EN/RU text", () => {
    assert.equal(NIGHT_CITY_LOCATIONS.length, 20);
    const seen = new Set();
    for (const loc of NIGHT_CITY_LOCATIONS) {
      assert.ok(!seen.has(loc.id), `Duplicate location id: ${loc.id}`);
      seen.add(loc.id);
      assert.ok(isValidCategory(loc.category), `Invalid category: ${loc.category}`);
      assert.ok(loc.x > 0 && loc.x < SCENE_WIDTH, `x out of bounds for ${loc.id}`);
      assert.ok(loc.y > 0 && loc.y < SCENE_HEIGHT, `y out of bounds for ${loc.id}`);
      assert.ok(loc.name.en && loc.name.ru);
      assert.ok(loc.district.en && loc.district.ru);
      assert.ok(loc.notes.en && loc.notes.ru);
    }
  });

  it("keeps all 9 district labels inside canvas bounds with bilingual EN/RU titles", () => {
    assert.equal(DISTRICT_LABELS.length, 9);
    const drawings = buildDistrictDrawings("ru");
    assert.equal(drawings.length, 9);
    for (const d of drawings) {
      assert.ok(d.x >= 0 && d.x < SCENE_WIDTH);
      assert.ok(d.y >= 0 && d.y < SCENE_HEIGHT);
      assert.equal(d.locked, true);
      assert.ok(d.text.length > 2);
    }
  });
});

describe("Foundry VTT v14 Native Scene, Page & Note Builders", () => {
  it("builds a v14-native Scene payload with levels, gridless km scale, and disabled fog", () => {
    const scene = buildNightCitySceneData({ lang: "ru", showDistrictLabels: true });
    assert.equal(scene.name, "Найт-Сити");
    assert.equal(scene.width, SCENE_WIDTH);
    assert.equal(scene.height, SCENE_HEIGHT);
    assert.equal(scene.padding, 0);
    assert.equal(scene.grid.type, 0);
    assert.equal(scene.grid.units, "km");
    assert.equal(scene.tokenVision, false);
    assert.equal(scene.fog.mode, 0);
    assert.equal(scene.environment.globalLight.enabled, true);
    assert.equal(scene.levels.length, 1);
    assert.equal(scene.levels[0].background.src, DEFAULT_MAP_IMAGE);
    assert.equal(scene.drawings.length, 9);
  });

  it("escapes user HTML cleanly in JournalEntryPage content and honors GM-only ownership", () => {
    const gmPage = buildLocationPageData({
      name: "Secret",
      notes: '<script>alert("xss")</script>\nLine 2',
      category: "corp",
      gmOnly: true,
      authorId: "gm123",
    });
    assert.ok(!gmPage.text.content.includes("<script>"));
    assert.ok(gmPage.text.content.includes("&lt;script&gt;"));
    assert.ok(gmPage.text.content.includes("<br>Line 2"));
    assert.equal(gmPage.ownership.default, 0);
    assert.equal(gmPage.ownership.gm123, 3);

    const publicPage = buildLocationPageData({
      name: "Afterlife",
      notes: "Safe bar",
      gmOnly: false,
      authorId: "player1",
    });
    assert.equal(publicPage.ownership.default, 2);
    assert.equal(publicPage.ownership.player1, 3);
  });

  it("builds clamped global native Note payloads with custom SVG icons", () => {
    const note = buildNoteData({
      entryId: "journal000000001",
      pageId: "page000000000001",
      x: 99999,
      y: -25,
      name: "Edge Marker",
      category: "gig",
    });
    assert.equal(note.x, SCENE_WIDTH);
    assert.equal(note.y, 0);
    assert.equal(note.global, true);
    assert.ok(note.iconSize >= 32);
    assert.ok(note.texture.src.endsWith("/assets/icons/gig.svg"));
  });
});
