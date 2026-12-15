/**
 * Official CDPR Cyberpunk 2077 Promo-Map 3D Diorama Ground & Terrain Renderer:
 * - Deep velvety midnight-slate Del Coronado Bay & canals (`#101b26`) with subtle
 *   tactical micro-dot water shimmer.
 * - Brilliant electric Cyberpunk Yellow (`#fcee0a` / `#ffe94a`) illuminated
 *   expressways, cloverleafs, arterial avenues, and winding desert highways
 *   extracted at razor-sharp 4K resolution from `assets/night-city-map.jpg`.
 * - Sculpted 3D Badlands & North Oak mountain ridges (`y = 0..7.2`) wrapped in
 *   crisp glowing cobalt-indigo topographic wireframe mesh lines (`#2f56a6`),
 *   matching the iconic CDPR Night City collector's diorama map!
 */

import {
  detectDistrict,
  MAP_PIXEL_HEIGHT,
  MAP_PIXEL_WIDTH,
  pixelToWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "./coords.js";

const OCEAN_VOID_HEX = 0x0f1a24;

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

function fbmMountain(x, z) {
  let v = 0;
  let amp = 0.52;
  let freq = 0.055;
  for (let i = 0; i < 4; i += 1) {
    v += amp * valueNoise2D(x * freq, z * freq);
    freq *= 2.08;
    amp *= 0.48;
  }
  return v;
}

const DIORAMA_TERRAIN_VERTEX = /* glsl */ `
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

const DIORAMA_TERRAIN_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uMode; // 0.0 = CDPR Turquoise/Yellow Diorama, 1.0 = True-color 4K Satellite/Tactical
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormal;

  void main() {
    vec3 src = texture2D(uMap, vUv).rgb;
    vec3 N = normalize(vNormal);
    float camDist = length(cameraPosition - vWorldPos);
    float lum = dot(src, vec3(0.2126, 0.7152, 0.0722));

    vec3 col;

    if (uMode > 0.5) {
      // Optional true-color 4K Satellite / Tactical mode via layer switcher
      col = src;
    } else {
      // === OFFICIAL CDPR CYBERPUNK 2077 3D DIORAMA PALETTE ===
      float warmth = clamp((src.r - src.b) * 2.6, 0.0, 1.0);
      float sat = max(max(src.r, src.g), src.b) - min(min(src.r, src.g), src.b);

      // Classify water vs flat urban deck vs Badlands wireframe mountain relief
      float isHill = smoothstep(0.12, 0.85, vWorldPos.y);
      float isWater = (1.0 - isHill) * (1.0 - smoothstep(0.025, 0.085, lum)) * (1.0 - smoothstep(0.04, 0.14, warmth));
      float isLand = (1.0 - isWater) * (1.0 - isHill);

      // 1. Deep velvety dark slate-blue Del Coronado Bay water with whisper-subtle tactical dots
      vec3 bayCol = vec3(0.013, 0.028, 0.044);
      vec2 dotUv = fract(vWorldPos.xz * 0.85) - 0.5;
      float microDot = 1.0 - smoothstep(0.04, 0.095, length(dotUv));
      bayCol += vec3(0.008, 0.024, 0.038) * microDot * 0.36;

      // 2. Dark obsidian-teal urban ground with crisp luminous cyan block footprints
      vec3 urbanBase = vec3(0.008, 0.020, 0.032);
      float blockMask = smoothstep(0.04, 0.24, lum) * (1.0 - smoothstep(0.16, 0.42, warmth));
      vec3 urbanCol = mix(urbanBase, vec3(0.024, 0.155, 0.175), blockMask * 0.85);
      // Highlight concrete docks, runways & piers softly in crisp luminous pale teal
      float lightGrey = smoothstep(0.16, 0.42, lum) * (1.0 - smoothstep(0.04, 0.14, sat));
      urbanCol += vec3(0.055, 0.25, 0.27) * lightGrey * 0.72;

      // 3. Brilliant glowing Cyberpunk Electric Yellow expressways (kept off Morro Rock tarmac!)
      float notMorro = smoothstep(-44.0, -34.0, vWorldPos.x);
      float yellowRoad = smoothstep(0.07, 0.28, warmth) * smoothstep(0.05, 0.24, lum) * notMorro;
      float whiteHwy = smoothstep(0.24, 0.48, lum) * (1.0 - smoothstep(0.08, 0.22, sat)) * isLand * notMorro;
      float roadStrength = clamp(yellowRoad * 1.35 + whiteHwy * 0.82, 0.0, 1.0);
      vec3 cyberYellow = vec3(1.18, 0.98, 0.11);
      vec3 cyberGoldHalo = vec3(0.75, 0.58, 0.04);

      // 4. Moody Sculpted 3D Badlands & North Oak Indigo Wireframe Mountain Terrain!
      vec3 sunDir = normalize(vec3(-0.55, 0.72, 0.42));
      float hillDiff = clamp(dot(N, sunDir) * 0.5 + 0.5, 0.0, 1.0);
      vec3 hillCol = mix(vec3(0.006, 0.011, 0.024), vec3(0.015, 0.028, 0.058), hillDiff);

      // Crisp understated deep cobalt-indigo wireframe mountain mesh (matching CDPR promo art!)
      vec2 wireUv = vWorldPos.xz * 0.55;
      vec2 wireCell = abs(fract(wireUv - 0.5) - 0.5) / max(fwidth(wireUv), vec2(0.0005));
      float wireGrid = 1.0 - min(min(wireCell.x, wireCell.y), 1.0);
      float diagVal = (vWorldPos.x + vWorldPos.z) * 0.55;
      float diagLine = 1.0 - clamp(abs(fract(diagVal - 0.5) - 0.5) / max(fwidth(diagVal), vec2(0.0005).x), 0.0, 1.0);
      float wireMask = clamp(wireGrid * 0.8 + diagLine * 0.32, 0.0, 1.0);
      hillCol += vec3(0.036, 0.095, 0.28) * wireMask * (0.35 + 0.65 * hillDiff);

      // Glowing electric-yellow desert highways winding cleanly across the dark wireframe hills!
      float desertRoad = smoothstep(0.13, 0.30, lum) * isHill;
      hillCol = mix(hillCol, cyberYellow * 0.92, clamp(desertRoad * 1.1, 0.0, 1.0));

      // Combine Bay + Urban + Wireframe Mountains cleanly
      col = mix(urbanCol, bayCol, isWater);
      col = mix(col, hillCol, isHill);

      // Paint glowing electric-yellow arterial roads & halo right across the city!
      col += cyberGoldHalo * smoothstep(0.08, 0.45, roadStrength) * (1.0 - isHill) * 0.45;
      col = mix(col, cyberYellow, smoothstep(0.24, 0.72, roadStrength) * (1.0 - isHill));

      // Subtle mint-turquoise coastal rim line where city seawalls meet Del Coronado Bay
      float shore = smoothstep(0.015, 0.045, lum) * (1.0 - smoothstep(0.055, 0.11, lum)) * (1.0 - isHill);
      col += vec3(0.05, 0.28, 0.30) * shore * 0.42;
    }

    // Seamless outer-edge alpha fade melting invisibly into midnight indigo horizon
    float edgeFade =
      smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) *
      smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, edgeFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Build the CDPR Night City 3D Diorama ground + sculpted wireframe Badlands mountain mesh.
 */
export function buildNightCityTerrain(THREE, mapTexture, mapImage = null) {
  const segX = 224;
  const segZ = 126;
  const cols = segX + 1;
  const rows = segZ + 1;

  const geom = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT, segX, segZ);
  geom.rotateX(-Math.PI / 2);

  // Sample pixels if available so Badlands & North Oak mountains rise strictly outside the flat urban basin
  let imgData = null;
  const sampleW = 280;
  const sampleH = 158;
  if (mapImage) {
    const canvas = document.createElement("canvas");
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(mapImage, 0, 0, sampleW, sampleH);
    imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
  }

  const posAttr = geom.attributes.position;
  for (let r = 0; r < rows; r += 1) {
    const v = r / segZ;
    const py = v * MAP_PIXEL_HEIGHT;
    const sy = Math.min(sampleH - 1, Math.max(0, Math.floor(v * sampleH)));

    for (let c = 0; c < cols; c += 1) {
      const u = c / segX;
      const px = u * MAP_PIXEL_WIDTH;
      const sx = Math.min(sampleW - 1, Math.max(0, Math.floor(u * sampleW)));
      const idx = r * cols + c;

      const district = detectDistrict(px, py);
      let h = 0;

      // Sculpt dramatic CDPR wireframe mountain ridges across North Oak & eastern Badlands!
      const isEastMountains =
        (district === "badlands" && px > 1780) ||
        (px > 1680 && py < 540) ||
        (px > 1880 && py < 900);

      if (isEastMountains) {
        let isRoad = false;
        if (imgData) {
          const pIdx = (sy * sampleW + sx) * 4;
          const lum = (imgData[pIdx] + imgData[pIdx + 1] + imgData[pIdx + 2]) / 3;
          if (lum > 76) isRoad = true;
        }
        const world = pixelToWorld(px, py);
        const eastRamp = Math.max(0, Math.min(1, (px - 1680) / 300));
        const northBonus = py < 520 ? Math.max(0, Math.min(1, (520 - py) / 360)) * 0.55 : 0;
        // Keep southern Badlands solar flats flat so glowing turquoise solar mosaic sits cleanly!
        const southFlat = py > 1060 && px > 1950 ? 0.15 : 1.0;
        const borderFade =
          Math.min(1, (1 - u) / 0.07) *
          Math.min(1, Math.min(v, 1 - v) / 0.07);

        const ridge = fbmMountain(world.x, world.z);
        const mountainH =
          Math.pow(Math.max(0, ridge - 0.14), 1.25) * 11.5 * (eastRamp + northBonus) * southFlat * borderFade;
        h = isRoad ? mountainH * 0.35 : mountainH;
      }

      posAttr.setY(idx, h);
    }
  }
  posAttr.needsUpdate = true;
  geom.computeVertexNormals();

  const uniforms = {
    uMap: { value: mapTexture },
    uMode: { value: 0.0 },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.0014 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: DIORAMA_TERRAIN_VERTEX,
    fragmentShader: DIORAMA_TERRAIN_FRAGMENT,
    transparent: true,
    depthWrite: true,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.y = 0;

  const group = new THREE.Group();
  group.name = "NightCityDioramaTerrain";
  group.add(mesh);

  return {
    group,
    setMapTexture(tex) {
      uniforms.uMap.value = tex;
    },
    setDioramaMode(enabled) {
      uniforms.uMode.value = enabled ? 0.0 : 1.0;
    },
    update() {},
    dispose() {
      geom.dispose();
      mat.dispose();
    },
  };
}
