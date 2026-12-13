/**
 * Clean 1:1 Tactical Night City Underlay Plane:
 * Renders the user's exact Night City base map artwork (`assets/night-city-map.jpg`)
 * completely flat, faithful, and undistorted — with zero fabricated terrain hills,
 * zero procedural grids, and a seamless outer-edge alpha fade into `#08131b`.
 */

import { WORLD_HEIGHT, WORLD_WIDTH } from "./coords.js";

const OCEAN_VOID_HEX = 0x0a131a;

const PURE_UNDERLAY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PURE_UNDERLAY_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    // Crisp 1:1 sampling of the exact Night City underlay artwork
    vec3 col = texture2D(uMap, vUv).rgb;

    // Seamless outer-edge alpha fade so map plane melts invisibly into #08131b ocean
    float edgeFade =
      smoothstep(0.0, 0.055, vUv.x) * smoothstep(1.0, 0.945, vUv.x) *
      smoothstep(0.0, 0.055, vUv.y) * smoothstep(1.0, 0.945, vUv.y);

    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, edgeFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Build the pure flat Night City underlay plane matching the exact provided artwork 1:1.
 */
export function buildNightCityTerrain(THREE, mapTexture) {
  const geom = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT);
  geom.rotateX(-Math.PI / 2);

  const uniforms = {
    uMap: { value: mapTexture },
    uFogColor: { value: new THREE.Color(OCEAN_VOID_HEX) },
    uFogDensity: { value: 0.00135 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PURE_UNDERLAY_VERTEX,
    fragmentShader: PURE_UNDERLAY_FRAGMENT,
    transparent: true,
    depthWrite: true,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.y = 0;

  const group = new THREE.Group();
  group.name = "NightCityPureUnderlay";
  group.add(mesh);

  return {
    group,
    setMapTexture(tex) {
      uniforms.uMap.value = tex;
    },
    update() {},
    dispose() {
      geom.dispose();
      mat.dispose();
    },
  };
}
