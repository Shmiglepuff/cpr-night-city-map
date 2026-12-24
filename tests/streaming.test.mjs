import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three.module.min.js";
import { finishSteps, inSlices } from "../scripts/engine/stream-work.js";
import { updateVisible } from "../scripts/engine/instance-updates.js";
import { flowSteps, streetFlow } from "../scripts/engine/street-flow.js";
import { planFrontages } from "../scripts/engine/frontages.js";
import { makeFinishes } from "../scripts/engine/street-finish.js";

test("street plan remains deterministic across task boundaries", async () => {
  const input = () => planFrontages([], { lights: [] }, () => 0);
  const roads = { routes: [], parts: [] };
  const a = input(),
    b = input();
  const reference = streetFlow(a, roads, []);
  const streamed = await inSlices(flowSteps(b, roads, []), () => true, 0);
  assert.deepEqual(streamed, reference);
  for (const key of ["walkers", "visitors", "props"]) assert.deepEqual(a[key], b[key]);
});
test("an interrupted generator never publishes a partially built scene", async () => {
  let disposed = 0;
  function* steps() {
    try {
      yield;
      yield;
      return "complete";
    } finally {
      disposed++;
    }
  }
  let n = 0;
  assert.equal(await inSlices(steps(), () => ++n === 1, 0), null);
  assert.equal(disposed, 1);
  assert.equal(finishSteps(steps()), "complete");
  assert.equal(disposed, 2);
});
test("moving instances update only live matrices, colours and gait data", () => {
  const m = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 100);
  m.setColorAt(0, new T.Color());
  const gait = new T.InstancedBufferAttribute(new Float32Array(200), 2);
  updateVisible(m, 11, gait);
  updateVisible(m, 4, gait);
  for (const a of [m.instanceMatrix, m.instanceColor, gait]) {
    assert.deepEqual(a.updateRanges, [{ start: 0, count: 4 * a.itemSize }]);
  }
  updateVisible(m, 0, gait);
  assert.equal(m.count, 0);
  m.dispose();
  m.geometry.dispose();
  m.material.dispose();
});
test("precompiled actor programs use the live lighting plan and release their materials", () => {
  const renderer = {
    extensions: { has: () => true },
    compile(g) {
      assert.equal(g.children.length, 6);
      assert.ok(g.children.every((o) => o.isInstancedMesh));
    },
  };
  const kit = makeFinishes(renderer, null, null, { plan: null, relief: null });
  const lamp = {};
  kit.prop.uniforms.uLightPlan.value = lamp;
  let count = 0;
  for (const mat of [kit.walking, kit.vehicle]) {
    assert.equal(mat.uniforms.uLightPlan.value, lamp);
    mat.addEventListener("dispose", () => count++);
  }
  kit.dispose();
  assert.equal(count, 2);
});

import { artworkStream } from "../scripts/engine/map-stream.js";
import { viewBatches } from "../scripts/engine/visibility.js";

test("the built-in JPEG has one request across preload, layer changes and reopen", async (t) => {
  let calls = 0,
    closed = 0,
    signal;
  const data = new Blob(["fixture"]);
  const art = artworkStream("map.jpg", async (url, options) => {
    assert.equal(url, "map.jpg");
    signal = options.signal;
    calls++;
    return { ok: true, blob: async () => data };
  });
  const orig = globalThis.createImageBitmap;
  t.after(() => {
    if (orig) globalThis.createImageBitmap = orig;
    else delete globalThis.createImageBitmap;
  });
  globalThis.createImageBitmap = async (blob, opts) => {
    assert.equal(blob, data);
    assert.equal(opts.imageOrientation, "flipY");
    return {
      close() {
        closed++;
      },
    };
  };
  assert.equal(art.preload(), art.preload());
  await art.preload();
  const first = await art.texture(() => true);
  const second = await art.texture(() => true);
  assert.equal(calls, 1);
  assert.notEqual(first.image, second.image);
  assert.equal(first.flipY, false);
  first.dispose();
  second.dispose();
  assert.equal(closed, 2);
  let checks = 0;
  assert.equal(await art.texture(() => ++checks === 1), null);
  assert.equal(closed, 3);
  art.dispose();
  assert.ok(signal.aborted);
});
test("unsupported or failed image fetch falls back without publishing a partial texture", async () => {
  const art = artworkStream("x", async () => ({ ok: false, status: 404 }));
  assert.equal(await art.preload(), null);
  assert.equal(await art.texture(() => true), null);
  art.dispose();
});

test("street batches retain packed slots through camera changes and pending GPU updates", () => {
  const root = new T.Group(),
    camera = new T.PerspectiveCamera(45, 1, 0.05, 60);
  const m = new T.InstancedMesh(new T.BoxGeometry(0.4, 0.4, 0.4), new T.MeshBasicMaterial(), 5);
  const offset = new T.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4]), 1);
  m.geometry.setAttribute("offset", offset);
  for (let i = 0; i < 5; i++) {
    m.setMatrixAt(i, new T.Matrix4().makeTranslation(i * 3, 0, -6));
    m.setColorAt(i, new T.Color(i / 5, 0, 0));
  }
  root.add(m);
  const batches = viewBatches([root]);
  finishSteps(batches.prime());
  const visit = (x, ids) => {
    camera.position.x = x;
    batches.draw(camera);
    assert.equal(m.count, ids.length);
    for (const [k, id] of ids.entries()) {
      assert.equal(offset.array[k], id);
      assert.equal(m.instanceMatrix.array[k * 16 + 12], id * 3);
      assert.equal(m.instanceColor.array[k * 3], Math.fround(id / 5));
    }
  };
  visit(1.5, [0, 1]);
  visit(4.5, [1, 2]);
  assert.deepEqual(offset.updateRanges, [{ start: 0, count: 2 }]);
  const version = offset.version;
  visit(4.6, [1, 2]);
  assert.equal(version, offset.version);
  visit(7.5, [2, 3]);
  visit(12, [4]);
  visit(30, []);
  visit(1.5, [0, 1]);
  assert.equal(offset.updateRanges.length, 1);
  batches.restore();
  assert.deepEqual([...offset.array], [0, 1, 2, 3, 4]);
  assert.deepEqual(offset.updateRanges, [{ start: 0, count: 5 }]);
  visit(10.5, [3, 4]);
  assert.deepEqual(offset.updateRanges, [{ start: 0, count: 5 }]);
  m.dispose();
  m.geometry.dispose();
  m.material.dispose();
});

import { reconstruct } from "../assets/map-stream-worker.js";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

test("streaming the built-in art reconstructs every byte of the original sequential JPEG", async () => {
  const bytes = await readFile(new URL("../assets/night-city-map.bin", import.meta.url));
  const jpg = await readFile(new URL("../assets/night-city-map.jpg", import.meta.url));
  const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
  // The normal fallback is a progressive scan of the same original.
  assert.equal(sha(jpg), "c1f57eb5dbb6a1c25fe1e7d54b51887aa09596c816f966af0451c68dc79a9285");
  assert.ok(bytes.length < jpg.length);
  let pos = 0;
  const stream = new ReadableStream({
    pull(target) {
      if (pos === bytes.length) {
        target.close();
        return;
      }
      const n = Math.min(bytes.length - pos, 1 + ((pos * 17) % 8191));
      target.enqueue(bytes.subarray(pos, pos + n));
      pos += n;
    },
  });
  assert.equal(
    sha(await reconstruct(stream)),
    "a673d9318bb932ca5272d0cc51be63eb7cd12c57407867798053e59e3c25ab9e",
  );
});
test("incomplete or invalid underlay transport never publishes an image", async () => {
  const bytes = await readFile(new URL("../assets/night-city-map.bin", import.meta.url));
  await assert.rejects(reconstruct(new Blob([bytes.subarray(0, 829)]).stream()), /artwork/);
  bytes[0] ^= 1;
  await assert.rejects(reconstruct(new Blob([bytes]).stream()), /artwork/);
});
