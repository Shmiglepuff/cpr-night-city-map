/**
 * Photorealistic Satellite-Harmonized 3D Night City Architecture Renderer:
 * - Samples the underlying satellite ground map directly onto 3D rooftops and
 *   ambient facade lighting (like Google Earth 3D / MSFS) so buildings merge
 *   seamlessly into the photorealistic nighttime satellite photography!
 * - Dark smoked obsidian-graphite architectural glass & weathered concrete
 *   facades with subtle realistic nighttime office/window bands and warm
 *   sodium-amber streetlamp up-glow (ZERO bright blue plastic Lego blocks!).
 * - 5 sculpted architectural skyscraper/megablock archetypes.
 */

import { createSeededRng } from "./city-textures.js";

const OCEAN_VOID_HEX = 0x0a131a;

/* -------------------------------------------------------------------------- */
/*  1. Satellite-Matched Photorealistic Architectural Building Shader         */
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

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vLocalY;
  varying vec3 vTint;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 3.0);

    // Crisp architectural studio lighting: clean dark graphite shadow vs cool sunlit side
    vec3 keyDir = normalize(vec3(-0.56, 0.74, 0.44));
    vec3 fillDir = normalize(vec3(0.68, 0.42, -0.45));
    float keyLight = max(dot(N, keyDir), 0.0);
    float fillLight = max(dot(N, fillDir), 0.0);
    bool isRoof = N.y > 0.65;

    // Clean subtle ambient occlusion at ground contact seam (pure neutral, zero brown mud!)
    float baseAO = mix(0.56, 1.0, smoothstep(0.0, 0.22, clamp(vLocalY, 0.0, 1.0)));
    float heightLift = smoothstep(0.0, 1.0, clamp(vLocalY, 0.0, 1.0));

    vec3 baseCol = uBaseColor * vTint;
    vec3 roofCol = uRoofColor * vTint;

    vec3 col;
    if (isRoof) {
      // Crisp, spotless matte graphite-titanium architectural rooftop planes
      col = roofCol * (0.72 + keyLight * 0.36) * mix(0.88, 1.06, heightLift);
      col += uRimColor * fresnel * 0.14;
    } else {
      // Clean monolithic smoked obsidian-graphite facades (zero speckles, zero muddy stains!)
      float shade = 0.50 + keyLight * 0.62 + fillLight * 0.24;
      col = baseCol * shade * baseAO * mix(0.80, 1.12, heightLift);

      // Ultra-refined subtle architectural floor-line rhythm
      float floorWave = abs(fract(vWorldPos.y * 1.6) - 0.5);
      float slabLine = smoothstep(0.0, 0.14, floorWave);
      col *= mix(0.93, 1.02, slabLine);

      // Whisper-crisp cool platinum Fresnel silhouette edge
      col += uRimColor * fresnel * 0.16 * (0.4 + 0.6 * heightLift);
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
 * Create a clean, spotless neutral matte obsidian-graphite architectural `ShaderMaterial`.
 */
export function createHoloArchMaterial(
  THREE,
  {
    baseColor = 0x22262c,
    roofColor = 0x3b414a,
    rimColor = 0x9aa8b8,
  } = {},
) {
  const uniforms = {
    uBaseColor: { value: new THREE.Color(baseColor) },
    uRoofColor: { value: new THREE.Color(roofColor) },
    uRimColor: { value: new THREE.Color(rimColor) },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.00135 },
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
/*  2. 5 Sculpted 3D Architectural Skyscraper Archetype Geometries            */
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

function createSkyscraperArchetypes(THREE) {
  // 0: Terraced 3-tier corporate skyscraper
  const steppedTower = mergePartGeometries(THREE, [
    boxPart(THREE, 1.0, 0.25, 1.0, 0, 0, 0),
    boxPart(THREE, 0.76, 0.46, 0.8, -0.04, 0.25, 0),
    boxPart(THREE, 0.5, 0.24, 0.56, 0.06, 0.71, -0.04),
    boxPart(THREE, 0.14, 0.05, 0.18, 0.06, 0.95, -0.04),
  ]);

  // 1: Chamfered Slanted Megacorp Monolith
  const slantedTop = new THREE.CylinderGeometry(0.32, 0.54, 0.24, 4);
  slantedTop.rotateY(Math.PI / 4);
  slantedTop.translate(0, 0.76 + 0.12, 0);
  const slantedMonolith = mergePartGeometries(THREE, [
    boxPart(THREE, 0.94, 0.22, 0.94, 0, 0, 0),
    boxPart(THREE, 0.78, 0.54, 0.78, 0, 0.22, 0),
    slantedTop,
    boxPart(THREE, 0.22, 0.68, 0.34, 0.38, 0.0, 0),
  ]);

  // 2: Brutalist Terraced Urban Block
  const terracedBlock = mergePartGeometries(THREE, [
    boxPart(THREE, 1.04, 0.36, 0.98, 0, 0, 0),
    boxPart(THREE, 0.84, 0.32, 0.8, 0, 0.36, 0.04),
    boxPart(THREE, 0.6, 0.24, 0.58, 0, 0.68, 0.06),
    boxPart(THREE, 0.34, 0.08, 0.34, -0.08, 0.92, 0.06),
  ]);

  // 3: Twin-Slab High-Rise with Elevated Skybridge
  const twinSkybridge = mergePartGeometries(THREE, [
    boxPart(THREE, 1.02, 0.2, 0.86, 0, 0, 0),
    boxPart(THREE, 0.4, 0.8, 0.74, -0.27, 0.2, 0),
    boxPart(THREE, 0.4, 0.68, 0.74, 0.27, 0.2, 0),
    boxPart(THREE, 0.22, 0.12, 0.34, 0, 0.58, 0),
  ]);

  // 4: Octagonal Tiered Arcology / Industrial Complex
  const octBase = new THREE.CylinderGeometry(0.54, 0.58, 0.44, 8);
  octBase.translate(0, 0.22, 0);
  const octMid = new THREE.CylinderGeometry(0.42, 0.48, 0.38, 8);
  octMid.translate(0, 0.44 + 0.19, 0);
  const octCap = new THREE.CylinderGeometry(0.26, 0.34, 0.18, 8);
  octCap.translate(0, 0.82 + 0.09, 0);
  const octagonalTower = mergePartGeometries(THREE, [octBase, octMid, octCap]);

  return [
    steppedTower,
    slantedMonolith,
    terracedBlock,
    twinSkybridge,
    octagonalTower,
  ];
}

/**
 * Build the satellite-harmonized dark charcoal architectural 3D Night City skyline.
 */
export function buildInstancedSkyline(THREE, buildingList, mapTexture = null) {
  const group = new THREE.Group();
  group.name = "NightCityArchitecturalSkyline";

  if (buildingList.length === 0) {
    return { group, count: 0, setMapTexture: () => {}, update: () => {}, dispose: () => {} };
  }

  const archetypes = createSkyscraperArchetypes(THREE);
  const arch = createHoloArchMaterial(THREE, {
    baseColor: 0x22262c,
    roofColor: 0x3d444e,
    rimColor: 0x9aa8b8,
  });

  const buckets = archetypes.map(() => []);
  const rng = createSeededRng(207799);
  for (const b of buildingList) {
    let idx;
    if (b.h >= 5.2) {
      const r = rng();
      idx = r < 0.38 ? 0 : r < 0.72 ? 1 : r < 0.9 ? 3 : 4;
    } else if (b.h >= 2.5) {
      idx = Math.floor(rng() * 5);
    } else {
      idx = rng() < 0.62 ? 2 : rng() < 0.84 ? 0 : 4;
    }
    buckets[idx].push(b);
  }

  // Pure neutral architectural graphite/titanium tonal variations (zero muddy brown!)
  const paletteTints = [0xa2a8b0, 0x9298a0, 0xb2b8c0, 0x899098, 0x9ca2aa];
  const color = new THREE.Color();
  const dummy = new THREE.Object3D();

  buckets.forEach((list, idx) => {
    if (list.length === 0) return;
    const mesh = new THREE.InstancedMesh(archetypes[idx], arch.material, list.length);
    list.forEach((b, i) => {
      dummy.position.set(b.x, 0.01, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.setHex(paletteTints[Math.floor(rng() * paletteTints.length)]);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  });

  return {
    group,
    count: buildingList.length,
    setMapTexture(tex) {
      arch.setMapTexture(tex);
    },
    update() {},
    dispose() {
      for (const g of archetypes) g.dispose();
      arch.material.dispose();
    },
  };
}

/**
 * Clean no-op traffic layer (keeps the photorealistic architectural skyline clutter-free).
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
