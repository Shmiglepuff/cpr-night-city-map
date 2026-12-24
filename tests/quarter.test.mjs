import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import { STREET_MESH } from "../scripts/data/street-mesh.js";
import { DOGTOWN_MESH } from "../scripts/data/dogtown-mesh.js";
import { DISTRICT_MESH } from "../scripts/data/district-mesh.js";
import { outerPanels, gable, fitEquipment } from "../scripts/engine/shells.js";
import { viewBatches } from "../scripts/engine/visibility.js";
import { faceStreets } from "../scripts/engine/zoning.js";
import { roadGraph } from "../scripts/engine/road-graph.js";
import { surfaceAt } from "../scripts/engine/levels.js";
import { planFrontages } from "../scripts/engine/frontages.js";
import { flightGeometry } from "../scripts/engine/street-renderer.js";
import { normalizePin } from "../scripts/state/pin-store.js";
import { cleanPlan } from "../scripts/state/map-data.js";

function closed(name, v, index) {
  const edges = new Map(),
    triangles = new Set();
  for (let i = 0; i < index.length; i += 3) {
    const ids = index.slice(i, i + 3);
    const points = ids.map((j) => new T.Vector3().fromArray(v, 3 * j));
    assert.ok(new T.Triangle(...points).getArea() > 0, name + " collapsed triangle " + i / 3);
    const keys = points.map((p) =>
      p
        .toArray()
        .map((x) => Math.round(x * 1e6))
        .join(","),
    );
    const tri = keys.slice().sort().join("|");
    assert.ok(!triangles.has(tri), name + " duplicate triangle " + i / 3);
    triangles.add(tri);
    for (let j = 0; j < 3; j++) {
      const a = keys[j],
        b = keys[(j + 1) % 3],
        k = a < b ? a + "-" + b : b + "-" + a;
      const e = edges.get(k) ?? [0, 0];
      e[0]++;
      e[1] += a < b ? 1 : -1;
      edges.set(k, e);
    }
  }
  for (const [k, [n, dir]] of edges)
    assert.ok(n === 2 && dir === 0, name + " open, reversed or nonmanifold edge " + k);
}
function meshClosed(name, geo) {
  const p = geo.attributes.position;
  closed(
    name,
    p.array,
    Array.from({ length: p.count }, (_, i) => i),
  );
}
describe("Model integrity and the expressway corridor", () => {
  for (const [id, parts] of Object.entries({ ...STREET_MESH, ...DOGTOWN_MESH, ...DISTRICT_MESH })) {
    it(id + " has no open edges, duplicate faces or collapsed triangles after quantisation", () => {
      for (const [mat, [v, idx]] of Object.entries(parts)) closed(id + "." + mat, v, idx);
    });
  }
  it("subtracts shared, nested and partially coincident exterior areas", () => {
    const cube = { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, type: "facade" };
    const area = (b) => outerPanels([cube, { ...cube, ...b }]).reduce((s, p) => s + p.w * p.h, 0);
    assert.equal(area({}), 6);
    assert.equal(area({ x: 1 }), 10);
    assert.equal(area({ x: 0.5 }), 8);
    assert.equal(area({ w: 0.4, d: 0.4, h: 0.5, y: 0.25 }), 6);
    assert.equal(area({ x: 0.5, y: 0.5, z: 0.5 }), 10.5);
    assert.equal(area({ x: -2 }), 12);
  });
  it("preserves closed gables, round tanks and supported roof fixtures", () => {
    meshClosed("roof", gable(T));
    const lot = { d: 1 },
      tank = { x: 0, z: 0, y: 0, w: 0.9, d: 0.65, h: 1, type: "round" };
    fitEquipment(lot, [tank], "industrial");
    assert.equal(tank.w, tank.d);
    assert.equal(lot.roof, undefined);
    const body = { ...tank, type: "stone" };
    fitEquipment(lot, [body], "tower");
    assert.equal(lot.roof, body);
  });
  it("keeps all stair treads continuous and selectable at the actual mesh height", () => {
    const { flights, details, props } = planFrontages([], { lights: [] }, () => 0);
    assert.ok(flights.length >= 6);
    assert.equal(new Set(details.map((d) => d.join())).size, details.length);
    for (const rows of Object.values(props))
      for (const r of rows) assert.ok(r.every(Number.isFinite) && r[3] > 0);
    const roads = new T.Group();
    roads.add(new T.Mesh(new T.BufferGeometry()));
    for (const f of flights) {
      const geo = flightGeometry(f);
      meshClosed("stair " + f.n, geo);
      const m = new T.Mesh(geo);
      m.position.set(f.x, f.base, f.z);
      m.rotation.y = f.angle;
      m.updateMatrixWorld();
      for (let j = 0; j < f.n; j++) {
        const v = (f.span * (j + 0.5)) / f.n;
        const origin = new T.Vector3(f.x + Math.sin(f.angle) * v, 10, f.z + Math.cos(f.angle) * v);
        const ray = new T.Raycaster(origin, new T.Vector3(0, -1, 0));
        const hit = ray.intersectObject(m, false)[0];
        const picked = surfaceAt(ray, roads, 1, null, null, false, flights);
        assert.ok(
          hit && picked && Math.abs(hit.point.y - picked.y) < 1e-5,
          "stair " + f.n + " tread " + j + " at " + hit?.point.y + " vs " + picked?.y,
        );
      }
    }
  });
  it("keeps ground and deck positions separate and old pins compatible", () => {
    const roads = new T.Group(),
      g = new T.PlaneGeometry(10, 10).rotateX(-Math.PI / 2);
    const deck = new T.Mesh(g);
    deck.position.y = 2;
    roads.add(deck);
    roads.scale.y = 1.1;
    roads.updateMatrixWorld();
    const ray = new T.Raycaster(new T.Vector3(0, 5, 0), new T.Vector3(0, -1, 0));
    const hit = (low) => surfaceAt(ray, roads, 1.1, new T.Vector3(), { heightAt: () => 0.5 }, low);
    assert.ok(Math.abs(hit(false).y - 2.2) < 1e-6);
    assert.ok(Math.abs(hit(true).y - 0.55) < 1e-6);
    const pin = { id: "p", x: 1321, y: 791, kind: "route" };
    assert.ok(!("elevation" in normalizePin(pin)));
    for (const elevation of [2.41, 0, Infinity, -12, 99]) {
      const next = { ...pin, elevation };
      const expected = Number.isFinite(elevation) ? Math.max(0, Math.min(32, elevation)) : undefined;
      assert.equal(normalizePin(next).elevation, expected);
      assert.equal(cleanPlan([next])[0].elevation, expected);
    }
  });
  it("allows same-grade junctions without connecting a flyover at the crossing", () => {
    const street = (id, alongZ, y = 0) => ({
      id,
      h: y,
      width: 0.8,
      curve: { closed: false },
      deck: [-2, 0, 2].map((t) => ({ x: alongZ ? 0 : t, z: alongZ ? t : 0, y })),
    });
    const a = street("a", false),
      s = { x: 1324, y: 756 },
      t = { x: 1344, y: 776 };
    assert.equal(roadGraph([a, street("b", true)]).route(s, t).length, 4);
    assert.deepEqual(roadGraph([a, street("b", true, 1.2)]).route(s, { ...t, elevation: 1.2 }), []);
    const lot = { x: -1.6, z: 0, w: 2, d: 1, rotY: 0 };
    faceStreets([lot], [street("avenue", true), street("overhead", false, 1.2)]);
    assert.deepEqual([lot.w, lot.d], [1, 2]);
    assert.equal(lot.street.id, "avenue");
  });
  it("moves matrix, paint and shader streams together and restores originals", () => {
    const g = new T.BoxGeometry(),
      m = new T.InstancedMesh(g, new T.MeshBasicMaterial(), 2);
    const attr = new T.InstancedBufferAttribute(new Float32Array([0.25, 0.875]), 1);
    g.setAttribute("energy", attr);
    for (const [i, x] of [50, 0].entries()) {
      m.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0, -5));
      m.setColorAt(i, new T.Color(i ? 0xff0000 : 0x00ff00));
    }
    const root = new T.Group();
    root.add(m);
    const view = viewBatches([root]);
    const cam = new T.PerspectiveCamera(45, 1, 0.1, 80);
    view.draw(cam);
    assert.equal(m.count, 1);
    assert.equal(attr.getX(0), 0.875);
    assert.equal(m.instanceColor.getX(0), 1);
    cam.position.x = 50;
    view.draw(cam);
    assert.equal(attr.getX(0), 0.25);
    assert.equal(m.instanceColor.getX(0), 0);
    view.restore();
    assert.equal(m.count, 2);
    assert.equal(attr.getX(1), 0.875);
  });
});
