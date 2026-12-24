import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import { designLot } from "../scripts/engine/parcels.js";
import { tessellate, exterior } from "../scripts/engine/parcel-mesh.js";
import { planFrontages } from "../scripts/engine/frontages.js";
import { footprint, intersects, barriers, fitSites, outposts } from "../scripts/engine/site-fit.js";
import { roadPlan } from "../scripts/engine/viaducts.js";
import { BLOCK_VIEWS, DISTRICT_VIEWS } from "../scripts/data/views.js";

const sets = [
  ["city-center", 0, 0],
  ["watson", 0, -60],
  ["watson", 0, -29],
  ["heywood", 0, 26],
  ["pacifica", -22, 53],
  ["westbrook", 22, -5],
  ["dogtown", 3, 57],
  ["santo-domingo", 36, 26],
  ["santo-domingo", 53, 43],
  ["morro-rock", -60, -19],
  ["badlands", 89, 12],
];
const lots = sets.flatMap(([district, x, z], k) =>
  Array.from({ length: 16 }, (_, i) => ({
    x: x + i * 2.9,
    z: z + k * 0.02,
    district,
    w: 1.04 + 0.063 * (i % 7),
    d: 1.31 + (i % 3) * 0.17,
    h: i >= 8 ? 0.78 : i * 0.42 + 0.975,
    base: 0.058,
    depth: 0.181,
    rotY: i * 0.57,
    index: i % 8,
    infill: i >= 8,
  })),
);
function coplanar(ds) {
  const bin = new Map(),
    res = [];
  for (let i = 0; i < ds.length; i++) {
    const [x, y, z, w, h, d, r, color, light, pitch, roll] = ds[i];
    const dims = [w, h, d];
    const a = new T.Euler(pitch, r, roll, "YXZ");
    for (const k of [0, 1, 2]) {
      const n = new T.Vector3().setComponent(k, 1).applyEuler(a);
      for (const s of [-1, 1]) {
        const p = new T.Vector3(x, y, z),
          q = p.clone().addScaledVector(n, (dims[k] * s) / 2);
        const key = [...n.toArray().map((x) => x * s), q.dot(n) * s].map((x) => Math.round(x * 1e5)).join();
        const u = new T.Vector3().setComponent((k + 1) % 3, 1).applyEuler(a);
        const v = new T.Vector3().setComponent((k + 2) % 3, 1).applyEuler(a);
        const X = q.dot(u),
          Z = q.dot(v),
          W = dims[(k + 1) % 3] / 2,
          D = dims[(k + 2) % 3] / 2;
        const c = bin.get(key) ?? [];
        for (const [j, cu, cv, x0, z0, w0, d0] of c) {
          if (Math.abs(cu.dot(u)) < 0.99999 || Math.abs(cv.dot(v)) < 0.99999) continue;
          if (
            W + w0 - Math.abs(X - x0 * Math.sign(cu.dot(u))) > 1e-5 &&
            D + d0 - Math.abs(Z - z0 * Math.sign(cv.dot(v))) > 1e-5
          )
            res.push([i, j, k]);
        }
        c.push([i, u, v, X, Z, W, D]);
        bin.set(key, c);
      }
    }
  }
  return res;
}

function measure(parts) {
  let volume = 0,
    area = 0;
  const vec = (p) => new T.Vector3(...p);
  const check = (a, b, c) => {
    const tri = new T.Triangle(vec(a), vec(b), vec(c));
    assert.ok(tri.getArea() > 1e-11);
    area += tri.getArea();
    volume += tri.a.dot(tri.b.cross(tri.c)) / 6;
  };
  for (const part of parts) tessellate(part, check);
  const expected = { volume, area };
  volume = area = 0;
  exterior(parts, check);
  assert.ok(Math.abs(expected.volume - volume) < 1e-7);
  assert.ok(area < expected.area - 1e-6);
  assert.ok(volume > 0);
}
describe("Buildings and yards", () => {
  it("clips interiors without changing the solid volume, across all variants", () => {
    const ids = new Set();
    for (const lot of lots) {
      const { parts, kind } = designLot(lot);
      ids.add(kind);
      measure(parts);
      for (const part of parts)
        tessellate(part, (...tri) => {
          for (const [x, y, z] of tri.slice(0, 3)) {
            assert.ok(Math.abs(x) <= lot.w / 2 + 1e-6 && Math.abs(z) <= lot.d / 2 + 1e-6, kind);
            assert.ok(y >= lot.base - lot.depth - 1e-6);
          }
        });
    }
    assert.ok(ids.size > 75);
  });
  it("keeps window frames, lightboxes and shop thresholds free of coincident exterior rectangles", () => {
    const p = planFrontages(lots, { lights: [] }, () => 0);
    assert.deepEqual(coplanar(p.details), []);
  });
  it("handles opposite bearings, corners and projected vertical triangles", () => {
    const a = footprint({ x: 0, z: 0, w: 1, d: 2, rotY: Math.PI / 4 });
    assert.ok(
      intersects(a, [
        [0.68, 0.7],
        [0.73, 0.65],
        [0.7, 0.71],
      ]),
    );
    assert.ok(
      intersects(a, [
        [0, -2],
        [0, 2],
        [0, 2],
      ]),
    );
    assert.ok(
      !intersects(a, [
        [2, 2],
        [2, 3],
        [2, 3],
      ]),
    );
  });
  it("reserves the whole swept road, including the space between sample points", () => {
    const deck = [-4, 4].map((x) => ({ x, z: 0, nx: 0, nz: 1 }));
    const roads = { routes: [{ deck, width: 1.1 }], lights: [] };
    const fixed = planFrontages([], roads, () => 0);
    const world = barriers(roads, new T.Group(), fixed);
    const block = { x: 0, z: 0.12, w: 1, d: 1.2, h: 1, rotY: 0.4 };
    assert.equal(world.hit(footprint(block)), "road");
    const list = [block, { ...block, x: 62, z: 36 }];
    const r = fitSites(list, world, (x, z) => x * 0.23);
    assert.equal(r.omitted, 1);
    assert.equal(r.stepped, 1);
    const b = list[0];
    for (const [x] of footprint(b)) assert.ok(b.base > x * 0.23 && b.base - b.depth < x * 0.23);
  });
  it("keeps secondary plots apart and off the carriageway", () => {
    const roads = roadPlan();
    roads.lights = [];
    const fixed = planFrontages([], roads, () => 0),
      map = barriers(roads, new T.Group(), fixed);
    const rows = outposts();
    fitSites(rows, map, () => 0);
    const check = barriers(roads, new T.Group(), fixed);
    for (const lot of rows) {
      const p = footprint(lot);
      assert.ok(!check.hit(p));
      check.add(p, "block");
    }
    for (const { yard, x, z, w, d, rotY } of rows) {
      if (!yard) continue;
      const t = d / 2 + 0.027 + yard.D / 2;
      const p = footprint({
        x: x + Math.sin(rotY) * t,
        z: z + Math.cos(rotY) * t,
        w: w * 0.924,
        d: yard.D,
        rotY,
      });
      assert.ok(!check.hit(p));
      check.add(p, "yard");
    }
    assert.ok(rows.some((l) => l.yard));
  });
  it("includes the housing tour in both languages", () => {
    assert.equal(BLOCK_VIEWS.length, 11);
    for (const { id, ru, en } of BLOCK_VIEWS) assert.ok(ru && en && DISTRICT_VIEWS[id]);
  });
});
