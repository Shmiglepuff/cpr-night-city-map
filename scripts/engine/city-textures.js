/**
 * Deterministic PRNG and smart pixel-footprint sampler extracting real Night
 * City urban blocks from either the photorealistic satellite map OR the
 * tactical blueprint map while strictly preserving ocean, highways, bridges,
 * Morro Rock runways, Dogtown arena, and Badlands canyon ridges.
 */

import { detectDistrict, MAP_PIXEL_HEIGHT, MAP_PIXEL_WIDTH } from "./coords.js";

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

// Candidate sites are aligned to the local block grid. Sample the whole
// footprint in source pixels before accepting it, including the corners.
export function sampleCityBuildingsFromArtwork(image, exclusions = [], lanes = []) {
  const canvas = document.createElement("canvas");
  const width = (canvas.width = Math.min(4096, image.width));
  const height = (canvas.height = Math.round((width * MAP_PIXEL_HEIGHT) / MAP_PIXEL_WIDTH));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  return planBlocks(pixels, width, height, exclusions, lanes);
}

export function planBlocks(data, width, height, exclusions = [], lanes = []) {
  const rng = createSeededRng(2077),
    sites = [],
    bins = new Map();
  const key = (x, z) => Math.floor(x / 4) + Math.floor(z / 4) * 256;
  function reserve(site) {
    const k = key(site.x, site.z);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(site);
  }
  for (const p of lanes) reserve(p);
  function blocked(x, z, r) {
    for (const a of exclusions) if ((a.x - x) ** 2 + (a.z - z) ** 2 < (a.radius + r * 0.54) ** 2) return true;
    const k = key(x, z);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const bin = bins.get(k + i + j * 256);
        if (bin) for (const a of bin) if ((a.x - x) ** 2 + (a.z - z) ** 2 < (r + a.radius) ** 2) return true;
      }
    return false;
  }
  // Opposite sides of the canals have different street bearings.
  // px,py, end x,y, clockwise bearing, lot spacing, base and added height.
  const districts = [
    [1020, 609, 1455, 960, 2, 1.98, 1.55, 9.3],
    [1455, 398, 1695, 895, 34, 1.59, 1.32, 6.35],
    [1150, 335, 1490, 565, 4, 1.63, 1.25, 5.6],
    [905, 67, 1335, 335, -34, 1.93, 0.65, 3.8],
    [1335, 10, 1660, 335, -27, 1.57, 0.79, 4.2],
    [1030, 960, 1440, 1120, 3, 1.64, 0.95, 4.3],
    [1440, 895, 1880, 1375, 34, 1.81, 0.61, 2.95],
    [1880, 938, 2020, 1340, 18, 1.87, 0.55, 2.4],
    [940, 1110, 1440, 1480, -35, 1.82, 1.2, 5.2],
  ];
  // Lay out main lots first, then tuck small street-level businesses into
  // gaps. They share the land, clearance and orientation tests of the block.
  for (const infill of [false, true])
    for (const [x0, z0, x1, z1, angle, spacing, low, span] of districts) {
      const step = infill ? spacing * 0.69 : spacing;
      const a = (angle * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (step * 20));
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++) {
          const px = (x0 + x1) / 2 + (i * c - j * s) * step * 10;
          const py = (z0 + z1) / 2 + (i * s + j * c) * step * 10;
          if (px < x0 || px > x1 || py < z0 || py > z1) continue;
          const district = detectDistrict(px, py);
          if (["bay", "badlands", "morro-rock"].includes(district)) continue;
          const x = (px - MAP_PIXEL_WIDTH / 2) / 10,
            z = (py - MAP_PIXEL_HEIGHT / 2) / 10;
          if (infill && rng() > 0.48) continue;
          const w = step * (0.55 + rng() * 0.37),
            d = step * (0.64 + rng() * 0.28),
            radius = Math.max(w, d) * 0.551;
          if (blocked(x, z, radius)) continue;
          let solid = 0,
            water = 0,
            road = 0;
          for (let u = -2; u <= 2; u++)
            for (let v = -2; v <= 2; v++) {
              const sx = Math.floor(((px + (u * w * c - v * d * s) * 2.5) * width) / MAP_PIXEL_WIDTH);
              const sy = Math.floor(((py + (u * w * s + v * d * c) * 2.5) * height) / MAP_PIXEL_HEIGHT);
              const idx = (sy * width + sx) * 4;
              const r = data[idx],
                g = data[idx + 1],
                b = data[idx + 2],
                bright = (r + g + b) / 3;
              if (b > r + 13 && g > r + 9 && bright < 58) water++;
              if ((r > b + 28 && r > 120) || bright > 161) road++;
              if (bright > 27 && bright < 159 && Math.abs(r - b) < 33) solid++;
            }
          if (water > 4 || road > 12 || solid < 6) continue;
          let h = low + span * Math.pow(rng(), 1.72) * Math.min(1, solid / 17);
          if (district === "santo-domingo") h = px > 1800 || py > 1212 ? 0.57 + rng() * 0.52 : h * 1.13;
          if (district === "dogtown") h = 0.45 + rng() ** 1.8 * 2.35;
          if (district === "heywood" && py > 959) h *= 0.76;
          if (district === "watson" && py > 340) h *= 1.14;
          if (infill) h = Math.min(0.48 + rng() * 1.08, h * 0.75);
          reserve({ x, z, radius });
          sites.push({ x, z, w, d, h, infill, district, rotY: -a });
        }
    }
  // Keep the arcade stairs, bar forecourt and mall entrance open without
  // changing the order of the other lots or shifting neighbouring seed values.
  const entries = [
    [1576, 733, 1.43],
    [1576, 748, 0.83],
    [1277, 984, 1.39],
    [1143, 1341, 1.12],
  ];
  const occupied = [];
  return sites
    .filter(
      (b) =>
        // Preserve a continuous public right of way and the service stairs.
        !(b.x > 20.48 && b.x < 26.85 && b.z > -4.17 && b.z < 4.12) &&
        !(b.x > 21.37 && b.x < 25.72 && b.z >= 4.12 && b.z < 13.41) &&
        !entries.some(
          ([px, py, r]) =>
            Math.hypot((px - 1344) / 10 - b.x, (py - 756) / 10 - b.z) < r + 0.52 * Math.max(b.w, b.d),
        ),
    )
    .filter((b) => {
      // Retain a small alley on either side of adjoining lots, including
      // transitions between two grid bearings. Keep the larger primary lots.
      let scale = 1;
      const fit = { ...b };
      while (occupied.some((a) => overlap(a, fit, 0.132))) {
        scale -= 0.04;
        if (scale < 0.83) return false;
        fit.w = b.w * scale;
        fit.d = b.d * scale;
      }
      b.w = fit.w;
      b.d = fit.d;
      occupied.push(b);
      return true;
    });
}
function overlap(a, b, padding = 0.055) {
  const u = Math.cos(a.rotY - b.rotY),
    v = Math.sin(a.rotY - b.rotY);
  const x = b.x - a.x,
    z = b.z - a.z;
  if (Math.abs(x) > 3.8 || Math.abs(z) > 3.8) return false;
  const c = Math.cos(a.rotY),
    s = Math.sin(a.rotY),
    X = c * x - s * z,
    Z = s * x + c * z;
  const dx = Math.abs(u),
    dz = Math.abs(v);
  return (
    Math.abs(X) < (a.w + b.w * dx + b.d * dz) * 0.5 + padding &&
    Math.abs(Z) < (a.d + b.d * dx + b.w * dz) * 0.5 + padding &&
    Math.abs(X * u + Z * v) < (b.w + a.w * dx + a.d * dz) * 0.5 + padding &&
    Math.abs(Z * u - X * v) < (b.d + a.d * dx + a.w * dz) * 0.5 + padding
  );
}
