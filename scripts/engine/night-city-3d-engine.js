/**
 * Main Three.js WebGL2 3D Night City Map Engine.
 * Orchestrates the textured Night City map ground plane, 3D Hero Landmarks,
 * pixel-sampled GPU-instanced 3D buildings, animated AV sky-lanes, 3D pins,
 * Cyberpunk 2077 zoom-tilting camera rig, and clean resource disposal.
 */

import * as THREE from "../../vendor/three.module.min.js";
import {
  detectDistrict,
  pixelToWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  worldToPixel,
} from "./coords.js";
import { NightCityCameraRig } from "./camera-rig.js";
import { sampleCityBuildingsFromArtwork } from "./city-textures.js";
import { buildNightCityLandmarks } from "./city-landmarks.js";
import {
  buildInstancedSkyline,
  buildNightCityTraffic,
} from "./city-buildings.js";
import { buildDistrictHoloLabels, Pins3DLayer } from "./pins-3d.js";

/**
 * Interactive 3D WebGL2 engine mounting directly into a full-screen container.
 */
export class NightCity3DEngine {
  /**
   * @param {object} options
   * @param {HTMLElement} options.container
   * @param {string} options.mapImageUrl
   * @param {"ru"|"en"} [options.lang="en"]
   * @param {(pinId: string) => void} [options.onSelectPin]
   * @param {(coords: { x: number, y: number, district: string }, event: PointerEvent) => void} [options.onGroundClick]
   * @param {(info: { buildingCount: number }) => void} [options.onReady]
   */
  constructor(options) {
    this.container = options.container;
    this.mapImageUrl = options.mapImageUrl;
    this.lang = options.lang ?? "en";
    this.onSelectPin = options.onSelectPin ?? (() => {});
    this.onGroundClick = options.onGroundClick ?? (() => {});
    this.onReady = options.onReady ?? (() => {});

    this.placeMode = false;
    this._disposed = false;
    this._rafId = null;
    this._lastTime = performance.now();
    this._elapsed = 0;

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this.#initScene();
    this.#loadArtworkAndBuildCity();
  }

  #initScene() {
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070e);
    this.scene.fog = new THREE.FogExp2(0x04070e, 0.0024);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 900);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.domElement.className = "ncm3d-canvas";
    this.container.appendChild(this.renderer.domElement);

    // Rich cyberpunk nocturnal city illumination
    const hemi = new THREE.HemisphereLight(0x55a8ff, 0x1a0816, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xc8e4ff, 1.35);
    keyLight.position.set(85, 130, 65);
    this.scene.add(keyLight);

    const rimCrimson = new THREE.DirectionalLight(0xff1e56, 0.55);
    rimCrimson.position.set(-45, 75, -35);
    this.scene.add(rimCrimson);

    // Subtle glowing Corpo Plaza urban core light
    const coreLight = new THREE.PointLight(0x00f0ff, 2.2, 85, 1.4);
    coreLight.position.set(-1.1, 24, 2.3);
    this.scene.add(coreLight);

    // Subtle holographic horizon grid under the map
    const grid = new THREE.GridHelper(360, 48, 0x00f0ff, 0x0b2033);
    grid.position.y = -0.22;
    grid.material.transparent = true;
    grid.material.opacity = 0.22;
    this.scene.add(grid);

    // Bespoke 3D Hero Landmarks
    this._landmarks = buildNightCityLandmarks(THREE);
    this.scene.add(this._landmarks.group);

    // Animated AV sky-lanes & transit pulses
    this._traffic = buildNightCityTraffic(THREE);
    this.scene.add(this._traffic.group);

    // District floating holographic labels
    this._districtLabels = buildDistrictHoloLabels(THREE, this.lang);
    this.scene.add(this._districtLabels.group);

    // 3D Pins & Pings layer
    this.pinsLayer = new Pins3DLayer(THREE);
    this.scene.add(this.pinsLayer.group);
    this.scene.add(this.pinsLayer.pingGroup);

    // Damped 3D Camera Rig
    this.cameraRig = new NightCityCameraRig({
      THREE,
      camera: this.camera,
      domElement: this.renderer.domElement,
      onPointerMove: (event) => this.#handlePointerHover(event),
      onCanvasClick: (event) => this.#handleCanvasClick(event),
    });

    // Resize listener
    this._resizeObserver = new ResizeObserver(() => this.#handleResize());
    this._resizeObserver.observe(this.container);

    // Start 60fps render loop
    this._lastTime = performance.now();
    this.#loop();
  }

  #loadArtworkAndBuildCity() {
    const loader = new THREE.TextureLoader();
    loader.load(
      this.mapImageUrl,
      (texture) => {
        if (this._disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

        const groundGeom = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT);
        const groundMat = new THREE.MeshStandardMaterial({
          map: texture,
          roughness: 0.78,
          metalness: 0.22,
        });
        this._groundMesh = new THREE.Mesh(groundGeom, groundMat);
        this._groundMesh.rotation.x = -Math.PI / 2;
        this._groundMesh.position.y = 0;
        this.scene.add(this._groundMesh);

        // Extract authentic city-block footprints right from the artwork pixels
        // and extrude 2,500+ GPU-instanced glowing 3D buildings!
        const buildingList = sampleCityBuildingsFromArtwork(
          texture.image,
          this._landmarks.exclusions,
        );
        this._skyline = buildInstancedSkyline(THREE, buildingList);
        this.scene.add(this._skyline.group);

        this.onReady({ buildingCount: this._skyline.count });
      },
      undefined,
      () => {
        // Clean dark ground fallback if custom image fails to load
        const fallback = new THREE.Mesh(
          new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT),
          new THREE.MeshStandardMaterial({ color: 0x090e18, roughness: 0.8 }),
        );
        fallback.rotation.x = -Math.PI / 2;
        this.scene.add(fallback);
        this.onReady({ buildingCount: 0 });
      },
    );
  }

  /**
   * Update rendered 3D map pins.
   *
   * @param {Array<object>} pins
   * @param {string|null} [selectedPinId]
   */
  setPins(pins, selectedPinId = null) {
    this.pinsLayer.setPins(pins, selectedPinId);
  }

  /**
   * Toggle interactive pin-placement cursor mode.
   *
   * @param {boolean} active
   */
  setPlaceMode(active) {
    this.placeMode = Boolean(active);
    this.renderer.domElement.classList.toggle("is-placing", this.placeMode);
  }

  /**
   * Fly camera smoothly to a 2D pixel coordinate on Night City in dramatic 3D close-up!
   *
   * @param {number} px
   * @param {number} py
   * @param {number} [distance=38]
   */
  flyToPixel(px, py, distance = 38) {
    const world = pixelToWorld(px, py);
    this.cameraRig.flyTo(world.x, world.z, distance);
  }

  /**
   * Spawn a 3D expanding radar ping shockwave at pixel coordinates.
   *
   * @param {{ x: number, y: number, color?: string }} ping
   */
  spawnPing(ping) {
    this.pinsLayer.spawnPing(ping);
  }

  #setRaycasterFromEvent(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this._ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this._raycaster.setFromCamera(this._ndc, this.camera);
    return true;
  }

  #handlePointerHover(event) {
    if (this.placeMode) {
      this.pinsLayer.setHovered(null);
      return;
    }
    if (!this.#setRaycasterFromEvent(event)) return;
    const hitId = this.pinsLayer.pickPin(this._raycaster);
    this.pinsLayer.setHovered(hitId);
    this.renderer.domElement.style.cursor = hitId ? "pointer" : "";
  }

  #handleCanvasClick(event) {
    if (!this.#setRaycasterFromEvent(event)) return;

    if (!this.placeMode && !event.shiftKey && !event.altKey) {
      const hitId = this.pinsLayer.pickPin(this._raycaster);
      if (hitId) {
        this.onSelectPin(hitId);
        return;
      }
    }

    const groundHit = this.cameraRig.raycastGround(event.clientX, event.clientY);
    if (!groundHit) return;
    const px = worldToPixel(groundHit.x, groundHit.z);
    this.onGroundClick(
      {
        x: px.x,
        y: px.y,
        district: detectDistrict(px.x, px.y),
      },
      event,
    );
  }

  #handleResize() {
    if (this._disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  #loop() {
    if (this._disposed) return;
    this._rafId = window.requestAnimationFrame(() => this.#loop());

    const now = performance.now();
    const dt = Math.min(0.05, (now - this._lastTime) / 1000);
    this._lastTime = now;
    this._elapsed += dt;

    this.cameraRig.update(dt);

    // Subtle landmark animations (Arasaka holographic halo, Spaceport & Stadium beacons)
    for (const part of this._landmarks.animatedParts) {
      if (part.kind === "spin") {
        part.mesh.rotation.z = this._elapsed * part.speed;
      } else if (part.kind === "pulse") {
        const s = 0.85 + Math.sin(this._elapsed * part.speed) * 0.3;
        part.mesh.scale.setScalar(s);
      }
    }

    this._skyline?.update(this._elapsed);
    this._traffic.update(this._elapsed);
    this.pinsLayer.update(this._elapsed, dt, this.camera);

    // Smoothly fade district holotext out as camera dives into 3D street skyline
    if (this._districtLabels?.group) {
      const dist = this.cameraRig.currentDistance;
      const alpha = Math.max(0, Math.min(1, (dist - 58) / 34));
      this._districtLabels.group.visible = alpha > 0.02;
      if (alpha > 0.02) {
        for (const sprite of this._districtLabels.group.children) {
          sprite.material.opacity = 0.86 * alpha;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this._rafId !== null) window.cancelAnimationFrame(this._rafId);
    this._resizeObserver?.disconnect();
    this.cameraRig?.destroy();
    this._skyline?.dispose();
    this._traffic?.dispose();
    this._districtLabels?.dispose();
    this.pinsLayer?.dispose();
    this._groundMesh?.geometry?.dispose();
    this._groundMesh?.material?.map?.dispose();
    this._groundMesh?.material?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement?.remove();
  }
}
