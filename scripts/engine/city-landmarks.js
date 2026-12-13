/**
 * Bespoke holographic multi-part 3D Hero Landmark Models for Night City:
 * Every landmark combines dark obsidian translucent glass volumes with razor-sharp
 * `EdgesGeometry` holographic neon wireframes — matching Cyberpunk 2077's iconic
 * red-and-cyan 3D architectural hologram style!
 */

import { pixelToWorld } from "./coords.js";

/**
 * Create a mesh paired with crisp holographic `EdgesGeometry` neon outlines!
 */
function addHoloPart(THREE, parent, geometry, bodyMat, edgeColor, edgeOpacity = 0.5) {
  const mesh = new THREE.Mesh(geometry, bodyMat);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, 18),
    new THREE.LineBasicMaterial({
      color: edgeColor,
      transparent: true,
      opacity: Math.min(0.6, edgeOpacity * 0.68),
    }),
  );
  mesh.add(edges);
  parent.add(mesh);
  return mesh;
}

function makeGlassMat(THREE, color = 0x0b1322, emissive = 0x071220, opacity = 0.92) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.28,
    metalness: 0.72,
    emissive,
    emissiveIntensity: 0.55,
    transparent: opacity < 1,
    opacity,
  });
}

function makeNeonMat(THREE, color, opacity = 0.95) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
}

/**
 * Monumental Arasaka Tower dead-center in Corpo Plaza with glowing crimson ribs,
 * holographic wireframe superstructure, twin buttresses, and rotating crown halo.
 */
function buildArasakaTower(THREE, animatedParts) {
  const pos = pixelToWorld(1333, 779);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  const bodyMat = makeGlassMat(THREE, 0x0c101b, 0x1a030a, 0.94);
  const crimsonMat = makeNeonMat(THREE, 0xff1144);
  const cyanMat = makeNeonMat(THREE, 0x00f0ff, 0.85);

  // Glowing holographic circular Corpo Plaza rings
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(4.7, 5.3, 48),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.12;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.7, 3.05, 40),
    new THREE.MeshBasicMaterial({
      color: 0xff1144,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.16;
  group.add(innerRing);

  const base = addHoloPart(THREE, group, new THREE.BoxGeometry(4.4, 6.0, 3.8), bodyMat, 0xff1e42, 0.85);
  base.position.y = 3.0;

  const shaft = addHoloPart(THREE, group, new THREE.BoxGeometry(3.2, 14.5, 2.7), bodyMat, 0xff1e42, 0.9);
  shaft.position.y = 13.25;

  for (const side of [-1, 1]) {
    const wing = addHoloPart(THREE, group, new THREE.BoxGeometry(1.15, 16.5, 1.8), bodyMat, 0x00e5ff, 0.65);
    wing.position.set(side * 2.15, 8.25, 0);

    // Iconic glowing crimson vertical light-blades
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 21.0, 0.2), crimsonMat);
    rib.position.set(side * 1.65, 10.8, 1.45);
    group.add(rib);

    const ribBack = rib.clone();
    ribBack.position.z = -1.45;
    group.add(ribBack);
  }

  const crown = addHoloPart(THREE, group, new THREE.BoxGeometry(2.3, 6.8, 2.0), bodyMat, 0xff1e42, 0.95);
  crown.position.y = 23.9;

  const collar = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.34, 2.25), crimsonMat);
  collar.position.y = 26.9;
  group.add(collar);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, 7.2, 8), bodyMat);
  mast.position.y = 30.8;
  group.add(mast);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), crimsonMat);
  beacon.position.y = 34.5;
  group.add(beacon);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.08, 8, 40), cyanMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 28.2;
  group.add(halo);

  animatedParts.push({ mesh: halo, kind: "spin", speed: 0.55 });
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 2.5 });

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 6.2 } };
}

/**
 * Iconic Cyberpunk 2077 octagonal tiered Megabuilding with holographic wireframe.
 */
function buildMegabuilding(THREE, px, py, height, accentHex) {
  const pos = pixelToWorld(px, py);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  const bodyMat = makeGlassMat(THREE, 0x0d1320, 0x07101c, 0.92);
  const accentMat = makeNeonMat(THREE, accentHex, 0.9);

  const main = addHoloPart(
    THREE,
    group,
    new THREE.CylinderGeometry(2.2, 2.55, height, 8),
    bodyMat,
    accentHex,
    0.72,
  );
  main.position.y = height / 2;

  for (const frac of [0.35, 0.68, 0.95]) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(2.38, 2.42, 0.22, 8),
      accentMat,
    );
    band.position.y = height * frac;
    group.add(band);
  }

  const cap = addHoloPart(
    THREE,
    group,
    new THREE.CylinderGeometry(1.35, 1.75, 1.6, 8),
    bodyMat,
    0x00e5ff,
    0.7,
  );
  cap.position.y = height + 0.8;

  for (const ox of [-0.65, 0.65]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 2.6, 6), accentMat);
    ant.position.set(ox, height + 2.6, 0);
    group.add(ant);
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 3.4 } };
}

/**
 * Morro Rock Orbital Air Spaceport (NCX): rocket launch gantry, orbital shuttle,
 * sleek hangars, ATC tower, illuminated runways, and cable-stayed suspension bridge!
 */
function buildMorroRockAndBridge(THREE, animatedParts) {
  const pos = pixelToWorld(659, 635);
  const group = new THREE.Group();

  const steelMat = makeGlassMat(THREE, 0x0d1726, 0x061526, 0.92);
  const shuttleMat = makeGlassMat(THREE, 0xcbe8ff, 0x38bdf8, 0.96);
  const cyanMat = makeNeonMat(THREE, 0x38bdf8);
  const redMat = makeNeonMat(THREE, 0xff1e42);

  const port = new THREE.Group();
  port.position.set(pos.x, 0, pos.z);

  const pad = addHoloPart(THREE, port, new THREE.CylinderGeometry(3.4, 4.0, 0.55, 16), steelMat, 0x38bdf8, 0.8);
  pad.position.y = 0.28;

  // Launch Gantry Tower with crisp wireframe lattice
  const gantry = addHoloPart(THREE, port, new THREE.BoxGeometry(1.05, 13.5, 1.05), steelMat, 0xff1e42, 0.9);
  gantry.position.set(-1.6, 6.9, 0);

  // Orbital Shuttle Rocket
  const rocketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.68, 10.2, 12), shuttleMat);
  rocketBody.position.set(0.35, 5.6, 0);
  port.add(rocketBody);

  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.3, 12), cyanMat);
  noseCone.position.set(0.35, 11.85, 0);
  port.add(noseCone);

  const padBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), redMat);
  padBeacon.position.set(-1.6, 14.0, 0);
  port.add(padBeacon);
  animatedParts.push({ mesh: padBeacon, kind: "pulse", speed: 2.2 });

  // Sleek low-profile Spaceport Terminal & Hangars off the runway edge
  const terminal = addHoloPart(THREE, port, new THREE.BoxGeometry(5.2, 1.8, 2.2), steelMat, 0x38bdf8, 0.75);
  terminal.position.set(4.8, 0.9, 5.2);
  terminal.rotation.y = 0.42;

  const hangar = addHoloPart(THREE, port, new THREE.BoxGeometry(3.8, 1.4, 2.8), steelMat, 0x00e5ff, 0.65);
  hangar.position.set(-6.5, 0.7, -4.5);
  hangar.rotation.y = -0.35;

  const atc = addHoloPart(THREE, port, new THREE.CylinderGeometry(0.7, 0.48, 5.4, 8), steelMat, 0x38bdf8, 0.85);
  atc.position.set(3.8, 2.7, 2.0);
  const atcBand = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.45, 8), cyanMat);
  atcBand.position.set(3.8, 4.9, 2.0);
  port.add(atcBand);

  group.add(port);

  // Cable-Stayed Morro Rock Bay Bridge (px 845..1110, py 685)
  const bridgeStart = pixelToWorld(845, 685);
  const bridgeEnd = pixelToWorld(1110, 685);
  const bridgeLen = bridgeEnd.x - bridgeStart.x;
  const bridgeCenterX = (bridgeStart.x + bridgeEnd.x) / 2;

  const deck = addHoloPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.32, 1.25), steelMat, 0x00e5ff, 0.75);
  deck.position.set(bridgeCenterX, 0.95, bridgeStart.z);

  // Illuminated suspension pylons + diagonal stay cables!
  const cableMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.62,
  });
  for (const frac of [0.24, 0.5, 0.76]) {
    const pxPos = bridgeStart.x + bridgeLen * frac;
    const pylon = addHoloPart(THREE, group, new THREE.BoxGeometry(0.4, 5.6, 1.65), steelMat, 0xff1e42, 0.85);
    pylon.position.set(pxPos, 2.8, bridgeStart.z);

    // Fan of suspension cables down to the bridge deck
    for (const spread of [-3.4, -2.0, -0.9, 0.9, 2.0, 3.4]) {
      for (const sideZ of [-0.62, 0.62]) {
        const pts = [
          new THREE.Vector3(pxPos, 5.4, bridgeStart.z + sideZ),
          new THREE.Vector3(pxPos + spread, 1.12, bridgeStart.z + sideZ),
        ];
        const cable = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          cableMat,
        );
        group.add(cable);
      }
    }
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 14.5 } };
}

/**
 * Dogtown EBM Petrochem Stadium hollow dome bowl + Black Sapphire jagged crystal spire.
 */
function buildDogtownStadiumAndSapphire(THREE, animatedParts) {
  const pos = pixelToWorld(1398, 1228);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  const bowlMat = makeGlassMat(THREE, 0x11121c, 0x1a040a, 0.9);
  const crimsonMat = makeNeonMat(THREE, 0xff1144);
  const goldMat = makeNeonMat(THREE, 0xfcee0a);

  const stadiumWall = addHoloPart(
    THREE,
    group,
    new THREE.CylinderGeometry(5.8, 6.5, 3.0, 24, 1, true),
    bowlMat,
    0xff1e42,
    0.85,
  );
  stadiumWall.position.y = 1.5;

  const stadiumRim = new THREE.Mesh(new THREE.TorusGeometry(5.85, 0.24, 8, 36), crimsonMat);
  stadiumRim.rotation.x = Math.PI / 2;
  stadiumRim.position.y = 3.05;
  group.add(stadiumRim);

  const arenaGlow = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 5.4, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff1e42,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.22,
    }),
  );
  arenaGlow.rotation.x = -Math.PI / 2;
  arenaGlow.position.y = 0.2;
  group.add(arenaGlow);

  // Black Sapphire needle skyscraper
  const sapphire = new THREE.Group();
  sapphire.position.set(-5.6, 0, 1.8);
  const spire = addHoloPart(THREE, sapphire, new THREE.ConeGeometry(1.9, 17.5, 5), bowlMat, 0xfcee0a, 0.82);
  spire.position.y = 8.75;

  const topCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.68), crimsonMat);
  topCrystal.position.y = 18.2;
  sapphire.add(topCrystal);
  animatedParts.push({ mesh: topCrystal, kind: "spin", speed: 1.1 });

  group.add(sapphire);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 8.8 } };
}

/**
 * Konpeki Plaza twin luxury towers & Northside oil refinery tanks.
 */
function buildKonpekiAndWaterfront(THREE) {
  const pos = pixelToWorld(1089, 249);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  const towerMat = makeGlassMat(THREE, 0x0d192b, 0x071828, 0.92);
  const tankMat = makeGlassMat(THREE, 0x131922, 0x0e0c0a, 0.92);

  for (const [ox, oz, h] of [
    [-1.4, 0, 11.8],
    [1.4, 0.8, 9.8],
  ]) {
    const slab = addHoloPart(THREE, group, new THREE.BoxGeometry(2.0, h, 1.45), towerMat, 0x00e5ff, 0.85);
    slab.position.set(ox, h / 2, oz);
    slab.rotation.y = 0.35;
  }

  for (let i = 0; i < 6; i += 1) {
    const tx = 4.2 + (i % 3) * 2.1;
    const tz = -2.2 + Math.floor(i / 3) * 2.1;
    const tank = addHoloPart(THREE, group, new THREE.CylinderGeometry(0.78, 0.78, 1.6, 14), tankMat, 0xff8c1a, 0.7);
    tank.position.set(tx, 0.8, tz);
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 5.5 } };
}

/**
 * Downtown / Corpo Plaza holographic megacorp skyline cluster around Arasaka Tower.
 */
function buildCorpoSkylineCluster(THREE) {
  const group = new THREE.Group();
  const exclusions = [];
  const specs = [
    { px: 1204, py: 688, w: 3.0, d: 2.5, h: 18.0, color: 0x38bdf8 },
    { px: 1245, py: 745, w: 2.4, d: 2.3, h: 15.2, color: 0x00e5ff },
    { px: 1446, py: 733, w: 3.0, d: 2.6, h: 13.8, color: 0x00e5ff, trauma: true },
    { px: 1395, py: 665, w: 2.6, d: 2.4, h: 16.5, color: 0xff1e42 },
    { px: 1290, py: 635, w: 2.3, d: 2.3, h: 13.4, color: 0x00e5ff },
    { px: 1380, py: 855, w: 2.6, d: 2.4, h: 14.8, color: 0xff1e42 },
  ];

  const mat = makeGlassMat(THREE, 0x0b1220, 0x071324, 0.92);

  for (const s of specs) {
    const pos = pixelToWorld(s.px, s.py);
    const tower = new THREE.Group();
    tower.position.set(pos.x, 0, pos.z);

    const body = addHoloPart(THREE, tower, new THREE.BoxGeometry(s.w, s.h, s.d), mat, s.color, 0.85);
    body.position.y = s.h / 2;

    const crown = addHoloPart(
      THREE,
      tower,
      new THREE.BoxGeometry(s.w * 0.68, 2.0, s.d * 0.68),
      mat,
      s.color,
      0.8,
    );
    crown.position.y = s.h + 1.0;

    if (s.trauma) {
      const neon = makeNeonMat(THREE, 0x00f0ff);
      const crossA = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.42), neon);
      crossA.position.y = s.h + 2.08;
      const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.6), neon);
      crossB.position.y = s.h + 2.08;
      tower.add(crossA, crossB);
    }

    group.add(tower);
    exclusions.push({ x: pos.x, z: pos.z, radius: 2.8 });
  }

  return { group, exclusions };
}

/**
 * Badlands solar power collector arrays & nomad radio mast.
 */
function buildBadlandsOutpost(THREE) {
  const pos = pixelToWorld(2298, 930);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  const panelMat = makeGlassMat(THREE, 0x0f2740, 0x083452, 0.92);
  const amberMat = makeNeonMat(THREE, 0xf59e0b);

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const panel = addHoloPart(THREE, group, new THREE.BoxGeometry(1.35, 0.1, 0.8), panelMat, 0x38bdf8, 0.65);
      panel.position.set(col * 1.8 - 3.6, 0.42, row * 1.3 - 2.0);
      panel.rotation.x = 0.35;
    }
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, 6.0, 6), amberMat);
  mast.position.set(-5.2, 3.0, -1.2);
  group.add(mast);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 5.5 } };
}

/**
 * Assemble all bespoke 3D Hero Landmarks across Night City.
 *
 * @param {object} THREE
 * @returns {{ group: object, exclusions: Array<{ x: number, z: number, radius: number }>, animatedParts: Array<object> }}
 */
export function buildNightCityLandmarks(THREE) {
  const root = new THREE.Group();
  root.name = "NightCityHeroLandmarks";
  const exclusions = [];
  const animatedParts = [];

  for (const built of [
    buildArasakaTower(THREE, animatedParts),
    buildMorroRockAndBridge(THREE, animatedParts),
    buildDogtownStadiumAndSapphire(THREE, animatedParts),
    buildKonpekiAndWaterfront(THREE),
    buildBadlandsOutpost(THREE),
  ]) {
    root.add(built.group);
    exclusions.push(built.exclusion);
  }

  const corpo = buildCorpoSkylineCluster(THREE);
  root.add(corpo.group);
  exclusions.push(...corpo.exclusions);

  const megabuildingSpecs = [
    { px: 1591, py: 597, h: 12.2, color: 0xff2a85 }, // H8 Clouds (Japantown)
    { px: 1295, py: 425, h: 11.4, color: 0x00e5ff }, // H10 Little China
    { px: 1465, py: 325, h: 10.2, color: 0xff1e42 }, // H11 Kabuki
    { px: 1245, py: 955, h: 10.8, color: 0xff8c1a }, // H2 The Glen
    { px: 1735, py: 985, h: 9.2, color: 0x38bdf8 }, // H4 Arroyo
    { px: 1155, py: 1295, h: 8.0, color: 0x00ff9d }, // Pacifica GIM
  ];

  for (const mb of megabuildingSpecs) {
    const built = buildMegabuilding(THREE, mb.px, mb.py, mb.h, mb.color);
    root.add(built.group);
    exclusions.push(built.exclusion);
  }

  return { group: root, exclusions, animatedParts };
}
