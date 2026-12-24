import test from "node:test";
import assert from "node:assert/strict";
import { packMesh, bundleMap } from "../scripts/tools/bundle.mjs";
import { unpackMesh } from "../scripts/engine/unpack.js";
import { OVERVIEW } from "../scripts/data/overview.js";

test("release packs Blender vertices, normals, indices and paints losslessly", async () => {
  for (const file of ["curb", "district", "dogtown", "street"]) {
    const [mesh] = Object.values(await import("../scripts/data/" + file + "-mesh.js"));
    const bytes = packMesh(mesh);
    const expanded = await unpackMesh(bytes);
    assert.deepEqual(expanded, mesh, file);
    if (file === "curb") assert.ok(bytes.length < 500000);
  }
});

test("Foundry entry point does not include 3D assets or the WebGL renderer", async () => {
  const {
    metafile: { outputs },
  } = await bundleMap("test-output", { write: false, metafile: true });
  const main = Object.keys(outputs).find((file) => file.endsWith("/main.js"));
  const initial = new Set();
  function visit(file) {
    if (initial.has(file)) return;
    initial.add(file);
    for (const dep of outputs[file].imports) if (dep.kind !== "dynamic-import") visit(dep.path);
  }
  visit(main);
  assert.ok([...initial].reduce((n, k) => n + outputs[k].bytes, 0) < 150000);
  for (const file of initial) {
    for (const src of Object.keys(outputs[file].inputs))
      assert.doesNotMatch(src, /vendor\/three|[-]mesh\.js|map-overlay\.js|overview\.js/);
  }
  const street = Object.entries(outputs).find(([, out]) =>
    Object.hasOwn(out.inputs, "scripts/data/curb-mesh.js"),
  );
  assert.ok(street && !initial.has(street[0]));
  assert.equal(street[1].entryPoint, "scripts/engine/street-renderer.js");
});

test("overview keeps the full sampling mask and independent lot objects", () => {
  assert.equal(atob(OVERVIEW.mask).length * 8, 280 * 158);
  assert.equal(OVERVIEW.lots.length, 1086);
  assert.ok(OVERVIEW.lots.every((l) => [l.x, l.z, l.w, l.h, l.d, l.rotY].every(Number.isFinite)));
});

test("a previously hidden tile activates at a stationary camera and restores its instances", async () => {
  const T = await import("../vendor/three.module.min.js");
  const { viewBatches } = await import("../scripts/engine/visibility.js");
  const camera = new T.PerspectiveCamera(45, 1, 0.1, 80);
  const root = new T.Group();
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 2);
  mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(30, 0, -6));
  mesh.setMatrixAt(1, new T.Matrix4().makeTranslation(0, 0, -6));
  root.add(mesh);
  const batches = viewBatches([root]);
  mesh.visible = false;
  batches.draw(camera);
  assert.equal(mesh.count, 2);
  mesh.visible = true;
  batches.draw(camera);
  assert.equal(mesh.count, 1);
  assert.equal(mesh.instanceMatrix.array[12], 0);
  root.visible = false;
  camera.position.x = 30;
  batches.draw(camera);
  root.visible = true;
  batches.draw(camera);
  assert.equal(mesh.instanceMatrix.array[12], 30);
  batches.restore();
  assert.equal(mesh.count, 2);
});
