import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_MAP_IMAGE, MODULE_ID, TACTICAL_MAP_IMAGE } from "../scripts/data/constants.js";
import { getCategory, isValidCategory, PIN_CATEGORIES } from "../scripts/data/categories.js";
import { DISTRICT_LABELS, NIGHT_CITY_LOCATIONS } from "../scripts/data/locations.js";
import {
  clampPixel,
  detectDistrict,
  MAP_PIXEL_HEIGHT,
  MAP_PIXEL_WIDTH,
  pixelToWorld,
  worldToPixel,
} from "../scripts/engine/coords.js";
import {
  CAMERA_LIMITS,
  computeAutoPolarForDistance,
} from "../scripts/engine/camera-rig.js";
import {
  buildStarterPins,
  canUserCreatePin,
  canUserModifyPin,
  mergeMissingStarterPins,
  normalizePin,
  removePinFromList,
  upsertPinInList,
} from "../scripts/state/pin-store.js";
import { getPinLodTier, resolveCp2077IconColor } from "../scripts/engine/pins-3d.js";
import {
  DEFAULT_DISTRICT_PALETTE,
  deriveDistrictShaderColors,
  DISTRICT_PALETTE_ORDER,
  DISTRICT_PALETTE_PRESETS,
  normalizeDistrictPalette,
} from "../scripts/state/district-palettes.js";

const rootDir = path.resolve(import.meta.dirname, "..");

describe("Bundled Three.js Vendor & Night City Assets", () => {
  it("bundles offline Three.js ESM files, map artwork, and all 11 SVG icons", () => {
    for (const rel of [
      "vendor/three.module.min.js",
      "vendor/three.core.min.js",
      "vendor/THREE-LICENSE",
      DEFAULT_MAP_IMAGE.replace(`modules/${MODULE_ID}/`, ""),
      TACTICAL_MAP_IMAGE.replace(`modules/${MODULE_ID}/`, ""),
    ]) {
      const abs = path.join(rootDir, rel);
      assert.ok(fs.existsSync(abs), `Missing required asset: ${rel}`);
      assert.ok(fs.statSync(abs).size > 500);
    }

    assert.equal(PIN_CATEGORIES.length, 11);
    for (const cat of PIN_CATEGORIES) {
      const abs = path.join(rootDir, cat.icon.replace(`modules/${MODULE_ID}/`, ""));
      assert.ok(fs.existsSync(abs), `Missing icon SVG: ${cat.icon}`);
    }
    assert.equal(getCategory("unknown").id, "note");
    assert.equal(isValidCategory("corp"), true);
  });
});

describe("3D World Coordinates, District Classification & Camera Auto-Tilt", () => {
  it("round-trips pixel <-> 3D world coordinates accurately", () => {
    const w = pixelToWorld(1333, 779);
    const p = worldToPixel(w.x, w.z);
    assert.equal(p.x, 1333);
    assert.equal(p.y, 779);

    const clamped = clampPixel(99999, -50);
    assert.equal(clamped.x, MAP_PIXEL_WIDTH);
    assert.equal(clamped.y, 0);
  });

  it("classifies iconic Night City coordinates into exact districts", () => {
    assert.equal(detectDistrict(1333, 779), "city-center");
    assert.equal(detectDistrict(659, 635), "morro-rock");
    assert.equal(detectDistrict(1398, 1228), "dogtown");
    assert.equal(detectDistrict(1134, 1293), "pacifica");
    assert.equal(detectDistrict(1349, 491), "watson");
    assert.equal(detectDistrict(1591, 597), "westbrook");
    assert.equal(detectDistrict(2298, 930), "badlands");
    assert.equal(detectDistrict(220, 300), "bay");
  });

  it("tilts camera dramatically lower in 3D as zoom gets closer", () => {
    const farPolar = computeAutoPolarForDistance(CAMERA_LIMITS.maxDistance);
    const closePolar = computeAutoPolarForDistance(CAMERA_LIMITS.minDistance);
    assert.ok(closePolar > farPolar + 0.5, "Close zoom should tilt into 3D perspective");
    assert.ok(closePolar <= CAMERA_LIMITS.maxPolar);
    assert.ok(farPolar >= CAMERA_LIMITS.minPolar);
  });
});

describe("Starter Locations & 3D Pin Store", () => {
  it("builds 101 bilingual starter pins inside canvas bounds and merges missing pins non-destructively", () => {
    assert.equal(DISTRICT_LABELS.length, 9);
    assert.equal(NIGHT_CITY_LOCATIONS.length, 101);
    const seen = new Set();
    for (const loc of NIGHT_CITY_LOCATIONS) {
      assert.ok(!seen.has(loc.id), `Duplicate location id: ${loc.id}`);
      seen.add(loc.id);
      assert.ok(isValidCategory(loc.category), `Invalid category for ${loc.id}`);
      assert.ok(loc.x > 0 && loc.x < MAP_PIXEL_WIDTH, `x out of bounds for ${loc.id}`);
      assert.ok(loc.y > 0 && loc.y < MAP_PIXEL_HEIGHT, `y out of bounds for ${loc.id}`);
    }

    const ruPins = buildStarterPins("ru");
    const enPins = buildStarterPins("en");
    assert.equal(ruPins.length, 101);
    assert.equal(enPins.length, 101);
    assert.equal(ruPins.find((p) => p.id === "nc-arasaka-tower").name, "Башня Арасаки");
    assert.equal(enPins.find((p) => p.id === "nc-arasaka-tower").name, "Arasaka Tower");

    // Non-destructive merge preserves user edits and custom pins while adding missing starters
    const existing = [
      normalizePin({ id: "nc-afterlife", name: "My Custom Afterlife", x: 1349, y: 491 }),
      normalizePin({ id: "pin-user-custom", name: "Crew Safehouse", x: 1400, y: 800 }),
    ];
    const merged = mergeMissingStarterPins(existing, "ru");
    assert.equal(merged.addedCount, 100);
    assert.equal(merged.pins.length, 102);
    assert.equal(merged.pins.find((p) => p.id === "nc-afterlife").name, "My Custom Afterlife");
    assert.equal(merged.pins.find((p) => p.id === "pin-user-custom").name, "Crew Safehouse");
  });

  it("enforces permissions, sanitizes gmOnly for players, and supports upsert/delete", () => {
    const gm = { id: "gm1", isGM: true };
    const p1 = { id: "p1", isGM: false };
    const p2 = { id: "p2", isGM: false };

    const pin = normalizePin(
      { name: "  Drop Zone ", x: 1300, y: 760, gmOnly: true },
      { userId: "p1", userName: "V", isGM: false },
    );
    assert.equal(pin.name, "Drop Zone");
    assert.equal(pin.gmOnly, false);

    assert.equal(canUserCreatePin(p1, true), true);
    assert.equal(canUserCreatePin(p1, false), false);
    assert.equal(canUserModifyPin(p1, pin, true), true);
    assert.equal(canUserModifyPin(p2, pin, true), false);
    assert.equal(canUserModifyPin(gm, pin, false), true);

    let list = upsertPinInList([], pin);
    assert.equal(list.length, 1);
    list = upsertPinInList(list, { ...pin, name: "Updated Drop" });
    assert.equal(list[0].name, "Updated Drop");
    list = removePinFromList(list, pin.id);
    assert.equal(list.length, 0);
  });

  it("assigns 3-tier Zoom LOD properly so overview stays clean and user pins always stay visible", () => {
    assert.equal(getPinLodTier({ id: "nc-arasaka-tower", category: "corp" }), 1);
    assert.equal(getPinLodTier({ id: "nc-afterlife", category: "fixer" }), 1);
    assert.equal(getPinLodTier({ id: "pin-custom-user-123", category: "vendor" }), 1);
    assert.equal(getPinLodTier({ id: "nc-militech-hq", category: "corp" }), 2);
    assert.equal(getPinLodTier({ id: "nc-fingers-clinic", category: "ripperdoc" }), 2);
    assert.equal(getPinLodTier({ id: "nc-gig-dorsett", category: "gig" }), 2);
    assert.equal(getPinLodTier({ id: "nc-v-glen-apt", category: "safehouse" }), 3);
    assert.equal(getPinLodTier({ id: "nc-kabuki-market", category: "vendor" }), 3);
    assert.equal(getPinLodTier({ id: "nc-ncart-corpo", category: "transit" }), 3);

    assert.equal(resolveCp2077IconColor("fixer", false), "#fcee0a");
    assert.equal(resolveCp2077IconColor("gig", false), "#ff8a00");
    assert.equal(resolveCp2077IconColor("ripperdoc", false), "#00f0ff");
    assert.equal(resolveCp2077IconColor("club", false), "#ff2a85");
    assert.equal(resolveCp2077IconColor("corp", false), "#38bdf8");
    assert.equal(resolveCp2077IconColor("gang", false), "#ff2438");
    assert.equal(resolveCp2077IconColor("safehouse", false), "#10ff88");
    assert.equal(resolveCp2077IconColor("vendor", false), "#c084fc");
    assert.equal(resolveCp2077IconColor("transit", false), "#4d94ff");
    assert.equal(resolveCp2077IconColor("landmark", false), "#f8fafc");
    assert.equal(resolveCp2077IconColor("note", false), "#a3e635");
    assert.equal(resolveCp2077IconColor("ripperdoc", true), "#e879f9");
    const uniqueColors = new Set(
      PIN_CATEGORIES.map((c) => resolveCp2077IconColor(c.id, false)),
    );
    assert.equal(uniqueColors.size, 11, "Every category must have a distinct marker color");
  });

  it("uses Дог-Таун localization and validates per-district color palettes & presets", () => {
    const dogtownLabel = DISTRICT_LABELS.find((d) => d.id === "dogtown");
    assert.equal(dogtownLabel.ru, "ДОГ-ТАУН");
    assert.equal(DISTRICT_PALETTE_ORDER.length, 9);
    assert.ok(DISTRICT_PALETTE_PRESETS.cdpr);
    assert.ok(DISTRICT_PALETTE_PRESETS.districts);
    assert.ok(DISTRICT_PALETTE_PRESETS.crimson);
    assert.ok(DISTRICT_PALETTE_PRESETS.noir);

    const normalized = normalizeDistrictPalette({
      dogtown: "#FF2844",
      watson: "not-a-color",
    });
    assert.equal(normalized.dogtown, "#ff2844");
    assert.equal(normalized.watson, DEFAULT_DISTRICT_PALETTE.watson);

    const derived = deriveDistrictShaderColors("#ff2844");
    assert.ok(derived.baseHex > 0 && derived.roofHex > derived.baseHex);
  });
});
