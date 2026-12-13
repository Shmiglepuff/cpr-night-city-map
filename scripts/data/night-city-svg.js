/**
 * Procedural high-craft Cyberpunk RED Tactical Vector Atlas of Night City
 * (2400 x 1800 viewBox). Supports independent toggleable layers:
 * `grid`, `districts`, `highways`, `ncart`, and `labels`.
 */

import { MAP_HEIGHT, MAP_WIDTH } from "./constants.js";
import { DISTRICTS } from "./districts.js";

/**
 * Format polygon coordinates into an SVG `points` string.
 *
 * @param {Array<[number, number]>} polygon
 * @returns {string}
 */
function toPoints(polygon) {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

/**
 * Build tactical coordinate grid (`A1`–`H6`) covering the 2400 x 1800 canvas.
 *
 * @returns {string}
 */
function renderGridLayer() {
  const cols = 8;
  const rows = 6;
  const stepX = MAP_WIDTH / cols;
  const stepY = MAP_HEIGHT / rows;
  const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const lines = [];
  const labels = [];

  for (let c = 1; c < cols; c += 1) {
    const x = c * stepX;
    lines.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${MAP_HEIGHT}" class="ncm-svg-grid-major" />`,
    );
    lines.push(
      `<line x1="${x - stepX / 2}" y1="0" x2="${x - stepX / 2}" y2="${MAP_HEIGHT}" class="ncm-svg-grid-minor" />`,
    );
  }
  lines.push(
    `<line x1="${MAP_WIDTH - stepX / 2}" y1="0" x2="${MAP_WIDTH - stepX / 2}" y2="${MAP_HEIGHT}" class="ncm-svg-grid-minor" />`,
  );

  for (let r = 1; r < rows; r += 1) {
    const y = r * stepY;
    lines.push(
      `<line x1="0" y1="${y}" x2="${MAP_WIDTH}" y2="${y}" class="ncm-svg-grid-major" />`,
    );
    lines.push(
      `<line x1="0" y1="${y - stepY / 2}" x2="${MAP_WIDTH}" y2="${y - stepY / 2}" class="ncm-svg-grid-minor" />`,
    );
  }
  lines.push(
    `<line x1="0" y1="${MAP_HEIGHT - stepY / 2}" x2="${MAP_WIDTH}" y2="${MAP_HEIGHT - stepY / 2}" class="ncm-svg-grid-minor" />`,
  );

  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const gx = c * stepX + 16;
      const gy = r * stepY + 26;
      labels.push(
        `<text x="${gx}" y="${gy}" class="ncm-svg-sector">${letters[c]}${r + 1}</text>`,
      );
    }
  }

  return `<g class="ncm-svg-layer-grid">${lines.join("")}${labels.join("")}</g>`;
}

/**
 * Render canonical Night City district shapes with neon edge glow and Dogtown wall hatching.
 *
 * @returns {string}
 */
function renderDistrictsLayer() {
  // Render broader zones first, inner enclaves (City Center, Dogtown) last so borders pop crisply.
  const ordered = [
    "badlands",
    "watson",
    "westbrook",
    "santo-domingo",
    "heywood",
    "pacifica",
    "morro-rock",
    "city-center",
    "dogtown",
  ];
  const byId = new Map(DISTRICTS.map((d) => [d.id, d]));

  const shapes = ordered
    .map((id) => {
      const d = byId.get(id);
      if (!d) return "";
      const extraClass =
        id === "dogtown"
          ? "ncm-svg-district is-dogtown"
          : id === "city-center"
            ? "ncm-svg-district is-core"
            : "ncm-svg-district";
      const patternOverlay =
        id === "dogtown"
          ? `<polygon points="${toPoints(d.polygon)}" fill="url(#ncm-dogtown-hatch)" class="ncm-svg-dogtown-wall" />`
          : `<polygon points="${toPoints(d.polygon)}" fill="url(#ncm-city-blocks)" opacity="0.22" />`;
      return `
        <g data-district="${d.id}">
          <polygon
            points="${toPoints(d.polygon)}"
            fill="${d.fill}"
            stroke="${d.color}"
            class="${extraClass}"
          />
          ${patternOverlay}
        </g>
      `;
    })
    .join("");

  return `<g class="ncm-svg-layer-districts">${shapes}</g>`;
}

/**
 * Render Night City arterial expressways, Bay bridges, and Morro Rock causeway.
 *
 * @returns {string}
 */
function renderHighwaysLayer() {
  return `
    <g class="ncm-svg-layer-highways" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <!-- Morro Rock Orbital Causeway Bridge -->
      <path d="M 545 875 L 850 875" class="ncm-svg-bridge" />
      <!-- Watson <-> City Center Bridges -->
      <path d="M 945 645 L 960 725" class="ncm-svg-bridge" />
      <path d="M 1110 640 L 1115 710" class="ncm-svg-bridge" />
      <!-- City Center <-> Westbrook Bridges -->
      <path d="M 1215 785 L 1305 785" class="ncm-svg-bridge" />
      <path d="M 1205 935 L 1315 935" class="ncm-svg-bridge" />
      <!-- City Center <-> Heywood Bridges -->
      <path d="M 970 1015 L 970 1085" class="ncm-svg-bridge" />
      <path d="M 1125 1015 L 1125 1085" class="ncm-svg-bridge" />

      <!-- Primary Ring Expressway -->
      <path
        d="M 885 225 L 1065 255 L 1265 385 L 1350 570 L 1355 780 L 1345 1010 L 1355 1235 L 1320 1425 L 1030 1435 L 875 1325 L 905 1075 L 935 885 L 920 650 L 820 465 Z"
        class="ncm-svg-highway-main"
      />
      <!-- East-West Trans-Bay Expressway -->
      <path
        d="M 410 875 L 875 875 L 1055 875 L 1355 865 L 1645 855 L 1915 845 L 2340 875"
        class="ncm-svg-highway-main"
      />
      <!-- North-South Badlands Highway 101 -->
      <path
        d="M 1030 45 L 1045 270 L 1055 565 L 1055 875 L 1075 1215 L 1090 1445 L 1125 1760"
        class="ncm-svg-highway-main"
      />
      <!-- Secondary District Arterials -->
      <path d="M 1265 385 L 1565 445 L 1820 535 L 2145 480 L 2340 365" class="ncm-svg-highway-sub" />
      <path d="M 1355 1065 L 1605 1170 L 1845 1295 L 2145 1355 L 2340 1445" class="ncm-svg-highway-sub" />
      <path d="M 1645 855 L 1690 1090 L 1735 1370 L 1715 1645 L 1695 1765" class="ncm-svg-highway-sub" />
      <path d="M 1320 1425 L 1465 1475 L 1655 1515 L 1945 1545" class="ncm-svg-highway-sub" />
      <path d="M 760 475 L 1055 545 L 1350 570 L 1655 615" class="ncm-svg-highway-sub" />
    </g>
  `;
}

/**
 * Render glowing NCART elevated metro rail loops & stations.
 *
 * @returns {string}
 */
function renderNcartLayer() {
  const stations = [
    [985, 315],
    [1015, 535],
    [1255, 515],
    [1045, 775],
    [1055, 920],
    [1415, 765],
    [1605, 865],
    [1110, 1210],
    [1290, 1185],
    [1545, 1190],
    [1725, 1365],
    [965, 1455],
    [455, 875],
  ];

  const stationNodes = stations
    .map(
      ([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="6" class="ncm-svg-ncart-station" />`,
    )
    .join("");

  return `
    <g class="ncm-svg-layer-ncart" fill="none">
      <!-- Core Loop -->
      <path
        d="M 985 315 Q 1005 425 1015 535 Q 1035 660 1045 775 L 1055 920 Q 1085 1070 1110 1210 Q 1200 1205 1290 1185 Q 1360 1015 1415 765 Q 1355 610 1255 515 Q 1125 395 985 315 Z"
        class="ncm-svg-ncart-line"
      />
      <!-- Orbital & Pacifica Spur -->
      <path d="M 455 875 L 1055 920" class="ncm-svg-ncart-spur" />
      <path d="M 1110 1210 Q 1040 1340 965 1455" class="ncm-svg-ncart-spur" />
      <!-- Westbrook & Santo Domingo Spur -->
      <path d="M 1415 765 Q 1525 815 1605 865 Q 1595 1030 1545 1190 Q 1635 1285 1725 1365" class="ncm-svg-ncart-spur" />
      ${stationNodes}
    </g>
  `;
}

/**
 * Render district titles, sub-district labels, ocean callout, and tactical map compass/HUD.
 *
 * @returns {string}
 */
function renderLabelsLayer() {
  const districtLabels = DISTRICTS.map((d) => {
    const title =
      globalThis.game?.i18n?.localize?.(d.labelKey) ?? d.id.toUpperCase();
    const subs = (d.subDistricts ?? [])
      .map(
        (sub) =>
          `<text x="${sub.x}" y="${sub.y}" class="ncm-svg-subdistrict">${sub.name}</text>`,
      )
      .join("");
    return `
      <g>
        <text
          x="${d.center.x}"
          y="${d.center.y}"
          class="ncm-svg-district-title"
          fill="${d.color}"
        >${title.toUpperCase()}</text>
        ${subs}
      </g>
    `;
  }).join("");

  return `
    <g class="ncm-svg-layer-labels" text-anchor="middle">
      <text x="395" y="425" class="ncm-svg-water-label">DEL CORONADO BAY</text>
      <text x="395" y="460" class="ncm-svg-water-sub">PACIFIC OCEAN // SECTOR WEST</text>
      <text x="360" y="1385" class="ncm-svg-water-sub">SOUTH BAY SHIPPING CHANNEL</text>
      ${districtLabels}
    </g>
  `;
}

/**
 * Render decorative tactical frame, compass rose, and metric scale bar.
 *
 * @returns {string}
 */
function renderTacticalHudDecor() {
  return `
    <g class="ncm-svg-hud-decor" pointer-events="none">
      <!-- Outer telemetry frame -->
      <rect x="20" y="20" width="${MAP_WIDTH - 40}" height="${MAP_HEIGHT - 40}" fill="none" class="ncm-svg-frame" />

      <!-- Top-left title block -->
      <g transform="translate(56, 72)">
        <text x="0" y="0" class="ncm-svg-brand">NIGHT CITY // FREE STATE OF NORTHERN CALIFORNIA</text>
        <text x="0" y="26" class="ncm-svg-brand-sub">NETWATCH &amp; NCPD TACTICAL GRID · DATATERM ATLAS v4.5</text>
      </g>

      <!-- Compass rose bottom-left -->
      <g transform="translate(135, 1650)">
        <circle cx="0" cy="0" r="46" class="ncm-svg-compass-ring" />
        <circle cx="0" cy="0" r="32" class="ncm-svg-compass-ring-inner" />
        <polygon points="0,-54 9,-12 -9,-12" fill="#ff003c" />
        <polygon points="0,54 7,12 -7,12" fill="#00f0ff" opacity="0.7" />
        <polygon points="54,0 12,7 12,-7" fill="#00f0ff" opacity="0.5" />
        <polygon points="-54,0 -12,7 -12,-7" fill="#00f0ff" opacity="0.5" />
        <text x="0" y="-62" text-anchor="middle" class="ncm-svg-compass-n">N</text>
      </g>

      <!-- Scale bar bottom-right -->
      <g transform="translate(2010, 1705)">
        <text x="0" y="-12" class="ncm-svg-scale-text">SCALE · 0 — 1 — 2 — 4 KM</text>
        <line x1="0" y1="0" x2="280" y2="0" class="ncm-svg-scale-line" />
        <line x1="0" y1="-8" x2="0" y2="8" class="ncm-svg-scale-line" />
        <line x1="70" y1="-5" x2="70" y2="5" class="ncm-svg-scale-line" />
        <line x1="140" y1="-7" x2="140" y2="7" class="ncm-svg-scale-line" />
        <line x1="280" y1="-8" x2="280" y2="8" class="ncm-svg-scale-line" />
      </g>
    </g>
  `;
}

/**
 * Generate the full Night City Tactical Vector Atlas SVG string.
 *
 * @param {object} [layers]
 * @param {boolean} [layers.grid=true]
 * @param {boolean} [layers.districts=true]
 * @param {boolean} [layers.highways=true]
 * @param {boolean} [layers.ncart=true]
 * @param {boolean} [layers.labels=true]
 * @returns {string}
 */
export function buildNightCitySvg(layers = {}) {
  const show = {
    grid: layers.grid !== false,
    districts: layers.districts !== false,
    highways: layers.highways !== false,
    ncart: layers.ncart !== false,
    labels: layers.labels !== false,
  };

  return `
    <svg
      class="ncm-vector-map"
      viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}"
      width="${MAP_WIDTH}"
      height="${MAP_HEIGHT}"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Night City Tactical Vector Atlas"
    >
      <defs>
        <radialGradient id="ncm-ocean-grad" cx="25%" cy="48%" r="78%">
          <stop offset="0%" stop-color="#0a1c2e" />
          <stop offset="55%" stop-color="#07111e" />
          <stop offset="100%" stop-color="#04070d" />
        </radialGradient>

        <pattern id="ncm-city-blocks" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#00f0ff" stroke-width="0.65" opacity="0.45" />
          <rect x="4" y="4" width="9" height="7" fill="#00f0ff" opacity="0.16" />
          <rect x="16" y="14" width="8" height="10" fill="#ff003c" opacity="0.12" />
        </pattern>

        <pattern id="ncm-dogtown-hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="16" stroke="#ff2a55" stroke-width="2" opacity="0.28" />
        </pattern>

        <filter id="ncm-neon-glow" x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- Ocean Base -->
      <rect x="0" y="0" width="${MAP_WIDTH}" height="${MAP_HEIGHT}" fill="url(#ncm-ocean-grad)" />

      <!-- Bathymetric Contour Ripples in Del Coronado Bay -->
      <g class="ncm-svg-bathymetry" fill="none">
        <path d="M 110 210 Q 520 340 615 690 T 595 1420 T 680 1775" />
        <path d="M 195 110 Q 585 265 675 670 T 655 1435 T 765 1780" />
        <ellipse cx="405" cy="885" rx="225" ry="245" />
        <ellipse cx="405" cy="885" rx="270" ry="290" opacity="0.55" />
      </g>

      <!-- Continental Landmass Underlay -->
      <path
        d="M 745 45 L 2375 45 L 2375 1765 L 690 1765 L 675 1620 L 695 1385 L 820 1355 L 825 1065 L 1255 1035 L 1270 675 L 845 670 L 670 520 L 695 295 Z"
        class="ncm-svg-landmass"
      />
      <!-- City Center Island Landmass -->
      <polygon
        points="852,698 1196,684 1252,835 1222,1026 898,1036 828,885"
        class="ncm-svg-landmass"
      />
      <!-- Morro Rock Island Landmass -->
      <polygon
        points="248,760 432,692 568,825 532,1038 346,1084 218,948"
        class="ncm-svg-landmass"
      />

      ${show.grid ? renderGridLayer() : ""}
      ${show.districts ? renderDistrictsLayer() : ""}
      ${show.highways ? renderHighwaysLayer() : ""}
      ${show.ncart ? renderNcartLayer() : ""}
      ${show.labels ? renderLabelsLayer() : ""}
      ${renderTacticalHudDecor()}
    </svg>
  `;
}
