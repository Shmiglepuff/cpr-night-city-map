/**
 * Sculpted Solid Architectural 3D Hero Landmarks for Night City standing
 * directly on the clean Night City underlay artwork (zero fabricated ground
 * slabs, fake bridges, fake harbor blocks, or artificial plaza donuts!).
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
 * Arasaka Tower — iconic obsidian-slate stepped megatower standing cleanly on
 * the painted Corpo Plaza roundabout of the base map (no artificial slab covering it!).
 */
function buildArasakaTower(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1338, 777);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Sculpted stepped obsidian-graphite tiers rising directly out of Corpo Plaza
  addPart(THREE, group, new THREE.BoxGeometry(3.8, 4.1, 3.3), mats.obsidian, 0, 2.05, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.85, 11.2, 2.35), mats.obsidian, 0, 9.7, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.0, 4.2, 1.7), mats.obsidian, 0, 17.4, 0);

  for (const side of [-1, 1]) {
    addPart(THREE, group, new THREE.BoxGeometry(0.9, 12.0, 1.55), mats.steel, side * 1.85, 6.0, 0);
    addPart(THREE, group, new THREE.BoxGeometry(0.07, 14.8, 0.08), mats.crimsonAccent, side * 1.47, 8.1, 1.21);
    addPart(THREE, group, new THREE.BoxGeometry(0.07, 14.8, 0.08), mats.crimsonAccent, side * 1.47, 8.1, -1.21);
  }

  addPart(THREE, group, new THREE.BoxGeometry(2.06, 0.13, 1.76), mats.crimsonAccent, 0, 19.35, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.12, 4.2, 8), mats.titanium, 0, 21.6, 0);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.crimsonAccent);
  beacon.position.y = 23.75;
  group.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 1.8 });

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 6.2 } };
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

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.14, 2.16, 0.16, 8, 1, true),
    mats.amberAccent,
  );
  band.position.y = height * 0.84;
  group.add(band);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 3.3 } };
}

/**
 * Morro Rock Orbital Air Spaceport rocket & cable-stayed bay bridge cleanly
 * sitting over the painted Morro Rock island & bridge in the underlay.
 */
function buildMorroRockAndBridge(THREE, mats, animatedParts) {
  const pos = pixelToWorld(659, 635);
  const group = new THREE.Group();

  const port = new THREE.Group();
  port.position.set(pos.x, 0, pos.z);

  // Clean orbital launchpad pedestal, gantry & titanium launch vehicle
  addPart(THREE, port, new THREE.CylinderGeometry(2.1, 2.5, 0.4, 16), mats.concrete, 0, 0.2, 0);
  addPart(THREE, port, new THREE.BoxGeometry(0.66, 10.6, 0.66), mats.obsidian, -1.2, 5.4, 0);
  addPart(THREE, port, new THREE.BoxGeometry(1.25, 0.2, 0.36), mats.steel, -0.6, 7.5, 0);

  addPart(THREE, port, new THREE.CylinderGeometry(0.28, 0.48, 8.2, 14), mats.titanium, 0.28, 4.75, 0);
  addPart(THREE, port, new THREE.CylinderGeometry(0.35, 0.37, 0.65, 14), mats.obsidian, 0.28, 6.1, 0);
  addPart(THREE, port, new THREE.ConeGeometry(0.28, 1.85, 14), mats.titanium, 0.28, 9.78, 0);

  // Low dark-slate terminal & hangars matching the painted island buildings
  addPart(THREE, port, new THREE.BoxGeometry(4.0, 1.1, 1.75), mats.steel, 4.2, 0.55, 4.6, 0.44);
  addPart(THREE, port, new THREE.BoxGeometry(3.0, 0.9, 2.1), mats.concrete, -5.6, 0.45, -3.8, -0.35);
  addPart(THREE, port, new THREE.CylinderGeometry(0.52, 0.36, 3.8, 10), mats.steel, 3.2, 1.9, 1.8);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.crimsonAccent);
  beacon.position.set(-1.2, 10.85, 0);
  port.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 2.0 });

  group.add(port);

  // Cable-stayed bay bridge cleanly aligned with the underlay bridge
  const bridgeStart = pixelToWorld(806, 686);
  const bridgeEnd = pixelToWorld(1082, 686);
  const bridgeLen = bridgeEnd.x - bridgeStart.x;
  const bridgeCenterX = (bridgeStart.x + bridgeEnd.x) / 2;

  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.24, 1.12), mats.concrete, bridgeCenterX, 0.82, bridgeStart.z);
  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.05, 0.14), mats.amberAccent, bridgeCenterX, 0.96, bridgeStart.z);

  const cableMat = new THREE.LineBasicMaterial({
    color: 0xa9c8de,
    transparent: true,
    opacity: 0.36,
  });

  for (const frac of [0.24, 0.5, 0.76]) {
    const pxPos = bridgeStart.x + bridgeLen * frac;
    addPart(THREE, group, new THREE.BoxGeometry(0.3, 4.9, 1.35), mats.steel, pxPos, 2.45, bridgeStart.z);

    for (const spread of [-3.2, -1.85, -0.85, 0.85, 1.85, 3.2]) {
      for (const sideZ of [-0.5, 0.5]) {
        const pts = [
          new THREE.Vector3(pxPos, 4.75, bridgeStart.z + sideZ),
          new THREE.Vector3(pxPos + spread, 0.96, bridgeStart.z + sideZ),
        ];
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
      }
    }
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 13.5 } };
}

/**
 * Dogtown EBM Petrochem Stadium hollow concrete arena + Black Sapphire spire.
 */
function buildDogtownStadiumAndSapphire(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1398, 1228);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Open-air hollow stadium ring sitting cleanly over the painted stadium
  addPart(THREE, group, new THREE.CylinderGeometry(5.6, 6.3, 2.4, 32, 1, true), mats.concrete, 0, 1.2, 0);
  const crownTorus = addPart(THREE, group, new THREE.TorusGeometry(5.65, 0.32, 10, 44), mats.steel, 0, 2.42, 0);
  crownTorus.rotation.x = Math.PI / 2;

  const rimGlow = new THREE.Mesh(
    new THREE.TorusGeometry(5.28, 0.08, 8, 44),
    mats.crimsonAccent,
  );
  rimGlow.rotation.x = Math.PI / 2;
  rimGlow.position.y = 2.48;
  group.add(rimGlow);

  // Sleek faceted obsidian Black Sapphire spire
  const sapphire = new THREE.Group();
  sapphire.position.set(-5.4, 0, 1.6);
  addPart(THREE, sapphire, new THREE.ConeGeometry(1.65, 14.8, 5), mats.obsidian, 0, 7.4, 0);

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), mats.amberAccent);
  crown.position.y = 15.3;
  sapphire.add(crown);
  animatedParts.push({ mesh: crown, kind: "spin", speed: 0.9 });

  group.add(sapphire);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 8.6 } };
}

/**
 * Konpeki Plaza twin obsidian towers & Northside oil tanks.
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

    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.12, 2.4, s.d * 1.12), mats.concrete, 0, 1.2, 0);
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
 * Badlands photovoltaic solar farm & nomad communications mast directly on underlay.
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
 * Assemble all cohesive solid architectural 3D Hero Landmarks across Night City.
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
