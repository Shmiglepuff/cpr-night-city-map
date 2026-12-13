/**
 * Sleek Solid Architectural 3D Night City Renderer:
 * - Preserves `assets/night-city-map.jpg` in its true midnight-navy, slate-steel,
 *   golden-amber & coral-red cartographic palette with a seamless ocean edge vignette.
 * - 5 sculpted architectural skyscraper/megablock archetypes rendered as SOLID,
 *   OPAQUE matte dark-slate 3D volumes (zero see-through cellophane soup, zero
 *   polka-dot window noise, zero thick wireframe cages!).
 * - Real 3-point architectural lighting, contact ambient occlusion at street seams,
 *   warm golden highway underglow on lower facades, and crisp light-catching roof
 *   terraces that match the painted map footprints seamlessly.
 */

import { createSeededRng } from "./city-textures.js";

const OCEAN_VOID_HEX = 0x08131b;

/* -------------------------------------------------------------------------- */
/*  1. True-Color Tactical Cartography Ground Shader                          */
/* -------------------------------------------------------------------------- */

const TACTICAL_GROUND_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TACTICAL_GROUND_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    // uMap has SRGBColorSpace so WebGL2 decodes it to linear automatically
    vec3 src = texture2D(uMap, vUv).rgb;

    // Preserve authentic Night City artwork colors with gentle crisp clarity
    float lum = dot(src, vec3(0.2126, 0.7152, 0.0722));
    vec3 col = mix(vec3(lum), src, 1.12) * 1.08;

    // Subtle luminous warmth on golden-amber & coral expressways
    float warmth = clamp((src.r - src.b) * 2.4, 0.0, 1.0);
    float roadGlow = smoothstep(0.08, 0.32, warmth) * smoothstep(0.05, 0.35, lum);
    col += vec3(0.32, 0.16, 0.05) * roadGlow * 0.42;

    // Seamless alpha fade melting map plane borders 100% invisibly into ocean background
    float edgeFade =
      smoothstep(0.0, 0.065, vUv.x) * smoothstep(1.0, 0.935, vUv.x) *
      smoothstep(0.0, 0.065, vUv.y) * smoothstep(1.0, 0.935, vUv.y);

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, edgeFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Create the true-color tactical cartography ground material matching `night-city-map.jpg`.
 */
export function createHoloGroundMaterial(THREE, mapTexture) {
  const uniforms = {
    uMap: { value: mapTexture },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.00145 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: TACTICAL_GROUND_VERTEX,
    fragmentShader: TACTICAL_GROUND_FRAGMENT,
    transparent: true,
    depthWrite: true,
  });
  return {
    material,
    update() {},
  };
}

/* -------------------------------------------------------------------------- */
/*  2. Solid Matte Architectural 3D Building Shader                           */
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
  uniform vec3 uStreetGlowColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vLocalY;
  varying vec3 vTint;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.8);

    // Sculptural 3-point studio lighting angled for crisp 2-face contrast from front-3/4 views
    vec3 keyDir = normalize(vec3(-0.56, 0.74, 0.44));
    vec3 fillDir = normalize(vec3(0.68, 0.42, -0.45));
    float keyLight = max(dot(N, keyDir), 0.0);
    float fillLight = max(dot(N, fillDir), 0.0);
    bool isRoof = N.y > 0.65;

    // Ground contact Ambient Occlusion + graceful upward vertical architectural gradient
    float baseAO = mix(0.45, 1.0, smoothstep(0.0, 0.24, clamp(vLocalY, 0.0, 1.0)));
    float heightLift = smoothstep(0.0, 1.0, clamp(vLocalY, 0.0, 1.0));

    vec3 baseCol = uBaseColor * vTint;
    vec3 roofCol = uRoofColor * vTint;

    vec3 col;
    if (isRoof) {
      // Crisp, smooth matte architectural roof planes catching cool overhead sky light
      col = roofCol * (0.7 + keyLight * 0.4) * mix(0.84, 1.08, heightLift);
      col += uRimColor * fresnel * 0.16;
    } else {
      // Rich sculpted slate shading on every face (crisp key vs velvety shadow, zero crushed black!)
      float shade = 0.54 + keyLight * 0.66 + fillLight * 0.32;
      col = baseCol * shade * baseAO * mix(0.76, 1.15, heightLift);

      // Ultra-subtle architectural floor-slab micro-grooves (clean concrete/glass rhythm, zero speckles)
      float floorWave = abs(fract(vWorldPos.y * 1.2) - 0.5);
      float slabGroove = smoothstep(0.0, 0.14, floorWave);
      col *= mix(0.88, 1.03, slabGroove);

      // Soft warm golden-amber highway bounce on street-level lower walls
      float streetBounce = exp(-max(vWorldPos.y, 0.0) * 0.95) * (0.45 + 0.55 * fillLight);
      col += uStreetGlowColor * streetBounce * 0.11;

      // Delicate cool architectural silhouette sheen (no thick wireframe lines!)
      col += uRimColor * fresnel * 0.18 * (0.4 + 0.6 * heightLift);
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
 * Create a reusable SOLID matte architectural `ShaderMaterial` for both
 * instanced buildings and bespoke hero landmarks.
 */
export function createHoloArchMaterial(
  THREE,
  {
    baseColor = 0x263c4f,
    roofColor = 0x456782,
    rimColor = 0x89c7e6,
    streetGlowColor = 0xe89b48,
  } = {},
) {
  const uniforms = {
    uBaseColor: { value: new THREE.Color(baseColor) },
    uRoofColor: { value: new THREE.Color(roofColor) },
    uRimColor: { value: new THREE.Color(rimColor) },
    uStreetGlowColor: { value: new THREE.Color(streetGlowColor) },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.00145 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: ARCH_BUILDING_VERTEX,
    fragmentShader: ARCH_BUILDING_FRAGMENT,
    transparent: false,
    depthWrite: true,
  });
  return { material, uniforms };
}

/* -------------------------------------------------------------------------- */
/*  3. 5 Sculpted 3D Architectural Skyscraper Archetype Geometries            */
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
  // 0: Terraced 3-tier corporate skyscraper resting on a grounded urban plaza curb
  const steppedTower = mergePartGeometries(THREE, [
    boxPart(THREE, 1.18, 0.04, 1.18, 0, -0.02, 0),
    boxPart(THREE, 1.0, 0.25, 1.0, 0, 0.02, 0),
    boxPart(THREE, 0.76, 0.45, 0.8, -0.04, 0.27, 0),
    boxPart(THREE, 0.5, 0.23, 0.56, 0.06, 0.72, -0.04),
    boxPart(THREE, 0.14, 0.05, 0.18, 0.06, 0.95, -0.04),
  ]);

  // 1: Chamfered Slanted Megacorp Monolith (wide plaza plinth + beveled roof cap + fin)
  const slantedTop = new THREE.CylinderGeometry(0.32, 0.54, 0.24, 4);
  slantedTop.rotateY(Math.PI / 4);
  slantedTop.translate(0, 0.76 + 0.12, 0);
  const slantedMonolith = mergePartGeometries(THREE, [
    boxPart(THREE, 1.14, 0.04, 1.14, 0, -0.02, 0),
    boxPart(THREE, 0.94, 0.22, 0.94, 0, 0.02, 0),
    boxPart(THREE, 0.78, 0.52, 0.78, 0, 0.24, 0),
    slantedTop,
    boxPart(THREE, 0.22, 0.68, 0.34, 0.38, 0.02, 0),
  ]);

  // 2: Brutalist Terraced Urban Block (layered Night City city-block with sidewalk skirt)
  const terracedBlock = mergePartGeometries(THREE, [
    boxPart(THREE, 1.24, 0.05, 1.18, 0, -0.02, 0),
    boxPart(THREE, 1.08, 0.35, 1.02, 0, 0.03, 0),
    boxPart(THREE, 0.88, 0.31, 0.84, 0, 0.38, 0.04),
    boxPart(THREE, 0.64, 0.23, 0.62, 0, 0.69, 0.06),
    boxPart(THREE, 0.36, 0.08, 0.36, -0.08, 0.92, 0.06),
  ]);

  // 3: Twin-Slab High-Rise with Elevated Skybridge & Podium Plaza
  const twinSkybridge = mergePartGeometries(THREE, [
    boxPart(THREE, 1.2, 0.04, 1.04, 0, -0.02, 0),
    boxPart(THREE, 1.04, 0.19, 0.88, 0, 0.02, 0),
    boxPart(THREE, 0.4, 0.79, 0.74, -0.27, 0.21, 0),
    boxPart(THREE, 0.4, 0.67, 0.74, 0.27, 0.21, 0),
    boxPart(THREE, 0.22, 0.12, 0.34, 0, 0.58, 0),
  ]);

  // 4: Octagonal Tiered Arcology / Industrial Complex on Octagonal Concrete Pad
  const octPlinth = new THREE.CylinderGeometry(0.68, 0.72, 0.05, 8);
  octPlinth.translate(0, 0.005, 0);
  const octBase = new THREE.CylinderGeometry(0.54, 0.58, 0.42, 8);
  octBase.translate(0, 0.24, 0);
  const octMid = new THREE.CylinderGeometry(0.42, 0.48, 0.37, 8);
  octMid.translate(0, 0.45 + 0.185, 0);
  const octCap = new THREE.CylinderGeometry(0.26, 0.34, 0.18, 8);
  octCap.translate(0, 0.82 + 0.09, 0);
  const octagonalTower = mergePartGeometries(THREE, [octPlinth, octBase, octMid, octCap]);

  return [
    steppedTower,
    slantedMonolith,
    terracedBlock,
    twinSkybridge,
    octagonalTower,
  ];
}

/**
 * Build the solid matte architectural 3D Night City skyline across 5 sculpted
 * skyscraper archetypes with subtle slate/obsidian/steel tonal variation.
 */
export function buildInstancedSkyline(THREE, buildingList) {
  const group = new THREE.Group();
  group.name = "NightCityArchitecturalSkyline";

  if (buildingList.length === 0) {
    return { group, count: 0, update: () => {}, dispose: () => {} };
  }

  const archetypes = createSkyscraperArchetypes(THREE);
  const { material: archMat } = createHoloArchMaterial(THREE, {
    baseColor: 0x263d50,
    roofColor: 0x476a85,
    rimColor: 0x8ccae8,
    streetGlowColor: 0xeb9b46,
  });

  const buckets = archetypes.map(() => []);
  const rng = createSeededRng(207799);
  for (const b of buildingList) {
    let idx;
    if (b.h >= 5.8) {
      const r = rng();
      idx = r < 0.38 ? 0 : r < 0.72 ? 1 : r < 0.9 ? 3 : 4;
    } else if (b.h >= 2.8) {
      idx = Math.floor(rng() * 5);
    } else {
      idx = rng() < 0.58 ? 2 : rng() < 0.82 ? 0 : 4;
    }
    buckets[idx].push(b);
  }

  // Subtle architectural material palette multipliers (cool steel, dark slate, warm graphite)
  const paletteTints = [0x9eb8cc, 0x8ea6ba, 0xb2cadc, 0x8498aa, 0xa8bcc8];
  const color = new THREE.Color();
  const dummy = new THREE.Object3D();

  buckets.forEach((list, idx) => {
    if (list.length === 0) return;
    const mesh = new THREE.InstancedMesh(archetypes[idx], archMat, list.length);
    list.forEach((b, i) => {
      dummy.position.set(b.x, 0.02, b.z);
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
    update() {},
    dispose() {
      for (const g of archetypes) g.dispose();
      archMat.dispose();
    },
  };
}

/**
 * Clean no-op traffic layer (keeps the architectural 3D sky crisp & clutter-free).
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
