/**
 * Deterministic PRNG and smart pixel-footprint sampler extracting real Night
 * City urban blocks from `assets/night-city-map.jpg` with strict ocean,
 * highway, runway, and landmark clearance.
 */

import {
  detectDistrict,
  getDistrictSkylineProfile,
  MAP_PIXEL_HEIGHT,
  MAP_PIXEL_WIDTH,
  pixelToWorld,
} from "./coords.js";

/**
 * Deterministic fast PRNG (Mulberry32).
 *
 * @param {number} seed
 * @returns {() => number}
 */
export function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sample `assets/night-city-map.jpg` pixels to place refined 3D building
 * footprints right over genuine city blocks while preserving every glowing
 * expressway, bridge, water canal, and Morro Rock runway.
 *
 * @param {HTMLImageElement} image
 * @param {Array<{ x: number, z: number, radius: number }>} exclusionZones
 * @returns {Array<{ x: number, z: number, w: number, d: number, h: number, rotY: number, tint: number }>}
 */
export function sampleCityBuildingsFromArtwork(image, exclusionZones = []) {
  const sampleW = 280;
  const sampleH = 158;
  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  const rng = createSeededRng(20772045);
  const buildings = [];
  const step = 2;

  // Realistic Cyberpunk 2077 skyline heights per district so roads & Arasaka stand out dramatically
  const heightProfile = {
    "city-center": { minH: 3.4, maxH: 13.5, density: 0.82, tint: 0x00e5ff },
    westbrook: { minH: 1.6, maxH: 6.4, density: 0.72, tint: 0x00e5ff },
    watson: { minH: 1.5, maxH: 5.8, density: 0.74, tint: 0xff2248 },
    heywood: { minH: 1.3, maxH: 5.0, density: 0.68, tint: 0xff3b52 },
    "santo-domingo": { minH: 0.8, maxH: 3.0, density: 0.56, tint: 0x38bdf8 },
    dogtown: { minH: 1.0, maxH: 4.2, density: 0.52, tint: 0xff1e42 },
    pacifica: { minH: 0.9, maxH: 3.6, density: 0.5, tint: 0x00e5ff },
    badlands: { minH: 0.5, maxH: 1.4, density: 0.25, tint: 0xf59e0b },
  };

  for (let sy = 4; sy < sampleH - 4; sy += step) {
    for (let sx = 4; sx < sampleW - 4; sx += step) {
      const idx = (sy * sampleW + sx) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const brightness = (r + g + b) / 3;
      const warmth = r - b;

      // Skip deep water & void
      if (brightness < 28) continue;
      // Skip golden/amber/crimson highways, bridges, and arterial roads cleanly!
      if (warmth > 22 && brightness > 52) continue;
      if (r > 120 && g < 95) continue;

      const px = (sx / sampleW) * MAP_PIXEL_WIDTH;
      const py = (sy / sampleH) * MAP_PIXEL_HEIGHT;
      const district = detectDistrict(px, py);

      // Keep ocean bay and Morro Rock spaceport island pristine (handled by hero landmarks!)
      if (district === "bay" || district === "morro-rock") continue;

      // Keep bay coastline & bridge water corridor strictly free of stray boxes
      if (px < 1095 && py > 460 && py < 1060) continue;

      // Badlands only extrudes actual illuminated compounds/solar fields
      if (district === "badlands" && brightness < 50) continue;

      // Require cool blue-steel urban architectural pixels
      const isUrbanBlock = b >= r - 10 && brightness >= 34;
      if (!isUrbanBlock && district !== "city-center") continue;

      const hp = heightProfile[district] ?? {
        ...getDistrictSkylineProfile(district),
        tint: 0x00e5ff,
      };
      if (rng() > hp.density) continue;

      const world = pixelToWorld(px, py);
      const wx = world.x + (rng() - 0.5) * 1.05;
      const wz = world.z + (rng() - 0.5) * 1.05;

      let blocked = false;
      for (const zone of exclusionZones) {
        const dx = wx - zone.x;
        const dz = wz - zone.z;
        if (dx * dx + dz * dz < zone.radius * zone.radius) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      // Smooth downtown peak around Corpo Plaza so Arasaka Tower dominates the skyline
      const distCore = Math.hypot(wx + 1.1, wz - 2.3);
      const coreBoost =
        district === "city-center"
          ? Math.max(0.55, 1.25 - distCore * 0.025)
          : 1.0;

      const h =
        (hp.minH + Math.pow(rng(), 1.85) * (hp.maxH - hp.minH)) * coreBoost;

      const w = 0.72 + rng() * (district === "santo-domingo" ? 1.65 : 1.15);
      const d = 0.72 + rng() * (district === "santo-domingo" ? 1.65 : 1.15);

      // Subtle holographic crimson/cyan variation like Cyberpunk 2077's real map
      const tint =
        rng() < 0.24 ? 0xff1e42 : rng() < 0.78 ? hp.tint : 0x38bdf8;

      buildings.push({
        x: wx,
        z: wz,
        w,
        d,
        h,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
        tint,
      });
    }
  }

  return buildings;
}
