/**
 * Deterministic PRNG and smart pixel-footprint sampler extracting real Night
 * City urban blocks from either the photorealistic satellite map OR the
 * tactical blueprint map while strictly preserving ocean, highways, bridges,
 * Morro Rock runways, Dogtown arena, and Badlands canyon ridges.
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
 * Sample map pixels to extrude clean architectural 3D city blocks strictly over
 * genuine urban footprints while preserving every illuminated highway, canal,
 * harbor, Morro Rock runway, and Badlands desert canyon.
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

  // Natural urban silhouette heights matching the photorealistic satellite scale
  const heightProfile = {
    "city-center": { minH: 2.6, maxH: 10.6, density: 0.76 },
    westbrook: { minH: 1.2, maxH: 4.6, density: 0.62 },
    watson: { minH: 1.2, maxH: 4.4, density: 0.68 },
    heywood: { minH: 1.0, maxH: 3.8, density: 0.6 },
    "santo-domingo": { minH: 0.55, maxH: 2.1, density: 0.44 },
    dogtown: { minH: 0.75, maxH: 3.0, density: 0.44 },
    pacifica: { minH: 0.7, maxH: 2.6, density: 0.42 },
    badlands: { minH: 0.4, maxH: 0.9, density: 0.0 },
  };

  for (let sy = 4; sy < sampleH - 4; sy += step) {
    for (let sx = 4; sx < sampleW - 4; sx += step) {
      const idx = (sy * sampleW + sx) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const brightness = (r + g + b) / 3;
      const warmth = r - b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);

      // Skip deep water, teal city canals & shadowed desert ground
      if (brightness < 34) continue;
      if (b > r + 9 && g > r + 4 && brightness < 64) continue;
      // Skip bright golden-amber streetlights/highways and warm desert cliffs cleanly!
      if (warmth > 22 && brightness > 56) continue;
      if (r > 135 && g > 105 && b < 88) continue;

      const px = (sx / sampleW) * MAP_PIXEL_WIDTH;
      const py = (sy / sampleH) * MAP_PIXEL_HEIGHT;
      const district = detectDistrict(px, py);

      // Keep bay waters, Morro Rock island, and rugged Badlands canyons 100% pure satellite!
      if (district === "bay" || district === "morro-rock" || district === "badlands") continue;
      if (px < 1075 && py > 460 && py < 1075) continue;
      // Keep eastern North Oak wooded canyon hills clear past the urban rim
      if (px > 1860 && py < 820) continue;

      // Accept realistic neutral concrete/slate rooftops (low chroma grey OR steel-blue)
      const isConcreteRoof = chroma < 28 && brightness >= 40 && brightness <= 155;
      const isSteelBlock = b >= r - 12 && brightness >= 38;
      if (!isConcreteRoof && !isSteelBlock && district !== "city-center") continue;

      const hp = heightProfile[district] ?? getDistrictSkylineProfile(district);
      if (hp.density <= 0 || rng() > hp.density) continue;

      const world = pixelToWorld(px, py);
      const wx = world.x + (rng() - 0.5) * 0.9;
      const wz = world.z + (rng() - 0.5) * 0.9;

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

      const distCore = Math.hypot(wx + 1.1, wz - 2.3);
      const coreBoost =
        district === "city-center"
          ? Math.max(0.58, 1.22 - distCore * 0.024)
          : 1.0;

      const h =
        (hp.minH + Math.pow(rng(), 1.85) * (hp.maxH - hp.minH)) * coreBoost;

      const baseFoot = district === "santo-domingo" ? 0.92 : 0.82;
      const w = baseFoot + rng() * (district === "santo-domingo" ? 1.15 : 0.88);
      const d = baseFoot + rng() * (district === "santo-domingo" ? 1.15 : 0.88);

      buildings.push({
        x: wx,
        z: wz,
        w,
        d,
        h,
        district,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
      });
    }
  }

  return buildings;
}
