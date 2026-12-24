import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import {
  NightCityCameraRig,
  computeAutoPolarForDistance,
  nearForAltitude,
  STREET_NEAR,
} from "../scripts/engine/camera-rig.js";

test("street and low manual orbits retain the close clip plane", () => {
  for (const y of [0.165, 3, 10, 18]) assert.equal(nearForAltitude(y), STREET_NEAR);
  let prev = STREET_NEAR;
  for (let h = 18.1; h <= 225; h += 0.1) {
    const near = nearForAltitude(h);
    assert.ok(near >= prev && near - prev < 0.05);
    assert.ok(near < h - 18);
    prev = near;
  }
});

test("road deck and underside resolve separately even on the far side of the overview", () => {
  const maxDepth = 2 ** 24 - 1;
  for (const distance of [72, 88, 155, 215]) {
    for (const polar of [computeAutoPolarForDistance(distance), 0.025]) {
      const y = Math.cos(polar) * distance;
      const camera = new T.PerspectiveCamera(46, 16 / 9, nearForAltitude(y), 900);
      const depth = (z) =>
        Math.round((new T.Vector3(0, 0, -z).applyMatrix4(camera.projectionMatrix).z + 1) * 0.5 * maxDepth);
      // The local deck is at least .045 above flat ground. Even at minimum
      // profile rise its bottom is .085 * .26 closer to the ground.
      for (const z of [distance, distance * 1.5]) {
        assert.ok(depth(z + 0.045) - depth(z) >= 16);
        assert.ok(depth(z + 0.085 * 0.26) - depth(z) >= 8);
      }
    }
  }
});

test("a pan keeps the projection fixed, returning to street level restores its full range", (t) => {
  const prior = globalThis.window;
  globalThis.window = new EventTarget();
  t.after(() => {
    if (prior === undefined) delete globalThis.window;
    else globalThis.window = prior;
  });
  const camera = new T.PerspectiveCamera(46, 16 / 9, STREET_NEAR, 900);
  const rig = new NightCityCameraRig({ THREE: T, camera, domElement: new EventTarget() });
  t.after(() => rig.destroy());
  assert.equal(camera.near, nearForAltitude(camera.position.y));
  const overview = camera.projectionMatrix.clone();
  rig.target.set(20, 0, -40);
  rig.syncImmediate();
  assert.ok(overview.equals(camera.projectionMatrix));
  rig.distance = 1.52;
  rig.polar = 1.596;
  rig.syncImmediate();
  assert.equal(camera.near, STREET_NEAR);
  assert.ok(!overview.equals(camera.projectionMatrix));
  assert.ok(new T.Vector3(0, 0, -0.04).applyMatrix4(camera.projectionMatrix).z > -1);
  rig.reset();
  rig.syncImmediate();
  assert.ok(overview.equals(camera.projectionMatrix));
});
