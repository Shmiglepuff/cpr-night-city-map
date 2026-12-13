import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  MAP_HEIGHT,
  MAP_WIDTH,
  PERMISSION_MODES,
  VIEWPORT_LIMITS,
} from "../scripts/data/constants.js";
import { getCategory, isValidCategory, PIN_CATEGORIES } from "../scripts/data/categories.js";
import { detectDistrict, DISTRICTS } from "../scripts/data/districts.js";
import { buildStarterPins, STARTER_PINS } from "../scripts/data/starter-pins.js";
import { buildNightCitySvg } from "../scripts/data/night-city-svg.js";
import {
  canCreatePin,
  canModifyPin,
  exportPinsToJson,
  filterPins,
  normalizePin,
  parseImportedPins,
  removePinFromList,
  sanitizeHexColor,
  upsertPinInList,
} from "../scripts/state/pin-store.js";
import {
  clampScale,
  computeFitTransform,
  viewportToMapCoords,
  zoomAroundPoint,
} from "../scripts/app/map-viewport.js";

describe("Night City Districts & Starter Pins", () => {
  it("detects each canonical Night City district at its center point", () => {
    for (const district of DISTRICTS) {
      assert.equal(
        detectDistrict(district.center.x, district.center.y),
        district.id,
        `Center of ${district.id} should resolve to ${district.id}`,
      );
    }
  });

  it("prioritizes Dogtown Combat Zone enclave inside Pacifica", () => {
    assert.equal(detectDistrict(1180, 1555), "dogtown");
    assert.equal(detectDistrict(850, 1515), "pacifica");
  });

  it("detects Del Coronado Bay ocean coordinates cleanly", () => {
    assert.equal(detectDistrict(250, 420), "bay");
  });

  it("has valid categories and aligned district coordinates for every starter pin", () => {
    const built = buildStarterPins();
    assert.equal(built.length, STARTER_PINS.length);
    assert.ok(built.length >= 18);

    const ids = new Set();
    for (const pin of built) {
      assert.ok(!ids.has(pin.id), `Duplicate starter pin id: ${pin.id}`);
      ids.add(pin.id);
      assert.ok(isValidCategory(pin.category), `Invalid category: ${pin.category}`);
      assert.ok(pin.x >= 0 && pin.x <= MAP_WIDTH);
      assert.ok(pin.y >= 0 && pin.y <= MAP_HEIGHT);
      assert.equal(
        detectDistrict(pin.x, pin.y),
        pin.district,
        `Starter pin "${pin.name}" at (${pin.x}, ${pin.y}) should fall in ${pin.district}`,
      );
    }
  });

  it("falls back to note category for unknown category ids", () => {
    assert.equal(PIN_CATEGORIES.length, 12);
    assert.equal(getCategory("unknown-cat").id, "note");
    assert.equal(getCategory("ripperdoc").id, "ripperdoc");
  });
});

describe("Pin Store Normalization, Permissions, Filtering & JSON Roundtrip", () => {
  it("clamps coordinates, sanitizes hex colors, and strips gmOnly for non-GM users", () => {
    const pin = normalizePin(
      {
        name: "  Secret Drop  ",
        x: 99999,
        y: -40,
        category: "bogus",
        color: "javascript:alert(1)",
        gmOnly: true,
      },
      { userId: "player-1", userName: "V", isGM: false },
    );

    assert.equal(pin.name, "Secret Drop");
    assert.equal(pin.x, MAP_WIDTH);
    assert.equal(pin.y, 0);
    assert.equal(pin.category, "note");
    assert.equal(pin.color, "");
    assert.equal(pin.gmOnly, false);
    assert.equal(pin.authorId, "player-1");
    assert.equal(sanitizeHexColor("#00f0ff"), "#00f0ff");
    assert.equal(sanitizeHexColor("#f0c"), "#f0c");
    assert.equal(sanitizeHexColor("red"), "");
  });

  it("enforces GM-only, player-own, and collaborative permissions accurately", () => {
    const gm = { id: "gm-1", isGM: true };
    const p1 = { id: "p-1", isGM: false };
    const p2 = { id: "p-2", isGM: false };
    const p1Pin = normalizePin({ name: "Safehouse", authorId: "p-1" }, { isGM: false });
    const gmSecretPin = normalizePin({ name: "Arasaka Ambush", authorId: "gm-1", gmOnly: true }, { isGM: true });

    assert.equal(canCreatePin(gm, PERMISSION_MODES.GM_ONLY), true);
    assert.equal(canCreatePin(p1, PERMISSION_MODES.GM_ONLY), false);
    assert.equal(canCreatePin(p1, PERMISSION_MODES.PLAYER_OWN), true);
    assert.equal(canCreatePin(p1, PERMISSION_MODES.COLLABORATIVE), true);

    assert.equal(canModifyPin(p1, p1Pin, PERMISSION_MODES.PLAYER_OWN), true);
    assert.equal(canModifyPin(p2, p1Pin, PERMISSION_MODES.PLAYER_OWN), false);
    assert.equal(canModifyPin(p2, p1Pin, PERMISSION_MODES.COLLABORATIVE), true);
    assert.equal(canModifyPin(p1, gmSecretPin, PERMISSION_MODES.COLLABORATIVE), false);
    assert.equal(canModifyPin(gm, gmSecretPin, PERMISSION_MODES.GM_ONLY), true);
  });

  it("filters pins by visibility, search text, categories, district, and status", () => {
    const pins = [
      normalizePin({ id: "a", name: "Afterlife", category: "fixer", district: "watson", status: "active", gmOnly: false }),
      normalizePin({ id: "b", name: "Hidden Vault", category: "corp", district: "city-center", status: "hostile", gmOnly: true }),
      normalizePin({ id: "c", name: "Black Sapphire", category: "gig", district: "dogtown", status: "hostile", gmOnly: false }),
    ];

    // Non-GM never sees gmOnly pins
    assert.deepEqual(
      filterPins(pins, {}, false).map((p) => p.id),
      ["a", "c"],
    );
    // GM sees gm-only filter
    assert.deepEqual(
      filterPins(pins, { gmFilter: "gm-only" }, true).map((p) => p.id),
      ["b"],
    );
    // Search + category + status
    assert.deepEqual(
      filterPins(
        pins,
        { query: "sapphire", categories: new Set(["gig"]), status: "hostile" },
        true,
      ).map((p) => p.id),
      ["c"],
    );
  });

  it("upserts, deletes, exports, and safely imports JSON pin payloads", () => {
    const p1 = normalizePin({ id: "pin-1", name: "First", x: 1000, y: 800, category: "fixer" });
    let list = upsertPinInList([], p1);
    assert.equal(list.length, 1);

    list = upsertPinInList(list, { ...p1, name: "First Updated" });
    assert.equal(list.length, 1);
    assert.equal(list[0].name, "First Updated");

    const exported = exportPinsToJson(list);
    const reimported = parseImportedPins(exported, { userId: "gm-1", isGM: true });
    assert.equal(reimported.length, 1);
    assert.equal(reimported[0].name, "First Updated");

    // Deduplicates colliding IDs on import
    const dupes = parseImportedPins(
      JSON.stringify([
        { id: "dup", name: "A", x: 500, y: 500 },
        { id: "dup", name: "B", x: 600, y: 600 },
      ]),
    );
    assert.equal(dupes.length, 2);
    assert.notEqual(dupes[0].id, dupes[1].id);

    // Rejects invalid format
    assert.throws(() => parseImportedPins('{"invalid": true}'));

    list = removePinFromList(list, "pin-1");
    assert.equal(list.length, 0);
  });
});

describe("Map Viewport Math & Vector SVG Atlas", () => {
  it("clamps zoom scale and fits virtual map cleanly inside viewport", () => {
    assert.equal(clampScale(0.05), VIEWPORT_LIMITS.minScale);
    assert.equal(clampScale(99), VIEWPORT_LIMITS.maxScale);

    const fit = computeFitTransform(1200, 900, 24);
    assert.ok(fit.scale >= VIEWPORT_LIMITS.minScale && fit.scale <= 1);
    assert.ok(Number.isFinite(fit.x) && Number.isFinite(fit.y));
  });

  it("keeps the cursor anchor invariant in map coordinates during wheel zoom", () => {
    const initial = { x: -120, y: -80, scale: 1 };
    const anchorX = 480;
    const anchorY = 320;
    const before = viewportToMapCoords(initial, anchorX, anchorY);
    const zoomed = zoomAroundPoint(initial, 2.0, anchorX, anchorY);
    const after = viewportToMapCoords(zoomed, anchorX, anchorY);

    assert.ok(Math.abs(before.x - after.x) < 1e-6);
    assert.ok(Math.abs(before.y - after.y) < 1e-6);
  });

  it("generates the Night City SVG with independent toggleable layers", () => {
    const fullSvg = buildNightCitySvg({
      grid: true,
      districts: true,
      highways: true,
      ncart: true,
      labels: true,
    });
    assert.ok(fullSvg.includes(`viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}"`));
    assert.ok(fullSvg.includes("ncm-svg-layer-grid"));
    assert.ok(fullSvg.includes("ncm-svg-layer-districts"));
    assert.ok(fullSvg.includes("ncm-svg-layer-highways"));
    assert.ok(fullSvg.includes("ncm-svg-layer-ncart"));
    assert.ok(fullSvg.includes("ncm-svg-layer-labels"));

    const minimalSvg = buildNightCitySvg({
      grid: false,
      districts: false,
      highways: false,
      ncart: false,
      labels: false,
    });
    assert.ok(!minimalSvg.includes("ncm-svg-layer-grid"));
    assert.ok(!minimalSvg.includes("ncm-svg-layer-ncart"));
  });
});
