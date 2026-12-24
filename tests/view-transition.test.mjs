import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import { ViewTransition, crossesStreet } from "../scripts/engine/view-transition.js";
import { NightCityCameraRig } from "../scripts/engine/camera-rig.js";
import { MODES } from "../scripts/engine/presentation.js";

test("the HUD offers three modes and rejects removed settings", () => {
  assert.deepEqual(MODES, ["classic", "agent", "night"]);
  assert.equal(MODES.includes("brief"), false);
});

test("street orbit round trip recovers eye level, heading and manual tilt", () => {
  const view = { azimuth: 3.338, polar: 1.596, autoTilt: false };
  const rig = { ...view, target: new T.Vector3(22, 0.338, 6), distance: 1.52 };
  const preset = NightCityCameraRig.prototype.setViewPreset.bind(rig);
  preset("top");
  assert.ok(rig.polar < 0.1);
  preset("3d");
  assert.equal(rig.target.y, 0.338);
  for (const [key, value] of Object.entries(view)) assert.equal(rig[key], value);
});

test("street jumps bypass walls while overview flights remain continuous", () => {
  const rig = {
    currentTarget: new T.Vector3(),
    target: new T.Vector3(10, 0, 0),
    azimuth: 0,
    currentAzimuth: 0,
    currentDistance: 1.5,
    distance: 1.5,
    currentPolar: 1.6,
    polar: 1.6,
  };
  assert.ok(crossesStreet(rig));
  rig.target.copy(rig.currentTarget);
  assert.equal(crossesStreet(rig), false);
  rig.polar = 0.025;
  assert.ok(crossesStreet(rig));
  rig.distance = 115;
  rig.currentDistance = 32;
  assert.equal(crossesStreet(rig), false);
});

test("GPU transitions coalesce requests and restore renderer flags on interruption", () => {
  let copies = 0,
    renders = 0;
  const r = {
    info: { autoReset: true },
    autoClear: true,
    extensions: { has: () => false },
    getDrawingBufferSize: (v) => v.set(1600, 900),
    getContext: () => ({ isContextLost: () => false }),
    render: () => renders++,
    copyFramebufferToTexture: () => copies++,
  };
  const blend = new ViewTransition(r);
  blend.capture();
  blend.capture();
  assert.equal(copies, 1);
  assert.equal(renders, 1);
  assert.equal(blend.draw(10), true);
  assert.equal(blend.draw(130), true);
  assert.equal(blend.material.uniforms.amount.value, 0.5);
  blend.capture();
  assert.equal(copies, 2);
  assert.equal(renders, 5);
  assert.equal(blend.draw(140), true);
  assert.equal(blend.draw(380), false);
  assert.ok(r.info.autoReset && r.autoClear);
  blend.dispose();
  assert.equal(blend.image, null);
  assert.equal(blend.draw(410), false);
});
