import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import { STREET_VIEWS, DISTRICT_VIEWS } from "../scripts/data/views.js";
import { STREET_MESH } from "../scripts/data/street-mesh.js";
import { createSeededRng } from "../scripts/engine/city-textures.js";
import { makeLightPlan, makeRelief } from "../scripts/engine/surfaces.js";
import { planFrontages } from "../scripts/engine/frontages.js";
import { lanePosition, propGeometry } from "../scripts/engine/street-renderer.js";
import { slot, phosphor } from "../scripts/engine/street-art.js";
import { buildViaducts } from "../scripts/engine/viaducts.js";

describe("Street details 4.6", () => {
  it("keeps all 40 sign designs within separate atlas regions", () => {
    const areas = [];
    for (let i = 0; i < 40; i++) {
      const [x, y, w, h] = slot(i);
      assert.match(phosphor(i), /^#[a-f0-9]{6}$/i);
      assert.ok(w > 0 && h > 0 && x > 0 && y > 0 && x + w < 1 && y + h < 1);
      for (const [a, b, c, d] of areas) assert.ok(a + c < x || b + d < y || x + w < a || y + h < b);
      areas.push([x, y, w, h]);
    }
  });
  it("places independent ad campaigns at each of the nine street cameras", () => {
    const streets = planFrontages([], { lights: [] }, () => 0);
    for (const view of STREET_VIEWS.slice(0, 9)) {
      const [x, z] = DISTRICT_VIEWS[view.id];
      assert.ok(
        streets.signs.some(([u, , v]) => Math.hypot((x - 1344) / 10 - u, (z - 756) / 10 - v) < 5),
        view.id,
      );
    }
    assert.ok(streets.visitors.length > 10 && streets.walkers.length > 10);
  });
  it("builds deterministic anchored fixtures in all populated neighbourhoods", () => {
    const rng = createSeededRng(2077);
    const lots = Array.from({ length: 200 }, (_, i) => ({
      x: rng() * 90 - 40,
      z: rng() * 90 - 45,
      w: rng() + 0.91,
      d: rng() + 0.89,
      h: 0.3 + rng() * 7.8,
      infill: i % 4 === 0,
      rotY: i * 0.27,
      district: ["watson", "city-center", "westbrook", "heywood", "santo-domingo", "pacifica", "dogtown"][
        i % 7
      ],
    }));
    const streets = planFrontages(lots, { lights: [] }, () => 1);
    assert.deepEqual(
      streets,
      planFrontages(lots, { lights: [] }, () => 1),
    );
    for (const row of streets.signs) assert.ok(row.every(Number.isFinite) && row[6] >= 0 && row[6] < 40);
    for (const row of streets.details)
      assert.ok(row.every(Number.isFinite) && row[3] > 0 && row[4] > 0 && row[5] > 0);
  });
  it("matches the prop exporter, including the directed headlamps", () => {
    for (const id of Object.keys(STREET_MESH)) {
      const g = propGeometry(id),
        p = g.attributes.position;
      for (const a of Object.values(g.attributes))
        assert.ok(a.count === p.count && a.array.every(Number.isFinite));
      for (let i = 0; i < p.count; i++)
        assert.ok(new T.Vector3().fromBufferAttribute(g.attributes.normal, i).length() > 0.99);
      if (id === "coupe") {
        g.computeBoundingBox();
        const { min, max } = g.boundingBox;
        assert.ok(max.z - min.z > 0.31 && max.z - min.z < 0.34);
        for (let i = 0; i < p.count; i++)
          if (g.attributes.energy.getX(i) === 1)
            assert.equal(p.getZ(i) < 0, g.attributes.tint.getZ(i) > 0.9);
      }
      g.dispose();
    }
  });
  it("keeps traffic on each road grade and turns it to face the travel direction", () => {
    const roads = buildViaducts((x, z) => Math.sin(x * 0.31) * Math.sin(z * 0.25) * 0.41 + 0.41);
    assert.ok(roads.lights.length > 600);
    const obj = new T.Object3D();
    for (const { deck, width } of roads.routes) {
      for (const side of [-1, 1])
        for (const t of [-1.125, 0, 0.423, 0.872, 1.05]) {
          const f = (t - Math.floor(t)) * (deck.length - 1),
            k = Math.floor(f),
            p = deck[k],
            q = deck[k + 1];
          lanePosition(deck, t, side, 0.24 * width, obj);
          const dir = new T.Vector3(q.x - p.x, q.y - p.y, q.z - p.z).normalize().multiplyScalar(side);
          assert.ok(new T.Vector3(0, 0, -1).applyQuaternion(obj.quaternion).dot(dir) > 0.999);
          assert.ok(Math.abs(obj.position.y - T.MathUtils.lerp(p.y, q.y, f - k) - 0.013) < 1e-6);
          assert.ok(
            Math.hypot(
              obj.position.x - T.MathUtils.lerp(p.x, q.x, f - k),
              obj.position.z - T.MathUtils.lerp(p.z, q.z, f - k),
            ) <
              width * 0.25,
          );
        }
    }
    roads.dispose();
  });
  it("keeps linear texture channels separate and places warm light only near its source", () => {
    const t = makeLightPlan([[0, 0, 1.3, 0xff0000, 0.9]], [{ x: 0, z: 0, w: 1, d: 1 }]);
    assert.equal(t.colorSpace, T.NoColorSpace);
    const { data, width, height } = t.image;
    const pix = ((width * height) / 2 + width / 2) * 4;
    assert.ok(data[pix] > 99 && data[pix + 1] === 0 && data[pix + 2] === 0 && data[pix + 3] > 100);
    assert.equal(data[pix + 19 * 4], 0);
    const r = makeRelief();
    assert.equal(r.wrapS, T.RepeatWrapping);
    assert.ok(r.generateMipmaps);
    r.dispose();
    t.dispose();
  });
});
