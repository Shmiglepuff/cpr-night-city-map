import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { planBlocks } from "../scripts/engine/city-textures.js";
import { buildViaducts } from "../scripts/engine/viaducts.js";
import { visibleRecord } from "../scripts/state/map-data.js";
import { DOGTOWN_MESH } from "../scripts/data/dogtown-mesh.js";
import { ANCHORS } from "../scripts/data/anchors.js";
import { lightHalos } from "../scripts/engine/illumination.js";

describe("City relief 4.4", () => {
  function solid(rgb) {
    const map = new Uint8Array(336 * 189 * 4);
    for (let i = 0; i < map.length; i += 4) map.set(rgb, i);
    return map;
  }
  it("keeps open ocean and bright highway pixels empty", () => {
    for (const c of [
      [8, 30, 39, 255],
      [210, 160, 91, 255],
    ]) {
      assert.equal(planBlocks(solid(c), 336, 189).length, 0);
    }
  });
  it("aligns reproducible blocks with the district and reserves space for the road", () => {
    const data = solid([67, 69, 76, 255]);
    const lanes = [{ x: 0, z: 0, radius: 1.75 }];
    const a = planBlocks(data, 336, 189, [], lanes);
    assert.deepEqual(a, planBlocks(data, 336, 189, [], lanes));
    assert.ok(a.length > 600);
    assert.ok(a.every((b) => Math.hypot(b.x, b.z) > 1.75 + Math.max(b.w, b.d) * 0.53));
    assert.ok(new Set(a.map((b) => b.rotY)).size >= 4);
  });
  it("has finite roadway buffers and keeps the central plaza clear", () => {
    const roads = buildViaducts();
    const geo = roads.group.children[0].geometry;
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    assert.ok(geo.index.array.every((i) => i < geo.attributes.position.count));
    assert.ok(roads.samples.every((p) => Math.hypot(p.x, p.z - 2) >= p.radius + 4.35));
    roads.dispose();
  });
  it("exports the four Blender parts as closed non-degenerate triangles", () => {
    assert.deepEqual(Object.keys(DOGTOWN_MESH).sort(), ["arasaka", "canopy", "sapphire", "stadium"]);
    for (const group of Object.values(DOGTOWN_MESH))
      for (const [v, idx] of Object.values(group)) {
        const edges = new Map();
        for (let i = 0; i < idx.length; i += 3) {
          const [a, b, c] = idx.slice(i, i + 3);
          const vec = (k) => [0, 1, 2].map((j) => v[k * 3 + j] - v[a * 3 + j]);
          const [x, y, z] = vec(b),
            [u, w, t] = vec(c);
          assert.ok(Math.hypot(y * t - z * w, z * u - x * t, x * w - y * u) > 0);
          for (const [p, q] of [
            [a, b],
            [b, c],
            [c, a],
          ]) {
            const key = Math.min(p, q) + "/" + Math.max(p, q);
            edges.set(key, (edges.get(key) ?? 0) + 1);
          }
        }
        assert.ok([...edges.values()].every((n) => n === 2));
      }
  });
  it("keeps moved and original user records separate from 4.3 defaults", () => {
    const id = "nc-black-sapphire";
    const p = { authorId: "system", id, x: 1364, y: 1302, notes: "table" };
    const r = visibleRecord(p, "ru");
    assert.equal(r.x, ANCHORS[id][0]);
    assert.equal(r.notes, "table");
    assert.equal(p.x, 1364);
    assert.equal(visibleRecord({ ...p, x: 1365 }, "en").x, 1365);
    assert.equal(visibleRecord({ ...p, authorId: "me" }, "en").x, 1364);
  });
  it("uses a single depth-tested light pass and disposes its buffers", () => {
    const glow = lightHalos([]);
    assert.ok(glow.material.depthTest && !glow.material.depthWrite);
    let freed = 0;
    for (const obj of [glow.geometry, glow.material]) obj.addEventListener("dispose", () => freed++);
    glow.dispose();
    assert.equal(freed, 2);
  });
});
