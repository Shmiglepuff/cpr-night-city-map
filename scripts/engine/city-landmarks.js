/**
 * Sculpted Solid Architectural 3D Hero Landmarks for Night City:
 * Arasaka Tower, Corpo Plaza megacorps, Megabuildings H2–H11, Morro Rock
 * Orbital Spaceport & Cable-Stayed Bay Bridge, Dogtown EBM Stadium & Black
 * Sapphire, Konpeki Plaza, and Badlands Solar Farm — all built in one cohesive
 * matte obsidian-slate architectural aesthetic with restrained accent trims
 * (ZERO raw wireframe cages, ZERO cheap neon boxes!).
 */

import { pixelToWorld } from "./coords.js";
import { createHoloArchMaterial } from "./city-buildings.js";

function addPart(THREE, parent, geometry, material, x = 0, y = 0, z = 0, rotY = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (rotY) mesh.rotation.y = rotY;
  parent.add(mesh);
  return mesh;
}

/**
 * Arasaka Tower — iconic obsidian-slate stepped megatower centerpiece with
 * restrained razor-thin Arasaka crimson architectural light strips.
 */
function buildArasakaTower(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1333, 779);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Subtle architectural plaza trim ring hugging Corpo Plaza traffic circle
  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(4.85, 5.05, 56),
    new THREE.MeshBasicMaterial({
      color: 0xe8a854,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.34,
    }),
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.08;
  group.add(plazaRing);

  // Sculpted stepped obsidian-graphite tiers (majestic yet cleanly framed in close-up)
  addPart(THREE, group, new THREE.BoxGeometry(4.1, 4.2, 3.5), mats.obsidian, 0, 2.1, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.95, 11.4, 2.45), mats.obsidian, 0, 9.9, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.05, 4.2, 1.75), mats.obsidian, 0, 17.7, 0);

  // Side structural wings + signature thin crimson architectural accent strips
  for (const side of [-1, 1]) {
    addPart(THREE, group, new THREE.BoxGeometry(0.95, 12.2, 1.6), mats.steel, side * 1.9, 6.1, 0);
    addPart(THREE, group, new THREE.BoxGeometry(0.07, 15.0, 0.08), mats.crimsonAccent, side * 1.51, 8.2, 1.25);
    addPart(THREE, group, new THREE.BoxGeometry(0.07, 15.0, 0.08), mats.crimsonAccent, side * 1.51, 8.2, -1.25);
  }

  // Crisp crimson architectural crown band
  addPart(THREE, group, new THREE.BoxGeometry(2.12, 0.13, 1.82), mats.crimsonAccent, 0, 19.65, 0);

  // Slim metallic communications mast
  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.12, 4.2, 8), mats.titanium, 0, 21.9, 0);

  // Subtle pulsing aviation beacon at spire tip
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    mats.crimsonAccent,
  );
  beacon.position.y = 24.05;
  group.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 1.8 });

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 5.8 } };
}

/**
 * Iconic Brutalist Octagonal Night City Megabuilding (H2–H11).
 */
function buildMegabuilding(THREE, px, py, height, mats) {
  const pos = pixelToWorld(px, py);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  addPart(THREE, group, new THREE.CylinderGeometry(2.45, 2.75, height * 0.25, 8), mats.concrete, 0, height * 0.125, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(2.1, 2.3, height * 0.72, 8), mats.steel, 0, height * 0.61, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(1.35, 1.68, 1.25, 8), mats.concrete, 0, height + 0.5, 0);

  // Single refined amber architectural terrace ring near crown
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.14, 2.16, 0.16, 8, 1, true),
    mats.amberAccent,
  );
  band.position.y = height * 0.84;
  group.add(band);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 3.3 } };
}

/**
 * Morro Rock Orbital Air Spaceport & Cable-Stayed Bay Bridge:
 * Lets the crisp painted island & X-runways in `night-city-map.jpg` shine
 * cleanly while adding refined 3D launchpad, rocket, hangars & bay bridge.
 */
function buildMorroRockAndBridge(THREE, mats, animatedParts) {
  const pos = pixelToWorld(659, 635);
  const group = new THREE.Group();

  const port = new THREE.Group();
  port.position.set(pos.x, 0, pos.z);

  // Sleek dark-concrete orbital launchpad pedestal
  addPart(THREE, port, new THREE.CylinderGeometry(2.4, 2.9, 0.45, 16), mats.concrete, 0, 0.225, 0);
  addPart(THREE, port, new THREE.CylinderGeometry(1.75, 1.95, 0.35, 16), mats.steel, 0, 0.6, 0);

  // Slim architectural umbilical launch gantry
  addPart(THREE, port, new THREE.BoxGeometry(0.68, 10.6, 0.68), mats.obsidian, -1.25, 5.5, 0);
  addPart(THREE, port, new THREE.BoxGeometry(1.3, 0.22, 0.38), mats.steel, -0.62, 7.6, 0);

  // Sleek titanium-ivory orbital launch vehicle with dark interstage ring
  addPart(THREE, port, new THREE.CylinderGeometry(0.28, 0.48, 8.2, 14), mats.titanium, 0.28, 4.85, 0);
  addPart(THREE, port, new THREE.CylinderGeometry(0.35, 0.37, 0.65, 14), mats.obsidian, 0.28, 6.2, 0);
  addPart(THREE, port, new THREE.ConeGeometry(0.28, 1.85, 14), mats.titanium, 0.28, 9.88, 0);

  // Low clean dark-slate terminal & hangars matching the island footprint
  addPart(THREE, port, new THREE.BoxGeometry(4.2, 1.15, 1.85), mats.steel, 4.2, 0.58, 4.6, 0.44);
  addPart(THREE, port, new THREE.BoxGeometry(3.2, 0.95, 2.2), mats.concrete, -5.6, 0.48, -3.8, -0.35);
  addPart(THREE, port, new THREE.CylinderGeometry(0.55, 0.38, 3.8, 10), mats.steel, 3.2, 1.9, 1.8);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    mats.crimsonAccent,
  );
  beacon.position.set(-1.25, 10.95, 0);
  port.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 2.0 });

  group.add(port);

  // Sleek architectural cable-stayed bay bridge cleanly connecting Morro Rock shore to Night City
  const bridgeStart = pixelToWorld(806, 686);
  const bridgeEnd = pixelToWorld(1082, 686);
  const bridgeLen = bridgeEnd.x - bridgeStart.x;
  const bridgeCenterX = (bridgeStart.x + bridgeEnd.x) / 2;

  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.26, 1.15), mats.concrete, bridgeCenterX, 0.82, bridgeStart.z);
  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.05, 0.14), mats.amberAccent, bridgeCenterX, 0.97, bridgeStart.z);

  const cableMat = new THREE.LineBasicMaterial({
    color: 0xa9c8de,
    transparent: true,
    opacity: 0.36,
  });

  for (const frac of [0.24, 0.5, 0.76]) {
    const pxPos = bridgeStart.x + bridgeLen * frac;
    addPart(THREE, group, new THREE.BoxGeometry(0.3, 4.9, 1.38), mats.steel, pxPos, 2.45, bridgeStart.z);

    for (const spread of [-3.2, -1.85, -0.85, 0.85, 1.85, 3.2]) {
      for (const sideZ of [-0.52, 0.52]) {
        const pts = [
          new THREE.Vector3(pxPos, 4.75, bridgeStart.z + sideZ),
          new THREE.Vector3(pxPos + spread, 0.98, bridgeStart.z + sideZ),
        ];
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
      }
    }
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 13.5 } };
}

/**
 * Dogtown EBM Petrochem Stadium architectural concrete drum + Black Sapphire spire.
 */
function buildDogtownStadiumAndSapphire(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1398, 1228);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Solid sculpted stadium outer drum + inner terraced crown
  addPart(THREE, group, new THREE.CylinderGeometry(5.6, 6.3, 2.4, 32, 1, true), mats.concrete, 0, 1.2, 0);
  addPart(THREE, group, new THREE.TorusGeometry(5.65, 0.32, 10, 44), mats.steel, 0, 2.42, 0);
  group.children[group.children.length - 1].rotation.x = Math.PI / 2;

  const rimGlow = new THREE.Mesh(
    new THREE.TorusGeometry(5.32, 0.08, 8, 44),
    mats.crimsonAccent,
  );
  rimGlow.rotation.x = Math.PI / 2;
  rimGlow.position.y = 2.48;
  group.add(rimGlow);

  // Sleek faceted obsidian Black Sapphire needle spire
  const sapphire = new THREE.Group();
  sapphire.position.set(-5.4, 0, 1.6);
  addPart(THREE, sapphire, new THREE.ConeGeometry(1.65, 14.8, 5), mats.obsidian, 0, 7.4, 0);

  const crown = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38),
    mats.amberAccent,
  );
  crown.position.y = 15.3;
  sapphire.add(crown);
  animatedParts.push({ mesh: crown, kind: "spin", speed: 0.9 });

  group.add(sapphire);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 8.6 } };
}

/**
 * Konpeki Plaza twin chamfered obsidian waterfront towers + Northside oil tanks.
 */
function buildKonpekiAndWaterfront(THREE, mats) {
  const pos = pixelToWorld(1089, 249);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  for (const [ox, oz, h] of [
    [-1.3, 0, 10.6],
    [1.3, 0.7, 8.8],
  ]) {
    addPart(THREE, group, new THREE.BoxGeometry(1.85, h, 1.3), mats.obsidian, ox, h / 2, oz, 0.35);
    addPart(THREE, group, new THREE.BoxGeometry(1.9, 0.14, 1.35), mats.amberAccent, ox, h - 0.12, oz, 0.35);
  }

  for (let i = 0; i < 6; i += 1) {
    const tx = 4.2 + (i % 3) * 2.05;
    const tz = -2.1 + Math.floor(i / 3) * 2.05;
    addPart(THREE, group, new THREE.CylinderGeometry(0.72, 0.72, 1.35, 16), mats.concrete, tx, 0.68, tz);
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 5.5 } };
}

/**
 * Sculpted terraced Corpo Plaza skyline cluster surrounding Arasaka Tower.
 */
function buildCorpoSkylineCluster(THREE, mats) {
  const group = new THREE.Group();
  const exclusions = [];
  const specs = [
    { px: 1204, py: 688, w: 2.8, d: 2.3, h: 15.8, accent: "cyan" },
    { px: 1245, py: 745, w: 2.2, d: 2.1, h: 13.4, accent: "amber" },
    { px: 1446, py: 733, w: 2.7, d: 2.4, h: 12.6, accent: "cyan" },
    { px: 1395, py: 665, w: 2.4, d: 2.2, h: 14.6, accent: "amber" },
    { px: 1290, py: 635, w: 2.1, d: 2.1, h: 11.8, accent: "crimson" },
    { px: 1380, py: 855, w: 2.4, d: 2.2, h: 13.0, accent: "amber" },
  ];

  for (const s of specs) {
    const pos = pixelToWorld(s.px, s.py);
    const tower = new THREE.Group();
    tower.position.set(pos.x, 0, pos.z);

    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.14, 2.4, s.d * 1.14), mats.concrete, 0, 1.2, 0);
    addPart(THREE, tower, new THREE.BoxGeometry(s.w, s.h - 2.4, s.d), mats.obsidian, 0, 2.4 + (s.h - 2.4) / 2, 0);
    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.62, 1.8, s.d * 0.62), mats.steel, 0, s.h + 0.9, 0);

    const trimMat =
      s.accent === "cyan"
        ? mats.cyanAccent
        : s.accent === "crimson"
          ? mats.crimsonAccent
          : mats.amberAccent;
    addPart(THREE, tower, new THREE.BoxGeometry(s.w + 0.06, 0.12, s.d + 0.06), trimMat, 0, s.h - 0.1, 0);

    group.add(tower);
    exclusions.push({ x: pos.x, z: pos.z, radius: 2.8 });
  }

  return { group, exclusions };
}

/**
 * Badlands photovoltaic solar farm & nomad communications mast.
 */
function buildBadlandsOutpost(THREE, mats) {
  const pos = pixelToWorld(2298, 930);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.74), mats.solar);
      panel.position.set(col * 1.75 - 3.5, 0.36, row * 1.28 - 1.9);
      panel.rotation.x = 0.35;
      group.add(panel);
    }
  }

  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.12, 5.2, 6), mats.steel, -5.0, 2.6, -1.1);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 5.4 } };
}

/**
 * Assemble all cohesive matte architectural 3D Hero Landmarks across Night City.
 */
export function buildNightCityLandmarks(THREE) {
  const root = new THREE.Group();
  root.name = "NightCityHeroLandmarks";
  const exclusions = [];
  const animatedParts = [];

  const obsidianArch = createHoloArchMaterial(THREE, {
    baseColor: 0x1b2b3a,
    roofColor: 0x3b5870,
    rimColor: 0x8ccae8,
    streetGlowColor: 0xeb9b46,
  });
  const steelArch = createHoloArchMaterial(THREE, {
    baseColor: 0x2a4256,
    roofColor: 0x527894,
    rimColor: 0x9cd4ee,
    streetGlowColor: 0xeb9b46,
  });
  const concreteArch = createHoloArchMaterial(THREE, {
    baseColor: 0x223342,
    roofColor: 0x415e74,
    rimColor: 0x7cb8d6,
    streetGlowColor: 0xd98a40,
  });
  const titaniumArch = createHoloArchMaterial(THREE, {
    baseColor: 0x8aa2b5,
    roofColor: 0xd2e1ec,
    rimColor: 0xffffff,
    streetGlowColor: 0xe8a854,
  });
  const solarArch = createHoloArchMaterial(THREE, {
    baseColor: 0x1e405d,
    roofColor: 0x3a6f96,
    rimColor: 0x7dd3fc,
    streetGlowColor: 0xe8a854,
  });

  const mats = {
    obsidian: obsidianArch.material,
    steel: steelArch.material,
    concrete: concreteArch.material,
    titanium: titaniumArch.material,
    solar: solarArch.material,
    crimsonAccent: new THREE.MeshBasicMaterial({ color: 0xff3b58 }),
    amberAccent: new THREE.MeshBasicMaterial({ color: 0xf4b94b }),
    cyanAccent: new THREE.MeshBasicMaterial({ color: 0x4fd8eb }),
  };

  for (const built of [
    buildArasakaTower(THREE, mats, animatedParts),
    buildMorroRockAndBridge(THREE, mats, animatedParts),
    buildDogtownStadiumAndSapphire(THREE, mats, animatedParts),
    buildKonpekiAndWaterfront(THREE, mats),
    buildBadlandsOutpost(THREE, mats),
  ]) {
    root.add(built.group);
    exclusions.push(built.exclusion);
  }

  const corpo = buildCorpoSkylineCluster(THREE, mats);
  root.add(corpo.group);
  exclusions.push(...corpo.exclusions);

  const megabuildingSpecs = [
    { px: 1591, py: 597, h: 10.6 },
    { px: 1295, py: 425, h: 10.0 },
    { px: 1465, py: 325, h: 9.0 },
    { px: 1245, py: 955, h: 9.4 },
    { px: 1735, py: 985, h: 8.0 },
    { px: 1155, py: 1295, h: 7.0 },
  ];

  for (const mb of megabuildingSpecs) {
    const built = buildMegabuilding(THREE, mb.px, mb.py, mb.h, mats);
    root.add(built.group);
    exclusions.push(built.exclusion);
  }

  return {
    group: root,
    exclusions,
    animatedParts,
    update() {},
    dispose() {
      for (const m of Object.values(mats)) m.dispose?.();
    },
  };
}
