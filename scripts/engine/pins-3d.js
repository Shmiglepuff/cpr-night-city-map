/**
 * 3D Holographic Floating Map Pins, District Holotext Labels, Raycast Picking,
 * and Animated 3D Radar Ping Shockwaves inside the Night City Three.js world.
 */

import { getCategory } from "../data/categories.js";
import { DISTRICT_LABELS } from "../data/locations.js";
import { pixelToWorld } from "./coords.js";

/**
 * Render a razor-sharp canvas badge texture for a floating 3D pin label + category dot.
 *
 * @param {object} THREE
 * @param {string} title
 * @param {string} colorHex
 * @param {boolean} isSelected
 * @param {boolean} isGmOnly
 * @returns {object} THREE.CanvasTexture
 */
function createPinLabelTexture(THREE, title, colorHex, isSelected, isGmOnly) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");

  const text = String(title || "Marker").slice(0, 34);
  ctx.font = '700 32px "Segoe UI", "Jost", sans-serif';
  const measured = Math.min(440, Math.max(120, ctx.measureText(text).width + 58));
  const x0 = (512 - measured) / 2;
  const y0 = 18;
  const h = 68;

  // Chamfered dark glass plate
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + measured - 14, y0);
  ctx.lineTo(x0 + measured, y0 + 14);
  ctx.lineTo(x0 + measured, y0 + h);
  ctx.lineTo(x0 + 14, y0 + h);
  ctx.lineTo(x0, y0 + h - 14);
  ctx.closePath();

  ctx.fillStyle = isSelected ? "rgba(18, 30, 48, 0.96)" : "rgba(7, 11, 19, 0.88)";
  ctx.fill();
  ctx.lineWidth = isSelected ? 4 : 2.5;
  ctx.strokeStyle = colorHex;
  ctx.stroke();

  // Accent indicator bar
  ctx.fillStyle = isGmOnly ? "#c084fc" : colorHex;
  ctx.fillRect(x0 + 12, y0 + 16, 8, h - 32);

  ctx.fillStyle = "#f4f8ff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(text, x0 + 32, y0 + h / 2 + 1, measured - 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create floating holographic 3D district titles hovering cleanly above each Night City zone.
 *
 * @param {object} THREE
 * @param {"ru"|"en"} lang
 * @returns {{ group: object, dispose: () => void }}
 */
export function buildDistrictHoloLabels(THREE, lang = "en") {
  const group = new THREE.Group();
  group.name = "DistrictHoloLabels";
  const disposables = [];

  for (const d of DISTRICT_LABELS) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    const text = d[lang] ?? d.en;

    ctx.font = '800 40px "Tektur", "Rubik", "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(4, 7, 13, 0.92)";
    ctx.strokeText(text, 256, 48);
    ctx.fillStyle = d.color;
    ctx.fillText(text, 256, 48);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.86,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    const pos = pixelToWorld(d.x + d.width / 2, d.y);
    sprite.position.set(pos.x, 18.5, pos.z);
    sprite.scale.set(22, 4.1, 1);
    sprite.renderOrder = 1;
    group.add(sprite);
    disposables.push(tex, mat);
  }

  return {
    group,
    dispose() {
      for (const item of disposables) item.dispose?.();
    },
  };
}

/**
 * Manages all interactive 3D pins and expanding 3D radar ping shockwaves.
 */
export class Pins3DLayer {
  /**
   * @param {object} THREE
   */
  constructor(THREE) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.group.name = "NightCity3DPins";

    this.pingGroup = new THREE.Group();
    this.pingGroup.name = "NightCity3DPings";

    this._pinEntries = [];
    this._hitMeshes = [];
    this._pings = [];
    this._disposables = [];
    this._hoveredId = null;

    this._beaconGeom = new THREE.OctahedronGeometry(0.92, 0);
    this._ringGeom = new THREE.RingGeometry(1.15, 1.55, 24);
    this._stemGeom = new THREE.CylinderGeometry(0.065, 0.065, 1, 6);
  }

  /**
   * Rebuild all 3D pin beacons from the current visible pin array.
   *
   * @param {Array<object>} pins
   * @param {string|null} selectedPinId
   */
  setPins(pins, selectedPinId = null) {
    this.#clearPins();

    const { THREE } = this;
    for (const pin of pins) {
      const cat = getCategory(pin.category);
      const colorHex = pin.color || cat.color;
      const colorInt = new THREE.Color(colorHex).getHex();
      const isSelected = pin.id === selectedPinId;
      const world = pixelToWorld(pin.x, pin.y);

      // Layer heights subtly by district & category so 65+ markers read cleanly in 3D
      const isCore = Math.hypot(world.x + 1.1, world.z - 2.3) < 22;
      const majorCat = ["corp", "fixer", "gig", "transit"].includes(pin.category);
      const baseHeight = (isCore ? 15.5 : 8.5) + (majorCat ? 2.4 : 0);

      const root = new THREE.Group();
      root.position.set(world.x, 0, world.z);

      // Vertical laser anchor beam
      const stemMat = new THREE.MeshBasicMaterial({
        color: colorInt,
        transparent: true,
        opacity: isSelected ? 0.92 : 0.55,
      });
      const stem = new THREE.Mesh(this._stemGeom, stemMat);
      stem.scale.set(1, baseHeight, 1);
      stem.position.y = baseHeight / 2;
      root.add(stem);

      // Ground anchor pulse ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorInt,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isSelected ? 0.9 : 0.55,
      });
      const ring = new THREE.Mesh(this._ringGeom, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      root.add(ring);

      // Floating 3D holographic diamond beacon (raycast click target!)
      const beaconMat = new THREE.MeshStandardMaterial({
        color: colorInt,
        emissive: colorInt,
        emissiveIntensity: isSelected ? 1.55 : 0.95,
        roughness: 0.2,
        metalness: 0.4,
      });
      const beacon = new THREE.Mesh(this._beaconGeom, beaconMat);
      beacon.position.y = baseHeight + 1.2;
      beacon.userData.pinId = pin.id;
      root.add(beacon);

      // Floating crisp sprite label above beacon
      const labelTex = createPinLabelTexture(
        THREE,
        pin.name,
        colorHex,
        isSelected,
        Boolean(pin.gmOnly),
      );
      const labelMat = new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        depthTest: false,
      });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.position.y = baseHeight + 4.4;
      labelSprite.scale.set(16, 3.5, 1);
      labelSprite.renderOrder = isSelected ? 20 : 10;
      labelSprite.userData.pinId = pin.id;
      root.add(labelSprite);

      this.group.add(root);
      this._hitMeshes.push(beacon, labelSprite);
      this._disposables.push(stemMat, ringMat, beaconMat, labelTex, labelMat);
      this._pinEntries.push({
        id: pin.id,
        root,
        beacon,
        labelSprite,
        baseHeight,
        isSelected,
        phase: Math.abs(world.x * 0.23 + world.z * 0.17),
      });
    }
  }

  /**
   * Raycast against all 3D pin beacons & labels.
   *
   * @param {object} raycaster - THREE.Raycaster already set from camera + NDC
   * @returns {string|null} Hit pin id
   */
  pickPin(raycaster) {
    if (this._hitMeshes.length === 0) return null;
    const hits = raycaster.intersectObjects(this._hitMeshes, false);
    if (hits.length === 0) return null;
    return hits[0].object?.userData?.pinId ?? null;
  }

  /**
   * Highlight currently hovered 3D pin id.
   *
   * @param {string|null} pinId
   */
  setHovered(pinId) {
    this._hoveredId = pinId;
  }

  /**
   * Spawn an expanding 3D holographic radar shockwave ping on the map.
   *
   * @param {{ x: number, y: number, color?: string }} ping
   */
  spawnPing(ping) {
    const { THREE } = this;
    const world = pixelToWorld(ping.x, ping.y);
    const colorInt = new THREE.Color(ping.color || "#00f0ff").getHex();

    const mat = new THREE.MeshBasicMaterial({
      color: colorInt,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const geom = new THREE.RingGeometry(0.8, 1.6, 36);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(world.x, 0.45, world.z);

    // Tall vertical holographic ping column
    const colGeom = new THREE.CylinderGeometry(0.25, 0.25, 42, 10, 1, true);
    const colMat = new THREE.MeshBasicMaterial({
      color: colorInt,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const column = new THREE.Mesh(colGeom, colMat);
    column.position.set(world.x, 21, world.z);

    this.pingGroup.add(mesh, column);
    this._pings.push({
      mesh,
      column,
      geom,
      mat,
      colGeom,
      colMat,
      age: 0,
      maxAge: 2.6,
    });
  }

  /**
   * Animate floating beacons, distance-adaptive label scaling, and active 3D pings.
   *
   * @param {number} elapsed
   * @param {number} dt
   * @param {object} camera - THREE.PerspectiveCamera
   */
  update(elapsed, dt, camera) {
    const camDist = camera.position.length();

    for (const entry of this._pinEntries) {
      const hovered = entry.id === this._hoveredId;
      const boost = entry.isSelected ? 1.38 : hovered ? 1.24 : 1.0;

      // Gentle holographic hover & spin
      entry.beacon.rotation.y = elapsed * (entry.isSelected ? 2.1 : 1.15) + entry.phase;
      entry.beacon.position.y =
        entry.baseHeight + 1.2 + Math.sin(elapsed * 2.2 + entry.phase) * 0.4;
      entry.beacon.scale.setScalar(boost * Math.max(0.65, Math.min(1.25, camDist / 115)));

      // Clean uncluttered labels: show selected/hovered always, and local neighborhood pins on close zoom
      const dist = camera.position.distanceTo(entry.root.position);
      const showLabel = entry.isSelected || hovered || dist < 56;
      entry.labelSprite.visible = showLabel;
      if (showLabel) {
        const labelScale =
          Math.max(4.4, Math.min(13.0, dist * 0.115)) *
          (hovered || entry.isSelected ? 1.15 : 1.0);
        entry.labelSprite.scale.set(labelScale, labelScale * (112 / 512), 1);
        entry.labelSprite.position.y =
          entry.beacon.position.y + Math.max(1.6, labelScale * 0.22);
      }
    }

    // Update expanding 3D radar pings
    for (let i = this._pings.length - 1; i >= 0; i -= 1) {
      const p = this._pings[i];
      p.age += dt;
      const t = p.age / p.maxAge;
      if (t >= 1) {
        this.pingGroup.remove(p.mesh, p.column);
        p.geom.dispose();
        p.mat.dispose();
        p.colGeom.dispose();
        p.colMat.dispose();
        this._pings.splice(i, 1);
        continue;
      }
      const scale = 1 + t * 14;
      p.mesh.scale.setScalar(scale);
      p.mat.opacity = (1 - t) * 0.9;
      p.colMat.opacity = (1 - t) * 0.55;
      p.column.scale.set(1 + t * 2, 1, 1 + t * 2);
    }
  }

  #clearPins() {
    this.group.clear();
    this._pinEntries = [];
    this._hitMeshes = [];
    for (const d of this._disposables) d.dispose?.();
    this._disposables = [];
  }

  dispose() {
    this.#clearPins();
    this._beaconGeom.dispose();
    this._ringGeom.dispose();
    this._stemGeom.dispose();
    for (const p of this._pings) {
      this.pingGroup.remove(p.mesh, p.column);
      p.geom.dispose();
      p.mat.dispose();
      p.colGeom.dispose();
      p.colMat.dispose();
    }
    this._pings = [];
  }
}
