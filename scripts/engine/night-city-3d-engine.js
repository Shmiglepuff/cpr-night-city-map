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
import { buildNightCityTerrain } from "./city-terrain.js";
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
    this.districtPalette = options.districtPalette ?? null;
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
    this.scene.background = new THREE.Color(0x0f1a24);
    this.scene.fog = new THREE.FogExp2(0x0f1a24, 0.0014);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 900);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.className = "ncm3d-canvas";
    this.container.appendChild(this.renderer.domElement);

    // Balanced cool-sky / warm-ground lighting for crisp solid architectural volumes
    const hemi = new THREE.HemisphereLight(0xaad8f5, 0x1a1e24, 0.9);
    this.scene.add(hemi);

    // Bespoke 3D Hero Landmarks
    this._landmarks = buildNightCityLandmarks(THREE, this.districtPalette);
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

    // Clear hovered pin label immediately when pointer leaves canvas
    this._onPointerLeave = () => {
      this.pinsLayer?.setHovered(null);
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = "";
      }
    };
    this.renderer.domElement.addEventListener("pointerleave", this._onPointerLeave);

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
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());

        this._groundTexture = texture;
        this._terrain = buildNightCityTerrain(THREE, texture, texture.image);
        this._terrain.applyDistrictPalette?.(this.districtPalette);
        this.scene.add(this._terrain.group);
        this._landmarks?.setMapTexture?.(texture);

        // Extract authentic city-block footprints right from the satellite/map pixels
        // and extrude 12-archetype district-colored 3D buildings!
        const buildingList = sampleCityBuildingsFromArtwork(
          texture.image,
          this._landmarks.exclusions,
        );
        this._skyline = buildInstancedSkyline(THREE, buildingList, this.districtPalette);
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
   * Live-update the 3D color palette for every Night City district (skyline,
   * hero landmarks, Badlands mountain mesh & urban base tint) in < 1ms!
   *
   * @param {Record<string, string>} palette
   */
  setDistrictPalette(palette) {
    this.districtPalette = palette;
    this._skyline?.applyDistrictPalette?.(palette);
    this._landmarks?.applyDistrictPalette?.(palette);
    this._terrain?.applyDistrictPalette?.(palette);
  }

  /**
   * Swap the ground underlay texture live (e.g. Photorealistic Satellite <-> Tactical Blueprint)
   * without restarting the 3D engine or losing camera position!
   *
   * @param {string} url
   */
  setMapImage(url, dioramaMode = true) {
    if (!url || this._disposed) return;
    this._terrain?.setDioramaMode?.(dioramaMode);
    const loader = new THREE.TextureLoader();
    loader.load(url, (texture) => {
      if (this._disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
      const prevTex = this._groundTexture;
      this._groundTexture = texture;
      this._terrain?.setMapTexture?.(texture);
      this._skyline?.setMapTexture?.(texture);
      this._landmarks?.setMapTexture?.(texture);
      prevTex?.dispose();
    });
  }

  /**
   * Update rendered 3D map pins.
   *
   * @param {Array<object>} pins
   * @param {string|null} [selectedPinId]
   */
  setPins(pins, selectedPinId = null, bypassLod = false) {
    this.pinsLayer.setBypassLod(bypassLod);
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

    this._terrain?.update(this._elapsed);
    this._landmarks?.update(this._elapsed);
    this._skyline?.update(this._elapsed);
    this._traffic.update(this._elapsed);
    this.pinsLayer.update(
      this._elapsed,
      dt,
      this.camera,
      this.cameraRig.currentDistance,
    );

    // Smoothly fade yellow CDPR district callout banners + vertical stems out when diving into street level
    if (this._districtLabels?.setFade) {
      const dist = this.cameraRig.currentDistance;
      const alpha = Math.max(0, Math.min(1, (dist - 62) / 30));
      this._districtLabels.setFade(alpha);
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this._rafId !== null) window.cancelAnimationFrame(this._rafId);
    this._resizeObserver?.disconnect();
    if (this._onPointerLeave) {
      this.renderer?.domElement?.removeEventListener("pointerleave", this._onPointerLeave);
    }
    this.cameraRig?.destroy();
    this._landmarks?.dispose();
    this._skyline?.dispose();
    this._traffic?.dispose();
    this._districtLabels?.dispose();
    this.pinsLayer?.dispose();
    this._terrain?.dispose();
    this._groundTexture?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement?.remove();
  }
}
