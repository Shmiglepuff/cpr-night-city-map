/**
 * Sculpted Solid Architectural 3D Hero Landmarks & Canonical Ground
 * Infrastructure for Night City:
 * - Arasaka Tower + Multi-Tier Corpo Plaza Circular Monumental Deck, Emerald
 *   Memorial Ring, Elevated Ring Highway Viaduct & Radial Spoke Approaches.
 * - 7 Canonical 3D Canal Bridges spanning Watson, City Center, Westbrook,
 *   Heywood & Pacifica with concrete piers anchored into the recessed canals.
 * - Morro Rock Orbital Spaceport + Cable-Stayed Bay Bridge (with bay piers).
 * - Northside & Downtown Waterfront Harbor Piers, Docks & Cargo Containers.
 * - Megabuildings H2–H11 on Concrete Transit Plazas, Dogtown EBM Stadium Apron
 *   & Security Wall, Black Sapphire, Konpeki Promenade & Badlands Solar Farm.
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
 * Build a sleek architectural 3D canal bridge connecting two map pixel endpoints
 * with asphalt deck, side parapets, luminous center lane strip, and concrete piers
 * descending cleanly into the recessed canal seabed (`y = -0.7`).
 */
function buildCanalBridge(THREE, parent, x1, y1, x2, y2, width, mats, accentMat) {
  const p1 = pixelToWorld(x1, y1);
  const p2 = pixelToWorld(x2, y2);
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.5) return;

  const angle = Math.atan2(dx, dz);
  const deckY = 0.44;
  const bridge = new THREE.Group();
  bridge.position.set((p1.x + p2.x) / 2, 0, (p1.z + p2.z) / 2);
  bridge.rotation.y = angle;

  // Main dark asphalt/concrete road deck
  addPart(THREE, bridge, new THREE.BoxGeometry(width, 0.22, length), mats.concrete, 0, deckY, 0);
  // Crisp side concrete parapets
  for (const side of [-1, 1]) {
    addPart(
      THREE,
      bridge,
      new THREE.BoxGeometry(0.14, 0.2, length),
      mats.steel,
      side * (width / 2 - 0.06),
      deckY + 0.14,
      0,
    );
  }
  // Razor-thin luminous arterial roadway lane line
  addPart(THREE, bridge, new THREE.BoxGeometry(0.11, 0.04, length * 0.96), accentMat, 0, deckY + 0.125, 0);

  // Concrete piers anchored into the recessed canal seabed (`y = -0.75..deckY`)
  const pierCount = Math.max(2, Math.floor(length / 3.2));
  const pierH = deckY + 0.72;
  for (let i = 0; i < pierCount; i += 1) {
    const t = (i + 0.5) / pierCount - 0.5;
    addPart(
      THREE,
      bridge,
      new THREE.BoxGeometry(width * 0.72, pierH, 0.34),
      mats.obsidian,
      0,
      deckY - pierH / 2 - 0.06,
      t * length * 0.76,
    );
  }

  parent.add(bridge);
}

/**
 * Arasaka Tower + Canonical Multi-Tier Corpo Plaza Circular Monumental Deck,
 * Emerald Memorial Park Ring & Elevated Ring Expressway Viaduct.
 */
function buildArasakaAndCorpoPlaza(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1338, 777);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // 1. Canonical Corpo Plaza tiered circular concrete monument base
  addPart(THREE, group, new THREE.CylinderGeometry(4.5, 4.85, 0.28, 48), mats.concrete, 0, 0.14, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(3.4, 3.65, 0.18, 40), mats.obsidian, 0, 0.36, 0);

  // 2. Lush dark-emerald Corpo Plaza Memorial Park / Reflecting Basin ring
  const parkRing = new THREE.Mesh(
    new THREE.RingGeometry(4.55, 5.65, 56),
    mats.parkEmerald,
  );
  parkRing.rotation.x = -Math.PI / 2;
  parkRing.position.y = 0.12;
  group.add(parkRing);

  const plazaInnerTrim = new THREE.Mesh(
    new THREE.RingGeometry(4.42, 4.56, 56),
    new THREE.MeshBasicMaterial({
      color: 0x4fd8eb,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.52,
    }),
  );
  plazaInnerTrim.rotation.x = -Math.PI / 2;
  plazaInnerTrim.position.y = 0.29;
  group.add(plazaInnerTrim);

  // 3. Elevated Corpo Plaza Circular Ring Highway Viaduct + Support Columns
  const ringViaduct = new THREE.Mesh(
    new THREE.RingGeometry(5.68, 6.72, 64),
    mats.concrete,
  );
  ringViaduct.rotation.x = -Math.PI / 2;
  ringViaduct.position.y = 0.34;
  group.add(ringViaduct);

  const ringRimOuter = new THREE.Mesh(
    new THREE.TorusGeometry(6.72, 0.09, 6, 64),
    mats.steel,
  );
  ringRimOuter.rotation.x = Math.PI / 2;
  ringRimOuter.position.y = 0.38;
  group.add(ringRimOuter);

  const ringRimInner = new THREE.Mesh(
    new THREE.TorusGeometry(5.68, 0.08, 6, 64),
    mats.steel,
  );
  ringRimInner.rotation.x = Math.PI / 2;
  ringRimInner.position.y = 0.38;
  group.add(ringRimInner);

  // Crisp glowing golden-amber highway center stripe around Corpo Plaza roundabout
  const ringLane = new THREE.Mesh(
    new THREE.RingGeometry(6.14, 6.26, 64),
    new THREE.MeshBasicMaterial({
      color: 0xf4b94b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    }),
  );
  ringLane.rotation.x = -Math.PI / 2;
  ringLane.position.y = 0.365;
  group.add(ringLane);

  // Radial pedestrian/viaduct deck spokes linking Corpo Plaza to surrounding boulevards
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 + 0.26;
    const spoke = new THREE.Group();
    spoke.rotation.y = a;
    addPart(THREE, spoke, new THREE.BoxGeometry(0.92, 0.16, 2.2), mats.concrete, 0, 0.24, 5.15);
    addPart(THREE, spoke, new THREE.BoxGeometry(0.09, 0.04, 1.9), mats.amberAccent, 0, 0.34, 5.15);
    group.add(spoke);
  }

  // 4. Sculpted stepped Arasaka Tower centerpiece anchored on the central plaza podium
  addPart(THREE, group, new THREE.BoxGeometry(4.0, 4.1, 3.4), mats.obsidian, 0, 2.45, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.9, 11.2, 2.4), mats.obsidian, 0, 10.1, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.0, 4.2, 1.7), mats.obsidian, 0, 17.8, 0);

  for (const side of [-1, 1]) {
    addPart(THREE, group, new THREE.BoxGeometry(0.92, 12.1, 1.56), mats.steel, side * 1.88, 6.45, 0);
    addPart(THREE, group, new THREE.BoxGeometry(0.07, 14.8, 0.08), mats.crimsonAccent, side * 1.49, 8.45, 1.23);
    addPart(THREE, group, new THREE.BoxGeometry(0.07, 14.8, 0.08), mats.crimsonAccent, side * 1.49, 8.45, -1.23);
  }

  addPart(THREE, group, new THREE.BoxGeometry(2.08, 0.13, 1.78), mats.crimsonAccent, 0, 19.75, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.12, 4.2, 8), mats.titanium, 0, 22.0, 0);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.crimsonAccent);
  beacon.position.y = 24.15;
  group.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 1.8 });

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 6.9 } };
}

/**
 * Iconic Brutalist Octagonal Night City Megabuilding (H2–H11) on Concrete Transit Plaza.
 */
function buildMegabuilding(THREE, px, py, height, mats) {
  const pos = pixelToWorld(px, py);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Grounding octagonal concrete transit plaza apron
  addPart(THREE, group, new THREE.CylinderGeometry(3.15, 3.35, 0.24, 8), mats.obsidian, 0, 0.12, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(2.45, 2.75, height * 0.25, 8), mats.concrete, 0, 0.2 + height * 0.125, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(2.1, 2.3, height * 0.72, 8), mats.steel, 0, 0.2 + height * 0.61, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(1.35, 1.68, 1.25, 8), mats.concrete, 0, 0.2 + height + 0.5, 0);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.14, 2.16, 0.16, 8, 1, true),
    mats.amberAccent,
  );
  band.position.y = 0.2 + height * 0.84;
  group.add(band);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 3.6 } };
}

/**
 * Morro Rock Orbital Air Spaceport & Cable-Stayed Bay Bridge with submerged bay piers.
 */
function buildMorroRockAndBridge(THREE, mats, animatedParts) {
  const pos = pixelToWorld(659, 635);
  const group = new THREE.Group();

  const port = new THREE.Group();
  port.position.set(pos.x, 0, pos.z);

  // Multi-tiered concrete orbital launch apron & blast deflector pad
  addPart(THREE, port, new THREE.CylinderGeometry(3.1, 3.5, 0.24, 24), mats.obsidian, 0, 0.12, 0);
  addPart(THREE, port, new THREE.CylinderGeometry(2.35, 2.75, 0.42, 16), mats.concrete, 0, 0.42, 0);
  addPart(THREE, port, new THREE.CylinderGeometry(1.72, 1.9, 0.34, 16), mats.steel, 0, 0.76, 0);

  // Umbilical launch gantry
  addPart(THREE, port, new THREE.BoxGeometry(0.68, 10.6, 0.68), mats.obsidian, -1.25, 5.6, 0);
  addPart(THREE, port, new THREE.BoxGeometry(1.3, 0.22, 0.38), mats.steel, -0.62, 7.7, 0);

  // Sleek titanium-ivory orbital launch vehicle with dark interstage ring
  addPart(THREE, port, new THREE.CylinderGeometry(0.28, 0.48, 8.2, 14), mats.titanium, 0.28, 4.95, 0);
  addPart(THREE, port, new THREE.CylinderGeometry(0.35, 0.37, 0.65, 14), mats.obsidian, 0.28, 6.3, 0);
  addPart(THREE, port, new THREE.ConeGeometry(0.28, 1.85, 14), mats.titanium, 0.28, 9.98, 0);

  // Low dark-slate terminal & hangars matching painted island pads
  addPart(THREE, port, new THREE.BoxGeometry(4.2, 1.15, 1.85), mats.steel, 4.2, 0.58, 4.6, 0.44);
  addPart(THREE, port, new THREE.BoxGeometry(3.2, 0.95, 2.2), mats.concrete, -5.6, 0.48, -3.8, -0.35);
  addPart(THREE, port, new THREE.CylinderGeometry(0.55, 0.38, 3.8, 10), mats.steel, 3.2, 1.9, 1.8);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.crimsonAccent);
  beacon.position.set(-1.25, 11.05, 0);
  port.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 2.0 });

  group.add(port);

  // Cable-stayed bay bridge cleanly connecting Morro Rock shore to Night City
  const bridgeStart = pixelToWorld(806, 686);
  const bridgeEnd = pixelToWorld(1082, 686);
  const bridgeLen = bridgeEnd.x - bridgeStart.x;
  const bridgeCenterX = (bridgeStart.x + bridgeEnd.x) / 2;

  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.26, 1.18), mats.concrete, bridgeCenterX, 0.84, bridgeStart.z);
  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.05, 0.14), mats.amberAccent, bridgeCenterX, 0.99, bridgeStart.z);

  const cableMat = new THREE.LineBasicMaterial({
    color: 0xa9c8de,
    transparent: true,
    opacity: 0.36,
  });

  for (const frac of [0.24, 0.5, 0.76]) {
    const pxPos = bridgeStart.x + bridgeLen * frac;
    // Pylon + submerged concrete bay caisson pier descending into recessed ocean floor
    addPart(THREE, group, new THREE.BoxGeometry(0.75, 1.5, 1.65), mats.obsidian, pxPos, -0.05, bridgeStart.z);
    addPart(THREE, group, new THREE.BoxGeometry(0.3, 4.9, 1.38), mats.steel, pxPos, 2.48, bridgeStart.z);

    for (const spread of [-3.2, -1.85, -0.85, 0.85, 1.85, 3.2]) {
      for (const sideZ of [-0.52, 0.52]) {
        const pts = [
          new THREE.Vector3(pxPos, 4.78, bridgeStart.z + sideZ),
          new THREE.Vector3(pxPos + spread, 1.0, bridgeStart.z + sideZ),
        ];
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
      }
    }
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 13.5 } };
}

/**
 * Canonical 3D Canal Bridges & Waterfront Shipping Docks across Night City.
 */
function buildCanonicalInfrastructure(THREE, mats) {
  const group = new THREE.Group();
  group.name = "NightCityCanonicalInfrastructure";
  const exclusions = [];

  // 7 Canonical 3D Canal & Waterway Bridges anchored cleanly into recessed canals
  const bridges = [
    // Watson <-> City Center north canal bridges (3 iconic crossings)
    [1162, 540, 1162, 645, 1.15, mats.amberAccent],
    [1266, 558, 1266, 642, 1.05, mats.amberAccent],
    [1352, 558, 1352, 642, 1.05, mats.crimsonAccent],
    // City Center / Heywood <-> Westbrook (Japantown) east canal bridges
    [1470, 614, 1560, 568, 1.05, mats.amberAccent],
    [1492, 720, 1586, 688, 1.05, mats.crimsonAccent],
    [1455, 868, 1548, 822, 1.0, mats.amberAccent],
    // Heywood <-> Pacifica south canal expressway crossing
    [1170, 1088, 1222, 1172, 1.15, mats.amberAccent],
  ];

  for (const [x1, y1, x2, y2, w, accent] of bridges) {
    buildCanalBridge(THREE, group, x1, y1, x2, y2, w, mats, accent);
    // Keep bridge approaches & spans strictly clear of procedural buildings!
    const p1 = pixelToWorld(x1, y1);
    const p2 = pixelToWorld(x2, y2);
    for (const t of [0.15, 0.5, 0.85]) {
      exclusions.push({
        x: p1.x + (p2.x - p1.x) * t,
        z: p1.z + (p2.z - p1.z) * t,
        radius: 2.3,
      });
    }
  }

  // Northside Industrial Cargo Piers & Downtown Waterfront Piers jutting into Del Coronado Bay
  const piers = [
    { px: 985, py: 280, w: 6.2, d: 1.5, rot: 0.62, containers: true },
    { px: 1035, py: 350, w: 5.4, d: 1.4, rot: 0.56, containers: true },
    { px: 1018, py: 660, w: 4.8, d: 1.2, rot: 0.0, containers: false },
    { px: 1022, py: 785, w: 4.4, d: 1.2, rot: 0.0, containers: false },
  ];

  for (const pier of piers) {
    const pos = pixelToWorld(pier.px, pier.py);
    const pGroup = new THREE.Group();
    pGroup.position.set(pos.x, 0, pos.z);
    pGroup.rotation.y = pier.rot;

    // Pier concrete apron slab descending slightly below waterline so it sits solidly in the bay
    addPart(THREE, pGroup, new THREE.BoxGeometry(pier.w, 0.72, pier.d), mats.concrete, 0, -0.22, 0);
    addPart(THREE, pGroup, new THREE.BoxGeometry(pier.w * 0.94, 0.04, 0.1), mats.cyanAccent, 0, 0.16, pier.d * 0.42);

    if (pier.containers) {
      // Crisp industrial shipping containers on Northside docks
      addPart(THREE, pGroup, new THREE.BoxGeometry(1.1, 0.42, 0.44), mats.steel, -1.2, 0.35, -0.15);
      addPart(THREE, pGroup, new THREE.BoxGeometry(1.1, 0.42, 0.44), mats.obsidian, 0.15, 0.35, -0.15);
      addPart(THREE, pGroup, new THREE.BoxGeometry(1.1, 0.42, 0.44), mats.steel, -0.55, 0.75, -0.15);
    }

    group.add(pGroup);
  }

  return { group, exclusions };
}

/**
 * Dogtown EBM Petrochem Stadium architectural hollow concrete arena, outer
 * concourse ring, fortified Dogtown border wall & Black Sapphire spire.
 */
function buildDogtownStadiumAndSapphire(THREE, mats, animatedParts) {
  const pos = pixelToWorld(1398, 1228);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Hollow outer concrete stadium concourse collar (keeps interior arena open & visible!)
  const outerApron = new THREE.Mesh(
    new THREE.RingGeometry(5.65, 7.45, 44),
    mats.obsidian,
  );
  outerApron.rotation.x = -Math.PI / 2;
  outerApron.position.y = 0.12;
  group.add(outerApron);

  // Solid sculpted open-air stadium outer drum + inner terraced bowl ring
  addPart(THREE, group, new THREE.CylinderGeometry(5.6, 6.3, 2.4, 32, 1, true), mats.concrete, 0, 1.25, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(4.9, 5.55, 1.4, 32, 1, true), mats.obsidian, 0, 0.72, 0);
  const crownTorus = addPart(THREE, group, new THREE.TorusGeometry(5.65, 0.34, 10, 44), mats.steel, 0, 2.46, 0);
  crownTorus.rotation.x = Math.PI / 2;

  const rimGlow = new THREE.Mesh(
    new THREE.TorusGeometry(5.28, 0.08, 8, 44),
    mats.crimsonAccent,
  );
  rimGlow.rotation.x = Math.PI / 2;
  rimGlow.position.y = 2.52;
  group.add(rimGlow);

  // Canonical Dogtown fortified northern perimeter security wall arc
  const wallArc = new THREE.Mesh(
    new THREE.CylinderGeometry(8.1, 8.35, 0.95, 24, 1, true, -Math.PI * 0.85, Math.PI * 0.9),
    mats.concrete,
  );
  wallArc.position.y = 0.48;
  group.add(wallArc);

  // Sleek faceted obsidian Black Sapphire needle spire
  const sapphire = new THREE.Group();
  sapphire.position.set(-5.4, 0, 1.6);
  addPart(THREE, sapphire, new THREE.CylinderGeometry(2.1, 2.35, 0.3, 6), mats.concrete, 0, 0.15, 0);
  addPart(THREE, sapphire, new THREE.ConeGeometry(1.65, 14.8, 5), mats.obsidian, 0, 7.6, 0);

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), mats.amberAccent);
  crown.position.y = 15.5;
  sapphire.add(crown);
  animatedParts.push({ mesh: crown, kind: "spin", speed: 0.9 });

  group.add(sapphire);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 9.0 } };
}

/**
 * Konpeki Plaza twin chamfered obsidian waterfront towers on concrete bay promenade
 * + Northside oil refinery tanks.
 */
function buildKonpekiAndWaterfront(THREE, mats) {
  const pos = pixelToWorld(1089, 249);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Concrete waterfront promenade pier beneath Konpeki Plaza
  addPart(THREE, group, new THREE.BoxGeometry(5.6, 0.8, 4.2), mats.concrete, 0, -0.2, 0.3, 0.35);
  addPart(THREE, group, new THREE.BoxGeometry(5.65, 0.05, 0.1), mats.amberAccent, 0, 0.22, 2.35, 0.35);

  for (const [ox, oz, h] of [
    [-1.3, 0, 10.6],
    [1.3, 0.7, 8.8],
  ]) {
    addPart(THREE, group, new THREE.BoxGeometry(1.85, h, 1.3), mats.obsidian, ox, 0.2 + h / 2, oz, 0.35);
    addPart(THREE, group, new THREE.BoxGeometry(1.9, 0.14, 1.35), mats.amberAccent, ox, 0.2 + h - 0.12, oz, 0.35);
  }

  for (let i = 0; i < 6; i += 1) {
    const tx = 4.2 + (i % 3) * 2.05;
    const tz = -2.1 + Math.floor(i / 3) * 2.05;
    addPart(THREE, group, new THREE.CylinderGeometry(0.72, 0.72, 1.35, 16), mats.concrete, tx, 0.68, tz);
  }

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 5.8 } };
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

    // Concrete urban plaza pad
    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.42, 0.22, s.d * 1.42), mats.obsidian, 0, 0.11, 0);
    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.14, 2.4, s.d * 1.14), mats.concrete, 0, 1.3, 0);
    addPart(THREE, tower, new THREE.BoxGeometry(s.w, s.h - 2.4, s.d), mats.obsidian, 0, 2.5 + (s.h - 2.4) / 2, 0);
    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.62, 1.8, s.d * 0.62), mats.steel, 0, s.h + 1.0, 0);

    const trimMat =
      s.accent === "cyan"
        ? mats.cyanAccent
        : s.accent === "crimson"
          ? mats.crimsonAccent
          : mats.amberAccent;
    addPart(THREE, tower, new THREE.BoxGeometry(s.w + 0.06, 0.12, s.d + 0.06), trimMat, 0, s.h, 0);

    group.add(tower);
    exclusions.push({ x: pos.x, z: pos.z, radius: 3.0 });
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

  addPart(THREE, group, new THREE.BoxGeometry(9.6, 0.16, 6.2), mats.obsidian, 0, 0.08, 0);

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.74), mats.solar);
      panel.position.set(col * 1.75 - 3.5, 0.46, row * 1.28 - 1.9);
      panel.rotation.x = 0.35;
      group.add(panel);
    }
  }

  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.12, 5.2, 6), mats.steel, -5.0, 2.6, -1.1);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 5.6 } };
}

/**
 * Assemble all cohesive matte architectural 3D Hero Landmarks & canonical
 * urban ground infrastructure across Night City.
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
    parkEmerald: new THREE.MeshBasicMaterial({
      color: 0x10302b,
      side: THREE.DoubleSide,
    }),
    crimsonAccent: new THREE.MeshBasicMaterial({ color: 0xff3b58 }),
    amberAccent: new THREE.MeshBasicMaterial({ color: 0xf4b94b }),
    cyanAccent: new THREE.MeshBasicMaterial({ color: 0x4fd8eb }),
  };

  const infra = buildCanonicalInfrastructure(THREE, mats);
  root.add(infra.group);
  exclusions.push(...infra.exclusions);

  for (const built of [
    buildArasakaAndCorpoPlaza(THREE, mats, animatedParts),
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
