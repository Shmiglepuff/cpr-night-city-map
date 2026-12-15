/**
 * High-Detail 12-Archetype Architectural 3D Night City Skyline Renderer:
 * - 12 distinct sculpted Cyberpunk 2077 / Blade Runner architectural archetypes
 *   with rooftop mechanical penthouses, parapets, HVAC units, helipads, cooling
 *   stacks, cantilevers, skybridges, buttresses & spires (NO plain boxes!).
 * - 4 clean monochromatic architectural facade finishes (smoked curtain-wall
 *   glass mullions, brutalist concrete cornice ribs, terraced urban ledges, and
 *   industrial ribbed metal) — spotless dark obsidian/graphite/titanium tones
 *   with ZERO mud, ZERO blue plastic, and ZERO noisy speckles.
 * - District-aware archetype distribution + restrained GPU-instanced rooftop
 *   architectural crown trim lights & aviation spire beacons.
 */

import { createSeededRng } from "./city-textures.js";
import {
  DEFAULT_DISTRICT_PALETTE,
  normalizeDistrictPalette,
} from "../state/district-palettes.js";

const OCEAN_VOID_HEX = 0x0f1a24;

/* -------------------------------------------------------------------------- */
/*  1. Clean Multi-Finish Architectural Obsidian-Graphite Shader              */
/* -------------------------------------------------------------------------- */

const ARCH_BUILDING_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vLocalY;
  varying vec3 vTint;

  void main() {
    vLocalY = position.y;
    #ifdef USE_INSTANCING
      mat4 instMat = modelMatrix * instanceMatrix;
      vNormal = normalize(mat3(instMat) * normal);
      vec4 worldPos = instMat * vec4(position, 1.0);
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #else
        vTint = vec3(1.0);
      #endif
    #else
      vNormal = normalize(mat3(modelMatrix) * normal);
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vTint = vec3(1.0);
    #endif
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ARCH_BUILDING_FRAGMENT = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uRoofColor;
  uniform vec3 uRimColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uFacadeStyle;
  uniform float uUseInstanceRim;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vLocalY;
  varying vec3 vTint;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.85);

    // Crisp sculptural studio lighting matching CDPR's 3D Night City promo map!
    vec3 keyDir = normalize(vec3(-0.58, 0.76, 0.42));
    vec3 fillDir = normalize(vec3(0.66, 0.42, -0.44));
    float keyLight = max(dot(N, keyDir), 0.0);
    float fillLight = max(dot(N, fillDir), 0.0);
    bool isRoof = N.y > 0.65;

    // Deep dramatic crevice Ambient Occlusion at street base + bright crown lift
    float baseAO = mix(0.28, 1.0, smoothstep(0.0, 0.28, clamp(vLocalY, 0.0, 1.0)));
    float heightLift = smoothstep(0.0, 1.0, clamp(vLocalY, 0.0, 1.0));

    vec3 baseCol = uBaseColor * vTint;
    vec3 roofCol = uRoofColor * vTint;
    vec3 rimCol = mix(uRimColor, mix(vTint, vec3(1.0), 0.42), uUseInstanceRim);

    vec3 col;
    if (isRoof) {
      // Bright luminous architectural rooftops catching overhead light
      col = roofCol * (0.74 + keyLight * 0.42) * mix(0.84, 1.15, heightLift);
      col += rimCol * fresnel * 0.24;
    } else {
      // Deep sculpted shadow side vs luminous sunlit facade
      float shade = 0.24 + keyLight * 0.88 + fillLight * 0.22;
      col = baseCol * shade * baseAO * mix(0.66, 1.22, heightLift);

      float horiz = abs(N.x) > abs(N.z) ? vWorldPos.z : vWorldPos.x;

      if (uFacadeStyle < 0.5) {
        // Style 0: Corporate Curtain-Wall Glass (crisp vertical mullions + sleek floor bands)
        float fy = abs(fract(vWorldPos.y * 2.3) - 0.5);
        float fx = abs(fract(horiz * 3.4) - 0.5);
        float spandrel = smoothstep(0.0, 0.14, fy);
        float mullion = smoothstep(0.0, 0.12, fx);
        col *= mix(0.76, 1.08, spandrel * 0.65 + mullion * 0.35);
        vec3 H = normalize(keyDir + V);
        float glassSpec = pow(max(dot(N, H), 0.0), 22.0);
        col += rimCol * glassSpec * 0.28 * spandrel;
      } else if (uFacadeStyle < 1.5) {
        // Style 1: Ribbed Brutalist Concrete (deep horizontal cornice bands)
        float fy = fract(vWorldPos.y * 1.5);
        float ledge = smoothstep(0.0, 0.15, fy) * (1.0 - smoothstep(0.80, 0.96, fy));
        float panel = smoothstep(0.0, 0.08, abs(fract(horiz * 1.6) - 0.5));
        col *= mix(0.72, 1.08, ledge) * mix(0.90, 1.03, panel);
      } else if (uFacadeStyle < 2.5) {
        // Style 2: Terraced Urban Residential/Commercial (crisp balcony bays)
        float fy = fract(vWorldPos.y * 2.6);
        float bay = smoothstep(0.08, 0.24, fy) * (1.0 - smoothstep(0.72, 0.88, fy));
        float divider = smoothstep(0.0, 0.10, abs(fract(horiz * 2.2) - 0.5));
        col *= mix(0.74, 1.08, bay) * mix(0.86, 1.04, divider);
      } else {
        // Style 3: Industrial Ribbed Steel & Concrete
        float rib = 0.5 + 0.5 * sin(horiz * 16.0);
        float band = smoothstep(0.0, 0.12, abs(fract(vWorldPos.y * 1.1) - 0.5));
        col *= mix(0.82, 1.08, rib) * mix(0.84, 1.04, band);
      }

      // Subtle warm electric-yellow highway reflection kissing the street-level base
      float yellowBounce = exp(-max(vWorldPos.y, 0.0) * 1.15) * (0.4 + 0.6 * fillLight);
      col += vec3(0.95, 0.86, 0.12) * yellowBounce * 0.09;

      // Crisp luminous Fresnel edge highlight matching the building's district hue!
      col += rimCol * fresnel * (uFacadeStyle < 0.5 ? 0.30 : 0.22) * (0.45 + 0.55 * heightLift);
    }

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Create a luminous CDPR 3D architectural `ShaderMaterial` with configurable
 * facade finish (`0`=glass, `1`=brutalist, `2`=terraced, `3`=industrial).
 */
export function createHoloArchMaterial(
  THREE,
  {
    baseColor = 0x1aa8a6,
    roofColor = 0x5ffce6,
    rimColor = 0x86fff0,
    facadeStyle = 0,
    useInstanceRim = false,
  } = {},
) {
  const uniforms = {
    uBaseColor: { value: new THREE.Color(baseColor) },
    uRoofColor: { value: new THREE.Color(roofColor) },
    uRimColor: { value: new THREE.Color(rimColor) },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.0014 },
    uFacadeStyle: { value: facadeStyle },
    uUseInstanceRim: { value: useInstanceRim ? 1.0 : 0.0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: ARCH_BUILDING_VERTEX,
    fragmentShader: ARCH_BUILDING_FRAGMENT,
    transparent: false,
    depthWrite: true,
  });
  return {
    material,
    uniforms,
    setMapTexture() {},
  };
}

/* -------------------------------------------------------------------------- */
/*  2. 12 Intricate Sculpted Cyberpunk Architectural Archetype Geometries     */
/* -------------------------------------------------------------------------- */

function mergePartGeometries(THREE, parts) {
  const nonIndexed = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    positions.set(pos, offset);
    normals.set(norm, offset);
    offset += pos.length;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  return merged;
}

function boxPart(THREE, w, h, d, ox = 0, oy = 0, oz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(ox, oy + h / 2, oz);
  return g;
}

function cylPart(THREE, rt, rb, h, segs, ox = 0, oy = 0, oz = 0, rotY = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (rotY) g.rotateY(rotY);
  g.translate(ox, oy + h / 2, oz);
  return g;
}

function parapetRing(THREE, w, d, h, t, oy, ox = 0, oz = 0) {
  return [
    boxPart(THREE, w, h, t, ox, oy, oz + (d - t) / 2),
    boxPart(THREE, w, h, t, ox, oy, oz - (d - t) / 2),
    boxPart(THREE, t, h, d - t * 2, ox + (w - t) / 2, oy, oz),
    boxPart(THREE, t, h, d - t * 2, ox - (w - t) / 2, oy, oz),
  ];
}

/**
 * Build 12 distinct, high-detail architectural Cyberpunk building archetypes
 * with real rooftop silhouettes (parapets, HVAC chillers, penthouses, helipads,
 * buttresses, overhangs, skybridges, cooling stacks & antennas).
 */
function createSkyscraperArchetypes(THREE) {
  // 0: Corporate Blade Tower (external structural corner fins + parapet + HVAC + twin spires)
  const corporateBlade = mergePartGeometries(THREE, [
    boxPart(THREE, 1.0, 0.2, 0.96, 0, 0, 0),
    boxPart(THREE, 0.74, 0.56, 0.72, 0, 0.2, 0),
    // 4 external structural vertical corner buttress fins
    boxPart(THREE, 0.11, 0.78, 0.11, -0.36, 0.0, -0.35),
    boxPart(THREE, 0.11, 0.78, 0.11, 0.36, 0.0, -0.35),
    boxPart(THREE, 0.11, 0.78, 0.11, -0.36, 0.0, 0.35),
    boxPart(THREE, 0.11, 0.78, 0.11, 0.36, 0.0, 0.35),
    // Stepped upper crown + parapet + rooftop penthouse + twin antennas
    boxPart(THREE, 0.54, 0.18, 0.54, 0, 0.76, 0),
    ...parapetRing(THREE, 0.56, 0.56, 0.035, 0.04, 0.94),
    boxPart(THREE, 0.24, 0.05, 0.2, -0.08, 0.94, 0.06),
    cylPart(THREE, 0.015, 0.028, 0.14, 6, 0.14, 0.94, -0.1),
    cylPart(THREE, 0.012, 0.02, 0.09, 6, 0.04, 0.94, -0.14),
  ]);

  // 1: Cyberpunk Slanted Wedge Skyscraper (chamfered diagonal crown + side wing + spire)
  const wedgeTop = new THREE.CylinderGeometry(0.18, 0.52, 0.24, 4);
  wedgeTop.rotateY(Math.PI / 4);
  wedgeTop.scale(1.0, 1.0, 0.88);
  wedgeTop.translate(-0.04, 0.74 + 0.12, 0);
  const slantedWedge = mergePartGeometries(THREE, [
    boxPart(THREE, 0.96, 0.18, 0.92, 0, 0, 0),
    boxPart(THREE, 0.76, 0.56, 0.68, -0.04, 0.18, 0),
    wedgeTop,
    // Sculpted stepped side elevator/mechanical wing
    boxPart(THREE, 0.24, 0.68, 0.42, 0.36, 0.0, -0.08),
    boxPart(THREE, 0.14, 0.08, 0.24, 0.36, 0.68, -0.08),
    // Tall offset communication needle
    cylPart(THREE, 0.015, 0.03, 0.16, 6, 0.36, 0.76, -0.08),
  ]);

  // 2: Stepped Brutalist Ziggurat Arcology (4 tiers + corner shafts + rooftop chillers)
  const steppedZiggurat = mergePartGeometries(THREE, [
    boxPart(THREE, 1.04, 0.24, 1.0, 0, 0, 0),
    boxPart(THREE, 0.84, 0.24, 0.82, 0, 0.24, 0),
    boxPart(THREE, 0.64, 0.24, 0.64, 0, 0.48, 0),
    boxPart(THREE, 0.44, 0.18, 0.46, 0, 0.72, 0),
    ...parapetRing(THREE, 0.46, 0.48, 0.03, 0.04, 0.90),
    // Side vertical utility cores
    boxPart(THREE, 0.14, 0.64, 0.18, -0.42, 0.0, 0),
    boxPart(THREE, 0.14, 0.64, 0.18, 0.42, 0.0, 0),
    // Rooftop HVAC chiller boxes
    boxPart(THREE, 0.14, 0.055, 0.12, -0.08, 0.90, -0.06),
    boxPart(THREE, 0.14, 0.055, 0.12, 0.09, 0.90, 0.07),
  ]);

  // 3: Twin-Tower Double Skybridge Complex (asymmetric towers + 2 skybridges + helipad)
  const twinSkybridge = mergePartGeometries(THREE, [
    boxPart(THREE, 1.04, 0.16, 0.88, 0, 0, 0),
    boxPart(THREE, 0.38, 0.82, 0.68, -0.28, 0.16, 0),
    boxPart(THREE, 0.38, 0.66, 0.68, 0.28, 0.16, 0),
    // Twin elevated skybridges at mid & upper levels
    boxPart(THREE, 0.24, 0.07, 0.30, 0, 0.42, 0),
    boxPart(THREE, 0.24, 0.07, 0.26, 0, 0.68, 0),
    // Rooftop helipad ring on taller west tower + HVAC on east tower
    cylPart(THREE, 0.17, 0.18, 0.03, 12, -0.28, 0.98, 0),
    boxPart(THREE, 0.20, 0.05, 0.24, 0.28, 0.82, 0.04),
    cylPart(THREE, 0.014, 0.024, 0.12, 6, 0.28, 0.87, -0.14),
  ]);

  // 4: Ribbed Octagonal Brutalist Megablock (flared piers + mid sky-terrace + dome cap)
  const octagonalMegablock = mergePartGeometries(THREE, [
    cylPart(THREE, 0.54, 0.58, 0.30, 8, 0, 0, 0),
    cylPart(THREE, 0.44, 0.47, 0.10, 8, 0, 0.30, 0), // Recessed terrace ring
    cylPart(THREE, 0.49, 0.51, 0.36, 8, 0, 0.40, 0),
    cylPart(THREE, 0.34, 0.42, 0.14, 8, 0, 0.76, 0),
    cylPart(THREE, 0.22, 0.26, 0.08, 8, 0, 0.90, 0),
    // 4 external structural concrete buttress columns
    boxPart(THREE, 0.12, 0.76, 0.12, 0.48, 0, 0),
    boxPart(THREE, 0.12, 0.76, 0.12, -0.48, 0, 0),
    boxPart(THREE, 0.12, 0.76, 0.12, 0, 0, 0.48),
    boxPart(THREE, 0.12, 0.76, 0.12, 0, 0, -0.48),
  ]);

  // 5: Cantilevered Overhang Cyberpunk Monolith (narrow core + dramatic overhanging upper block + helipad)
  const cantileveredMonolith = mergePartGeometries(THREE, [
    boxPart(THREE, 0.92, 0.14, 0.86, 0, 0, 0),
    boxPart(THREE, 0.52, 0.42, 0.54, -0.14, 0.14, 0), // Recessed central spine
    // Dramatic cantilevered overhanging upper corporate deck!
    boxPart(THREE, 0.94, 0.34, 0.78, 0.04, 0.56, 0),
    ...parapetRing(THREE, 0.94, 0.78, 0.035, 0.045, 0.90, 0.04, 0),
    // External diagonal-stepped support pillar under overhang
    boxPart(THREE, 0.14, 0.44, 0.16, 0.36, 0.14, -0.22),
    boxPart(THREE, 0.14, 0.44, 0.16, 0.36, 0.14, 0.22),
    // Rooftop helipad & mechanical housing
    cylPart(THREE, 0.22, 0.24, 0.035, 12, 0.18, 0.90, 0),
    boxPart(THREE, 0.24, 0.08, 0.42, -0.24, 0.90, 0),
  ]);

  // 6: Pagoda-Terraced Japantown / Westbrook Tower (stepped overhanging eaves + elevator core)
  const pagodaTerraced = mergePartGeometries(THREE, [
    boxPart(THREE, 0.98, 0.18, 0.94, 0, 0, 0),
    boxPart(THREE, 1.04, 0.035, 1.0, 0, 0.18, 0), // Wide architectural cornice eave
    boxPart(THREE, 0.82, 0.24, 0.78, 0, 0.215, 0),
    boxPart(THREE, 0.88, 0.035, 0.84, 0, 0.455, 0),
    boxPart(THREE, 0.66, 0.24, 0.64, 0, 0.49, 0),
    boxPart(THREE, 0.72, 0.035, 0.70, 0, 0.73, 0),
    boxPart(THREE, 0.46, 0.18, 0.48, -0.04, 0.765, 0),
    boxPart(THREE, 0.20, 0.06, 0.24, 0.04, 0.945, -0.04),
    // Offset glass/concrete side elevator tower
    boxPart(THREE, 0.18, 0.86, 0.22, 0.36, 0.0, 0.22),
  ]);

  // 7: L-Shaped Urban Courtyard Apartment Block (real city courtyard + stairhead + water tower)
  const lShapedCourtyard = mergePartGeometries(THREE, [
    boxPart(THREE, 1.04, 0.62, 0.42, 0, 0, -0.28), // North wing
    boxPart(THREE, 0.44, 0.78, 0.62, -0.30, 0, 0.18), // Taller West wing
    boxPart(THREE, 0.48, 0.20, 0.46, 0.22, 0, 0.16), // Low courtyard commercial annex
    // Parapets on both wings
    ...parapetRing(THREE, 1.04, 0.42, 0.035, 0.04, 0.62, 0, -0.28),
    ...parapetRing(THREE, 0.44, 0.62, 0.035, 0.04, 0.78, -0.30, 0.18),
    // Rooftop stairwell penthouse + cylindrical rooftop water tank + HVAC
    boxPart(THREE, 0.20, 0.09, 0.22, -0.30, 0.78, 0.22),
    cylPart(THREE, 0.085, 0.085, 0.11, 10, 0.28, 0.62, -0.28),
    boxPart(THREE, 0.16, 0.06, 0.14, -0.06, 0.62, -0.28),
  ]);

  // 8: Industrial Refinery / Warehouse Hall (3 ribbed factory roof bays + twin smokestacks + silo)
  const industrialFactory = mergePartGeometries(THREE, [
    boxPart(THREE, 1.06, 0.48, 0.88, -0.02, 0, 0.04),
    // 3 raised sawtooth industrial skylight roof bays
    boxPart(THREE, 0.96, 0.12, 0.18, -0.02, 0.48, -0.22),
    boxPart(THREE, 0.96, 0.12, 0.18, -0.02, 0.48, 0.04),
    boxPart(THREE, 0.96, 0.12, 0.18, -0.02, 0.48, 0.30),
    // Twin tall industrial exhaust stacks
    cylPart(THREE, 0.055, 0.08, 0.96, 10, 0.34, 0, -0.34),
    cylPart(THREE, 0.055, 0.08, 0.82, 10, 0.14, 0, -0.34),
    // Cylindrical side chemical storage silo
    cylPart(THREE, 0.18, 0.18, 0.56, 12, -0.38, 0, -0.32),
  ]);

  // 9: Hexagonal Glass-Prism Corporate Spire (6-sided stepped megacorp tower + spire)
  const hexPrismSpire = mergePartGeometries(THREE, [
    cylPart(THREE, 0.52, 0.56, 0.20, 6, 0, 0, 0),
    cylPart(THREE, 0.44, 0.46, 0.52, 6, 0, 0.20, 0),
    cylPart(THREE, 0.30, 0.38, 0.18, 6, 0, 0.72, 0),
    cylPart(THREE, 0.16, 0.24, 0.08, 6, 0, 0.90, 0),
    cylPart(THREE, 0.016, 0.032, 0.16, 6, 0, 0.98, 0),
    // 3 tall external structural blade fins around hex body
    boxPart(THREE, 0.08, 0.74, 0.14, 0.42, 0, 0),
    boxPart(THREE, 0.08, 0.74, 0.14, -0.42, 0, 0),
    boxPart(THREE, 0.14, 0.68, 0.08, 0, 0, 0.40),
  ]);

  // 10: Offset Twin-Slab Courtyard Complex (retail podium + two rotated/offset slabs + cooling units)
  const offsetSlabs = mergePartGeometries(THREE, [
    boxPart(THREE, 1.04, 0.20, 1.0, 0, 0, 0),
    boxPart(THREE, 0.46, 0.72, 0.42, -0.22, 0.20, -0.22),
    boxPart(THREE, 0.48, 0.58, 0.44, 0.20, 0.20, 0.22),
    boxPart(THREE, 0.28, 0.07, 0.28, 0, 0.52, 0), // Diagonal corner link
    ...parapetRing(THREE, 0.46, 0.42, 0.03, 0.035, 0.92, -0.22, -0.22),
    ...parapetRing(THREE, 0.48, 0.44, 0.03, 0.035, 0.78, 0.20, 0.22),
    boxPart(THREE, 0.18, 0.06, 0.16, -0.22, 0.92, -0.22),
    cylPart(THREE, 0.08, 0.08, 0.07, 10, 0.24, 0.78, 0.22),
  ]);

  // 11: Brutalist Data-Center Bunker Fortress (tapered battered walls + cooling fins + comms mast)
  const dataBunker = mergePartGeometries(THREE, [
    cylPart(THREE, 0.54, 0.66, 0.46, 4, 0, 0, 0, Math.PI / 4),
    boxPart(THREE, 0.72, 0.26, 0.72, 0, 0.46, 0),
    // 4 raised armored cooling radiator fins across the roof
    boxPart(THREE, 0.62, 0.08, 0.07, 0, 0.72, -0.22),
    boxPart(THREE, 0.62, 0.08, 0.07, 0, 0.72, -0.07),
    boxPart(THREE, 0.62, 0.08, 0.07, 0, 0.72, 0.08),
    boxPart(THREE, 0.62, 0.08, 0.07, 0, 0.72, 0.23),
    // Armored comms mast + radar dome
    cylPart(THREE, 0.02, 0.04, 0.24, 6, -0.24, 0.72, -0.24),
    cylPart(THREE, 0.10, 0.12, 0.08, 10, 0.22, 0.72, 0.20),
  ]);

  return [
    { geom: corporateBlade, style: 0, crownY: 0.94, crownScale: 0.57, spireY: 1.08, spireX: 0.14, spireZ: -0.1 },
    { geom: slantedWedge, style: 0, crownY: 0.74, crownScale: 0.78, spireY: 0.92, spireX: 0.36, spireZ: -0.08 },
    { geom: steppedZiggurat, style: 1, crownY: 0.90, crownScale: 0.47, spireY: 0 },
    { geom: twinSkybridge, style: 0, crownY: 0.98, crownScale: 0.39, spireY: 0.99, spireX: 0.28, spireZ: -0.14 },
    { geom: octagonalMegablock, style: 1, crownY: 0.76, crownScale: 0.72, spireY: 0 },
    { geom: cantileveredMonolith, style: 1, crownY: 0.90, crownScale: 0.95, spireY: 0 },
    { geom: pagodaTerraced, style: 2, crownY: 0.75, crownScale: 0.72, spireY: 0 },
    { geom: lShapedCourtyard, style: 2, crownY: 0, crownScale: 0, spireY: 0 },
    { geom: industrialFactory, style: 3, crownY: 0, crownScale: 0, spireY: 0 },
    { geom: hexPrismSpire, style: 0, crownY: 0.72, crownScale: 0.66, spireY: 1.14, spireX: 0, spireZ: 0 },
    { geom: offsetSlabs, style: 2, crownY: 0, crownScale: 0, spireY: 0 },
    { geom: dataBunker, style: 1, crownY: 0, crownScale: 0, spireY: 0 },
  ];
}

/**
 * Pick an authentic district-appropriate archetype index (`0..11`) for a building.
 */
function pickDistrictArchetype(b, rng) {
  const r = rng();
  const dist = b.district || "city-center";

  if (dist === "city-center") {
    if (b.h >= 5.0) {
      if (r < 0.26) return 0; // Corporate Blade
      if (r < 0.48) return 1; // Slanted Wedge
      if (r < 0.66) return 9; // Hex Prism Spire
      if (r < 0.82) return 3; // Twin Skybridge
      return 5; // Cantilevered Monolith
    }
    if (r < 0.25) return 2;
    if (r < 0.50) return 5;
    if (r < 0.75) return 0;
    return 10;
  }

  if (dist === "westbrook") {
    if (r < 0.28) return 6; // Pagoda-Terraced Japantown
    if (r < 0.48) return 2; // Stepped Ziggurat
    if (r < 0.66) return 5; // Cantilevered
    if (r < 0.84) return 10; // Offset Slabs
    return 1;
  }

  if (dist === "watson") {
    if (b.z < -30 && r < 0.45) return 8; // Northside industrial warehouses!
    if (r < 0.22) return 7; // L-Shaped Courtyard
    if (r < 0.42) return 4; // Octagonal Megablock
    if (r < 0.62) return 10; // Offset Slabs
    if (r < 0.80) return 11; // Data Bunker
    return 2;
  }

  if (dist === "heywood") {
    if (r < 0.26) return 7; // L-Shaped Apartments
    if (r < 0.48) return 6; // Terraced
    if (r < 0.68) return 10; // Offset Slabs
    if (r < 0.84) return 2; // Ziggurat
    return 3; // Twin Skybridge
  }

  // Santo Domingo, Dogtown, Pacifica: industrial, brutalist & dense urban mix
  if (r < 0.30) return 8; // Industrial Factory Hall
  if (r < 0.55) return 11; // Brutalist Bunker
  if (r < 0.78) return 7; // L-Shaped Courtyard
  if (r < 0.92) return 10; // Offset Slabs
  return 4; // Octagonal Megablock
}

/**
 * Build the 12-archetype sculpted architectural 3D Night City skyline + subtle
 * GPU-instanced rooftop crown accent strips & tall-spire aviation beacons.
 */
export function buildInstancedSkyline(THREE, buildingList, initialPalette = null) {
  const group = new THREE.Group();
  group.name = "NightCityArchitecturalSkyline";

  if (buildingList.length === 0) {
    return {
      group,
      count: 0,
      applyDistrictPalette: () => {},
      setMapTexture: () => {},
      update: () => {},
      dispose: () => {},
    };
  }

  const archetypes = createSkyscraperArchetypes(THREE);

  // Neutral luminance base shaders so per-district `instanceColor` drives EVERY district hue cleanly!
  const styleMaterials = [
    // 0: Corporate Curtain-Wall Glass
    createHoloArchMaterial(THREE, {
      baseColor: 0x829096,
      roofColor: 0xf4fafc,
      rimColor: 0xffffff,
      facadeStyle: 0,
      useInstanceRim: true,
    }),
    // 1: Brutalist Architectural Concrete
    createHoloArchMaterial(THREE, {
      baseColor: 0x7c868c,
      roofColor: 0xe6eff4,
      rimColor: 0xffffff,
      facadeStyle: 1,
      useInstanceRim: true,
    }),
    // 2: Urban Terraced Concrete/Steel
    createHoloArchMaterial(THREE, {
      baseColor: 0x889298,
      roofColor: 0xf6fbfd,
      rimColor: 0xffffff,
      facadeStyle: 2,
      useInstanceRim: true,
    }),
    // 3: Industrial Ribbed Steel & Docks
    createHoloArchMaterial(THREE, {
      baseColor: 0x6f7c84,
      roofColor: 0xd6e4ec,
      rimColor: 0xffffff,
      facadeStyle: 3,
      useInstanceRim: true,
    }),
  ];

  const buckets = archetypes.map(() => []);
  const rng = createSeededRng(207799);
  const crownSpecs = [];
  const beaconSpecs = [];

  for (const b of buildingList) {
    const idx = pickDistrictArchetype(b, rng);
    const arch = archetypes[idx];
    // Deterministic per-building luminance variation (`0.84..1.14`) so neighboring towers pop!
    const shade = 0.84 + rng() * 0.30;
    buckets[idx].push({ ...b, shade });

    // Restrained electric Cyberpunk Yellow & Crimson architectural roof accents
    if (b.h >= 5.6 && arch.crownY > 0 && rng() < 0.18) {
      crownSpecs.push({
        x: b.x,
        y: b.h * arch.crownY,
        z: b.z,
        w: b.w * arch.crownScale,
        d: b.d * arch.crownScale,
        rotY: b.rotY,
        color: rng() < 0.72 ? 0xfcee0a : 0xff2844,
      });
    }

    // Tiny subtle crimson aviation beacon on tall skyscraper spires
    if (b.h >= 6.4 && arch.spireY > 0 && rng() < 0.45) {
      const cosR = Math.cos(b.rotY);
      const sinR = Math.sin(b.rotY);
      const ox = (arch.spireX || 0) * b.w;
      const oz = (arch.spireZ || 0) * b.d;
      beaconSpecs.push({
        x: b.x + ox * cosR + oz * sinR,
        y: b.h * arch.spireY + 0.05,
        z: b.z - ox * sinR + oz * cosR,
      });
    }
  }

  const color = new THREE.Color();
  const dummy = new THREE.Object3D();
  const instancedBuckets = [];

  buckets.forEach((list, idx) => {
    if (list.length === 0) return;
    const arch = archetypes[idx];
    const mat = styleMaterials[arch.style].material;
    const mesh = new THREE.InstancedMesh(arch.geom, mat, list.length);
    list.forEach((b, i) => {
      dummy.position.set(b.x, 0.01, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    instancedBuckets.push({ mesh, list });
  });

  const applyDistrictPalette = (paletteInput) => {
    const palette = normalizeDistrictPalette(paletteInput ?? DEFAULT_DISTRICT_PALETTE);
    const districtColors = new Map();
    for (const [id, hex] of Object.entries(palette)) {
      districtColors.set(id, new THREE.Color(hex));
    }
    const fallback = districtColors.get("city-center") ?? new THREE.Color(0x42f8e0);

    for (const { mesh, list } of instancedBuckets) {
      for (let i = 0; i < list.length; i += 1) {
        const b = list[i];
        const base = districtColors.get(b.district) ?? fallback;
        color.copy(base).multiplyScalar(b.shade);
        mesh.setColorAt(i, color);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };

  applyDistrictPalette(initialPalette);

  const extraDisposables = [];

  // Single instanced draw call for restrained hairline rooftop architectural crown lights
  if (crownSpecs.length > 0) {
    const crownGeom = new THREE.BoxGeometry(1.0, 0.075, 1.0);
    const crownMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const crownMesh = new THREE.InstancedMesh(crownGeom, crownMat, crownSpecs.length);
    crownSpecs.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.rotY, 0);
      dummy.scale.set(c.w, 1, c.d);
      dummy.updateMatrix();
      crownMesh.setMatrixAt(i, dummy.matrix);
      color.setHex(c.color);
      crownMesh.setColorAt(i, color);
    });
    crownMesh.instanceMatrix.needsUpdate = true;
    if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
    group.add(crownMesh);
    extraDisposables.push(crownGeom, crownMat);
  }

  // Single instanced draw call for tiny crimson aviation beacons atop tall antennas
  if (beaconSpecs.length > 0) {
    const bGeom = new THREE.SphereGeometry(0.08, 6, 6);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xff3b58 });
    const bMesh = new THREE.InstancedMesh(bGeom, bMat, beaconSpecs.length);
    beaconSpecs.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
    });
    bMesh.instanceMatrix.needsUpdate = true;
    group.add(bMesh);
    extraDisposables.push(bGeom, bMat);
  }

  return {
    group,
    count: buildingList.length,
    applyDistrictPalette,
    setMapTexture() {},
    update() {},
    dispose() {
      for (const a of archetypes) a.geom.dispose();
      for (const m of styleMaterials) m.material.dispose();
      for (const d of extraDisposables) d.dispose();
    },
  };
}

/**
 * Clean no-op traffic layer (keeps the architectural skyline clutter-free).
 */
export function buildNightCityTraffic(THREE) {
  const group = new THREE.Group();
  group.name = "NightCityTraffic";
  return {
    group,
    update() {},
    dispose() {},
  };
}
