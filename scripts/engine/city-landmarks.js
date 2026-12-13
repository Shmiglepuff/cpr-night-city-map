/**
 * Photorealistic Charcoal-Obsidian & Concrete 3D Hero Landmarks aligned
 * pixel-perfectly to the Night City Satellite Map (Arasaka Tower, Corpo Plaza
 * cluster, Megabuildings H2–H11, Morro Rock Spaceport & Cable-Stayed Bay
 * Bridge, Dogtown EBM Petrochem Stadium & Black Sapphire, Konpeki Plaza, and
 * Badlands Radio Outpost).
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
 * Arasaka Tower — smoked obsidian-glass stepped megatower dead-center in Corpo Plaza.
 */
function buildArasakaTower(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1344, 776);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  addPart(THREE, group, new THREE.BoxGeometry(3.7, 4.1, 3.2), mats.obsidian, 0, 2.05, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.8, 11.0, 2.3), mats.obsidian, 0, 9.6, 0);
  addPart(THREE, group, new THREE.BoxGeometry(1.95, 4.1, 1.65), mats.obsidian, 0, 17.15, 0);

  for (const side of [-1, 1]) {
    addPart(THREE, group, new THREE.BoxGeometry(0.88, 11.8, 1.5), mats.steel, side * 1.82, 5.9, 0);
    addPart(THREE, group, new THREE.BoxGeometry(0.06, 14.6, 0.07), mats.crimsonAccent, side * 1.44, 8.0, 1.18);
    addPart(THREE, group, new THREE.BoxGeometry(0.06, 14.6, 0.07), mats.crimsonAccent, side * 1.44, 8.0, -1.18);
  }

  addPart(THREE, group, new THREE.BoxGeometry(2.02, 0.12, 1.72), mats.crimsonAccent, 0, 19.05, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.11, 4.0, 8), mats.titanium, 0, 21.2, 0);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.crimsonAccent);
  beacon.position.y = 23.25;
  group.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 1.8 });

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 6.4 } };
}

/**
 * Brutalist Octagonal Concrete Night City Megabuilding (H2–H11).
 */
function buildMegabuilding(THREE, px, py, height, mats) {
  const pos = pixelToWorld(px, py);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  addPart(THREE, group, new THREE.CylinderGeometry(2.4, 2.7, height * 0.25, 8), mats.concrete, 0, height * 0.125, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(2.05, 2.25, height * 0.72, 8), mats.steel, 0, height * 0.61, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(1.3, 1.62, 1.2, 8), mats.concrete, 0, height + 0.48, 0);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.09, 2.11, 0.14, 8, 1, true),
    mats.amberAccent,
  );
  band.position.y = height * 0.84;
  group.add(band);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 3.4 } };
}

/**
 * Morro Rock Orbital Launchpad (kept clear of the photorealistic crossed runways!)
 * & Cable-Stayed Bay Bridge aligned pixel-perfectly to the satellite causeway.
 */
function buildMorroRockAndBridge(THREE, mats, animatedParts) {
  const pos = pixelToWorld(646, 588);
  const group = new THREE.Group();

  const port = new THREE.Group();
  port.position.set(pos.x, 0, pos.z);

  // Sleek dark concrete orbital launchpad, windowless steel gantry & titanium launch vehicle
  addPart(THREE, port, new THREE.CylinderGeometry(1.75, 2.1, 0.36, 16), mats.concrete, 0, 0.18, 0);
  addPart(THREE, port, new THREE.BoxGeometry(0.58, 10.2, 0.58), mats.darkMetal, -1.05, 5.2, 0);
  addPart(THREE, port, new THREE.BoxGeometry(1.1, 0.18, 0.32), mats.darkMetal, -0.52, 7.2, 0);

  addPart(THREE, port, new THREE.CylinderGeometry(0.26, 0.45, 7.9, 14), mats.titanium, 0.24, 4.55, 0);
  addPart(THREE, port, new THREE.CylinderGeometry(0.33, 0.35, 0.62, 14), mats.darkMetal, 0.24, 5.85, 0);
  addPart(THREE, port, new THREE.ConeGeometry(0.26, 1.75, 14), mats.titanium, 0.24, 9.38, 0);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.crimsonAccent);
  beacon.position.set(-1.05, 10.42, 0);
  port.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 2.0 });

  group.add(port);

  // Cable-stayed bay bridge pixel-aligned straight along the photorealistic satellite causeway
  const bridgeStart = pixelToWorld(822, 704);
  const bridgeEnd = pixelToWorld(1078, 704);
  const bridgeLen = bridgeEnd.x - bridgeStart.x;
  const bridgeCenterX = (bridgeStart.x + bridgeEnd.x) / 2;

  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.22, 1.04), mats.concrete, bridgeCenterX, 0.72, bridgeStart.z);
  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.04, 0.12), mats.amberAccent, bridgeCenterX, 0.85, bridgeStart.z);

  const cableMat = new THREE.LineBasicMaterial({
    color: 0xb0bcc6,
    transparent: true,
    opacity: 0.34,
  });

  for (const frac of [0.24, 0.5, 0.76]) {
    const pxPos = bridgeStart.x + bridgeLen * frac;
    addPart(THREE, group, new THREE.BoxGeometry(0.26, 4.5, 1.24), mats.darkMetal, pxPos, 2.25, bridgeStart.z);

    for (const spread of [-3.0, -1.75, -0.8, 0.8, 1.75, 3.0]) {
      for (const sideZ of [-0.46, 0.46]) {
        const pts = [
          new THREE.Vector3(pxPos, 4.35, bridgeStart.z + sideZ),
          new THREE.Vector3(pxPos + spread, 0.85, bridgeStart.z + sideZ),
        ];
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
      }
    }
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 13.5 } };
}

/**
 * Dogtown EBM Petrochem Stadium hollow concrete arena aligned pixel-perfectly
 * over the satellite stadium (`1420, 1326`) + Black Sapphire spire.
 */
function buildDogtownStadiumAndSapphire(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1420, 1326);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Open-air hollow concrete stadium drum hugging the satellite stadium arena
  addPart(THREE, group, new THREE.CylinderGeometry(5.3, 6.0, 2.2, 32, 1, true), mats.concrete, 0, 1.1, 0);
  const crownTorus = addPart(THREE, group, new THREE.TorusGeometry(5.35, 0.3, 10, 44), mats.steel, 0, 2.22, 0);
  crownTorus.rotation.x = Math.PI / 2;

  const rimGlow = new THREE.Mesh(
    new THREE.TorusGeometry(5.02, 0.07, 8, 44),
    mats.crimsonAccent,
  );
  rimGlow.rotation.x = Math.PI / 2;
  rimGlow.position.y = 2.28;
  group.add(rimGlow);

  // Sleek faceted obsidian Black Sapphire needle spire right northwest of stadium
  const sapphire = new THREE.Group();
  sapphire.position.set(-5.6, 0, -2.4);
  addPart(THREE, sapphire, new THREE.ConeGeometry(1.55, 13.8, 5), mats.obsidian, 0, 6.9, 0);

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), mats.amberAccent);
  crown.position.y = 14.3;
  sapphire.add(crown);
  animatedParts.push({ mesh: crown, kind: "spin", speed: 0.9 });

  group.add(sapphire);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 8.6 } };
}

/**
 * Konpeki Plaza twin obsidian towers & Northside oil refinery tanks.
 */
function buildKonpekiAndWaterfront(THREE, mats) {
  const pos = pixelToWorld(1089, 249);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  for (const [ox, oz, h] of [
    [-1.3, 0, 10.4],
    [1.3, 0.7, 8.6],
  ]) {
    addPart(THREE, group, new THREE.BoxGeometry(1.8, h, 1.25), mats.obsidian, ox, h / 2, oz, 0.35);
    addPart(THREE, group, new THREE.BoxGeometry(1.85, 0.13, 1.3), mats.amberAccent, ox, h - 0.12, oz, 0.35);
  }

  for (let i = 0; i < 6; i += 1) {
    const tx = 4.2 + (i % 3) * 2.05;
    const tz = -2.1 + Math.floor(i / 3) * 2.05;
    addPart(THREE, group, new THREE.CylinderGeometry(0.7, 0.7, 1.3, 16), mats.concrete, tx, 0.65, tz);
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
    { px: 1204, py: 688, w: 2.7, d: 2.2, h: 15.2, accent: "cyan" },
    { px: 1245, py: 745, w: 2.2, d: 2.0, h: 12.8, accent: "amber" },
    { px: 1446, py: 733, w: 2.6, d: 2.3, h: 12.2, accent: "cyan" },
    { px: 1395, py: 665, w: 2.3, d: 2.1, h: 14.0, accent: "amber" },
    { px: 1290, py: 635, w: 2.1, d: 2.0, h: 11.4, accent: "crimson" },
    { px: 1380, py: 855, w: 2.3, d: 2.1, h: 12.4, accent: "amber" },
  ];

  for (const s of specs) {
    const pos = pixelToWorld(s.px, s.py);
    const tower = new THREE.Group();
    tower.position.set(pos.x, 0, pos.z);

    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.1, 2.2, s.d * 1.1), mats.concrete, 0, 1.1, 0);
    addPart(THREE, tower, new THREE.BoxGeometry(s.w, s.h - 2.2, s.d), mats.obsidian, 0, 2.2 + (s.h - 2.2) / 2, 0);
    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.6, 1.7, s.d * 0.6), mats.steel, 0, s.h + 0.85, 0);

    const trimMat =
      s.accent === "cyan"
        ? mats.cyanAccent
        : s.accent === "crimson"
          ? mats.crimsonAccent
          : mats.amberAccent;
    addPart(THREE, tower, new THREE.BoxGeometry(s.w + 0.05, 0.11, s.d + 0.05), trimMat, 0, s.h - 0.1, 0);

    group.add(tower);
    exclusions.push({ x: pos.x, z: pos.z, radius: 2.8 });
  }

  return { group, exclusions };
}

/**
 * Subtle Badlands nomad communications mast (keeps the real satellite solar farms unobstructed!).
 */
function buildBadlandsOutpost(THREE, mats) {
  const pos = pixelToWorld(2298, 930);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.12, 5.2, 6), mats.steel, 0, 2.6, 0);
  addPart(THREE, group, new THREE.BoxGeometry(1.4, 0.7, 1.0), mats.concrete, 1.2, 0.35, 0.4);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 3.5 } };
}

/**
 * Assemble all satellite-harmonized obsidian/concrete 3D Hero Landmarks.
 */
export function buildNightCityLandmarks(THREE) {
  const root = new THREE.Group();
  root.name = "NightCityHeroLandmarks";
  const exclusions = [];
  const animatedParts = [];

  const archMaterials = [
    createHoloArchMaterial(THREE, {
      baseColor: 0x191d22,
      roofColor: 0x323842,
      rimColor: 0x9aa8b8,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x262b33,
      roofColor: 0x454c57,
      rimColor: 0xaab8c8,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x22262d,
      roofColor: 0x3b414b,
      rimColor: 0x909da9,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x1e232a,
      roofColor: 0x363d47,
      rimColor: 0x98a6b5,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x9aa4ae,
      roofColor: 0xd0d8e0,
      rimColor: 0xffffff,
    }),
  ];

  const [obsidianArch, steelArch, concreteArch, darkMetalArch, titaniumArch] = archMaterials;

  const mats = {
    obsidian: obsidianArch.material,
    steel: steelArch.material,
    concrete: concreteArch.material,
    darkMetal: darkMetalArch.material,
    titanium: titaniumArch.material,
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
    { px: 1591, py: 597, h: 10.2 },
    { px: 1295, py: 425, h: 9.6 },
    { px: 1465, py: 325, h: 8.6 },
    { px: 1245, py: 955, h: 9.0 },
    { px: 1735, py: 985, h: 7.8 },
    { px: 1155, py: 1295, h: 6.8 },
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
    setMapTexture(tex) {
      for (const a of archMaterials) a.setMapTexture(tex);
    },
    update() {},
    dispose() {
      for (const m of Object.values(mats)) m.dispose?.();
    },
  };
}
