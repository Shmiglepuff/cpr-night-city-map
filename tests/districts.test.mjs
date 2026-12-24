import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import { DISTRICT_PALETTE_ORDER } from "../scripts/state/district-palettes.js";
import { ANCHORS } from "../scripts/data/anchors.js";
import { CAMERA_LIMITS } from "../scripts/engine/camera-rig.js";
import { DISTRICT_VIEWS, DETAIL_VIEWS, STREET_VIEWS } from "../scripts/data/views.js";
import { DISTRICT_MESH } from "../scripts/data/district-mesh.js";
import { visibleRecord } from "../scripts/state/map-data.js";
import { buildNightCityLandmarks } from "../scripts/engine/city-landmarks.js";
import { designLot } from "../scripts/engine/city-buildings.js";
import { roadPlan, sites, buildViaducts } from "../scripts/engine/viaducts.js";

function allTriangles(p, indices) {
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone();
  for (let i = 0; i < indices.length; i += 3) {
    a.fromArray(p, indices[i] * 3);
    b.fromArray(p, indices[i + 1] * 3);
    c.fromArray(p, indices[i + 2] * 3);
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-18, `degenerate triangle ${i / 3}`);
  }
}
describe("District views and roads 4.5", () => {
  it("provides unique camera positions for every district and close-up", () => {
    const ids = [...DISTRICT_PALETTE_ORDER, ...DETAIL_VIEWS, ...STREET_VIEWS].map((o) => o.id);
    assert.deepEqual(Object.keys(DISTRICT_VIEWS).sort(), ids.sort());
    const poses = new Set();
    for (const [x, y, h, d, a, b] of Object.values(DISTRICT_VIEWS)) {
      assert.ok([x, y, h, d, a, b].every(Number.isFinite));
      assert.ok(
        x > 0 &&
          x < 2688 &&
          y > 0 &&
          y < 1512 &&
          d >= CAMERA_LIMITS.minDistance &&
          d <= CAMERA_LIMITS.maxDistance &&
          b <= CAMERA_LIMITS.maxPolar &&
          b >= CAMERA_LIMITS.minPolar,
      );
      poses.add(x + "," + y);
    }
    assert.equal(poses.size, ids.length);
  });
  it("keeps all section normals continuous and clears reserved landmark lots", () => {
    const { samples, routes } = roadPlan();
    assert.ok(routes.length >= 75);
    for (const [x, z, r] of sites) {
      for (const p of samples)
        if (Math.hypot((x - 750) * 0.1792 - p.x, (z - 460.875) * 0.1792 - p.z) < p.radius + r)
          assert.fail(`route ${p.id} clips site ${x},${z}`);
    }
    for (const { deck, curve } of routes) {
      for (let i = 1; i < deck.length; i++) {
        const p = deck[i],
          q = deck[i - 1];
        assert.ok(p.nx * q.nx + p.nz * q.nz > 0.56);
        assert.ok(Math.abs((p.y - q.y) / (p.s - q.s)) <= 0.241);
      }
      if (curve.closed)
        for (const k of ["x", "z", "y", "nx", "nz"]) assert.equal(deck[0][k], deck.at(-1)[k]);
    }
  });
  it("builds nondegenerate closed decks with raised parapets, beams, supports and lamps on relief", () => {
    const relief = (x, z) => Math.sin(x * 0.31) * Math.sin(z * 0.25) * 0.41 + 0.41;
    const roads = buildViaducts(relief);
    const [deck, parts, lights] = roads.group.children;
    const { position, profile } = deck.geometry.attributes;
    allTriangles(position.array, deck.geometry.index.array);
    assert.ok(profile.array.some((v) => v < -0.22));
    assert.ok(parts.count > 500 && lights.count > 80);
    assert.ok(roads.samples.every((p) => p.y > relief(p.x, p.z)));
    for (const mesh of [lights, parts]) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    roads.dispose();
  });
  it("has reproducible but varied profiles and positive dimensions in each populated zone", () => {
    for (const [district, x, z] of [
      ["city-center", 0, 0],
      ["watson", 0, -60],
      ["watson", 0, -29],
      ["heywood", 0, 26],
      ["pacifica", -22, 53],
      ["westbrook", 22, -5],
      ["dogtown", 3, 57],
      ["santo-domingo", 36, 26],
      ["santo-domingo", 53, 43],
    ]) {
      const kinds = new Set();
      for (let i = 0; i < 55; i++) {
        const lot = { x: x + i * 0.105, z, w: 1.24, d: 1.6, h: 1.43, district };
        const a = designLot(lot);
        assert.deepEqual(a, designLot(lot));
        for (const p of a.parts) assert.ok([p.w, p.d, p.h].every((v) => v > 0 && Number.isFinite(v)));
        kinds.add(a.kind);
      }
      assert.ok(kinds.size >= 2, district);
    }
  });
  it("checks all exported district triangles and the assembled trusses, rails and rotors", () => {
    assert.deepEqual(Object.keys(DISTRICT_MESH).sort(), ["hearts", "hotel", "koi", "stack"]);
    for (const model of Object.values(DISTRICT_MESH))
      for (const [p, indices] of Object.values(model)) allTriangles(p, indices);
    const prev = globalThis.document;
    try {
      globalThis.document = {
        createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }),
      };
      const landmarks = buildNightCityLandmarks(T);
      landmarks.landscape((x, z) => Math.cos(x) * 0.1 + Math.sin(z) * 0.2);
      landmarks.group.updateMatrixWorld(true);
      landmarks.group.traverse((g) => {
        assert.ok(g.matrixWorld.elements.every(Number.isFinite));
        if (g.geometry)
          for (const a of Object.values(g.geometry.attributes))
            assert.ok(a.array.every(Number.isFinite), g.name);
      });
    } finally {
      if (prev) globalThis.document = prev;
      else delete globalThis.document;
    }
  });
  it("moves only the default 4.4 Arasaka marker and preserves GM edits", () => {
    const pin = { id: "nc-arasaka-tower", authorId: "system", x: 1344, y: 776, notes: "table" };
    const now = visibleRecord(pin, "ru");
    assert.deepEqual([now.x, now.y], ANCHORS[pin.id].slice(0, 2));
    assert.equal(now.notes, "table");
    assert.equal(visibleRecord({ ...pin, x: 1345 }, "en").y, 776);
    assert.equal(visibleRecord({ ...pin, authorId: "GM" }, "ru").y, 776);
    assert.equal(pin.y, 776);
  });
});
