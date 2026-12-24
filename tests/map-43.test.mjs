import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getVisiblePins, buildStarterPins } from "../scripts/state/pin-store.js";
import {
  layerOf,
  visibleRecord,
  matchesPlace,
  cleanPlan,
  planGroups,
} from "../scripts/state/map-data.js";
import { heightFor } from "../scripts/data/anchors.js";
import { DOGTOWN_MESH } from "../scripts/data/dogtown-mesh.js";
import { modePalette } from "../scripts/engine/presentation.js";
import { combineLandmarks } from "../scripts/engine/batch.js";
import { DEFAULT_DISTRICT_PALETTE } from "../scripts/state/district-palettes.js";
import * as T from "../vendor/three.module.min.js";
import { Operation } from "../scripts/ui/operation.js";
import { detectDistrict } from "../scripts/engine/coords.js";

describe("Map 4.3", () => {
  const pins = buildStarterPins("ru");
  const stadium = pins.find((p) => p.id === "nc-dogtown-stadium");
  it("resolves old EBM coordinates without writing into the original record", () => {
    const p = { ...stadium, x: 1398, y: 1228, notes: "Keep me", linkedUuid: "Actor.123", gmOnly: true };
    const next = visibleRecord(p, "en");
    assert.deepEqual([next.x, next.y], [1420, 1326]);
    assert.deepEqual([p.x, p.y], [1398, 1228]);
    assert.equal(next.notes, p.notes);
    assert.equal(next.linkedUuid, p.linkedUuid);
    assert.equal(next.gmOnly, true);
    assert.deepEqual(visibleRecord(next, "en"), next);
  });
  it("keeps moved and user-authored pins in place", () => {
    const moved = { ...stadium, x: 1501, y: 1278, name: "Personal", district: "Custom" };
    assert.deepEqual(visibleRecord(moved, "ru"), moved);
    assert.equal(heightFor(moved), 1.1);
    const other = { ...stadium, x: 1398, y: 1228, authorId: "alice" };
    assert.deepEqual(visibleRecord(other, "en"), other);
  });
  it("maps both Dogtown anchors, Riot, and Caliente to their intended districts", () => {
    for (const [id, district] of [
      ["nc-riot-club", "watson"],
      ["nc-capitan-caliente", "dogtown"],
      ["nc-black-sapphire", "dogtown"],
      ["nc-dogtown-stadium", "dogtown"],
    ]) {
      const p = pins.find((p) => p.id === id);
      assert.equal(detectDistrict(p.x, p.y), district);
    }
  });
  it("searches stock locations in both languages and accepts aliases", () => {
    for (const term of ["Dogtown", "Пёсий город", "песий город", "дог таун", "стадион", "stadium"])
      assert.ok(matchesPlace(stadium, term), term);
    assert.ok(matchesPlace(buildStarterPins("en")[0], "Посмертие"));
    assert.equal(layerOf({ ...stadium, id: "pin-user" }), "crew");
  });
  it("filters GM records and layers without deleting anything", (t) => {
    const layers = { archive: false, story: false };
    const data = [...pins, { ...stadium, id: "pin-extra", gmOnly: true }];
    globalThis.game = {
      user: { isGM: false },
      settings: { get: (m, k) => (k === "pins" ? data : layers) },
    };
    t.after(() => delete globalThis.game);
    assert.ok(getVisiblePins().every((p) => !p.gmOnly && layerOf(p) === "city"));
    layers.story = true;
    assert.ok(getVisiblePins().some((p) => layerOf(p) === "story"));
    game.user.isGM = true;
    assert.equal(getVisiblePins().length, 102);
    assert.equal(data.length, 102);
  });
  it("bounds and separates map annotations", () => {
    const a = { kind: "route", x: -1, y: 9000, label: "x".repeat(90) };
    const plan = cleanPlan([
      null,
      { ...a, kind: "unknown" },
      a,
      a,
      { ...a, start: true },
      { ...a, kind: "enemy" },
    ]);
    assert.equal(plan.length, 4);
    assert.deepEqual([plan[0].x, plan[0].y, plan[0].label.length], [0, 1512, 40]);
    assert.deepEqual(
      planGroups(plan).map((g) => g.length),
      [2, 1, 1],
    );
    assert.equal(cleanPlan(Array(110).fill(a)).length, 100);
  });
  it("keeps drafts local until the GM shares them and rejects incomplete areas", async (t) => {
    let saved = [],
      writes = 0;
    globalThis.game = {
      user: { isGM: true },
      i18n: { localize: (k) => k },
      settings: {
        get: () => saved,
        set: (m, k, v) => {
          writes++;
          saved = v;
        },
      },
    };
    globalThis.ui = { notifications: { warn() {}, info() {} } };
    t.after(() => {
      delete globalThis.game;
      delete globalThis.ui;
    });
    const op = new Operation({ engine: { setPlaceMode() {} }, rootEl: null });
    await op.action("territory");
    op.add({ x: 1, y: 1 });
    op.add({ x: 50, y: 1 });
    await op.action("publish");
    assert.equal(writes, 0);
    op.add({ x: 1, y: 50 });
    assert.equal(saved.length, 0);
    await op.action("publish");
    assert.equal(saved.length, 3);
    await op.action("unshare");
    assert.equal(saved.length, 0);
    assert.equal(op.draft.length, 3);
    game.user.isGM = false;
    await op.action("publish");
    assert.equal(writes, 2);
  });
  it("keeps a custom tint without overwriting the shared palette", () => {
    const p = { ...DEFAULT_DISTRICT_PALETTE, watson: "#abcdef" };
    assert.equal(modePalette("night", p).watson, p.watson);
    assert.notEqual(modePalette("agent", p).dogtown, modePalette("night", p).dogtown);
    assert.deepEqual(modePalette("classic", p), p);
  });
  it("checks Blender export triangle budgets and indices", () => {
    for (const [name, parts] of Object.entries(DOGTOWN_MESH)) {
      let triangles = 0;
      for (const [v, i] of Object.values(parts)) {
        assert.equal(v.length % 3, 0);
        assert.equal(i.length % 3, 0);
        assert.ok(v.every(Number.isFinite));
        assert.ok(i.every((k) => k >= 0 && k < v.length / 3));
        triangles += i.length / 3;
      }
      assert.ok(triangles > 0 && triangles <= 4000, name);
    }
  });
  it("batches static parts but leaves animated objects intact", () => {
    const root = new T.Group(),
      mat = new T.ShaderMaterial();
    for (let i = 0; i < 3; i++) {
      const m = new T.Mesh(new T.BoxGeometry(), mat);
      m.position.x = i;
      root.add(m);
    }
    const animated = root.children[2];
    combineLandmarks({ group: root, animatedParts: [{ mesh: animated }] });
    assert.equal(root.children.length, 2);
    assert.ok(root.children.includes(animated));
    const g = root.children.find((c) => c !== animated).geometry;
    assert.equal(g.attributes.localHeight.count, 72);
    g.computeBoundingBox();
    assert.equal(g.boundingBox.max.x, 1.5);
  });
});
