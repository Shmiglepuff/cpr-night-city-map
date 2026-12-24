import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import { CURB } from "../scripts/data/curb-mesh.js";
import { footprint, bins } from "../scripts/engine/site-fit.js";
import { streetClose, lanePosition } from "../scripts/engine/street-renderer.js";
import { carTime, walkerPose, streetFlow } from "../scripts/engine/street-flow.js";
import { viewBatches } from "../scripts/engine/visibility.js";
import { roadPlan } from "../scripts/engine/viaducts.js";
import { FOOT_VIEWS, DISTRICT_VIEWS } from "../scripts/data/views.js";
import { footways } from "../scripts/engine/footways.js";
import { planFrontages } from "../scripts/engine/frontages.js";

describe("Street level 4.9", () => {
  it("decodes the detailed Blender surfaces with finite positions, split unit normals and nonzero triangles", () => {
    assert.equal(Object.keys(CURB[1]).length, 11);
    const v = new T.Vector3(),
      a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3();
    for (const name of Object.keys(CURB[1])) {
      const g = streetClose(name),
        { position: p, normal: n } = g.attributes;
      assert.equal(p.count, n.count);
      assert.ok(g.index.count > 3000, name);
      for (let i = 0; i < n.count; i++)
        assert.ok(Math.abs(v.fromBufferAttribute(n, i).length() - 1) < 0.001, name);
      for (let j = 0; j < g.index.count; j += 3) {
        const idx = g.index.array;
        a.fromBufferAttribute(p, idx[j]);
        b.fromBufferAttribute(p, idx[j + 1]);
        c.fromBufferAttribute(p, idx[j + 2]);
        assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-22, name + " " + j);
      }
      g.computeBoundingBox();
      if (name === "coupe") {
        const { min, max } = g.boundingBox;
        assert.ok(min.z >= -0.167 && max.z <= 0.167 && min.x >= -0.08 && max.x <= 0.08 && max.y < 0.116);
      }
      g.dispose();
    }
  });
  it("shows exactly one mesh across the near/far transition in both directions", () => {
    const root = new T.Group(),
      camera = new T.PerspectiveCamera(45, 1, 0.04, 90);
    for (const high of [true, false]) {
      const m = new T.InstancedMesh(new T.BoxGeometry(0.2, 0.2, 0.2), new T.MeshBasicMaterial(), 1);
      m.userData.nearModel = high;
      root.add(m);
    }
    const b = viewBatches([root]);
    for (const z of [1, 5, 5.25, 8, 2]) {
      camera.position.z = z;
      b.draw(camera);
      const [near, far] = root.children.map((o) => o.count);
      assert.equal(near + far, 1);
      assert.equal(near, +(z * z < 27));
    }
  });
  it("reserves each pedestrian corridor end to end, including turns and static objects", () => {
    const layout = planFrontages([], { lights: [] }, () => 0);
    const y = 0.052;
    layout.paths.push(...[0, 0, 0.4, 0.8].map((z) => ({ x: 111, y, z, X: 112.7, Z: z, zone: "test" })));
    layout.props.coupe.push([111.71, y, 0.8, 1, 0]);
    const actors = streetFlow(layout, { routes: [] }, []).people.filter((a) => a.zone === "test");
    assert.equal(actors.length, 3);
    const v = {};
    for (let t = 0; t < 42; t += 0.037)
      for (const p of actors) {
        walkerPose(p, t, v);
        assert.ok(v.x >= 111 && v.x <= 112.7 && Number.isFinite(v.a));
        if (v.z > 0.7) assert.ok(Math.abs(v.x - 111.71) > 0.163);
      }
  });
  it("keeps cars apart through the ring seam and self-crossing ramps", () => {
    const r = roadPlan(),
      layout = planFrontages([], { lights: [] }, () => 0);
    const { cars } = streetFlow(layout, r, []);
    assert.ok(cars.length > 450);
    const body = new T.Object3D();
    for (let frame = 0; frame < 145; frame++) {
      const grid = bins();
      for (const c of cars) {
        lanePosition(c.deck, c.first + c.span * carTime(c, frame * 0.681), c.side, c.offset, body);
        const { x, y, z } = body.position;
        const p = footprint({ x, z, w: 0.16, d: 0.332, rotY: body.rotation.y });
        assert.equal(grid.hit(p, y + 0.006, y + 0.116), undefined, "route " + c.id);
        grid.add(p, "car", y + 0.006, y + 0.116);
      }
    }
  });
  it("stops a sidewalk at a driveway, and does not pave elevated routes", () => {
    const reserve = bins(),
      obstacle = footprint({ x: 0, z: 3, w: 2, d: 0.36, rotY: 0 });
    reserve.add(obstacle, "driveway");
    const deck = Array.from({ length: 13 }, (_, i) => ({ x: 0, z: i * 0.5, y: 0.047, nx: 1, nz: 0 }));
    const layout = { paths: [], details: [] };
    const route = { id: 5, width: 0.78, deck };
    assert.equal(
      footways(layout, { routes: [{ ...route, h: 0.4 }] }, reserve, () => 0),
      0,
    );
    assert.ok(footways(layout, { routes: [route] }, reserve, () => 0) > 10);
    assert.equal(reserve.hit(obstacle, -Infinity, Infinity, null, "footway"), undefined);
    for (const p of layout.paths) assert.ok(p.Z < 3 || p.z > 3);
  });
  it("trims inside bends so neighbouring sidewalk panels never overlap", () => {
    const deck = Array.from({ length: 26 }, (_, j) => {
      const a = j * 0.034;
      return { x: 16 * (1 - Math.cos(a)), z: 16 * Math.sin(a), nx: Math.cos(a), nz: -Math.sin(a), y: 0.052 };
    });
    const layout = { paths: [], details: [] };
    assert.ok(footways(layout, { routes: [{ id: 7, width: 0.8, deck }] }, bins(), () => 0) > 30);
    const panels = bins();
    for (const [x, , z, w, h, d, rotY] of layout.details) {
      if (h !== 0.142) continue;
      const shape = footprint({ x, z, w, d, rotY });
      assert.equal(panels.hit(shape), undefined);
      panels.add(shape, "slab");
    }
  });
  it("has localised street stops within pedestrian eye height of their focus", () => {
    assert.ok(FOOT_VIEWS.length >= 9);
    for (const { id, ru, en } of FOOT_VIEWS) {
      const [, , y, d, , p] = DISTRICT_VIEWS[id];
      assert.ok(id.startsWith("foot-") && ru && en && d < 3);
      assert.ok(y + Math.cos(p) * d > 0.15 && Math.abs(Math.cos(p) * d) < 0.5);
    }
  });
});
