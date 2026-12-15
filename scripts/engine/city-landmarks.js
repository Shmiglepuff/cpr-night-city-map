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

  // Sculpted podium + stepped main obsidian shaft + setback terraces
  addPart(THREE, group, new THREE.BoxGeometry(3.8, 3.8, 3.3), mats.concrete, 0, 1.9, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.85, 11.2, 2.35), mats.obsidian, 0, 9.4, 0);
  addPart(THREE, group, new THREE.BoxGeometry(2.96, 0.35, 2.46), mats.steel, 0, 9.2, 0); // Mid-tower mechanical belt
  addPart(THREE, group, new THREE.BoxGeometry(2.05, 4.2, 1.72), mats.obsidian, 0, 17.1, 0);

  // Structural corner buttress wings + signature hairline crimson trims
  for (const side of [-1, 1]) {
    addPart(THREE, group, new THREE.BoxGeometry(0.88, 12.0, 1.5), mats.steel, side * 1.84, 6.0, 0);
    addPart(THREE, group, new THREE.BoxGeometry(0.32, 15.2, 0.34), mats.concrete, side * 1.38, 7.6, 1.15);
    addPart(THREE, group, new THREE.BoxGeometry(0.32, 15.2, 0.34), mats.concrete, side * 1.38, 7.6, -1.15);
    addPart(THREE, group, new THREE.BoxGeometry(0.06, 14.8, 0.07), mats.crimsonAccent, side * 1.56, 8.0, 1.24);
    addPart(THREE, group, new THREE.BoxGeometry(0.06, 14.8, 0.07), mats.crimsonAccent, side * 1.56, 8.0, -1.24);
  }

  // Rooftop executive penthouse, helipad terrace & crimson crown trim
  addPart(THREE, group, new THREE.BoxGeometry(2.12, 0.13, 1.80), mats.crimsonAccent, 0, 19.05, 0);
  addPart(THREE, group, new THREE.BoxGeometry(1.3, 0.7, 1.1), mats.steel, -0.25, 19.55, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(0.58, 0.62, 0.16, 16), mats.concrete, 0.35, 19.28, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(0.04, 0.12, 4.2, 8), mats.titanium, -0.25, 21.9, 0);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.crimsonAccent);
  beacon.position.set(-0.25, 24.05, 0);
  group.add(beacon);
  animatedParts.push({ mesh: beacon, kind: "pulse", speed: 1.8 });

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 6.4 } };
}

/**
 * Brutalist Octagonal Concrete Night City Megabuilding (H2–H11) with vertical
 * structural ribs, recessed mid-skybridge belt & rooftop mechanical crown.
 */
function buildMegabuilding(THREE, px, py, height, mats) {
  const pos = pixelToWorld(px, py);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  addPart(THREE, group, new THREE.CylinderGeometry(2.45, 2.75, height * 0.24, 8), mats.concrete, 0, height * 0.12, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(2.05, 2.22, height * 0.42, 8), mats.steel, 0, height * 0.45, 0);
  // Recessed mid-building mechanical atrium band
  addPart(THREE, group, new THREE.CylinderGeometry(1.88, 1.92, height * 0.08, 8), mats.obsidian, 0, height * 0.70, 0);
  addPart(THREE, group, new THREE.CylinderGeometry(2.02, 2.12, height * 0.24, 8), mats.steel, 0, height * 0.86, 0);

  // 4 external structural mega-buttress columns framing the octagonal tower
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    addPart(
      THREE,
      group,
      new THREE.BoxGeometry(0.38, height * 0.94, 0.38),
      mats.concrete,
      Math.cos(a) * 2.1,
      height * 0.47,
      Math.sin(a) * 2.1,
      a,
    );
  }

  // Rooftop mechanical crown, helipad & comms mast
  addPart(THREE, group, new THREE.CylinderGeometry(1.32, 1.62, 0.95, 8), mats.concrete, 0, height + 0.44, 0);
  addPart(THREE, group, new THREE.BoxGeometry(0.85, 0.42, 0.65), mats.obsidian, -0.35, height + 1.1, 0.2);
  addPart(THREE, group, new THREE.CylinderGeometry(0.03, 0.06, 1.8, 6), mats.titanium, 0.45, height + 1.8, -0.3);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.08, 2.10, 0.14, 8, 1, true),
    mats.amberAccent,
  );
  band.position.y = height * 0.88;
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

  // Cable-stayed bay bridge in glowing electric Cyberpunk Yellow roadway + mint-teal pylons!
  const bridgeStart = pixelToWorld(822, 704);
  const bridgeEnd = pixelToWorld(1078, 704);
  const bridgeLen = bridgeEnd.x - bridgeStart.x;
  const bridgeCenterX = (bridgeStart.x + bridgeEnd.x) / 2;

  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.24, 1.15), mats.amberAccent, bridgeCenterX, 0.72, bridgeStart.z);
  addPart(THREE, group, new THREE.BoxGeometry(bridgeLen, 0.08, 1.32), mats.concrete, bridgeCenterX, 0.58, bridgeStart.z);

  const cableMat = new THREE.LineBasicMaterial({
    color: 0x66ffea,
    transparent: true,
    opacity: 0.48,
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
    { px: 1204, py: 688, w: 2.7, d: 2.2, h: 15.2, accent: "cyan", kind: "blade" },
    { px: 1245, py: 745, w: 2.2, d: 2.0, h: 12.8, accent: "amber", kind: "wedge" },
    { px: 1446, py: 733, w: 2.6, d: 2.3, h: 12.2, accent: "cyan", kind: "twin" },
    { px: 1395, py: 665, w: 2.3, d: 2.1, h: 14.0, accent: "amber", kind: "cantilever" },
    { px: 1290, py: 635, w: 2.1, d: 2.0, h: 11.4, accent: "crimson", kind: "wedge" },
    { px: 1380, py: 855, w: 2.3, d: 2.1, h: 12.4, accent: "amber", kind: "blade" },
  ];

  for (const s of specs) {
    const pos = pixelToWorld(s.px, s.py);
    const tower = new THREE.Group();
    tower.position.set(pos.x, 0, pos.z);

    const trimMat =
      s.accent === "cyan"
        ? mats.cyanAccent
        : s.accent === "crimson"
          ? mats.crimsonAccent
          : mats.amberAccent;

    addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.12, 2.2, s.d * 1.12), mats.concrete, 0, 1.1, 0);

    if (s.kind === "twin") {
      // Sculpted twin megacorp slabs linked by high skybridges
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.44, s.h - 2.2, s.d), mats.obsidian, -s.w * 0.28, 2.2 + (s.h - 2.2) / 2, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.44, s.h - 3.6, s.d), mats.steel, s.w * 0.28, 2.2 + (s.h - 3.6) / 2, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.4, 0.75, s.d * 0.52), mats.concrete, 0, s.h * 0.65, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.46, 0.11, s.d + 0.04), trimMat, -s.w * 0.28, s.h - 0.1, 0);
      addPart(THREE, tower, new THREE.CylinderGeometry(0.03, 0.08, 2.6, 6), mats.titanium, -s.w * 0.28, s.h + 1.3, 0);
    } else if (s.kind === "wedge") {
      // Chamfered diagonal wedge crown + side elevator fin
      addPart(THREE, tower, new THREE.BoxGeometry(s.w, s.h - 4.0, s.d), mats.obsidian, 0, 2.2 + (s.h - 4.0) / 2, 0);
      addPart(THREE, tower, new THREE.CylinderGeometry(s.w * 0.24, s.w * 0.68, 2.6, 4), mats.steel, 0, s.h - 0.5, 0, Math.PI / 4);
      addPart(THREE, tower, new THREE.BoxGeometry(0.45, s.h - 1.2, s.d * 0.55), mats.concrete, s.w * 0.52, (s.h - 1.2) / 2, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(s.w + 0.05, 0.11, s.d + 0.05), trimMat, 0, s.h - 1.85, 0);
      addPart(THREE, tower, new THREE.CylinderGeometry(0.03, 0.07, 2.8, 6), mats.titanium, s.w * 0.52, s.h + 0.2, 0);
    } else if (s.kind === "cantilever") {
      // Dramatic cantilevered executive overhang with rooftop helipad
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.72, s.h - 5.4, s.d * 0.76), mats.obsidian, -0.22, 2.2 + (s.h - 5.4) / 2, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.08, 3.2, s.d * 1.02), mats.steel, 0.12, s.h - 1.6, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 1.10, 0.11, s.d * 1.04), trimMat, 0.12, s.h - 0.08, 0);
      addPart(THREE, tower, new THREE.CylinderGeometry(0.65, 0.68, 0.16, 14), mats.concrete, 0.35, s.h + 0.08, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(0.65, 0.75, 1.0), mats.obsidian, -0.45, s.h + 0.38, 0);
    } else {
      // Corporate blade monolith with corner ribs, recessed penthouse & twin spires
      addPart(THREE, tower, new THREE.BoxGeometry(s.w, s.h - 2.2, s.d), mats.obsidian, 0, 2.2 + (s.h - 2.2) / 2, 0);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addPart(THREE, tower, new THREE.BoxGeometry(0.24, s.h - 0.4, 0.24), mats.concrete, sx * s.w * 0.48, (s.h - 0.4) / 2, sz * s.d * 0.48);
        }
      }
      addPart(THREE, tower, new THREE.BoxGeometry(s.w * 0.62, 1.5, s.d * 0.62), mats.steel, 0, s.h + 0.75, 0);
      addPart(THREE, tower, new THREE.BoxGeometry(s.w + 0.06, 0.11, s.d + 0.06), trimMat, 0, s.h - 0.1, 0);
      addPart(THREE, tower, new THREE.CylinderGeometry(0.03, 0.07, 2.9, 6), mats.titanium, 0.25, s.h + 2.8, -0.2);
      addPart(THREE, tower, new THREE.CylinderGeometry(0.02, 0.05, 1.8, 6), mats.titanium, -0.25, s.h + 2.3, 0.2);
    }

    group.add(tower);
    exclusions.push({ x: pos.x, z: pos.z, radius: 2.8 });
  }

  return { group, exclusions };
}

/**
 * Glowing mint-turquoise Biotechnica Flats / Badlands geometric solar mosaic
 * (iconic glowing cyan panel grid matching the CDPR Night City promo map!).
 */
function buildBadlandsOutpost(THREE, mats) {
  const pos = pixelToWorld(2165, 1185);
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);

  // Iconic glowing turquoise Biotechnica / Badlands mosaic greenhouse & solar blocks!
  const glowingPanel = new THREE.MeshBasicMaterial({
    color: 0x3efae0,
    transparent: true,
    opacity: 0.82,
  });
  const softPanel = new THREE.MeshBasicMaterial({
    color: 0x1cc8b8,
    transparent: true,
    opacity: 0.72,
  });

  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if ((row + col) % 7 === 0) continue; // Natural staggered mosaic edge like CDPR map!
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.12, 1.25),
        (row + col) % 2 === 0 ? glowingPanel : softPanel,
      );
      p.position.set(col * 2.15 - 7.5, 0.1, row * 1.65 - 5.0);
      p.rotation.y = -0.32;
      group.add(p);
    }
  }

  // Northern Badlands solar collector grid near the canyon highway
  const north = pixelToWorld(2250, 235);
  const nGroup = new THREE.Group();
  nGroup.position.set(north.x - pos.x, 0, north.z - pos.z);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.95), softPanel);
      p.position.set(c * 1.85 - 2.8, 0.2, r * 1.35 - 1.35);
      p.rotation.y = -0.22;
      nGroup.add(p);
    }
  }
  group.add(nGroup);

  return { group, exclusion: { x: pos.x, z: pos.z, radius: 6.5 } };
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
      baseColor: 0x139896,
      roofColor: 0x62ffe8,
      rimColor: 0x9cfff2,
      facadeStyle: 0,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x1ca8a4,
      roofColor: 0x6cffec,
      rimColor: 0xa4fff4,
      facadeStyle: 1,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x168d90,
      roofColor: 0x4ef0da,
      rimColor: 0x86faea,
      facadeStyle: 1,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x127882,
      roofColor: 0x42decb,
      rimColor: 0x7af5e6,
      facadeStyle: 3,
    }),
    createHoloArchMaterial(THREE, {
      baseColor: 0x72f0e2,
      roofColor: 0xb8fff6,
      rimColor: 0xffffff,
      facadeStyle: 3,
    }),
  ];

  const [obsidianArch, steelArch, concreteArch, darkMetalArch, titaniumArch] = archMaterials;

  const mats = {
    obsidian: obsidianArch.material,
    steel: steelArch.material,
    concrete: concreteArch.material,
    darkMetal: darkMetalArch.material,
    titanium: titaniumArch.material,
    crimsonAccent: new THREE.MeshBasicMaterial({ color: 0xff2844 }),
    amberAccent: new THREE.MeshBasicMaterial({ color: 0xfcee0a }),
    cyanAccent: new THREE.MeshBasicMaterial({ color: 0x66ffea }),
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
