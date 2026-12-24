import { test } from "node:test";
import assert from "node:assert/strict";
import { districts, validRing, cleanZones, travel, settings, dateAt, stamp } from "../scripts/state/atlas.js";
import { roadPlan } from "../scripts/engine/viaducts.js";
import { roadGraph } from "../scripts/engine/road-graph.js";
import { withAccessRoads } from "../scripts/engine/access-roads.js";
import { NIGHT_CITY_LOCATIONS } from "../scripts/data/locations.js";
import { classify } from "../scripts/combat.js";
import { MapHud } from "../scripts/ui/map-hud.js";
import { drawAtlas } from "../scripts/ui/atlas-draw.js";
import { pixelToWorld } from "../scripts/engine/coords.js";
import { PerspectiveCamera, Vector3 } from "../vendor/three.module.min.js";

test("the HUD fades a crowded caption in place and preserves hard exclusions for buttons", () => {
  const h = Object.assign(Object.create(MapHud.prototype), { w: 1000, h: 700, top: 76, boxes: [] });
  const visibility = (x) => {
    h.boxes = [[350, 240, 100, 26]];
    const alpha = h.reserveLabel(x, 240, 100, 26, 6);
    if (alpha) assert.deepEqual(h.boxes.at(-1).slice(0, 2), [x, 240]);
    return alpha;
  };
  assert.deepEqual([448, 454, 457, 454, 448].map(visibility), [0, 0.5, 1, 0.5, 0]);
  assert.equal(h.reserveLabel(500, 88, 100, 26, 6), 0);
  assert.equal(h.reserveLabel(500, 92, 100, 26, 6), 0.5);
  h.target = {};
  assert.equal(h.fits(180, 400, 90, 30), false);
  assert.equal(h.fits(650, 400, 90, 30), true);
  assert.equal(h.fits(650, 400, 90, 30), false);
});

test("district and block names follow the unrounded map projection from every bearing", (t) => {
  const noop = () => {};
  const old = globalThis.Path2D;
  t.after(() => {
    if (old) globalThis.Path2D = old;
    else delete globalThis.Path2D;
  });
  globalThis.Path2D = class {
    moveTo() {}
    lineTo() {}
    closePath() {}
    addPath() {}
  };
  const names = new Map(districts.flatMap(d => [
    [d.en.toUpperCase(), d.center], ...d.blocks.map(b => [b.en, b.center]),
  ]));
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 800);
  const seen = new Set();
  let left, top;
  const ctx = {
    save: noop, restore: noop, stroke: noop, clip: noop, setLineDash: noop,
    fill: noop, beginPath: noop, closePath: noop, fillRect: noop, moveTo: noop, lineTo: noop,
    measureText: () => ({width: 62}),
    translate(x, y) { left = x; top = y; },
    fillText(title, x, y) {
      const p = pixelToWorld(...names.get(title));
      const q = new Vector3(p.x, 0, p.z).project(camera);
      // The text center has the same 1px / 0.5px inset for all icon-free plates.
      assert.ok(Math.abs(left + x - 1 - (1 + q.x) * 800) < 1e-6, title);
      assert.ok(Math.abs(top + y - 0.5 - (1 - q.y) * 450) < 1e-6, title);
      seen.add(title);
    },
  };
  const hud = Object.assign(Object.create(MapHud.prototype), {camera, ctx, w:1600, h:900, top:76, lang:"en"});
  const atlas = {prefs:{mode:1,labels:true,blocks:true}, palette:{},coverage:()=>[1350,160,310,88]};
  for (const [x, y, z] of [[20,136,68],[-38,105,24],[0,128,0.01],[75,84,38]]) {
    camera.position.set(x, y, z);
    camera.lookAt(x * 0.21, 0, z * 0.15);
    camera.updateMatrixWorld();
    hud.boxes = [];
    drawAtlas(hud, {cameraRig:{currentDistance:128}}, atlas);
  }
  assert.ok(seen.size > 20);
  assert.ok(seen.has("WATSON") && seen.has("Kabuki"));
});

test("territories have unique colors, closed shapes and bilingual names", () => {
  assert.equal(districts.length, 9);
  assert.equal(new Set(districts.map((x) => x.color)).size, 9);
  assert.equal(districts.flatMap((d) => d.blocks).length, 24);
  for (const d of districts)
    for (const b of d.blocks) {
      assert.ok(validRing(b.ring), b.en);
      assert.ok(b.ru && b.en && d.icon);
    }
});
test("district outlines join without gaps or repeated internal borders", () => {
  for (const { rim, divisions, blocks, en } of districts) {
    assert.ok(validRing(rim), en);
    const edges = (r) => r.map((v, j) => [v.join(), r[(j + 1) % r.length].join()].sort().join("/"));
    const all = blocks.flatMap((b) => edges(b.ring));
    const unique = all.filter((s) => all.indexOf(s) === all.lastIndexOf(s));
    assert.deepEqual(edges(rim).sort(), unique.sort(), en);
    assert.deepEqual([...edges(rim), ...divisions.flatMap(edges)].sort(), all.sort(), en);
  }
});
test("reject bow ties, repeated points, invalid color, non-map points", () => {
  const z = {
    id: "test",
    name: "Zone",
    ring: [
      [0, 0],
      [1, 40],
      [50, 15],
    ],
    color: "#ffcc33",
  };
  assert.ok(validRing(z.ring));
  for (const arr of [
    [
      [1, 3],
      [6, 9],
      [1, 9],
      [7, 1],
    ],
    [
      [0, 0],
      [9, 9],
      [20, 20],
    ],
    [
      [0, 0],
      [9, 90],
      [0, 0],
    ],
    [
      [1, 4],
      [12, 16],
      [-1, 10],
    ],
    [
      [10, 1],
      [9, 4],
      [Infinity, 0],
    ],
  ])
    assert.ok(!validRing(arr));
  assert.equal(cleanZones([z, null, {}, { ...z, color: "expression()" }]).length, 1);
});
test("path includes both connectors, AV takes a direct line, fares are independent", () => {
  const a = { x: 0, y: 0 },
    b = { x: 300, y: 400 };
  const r = travel(
    a,
    b,
    [
      [100, 0],
      [300, 0],
    ],
    { meter: 10, taxiBase: 2, taxiKm: 3, transitBase: 0, transitKm: 1.75, transitWait: 5, transit: 30 },
  );
  const [foot, car, av, bus, taxi] = r.modes;
  assert.ok(r.connected);
  assert.equal(foot.distance, 7);
  assert.equal(av.distance, 5);
  assert.equal(foot.minutes, 84);
  assert.equal(car.fare, null);
  assert.equal(bus.fare, 12.25);
  assert.equal(taxi.fare, 23);
  assert.equal(bus.minutes, 19);
  assert.equal(
    travel(a, a, []).modes.every((x) => !x.fare && !x.minutes),
    true,
  );
  assert.equal(travel(a, b, [], { detour: 1.5, meter: 10 }).modes[0].distance, 7.5);
  assert.equal(settings({ meter: -1, foot: 0, taxiKm: -6 }).meter, 5);
});
test("game date rolls over at midnight and on leap days", () => {
  assert.equal(stamp(dateAt(86400)), "2077-01-02 00:00");
  assert.equal(stamp(dateAt(60, Date.UTC(2080, 1, 28, 23, 59) / 1000)), "2080-02-29 00:00");
});
test("Afterlife to Arasaka Tower uses local bridges, not a detour around the city", () => {
  const g = roadGraph(withAccessRoads(roadPlan().routes));
  const start = NIGHT_CITY_LOCATIONS.find((x) => x.id === "nc-afterlife");
  const end = NIGHT_CITY_LOCATIONS.find((x) => x.id === "nc-arasaka-tower");
  const v = travel(start, end, g.route(start, end, true));
  assert.ok(v.connected);
  assert.ok(v.modes[0].distance < 2 && v.modes[0].distance >= v.modes[2].distance);
  assert.equal(g.route(start, { x: 10, y: 15 }, true).length, 0);
});
test("match weapon families and prefer firing mode", () => {
  const w = (weaponType, isRanged = true, name = "") => ({ name, system: { weaponType, isRanged } });
  assert.equal(classify(w("vHeavyPistol")), "pistol");
  assert.equal(classify(w("pistol"), "autofire"), "burst");
  assert.equal(classify(w("assaultRifle"), "charged"), "tech");
  assert.equal(classify(w("shotgun")), "heavy");
  assert.equal(classify(w("lMelee", false, "Катана")), "blade");
  assert.equal(classify(w("Brawling", false)), "punch");
  assert.equal(classify(w("Melee", false)), "metal");
});
