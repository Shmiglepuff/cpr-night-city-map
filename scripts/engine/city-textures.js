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
 * Sample `assets/night-city-map.jpg` pixels to extrude clean architectural
 * city blocks strictly over genuine painted urban footprints while preserving
 * every glowing golden/coral highway, bridge, canal, and Morro Rock runway.
 *
 * @param {HTMLImageElement} image
 * @param {Array<{ x: number, z: number, radius: number }>} exclusionZones
 * @returns {Array<{ x: number, z: number, w: number, d: number, h: number, rotY: number }>}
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

  // Well-proportioned architectural heights so avenues & landmarks read dramatically
  const heightProfile = {
    "city-center": { minH: 2.8, maxH: 11.2, density: 0.78 },
    westbrook: { minH: 1.4, maxH: 5.2, density: 0.68 },
    watson: { minH: 1.4, maxH: 4.8, density: 0.7 },
    heywood: { minH: 1.2, maxH: 4.2, density: 0.64 },
    "santo-domingo": { minH: 0.75, maxH: 2.6, density: 0.54 },
    dogtown: { minH: 0.9, maxH: 3.6, density: 0.5 },
    pacifica: { minH: 0.85, maxH: 3.1, density: 0.48 },
    badlands: { minH: 0.45, maxH: 1.2, density: 0.22 },
  };

  for (let sy = 4; sy < sampleH - 4; sy += step) {
    for (let sx = 4; sx < sampleW - 4; sx += step) {
      const idx = (sy * sampleW + sx) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const brightness = (r + g + b) / 3;
      const warmth = r - b;

      // Skip deep midnight ocean & dark topography
      if (brightness < 30) continue;
      // Keep every golden-amber & coral-red highway crisp and unobstructed!
      if (warmth > 18 && brightness > 48) continue;
      if (r > 115 && g < 95) continue;

      const px = (sx / sampleW) * MAP_PIXEL_WIDTH;
      const py = (sy / sampleH) * MAP_PIXEL_HEIGHT;
      const district = detectDistrict(px, py);

      // Keep bay waters and Morro Rock orbital island pristine
      if (district === "bay" || district === "morro-rock") continue;
      if (px < 1095 && py > 460 && py < 1060) continue;

      // Badlands only extrudes actual illuminated desert compounds
      if (district === "badlands" && brightness < 52) continue;

      // Require steel-blue painted urban building footprints
      const isUrbanBlock = b >= r - 8 && brightness >= 38;
      if (!isUrbanBlock && district !== "city-center") continue;

      const hp = heightProfile[district] ?? getDistrictSkylineProfile(district);
      if (rng() > hp.density) continue;

      const world = pixelToWorld(px, py);
      const wx = world.x + (rng() - 0.5) * 0.95;
      const wz = world.z + (rng() - 0.5) * 0.95;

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

      // Graceful skyline taper outward from Corpo Plaza
      const distCore = Math.hypot(wx + 1.1, wz - 2.3);
      const coreBoost =
        district === "city-center"
          ? Math.max(0.58, 1.22 - distCore * 0.024)
          : 1.0;

      const h =
        (hp.minH + Math.pow(rng(), 1.8) * (hp.maxH - hp.minH)) * coreBoost;

      // Solid urban architectural footprints (never thin spikes!)
      const baseFoot = district === "santo-domingo" ? 1.05 : 0.88;
      const w = baseFoot + rng() * (district === "santo-domingo" ? 1.35 : 0.95);
      const d = baseFoot + rng() * (district === "santo-domingo" ? 1.35 : 0.95);

      buildings.push({
        x: wx,
        z: wz,
        w,
        d,
        h,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
      });
    }
  }

  return buildings;
}
