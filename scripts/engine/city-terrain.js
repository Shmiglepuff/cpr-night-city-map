/**
 * Canonical 3D Night City Sculpted Ground, Recessed Del Coronado Bay & Canals,
 * 3D Harbor Seawalls, Badlands Topographic Relief, and Infinite-Zoom Urban
 * Street Micro-Detail Shaders.
 */

import {
  detectDistrict,
  MAP_PIXEL_HEIGHT,
  MAP_PIXEL_WIDTH,
  pixelToWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "./coords.js";

const OCEAN_VOID_HEX = 0x08131b;

/**
 * Deterministic smooth 2D value noise for canonical Badlands mesas & ridges.
 */
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbmMesa(x, z) {
  let v = 0;
  let amp = 0.55;
  let freq = 0.085;
  for (let i = 0; i < 4; i += 1) {
    v += amp * valueNoise2D(x * freq, z * freq);
    freq *= 2.05;
    amp *= 0.48;
  }
  // Subtle mesa terracing (characteristic Southern California / Night City Badlands!)
  const stepped = v * 0.72 + Math.floor(v * 5.0) / 5.0 * 0.28;
  return stepped;
}

/* -------------------------------------------------------------------------- */
/*  1. Canonical Terrain & Infinite-Zoom Urban Micro-Detail Shader            */
/* -------------------------------------------------------------------------- */

const CANONICAL_TERRAIN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormal;

  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CANONICAL_TERRAIN_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormal;

  void main() {
    // 5-tap adaptive unsharp mask eliminates close-up bilinear softness on streets & coastlines
    vec2 texel = vec2(1.0 / 1344.0, 1.0 / 756.0);
    vec3 c0 = texture2D(uMap, vUv).rgb;
    vec3 blur = 0.25 * (
      texture2D(uMap, vUv + vec2(texel.x, 0.0)).rgb +
      texture2D(uMap, vUv - vec2(texel.x, 0.0)).rgb +
      texture2D(uMap, vUv + vec2(0.0, texel.y)).rgb +
      texture2D(uMap, vUv - vec2(0.0, texel.y)).rgb
    );
    vec3 src = clamp(c0 + (c0 - blur) * 0.72, vec3(0.0), vec3(1.5));
    vec3 N = normalize(vNormal);

    float lum = dot(src, vec3(0.2126, 0.7152, 0.0722));
    vec3 col = mix(vec3(lum), src, 1.15) * 1.08;

    // 3D directional architectural lighting across hills & coastal seawalls
    vec3 sunDir = normalize(vec3(-0.56, 0.74, 0.44));
    float diff = clamp(dot(N, sunDir), 0.0, 1.0);
    float terrainShade = mix(0.68, 1.18, diff);
    col *= mix(1.0, terrainShade, smoothstep(0.02, 0.28, 1.0 - N.y));

    float camDist = length(cameraPosition - vWorldPos);

    // 1. Crisp illuminated golden-amber & coral Night City arterial highways + subtle transit sheen
    float warmth = clamp((src.r - src.b) * 2.5, 0.0, 1.0);
    float roadMask = smoothstep(0.07, 0.28, warmth) * smoothstep(0.04, 0.30, lum);
    float flowPulse = 0.86 + 0.14 * sin(vWorldPos.x * 0.38 + vWorldPos.z * 0.32 - uTime * 1.35);
    col += vec3(0.38, 0.19, 0.05) * roadMask * 0.46 * flowPulse;

    // 2. Subtle Infinite-Zoom Architectural Urban Paving (natural dark concrete feel, zero graph paper!)
    float isUrbanFlat = smoothstep(-0.025, 0.0, vWorldPos.y) * (1.0 - smoothstep(0.06, 0.28, vWorldPos.y));
    float isCitySurface = smoothstep(0.025, 0.09, lum);
    float nearDetail = (1.0 - smoothstep(28.0, 82.0, camDist)) * isUrbanFlat * isCitySurface;
    if (nearDetail > 0.01) {
      // Fine architectural dark asphalt/concrete micro-grain eliminating close-up bitmap blur
      float grain = fract(sin(dot(floor(vWorldPos.xz * 9.0), vec2(12.9898, 78.233))) * 43758.5453);
      float nonRoad = 1.0 - roadMask;
      col *= mix(1.0, 0.93 + grain * 0.13, nearDetail * nonRoad * 0.58);

      // Whisper-subtle architectural parcel seams strictly on urban concrete blocks
      vec2 blockUv = vWorldPos.xz * 0.36;
      vec2 blockCell = abs(fract(blockUv - 0.5) - 0.5) / max(fwidth(blockUv), vec2(0.0005));
      float blockLine = 1.0 - min(min(blockCell.x, blockCell.y), 1.0);
      col += vec3(0.022, 0.048, 0.064) * blockLine * nearDetail * nonRoad * 0.24;
    }

    // 3. Real 3D Waterfront Concrete Seawall & Canal Bulkhead Rim Lighting!
    float seawallMask = smoothstep(-0.52, -0.08, vWorldPos.y) * (1.0 - smoothstep(-0.03, 0.04, vWorldPos.y));
    float slopeMask = smoothstep(0.04, 0.30, 1.0 - N.y);
    float wallEdge = seawallMask * slopeMask;
    col = mix(col, vec3(0.11, 0.18, 0.24) * (0.72 + 0.5 * diff), wallEdge * 0.78);
    // Crisp architectural coastal bulkhead promenade edge right along water line
    float lipRim = exp(-pow((vWorldPos.y + 0.04) * 18.0, 2.0)) * slopeMask;
    col += vec3(0.18, 0.52, 0.64) * lipRim * 0.72;

    // 4. Crisp 3D Topographic Elevation Contour Lines on North Oak & Badlands Mesas!
    if (vWorldPos.y > 0.14) {
      float hillFade = smoothstep(0.14, 0.52, vWorldPos.y);
      float contourWave = abs(fract(vWorldPos.y * 1.6) - 0.5) / max(fwidth(vWorldPos.y * 1.6), 0.001);
      float contourLine = 1.0 - clamp(contourWave, 0.0, 1.0);
      col += vec3(0.32, 0.22, 0.10) * contourLine * hillFade * 0.42;
    }

    // 5. Seamless alpha border fade melting invisibly into #08131b ocean horizon
    float edgeFade =
      smoothstep(0.0, 0.065, vUv.x) * smoothstep(1.0, 0.935, vUv.x) *
      smoothstep(0.0, 0.065, vUv.y) * smoothstep(1.0, 0.935, vUv.y);

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, edgeFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* -------------------------------------------------------------------------- */
/*  2. Animated Midnight Del Coronado Bay & Canals Water Shader               */
/* -------------------------------------------------------------------------- */

const BAY_WATER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BAY_WATER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = vWorldPos.xz;
    // Organic non-orthogonal ocean wave directions (zero checkerboard grid artifacts!)
    float d1 = dot(p, vec2(0.31, 0.19)) + uTime * 0.48;
    float d2 = dot(p, vec2(-0.24, 0.38)) - uTime * 0.36;
    float d3 = dot(p, vec2(0.52, -0.44)) + uTime * 0.64;
    float d4 = dot(p, vec2(-0.68, -0.31)) - uTime * 0.52;

    float nx = (cos(d1) * 0.31 - cos(d2) * 0.24 + cos(d3) * 0.26 - cos(d4) * 0.22) * 0.045;
    float nz = (cos(d1) * 0.19 + cos(d2) * 0.38 - cos(d3) * 0.22 - cos(d4) * 0.14) * 0.045;
    float swell = (sin(d1) + sin(d2) * 0.7 + sin(d3) * 0.4) * 0.25;

    vec3 N = normalize(vec3(nx, 1.0, nz));
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.4);

    // Soft moonlight & distant downtown skyline reflection across Del Coronado Bay
    vec3 L = normalize(vec3(-0.48, 0.68, 0.52));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 56.0);

    vec3 deepWater = vec3(0.007, 0.024, 0.039);
    vec3 sheenCol = vec3(0.032, 0.125, 0.19);
    vec3 col = mix(deepWater, sheenCol, fresnel * 0.58 + clamp(swell * 0.08, 0.0, 0.1));
    col += vec3(0.18, 0.44, 0.56) * spec * 0.16;

    // Gentle warm skyline reflection strictly near downtown bayfront
    float cityDist = length(p - vec2(-8.0, 0.0));
    float cityReflect = exp(-cityDist * 0.028) * (0.55 + 0.45 * sin(d3));
    col += vec3(0.16, 0.08, 0.035) * cityReflect * 0.12;

    float edgeFade =
      smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x) *
      smoothstep(0.0, 0.07, vUv.y) * smoothstep(1.0, 0.93, vUv.y);

    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    // Semi-translucent so crisp painted bathymetric depth contours glow softly beneath the water!
    float alpha = (0.48 + fresnel * 0.24) * edgeFade;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* -------------------------------------------------------------------------- */
/*  3. Heightfield Extraction & Mesh Assembly                                 */
/* -------------------------------------------------------------------------- */

/**
 * Sample `mapImage` to sculpt real 3D recessed Del Coronado Bay & canals
 * (`y = -0.58`), perfectly flat concrete urban blocks (`y = 0.0`), and gentle
 * canonical 3D Badlands mesas / North Oak hills (`y = 0..4.0`).
 */
export function buildNightCityTerrain(THREE, mapTexture, mapImage) {
  const segX = 224;
  const segZ = 126;
  const cols = segX + 1;
  const rows = segZ + 1;

  // Read artwork pixels for accurate coastline, canal, road, and Badlands classification
  const sampleW = 280;
  const sampleH = 158;
  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(mapImage, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  // Known landmark flat zones in the Badlands (Solar Farm, Sunset Motel, Dakota's)
  const flatPads = [
    pixelToWorld(2298, 930), // Badlands Solar Farm
    pixelToWorld(2190, 860), // Dakota / East Outpost
    pixelToWorld(2440, 1020), // Sunset Motel
  ];

  const rawHeights = new Float32Array(cols * rows);
  const isWater = new Uint8Array(cols * rows);

  for (let r = 0; r < rows; r += 1) {
    const v = r / segZ; // 0 = north (top), 1 = south (bottom)
    const py = v * MAP_PIXEL_HEIGHT;
    const sy = Math.min(sampleH - 1, Math.max(0, Math.floor(v * sampleH)));

    for (let c = 0; c < cols; c += 1) {
      const u = c / segX; // 0 = west, 1 = east
      const px = u * MAP_PIXEL_WIDTH;
      const sx = Math.min(sampleW - 1, Math.max(0, Math.floor(u * sampleW)));

      const pIdx = (sy * sampleW + sx) * 4;
      const pr = data[pIdx];
      const pg = data[pIdx + 1];
      const pb = data[pIdx + 2];
      const lum = (pr + pg + pb) / 3;
      const warmth = pr - pb;
      const district = detectDistrict(px, py);

      const idx = r * cols + c;

      // Classify water: deep navy-teal ocean & city canals (never warm roads or land!)
      const isDarkBayPixel = lum < 29 && pb >= pr - 2 && warmth < 10;
      const isFarWestOcean = district === "bay" && lum < 44 && warmth < 12;
      const isCanalPixel =
        px < 1720 &&
        lum < 25 &&
        pb >= pr &&
        district !== "badlands" &&
        district !== "santo-domingo";

      if (isFarWestOcean || (isDarkBayPixel && px < 1640) || isCanalPixel) {
        isWater[idx] = 1;
        rawHeights[idx] = -0.62;
        continue;
      }

      // Sculpted 3D Badlands mesas & North Oak foothills strictly away from city & highways!
      if (px > 1760 && warmth < 18 && lum < 56) {
        const world = pixelToWorld(px, py);
        // Smooth east ramp starting past Westbrook/Santo Domingo urban rim
        const eastRamp = Math.max(0, Math.min(1, (px - 1780) / 260));
        // Keep a flat corridor around Badlands landmarks & solar farm
        let padFactor = 1;
        for (const pad of flatPads) {
          const d = Math.hypot(world.x - pad.x, world.z - pad.z);
          padFactor = Math.min(padFactor, Math.max(0, Math.min(1, (d - 7.5) / 8.0)));
        }
        // Keep subtle natural border taper at extreme map edges
        const edgeX = Math.min(1, Math.max(0, (1 - u) / 0.08));
        const edgeY = Math.min(1, Math.max(0, Math.min(v, 1 - v) / 0.08));

        const ridge = fbmMesa(world.x, world.z);
        const mesaH = Math.max(0, (ridge - 0.24) * 5.2) * eastRamp * padFactor * edgeX * edgeY;
        rawHeights[idx] = mesaH;
      } else {
        rawHeights[idx] = 0;
      }
    }
  }

  // Light smoothing strictly on water/seawall transitions & Badlands hills (keep urban deck crisp at 0.0!)
  const heights = new Float32Array(rawHeights);
  for (let r = 1; r < rows - 1; r += 1) {
    for (let c = 1; c < cols - 1; c += 1) {
      const idx = r * cols + c;
      if (rawHeights[idx] === 0 && !isWater[idx]) {
        // Keep flat city deck locked to y = 0.0 unless directly adjacent to water cliff
        const hasWaterNeighbor =
          isWater[idx - 1] || isWater[idx + 1] || isWater[idx - cols] || isWater[idx + cols];
        if (!hasWaterNeighbor) continue;
      }
      const avg =
        (rawHeights[idx] * 4 +
          rawHeights[idx - 1] +
          rawHeights[idx + 1] +
          rawHeights[idx - cols] +
          rawHeights[idx + cols]) /
        8;
      heights[idx] = rawHeights[idx] === 0 ? Math.min(0, avg) : avg;
    }
  }

  const terrainGeom = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT, segX, segZ);
  terrainGeom.rotateX(-Math.PI / 2);
  const posAttr = terrainGeom.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    posAttr.setY(i, heights[i]);
  }
  posAttr.needsUpdate = true;
  terrainGeom.computeVertexNormals();

  const terrainUniforms = {
    uMap: { value: mapTexture },
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.00145 },
  };
  const terrainMat = new THREE.ShaderMaterial({
    uniforms: terrainUniforms,
    vertexShader: CANONICAL_TERRAIN_VERTEX,
    fragmentShader: CANONICAL_TERRAIN_FRAGMENT,
    transparent: true,
    depthWrite: true,
  });

  const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
  terrainMesh.renderOrder = 1;

  // Shimmering midnight Del Coronado Bay & canals water plane at y = -0.32
  const waterGeom = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT);
  waterGeom.rotateX(-Math.PI / 2);
  const waterUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.00145 },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: BAY_WATER_VERTEX,
    fragmentShader: BAY_WATER_FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });

  const waterMesh = new THREE.Mesh(waterGeom, waterMat);
  waterMesh.position.y = -0.30;
  waterMesh.renderOrder = 2;

  const group = new THREE.Group();
  group.name = "NightCityCanonicalTerrain";
  group.add(terrainMesh);
  group.add(waterMesh);

  return {
    group,
    update(elapsed) {
      terrainUniforms.uTime.value = elapsed;
      waterUniforms.uTime.value = elapsed;
    },
    dispose() {
      terrainGeom.dispose();
      terrainMat.dispose();
      waterGeom.dispose();
      waterMat.dispose();
    },
  };
}
