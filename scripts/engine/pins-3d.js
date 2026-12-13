/**
 * Crisp Cyberpunk 2077-style holographic 3D Map Markers, District Holotext,
 * Raycast Picking, and Expanding 3D Radar Ping Shockwaves.
 *
 * Uses cached high-DPI (192x192) canvas-rendered neon icon medallions (medical
 * cross for Ripperdocs, star for Fixers, martini for Clubs, skull for Gangs,
 * tower for Megacorps, crosshair for Gigs, house for Safehouses, etc.) paired
 * with a subtle tapered vertical laser drop-line — zero low-poly crystals!
 */

import { getCategory } from "../data/categories.js";
import { DISTRICT_LABELS } from "../data/locations.js";
import { pixelToWorld } from "./coords.js";

/**
 * Draw crisp geometric Cyberpunk 2077 category glyphs centered around (0, 0)
 * in a `[-28..+28]` coordinate box.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} categoryId
 * @param {string} strokeColor
 */
function drawCategoryGlyph(ctx, categoryId, strokeColor) {
  ctx.save();
  ctx.fillStyle = strokeColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (categoryId) {
    case "ripperdoc": {
      // Iconic bold cyber medical cross
      ctx.fillRect(-7, -21, 14, 42);
      ctx.fillRect(-21, -7, 42, 14);
      break;
    }
    case "fixer": {
      // Sharp 4-point fixer star + center diamond
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i * Math.PI) / 4 - Math.PI / 2;
        const r = i % 2 === 0 ? 22 : 8.5;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#070b14";
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "gig": {
      // Tactical targeting crosshair
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(0, -10);
      ctx.moveTo(0, 10);
      ctx.lineTo(0, 23);
      ctx.moveTo(-23, 0);
      ctx.lineTo(-10, 0);
      ctx.moveTo(10, 0);
      ctx.lineTo(23, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "club": {
      // Neon cocktail / martini glass
      ctx.beginPath();
      ctx.moveTo(-19, -18);
      ctx.lineTo(19, -18);
      ctx.lineTo(3.2, 1);
      ctx.lineTo(3.2, 16);
      ctx.lineTo(12, 16);
      ctx.lineTo(12, 21);
      ctx.lineTo(-12, 21);
      ctx.lineTo(-12, 16);
      ctx.lineTo(-3.2, 16);
      ctx.lineTo(-3.2, 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#070b14";
      ctx.beginPath();
      ctx.arc(6.5, -12, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "corp": {
      // Monolith corporate megatower
      ctx.beginPath();
      ctx.moveTo(-14, 21);
      ctx.lineTo(-14, -14);
      ctx.lineTo(0, -23);
      ctx.lineTo(14, -14);
      ctx.lineTo(14, 21);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#070b14";
      for (const wy of [-11, -3, 5]) {
        ctx.fillRect(-8, wy, 5.5, 4.5);
        ctx.fillRect(2.5, wy, 5.5, 4.5);
      }
      ctx.fillRect(-4, 13, 8, 8);
      break;
    }
    case "gang": {
      // Cyberpunk skull emblem
      ctx.beginPath();
      ctx.arc(0, -4, 17, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.lineTo(11, 13);
      ctx.lineTo(11, 20);
      ctx.lineTo(-11, 20);
      ctx.lineTo(-11, 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#070b14";
      ctx.beginPath();
      ctx.arc(-6.5, -3, 4.3, 0, Math.PI * 2);
      ctx.arc(6.5, -3, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5.5, 12, 2.6, 8);
      ctx.fillRect(-1.3, 12, 2.6, 8);
      ctx.fillRect(2.9, 12, 2.6, 8);
      break;
    }
    case "safehouse": {
      // Fortified apartment / safehouse shield-home
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(21, -4);
      ctx.lineTo(16, -4);
      ctx.lineTo(16, 19);
      ctx.lineTo(5, 19);
      ctx.lineTo(5, 6);
      ctx.lineTo(-5, 6);
      ctx.lineTo(-5, 19);
      ctx.lineTo(-16, 19);
      ctx.lineTo(-16, -4);
      ctx.lineTo(-21, -4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "vendor": {
      // Isometric black-market supply cube
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(19, -10);
      ctx.lineTo(19, 11);
      ctx.lineTo(0, 21);
      ctx.lineTo(-19, 11);
      ctx.lineTo(-19, -10);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-19, -10);
      ctx.lineTo(0, 0);
      ctx.lineTo(19, -10);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 21);
      ctx.stroke();
      break;
    }
    case "transit": {
      // Orbital / NCART double-chevron arrow
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(18, 16);
      ctx.lineTo(0, 7);
      ctx.lineTo(-18, 16);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "landmark": {
      // Sharp diamond compass beacon
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 22);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#070b14";
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(5.5, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-5.5, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      // Minimalist tactical pin dot inside ring
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/**
 * Render a razor-sharp high-DPI (192x192) Cyberpunk 2077 holographic icon
 * medallion texture with dark-obsidian chamfered hex body, subtle outer neon
 * glow, crisp category glyph, and downward pointer notch.
 *
 * @param {object} THREE
 * @param {string} categoryId
 * @param {string} colorHex
 * @param {boolean} isSelected
 * @param {boolean} isGmOnly
 * @returns {object} THREE.CanvasTexture
 */
function createPinBadgeTexture(THREE, categoryId, colorHex, isSelected, isGmOnly) {
  const size = 192;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const cx = size / 2;
  const cy = size / 2 - 6;
  const r = isSelected ? 64 : 58;

  // Soft outer cyberpunk glow halo
  const grad = ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r * 1.48);
  grad.addColorStop(0, isSelected ? `${colorHex}88` : `${colorHex}44`);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Sleek chamfered hexagonal dark-obsidian badge
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  ctx.fillStyle = isSelected ? colorHex : "rgba(7, 11, 20, 0.94)";
  ctx.fill();

  ctx.lineWidth = isSelected ? 6.5 : 4.8;
  ctx.strokeStyle = isSelected ? "#ffffff" : colorHex;
  if (isGmOnly) ctx.setLineDash([12, 7]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle inner tech bevel ring
  if (!isSelected) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * (r - 10);
      const y = cy + Math.sin(angle) * (r - 10);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = `${colorHex}55`;
    ctx.stroke();
  }

  // Downward precision pointer tip beneath hex
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + r - 2);
  ctx.lineTo(cx + 10, cy + r - 2);
  ctx.lineTo(cx, cy + r + 15);
  ctx.closePath();
  ctx.fillStyle = isSelected ? "#ffffff" : colorHex;
  ctx.fill();

  // Crisp recognizable category glyph inside medallion
  ctx.translate(cx, cy);
  ctx.scale(1.18, 1.18);
  drawCategoryGlyph(ctx, categoryId, isSelected ? "#060912" : colorHex);
  ctx.restore();

  // Small violet GM-secret dot on top-right edge
  if (isGmOnly) {
    ctx.beginPath();
    ctx.arc(cx + r * 0.68, cy - r * 0.56, 12, 0, Math.PI * 2);
    ctx.fillStyle = "#b84dff";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#070b14";
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Render a compact, ultra-clean floating glass label pill for hovered/selected/nearby pins.
 */
function createPinLabelTexture(THREE, title, colorHex, isSelected) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 88;
  const ctx = canvas.getContext("2d");

  const text = String(title || "Marker").slice(0, 34);
  ctx.font = '600 28px "Segoe UI", "Jost", sans-serif';
  const measured = Math.min(460, Math.max(110, ctx.measureText(text).width + 44));
  const x0 = (512 - measured) / 2;
  const y0 = 14;
  const h = 56;

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + measured - 10, y0);
  ctx.lineTo(x0 + measured, y0 + 10);
  ctx.lineTo(x0 + measured, y0 + h);
  ctx.lineTo(x0 + 10, y0 + h);
  ctx.lineTo(x0, y0 + h - 10);
  ctx.closePath();

  ctx.fillStyle = isSelected ? "rgba(12, 22, 36, 0.94)" : "rgba(6, 10, 18, 0.84)";
  ctx.fill();
  ctx.lineWidth = isSelected ? 3 : 2;
  ctx.strokeStyle = isSelected ? colorHex : `${colorHex}bb`;
  ctx.stroke();

  ctx.fillStyle = "#f4f8ff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(text, 256, y0 + h / 2 + 1, measured - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create floating holographic 3D district titles hovering cleanly above each Night City zone.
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

    ctx.font = '800 38px "Tektur", "Rubik", "Segoe UI", sans-serif';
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
      opacity: 0.84,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    const pos = pixelToWorld(d.x + d.width / 2, d.y);
    sprite.position.set(pos.x, 16.5, pos.z);
    sprite.scale.set(21, 3.9, 1);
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
 * Manages all interactive Cyberpunk 2077 holographic 3D icon pins & radar pings.
 */
export class Pins3DLayer {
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
    this._badgeCache = new Map();
    this._hoveredId = null;

    this._ringGeom = new THREE.RingGeometry(0.65, 0.95, 24);
    this._dotGeom = new THREE.CircleGeometry(0.32, 16);
    this._stemGeom = new THREE.CylinderGeometry(0.032, 0.055, 1, 6);
  }

  #getBadgeTexture(categoryId, colorHex, isSelected, isGmOnly) {
    const key = `${categoryId}|${colorHex}|${isSelected ? 1 : 0}|${isGmOnly ? 1 : 0}`;
    if (this._badgeCache.has(key)) return this._badgeCache.get(key);
    const tex = createPinBadgeTexture(
      this.THREE,
      categoryId,
      colorHex,
      isSelected,
      isGmOnly,
    );
    this._badgeCache.set(key, tex);
    return tex;
  }

  /**
   * Rebuild all 3D icon markers from the filtered visible pin list.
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

      // Compact refined elevation: clear above roofs without awkward tall toothpicks
      const distCore = Math.hypot(world.x + 1.1, world.z - 2.3);
      const isCore = distCore < 20;
      const major = ["corp", "fixer", "gig", "transit"].includes(pin.category);
      const stemHeight = (isCore ? 11.5 : 5.2) + (major ? 1.8 : 0);

      const root = new THREE.Group();
      root.position.set(world.x, 0, world.z);

      // Delicate translucent laser drop-line
      const stemMat = new THREE.MeshBasicMaterial({
        color: colorInt,
        transparent: true,
        opacity: isSelected ? 0.85 : 0.34,
      });
      const stem = new THREE.Mesh(this._stemGeom, stemMat);
      stem.scale.set(1, stemHeight, 1);
      stem.position.y = stemHeight / 2;
      root.add(stem);

      // Small crisp ground target dot & halo ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorInt,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isSelected ? 0.85 : 0.38,
      });
      const ring = new THREE.Mesh(this._ringGeom, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.18;
      root.add(ring);

      const dot = new THREE.Mesh(this._dotGeom, stemMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.y = 0.2;
      root.add(dot);

      // Crisp Cyberpunk 2077 holographic icon medallion sprite (raycast click target!)
      const badgeTex = this.#getBadgeTexture(
        cat.id,
        colorHex,
        isSelected,
        Boolean(pin.gmOnly),
      );
      const badgeMat = new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        depthTest: false,
      });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.position.y = stemHeight + 1.4;
      badgeSprite.renderOrder = isSelected ? 30 : major ? 15 : 10;
      badgeSprite.userData.pinId = pin.id;
      root.add(badgeSprite);

      // Compact floating label plate (visible on hover, select, or close zoom)
      const labelTex = createPinLabelTexture(THREE, pin.name, colorHex, isSelected);
      const labelMat = new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        depthTest: false,
      });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.visible = isSelected;
      labelSprite.renderOrder = isSelected ? 35 : 22;
      labelSprite.userData.pinId = pin.id;
      root.add(labelSprite);

      this.group.add(root);
      this._hitMeshes.push(badgeSprite, labelSprite);
      this._disposables.push(stemMat, ringMat, badgeMat, labelTex, labelMat);
      this._pinEntries.push({
        id: pin.id,
        root,
        badgeSprite,
        labelSprite,
        stemHeight,
        isSelected,
        major,
        phase: Math.abs(world.x * 0.23 + world.z * 0.17),
      });
    }
  }

  /**
   * Raycast against visible 3D icon medallions & visible labels.
   */
  pickPin(raycaster) {
    const activeTargets = this._hitMeshes.filter((obj) => obj.visible);
    if (activeTargets.length === 0) return null;
    const hits = raycaster.intersectObjects(activeTargets, false);
    if (hits.length === 0) return null;
    return hits[0].object?.userData?.pinId ?? null;
  }

  setHovered(pinId) {
    this._hoveredId = pinId;
  }

  /**
   * Spawn an expanding 3D holographic radar shockwave ping.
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
    const geom = new THREE.RingGeometry(0.8, 1.5, 36);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(world.x, 0.35, world.z);

    const colGeom = new THREE.CylinderGeometry(0.18, 0.18, 36, 10, 1, true);
    const colMat = new THREE.MeshBasicMaterial({
      color: colorInt,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const column = new THREE.Mesh(colGeom, colMat);
    column.position.set(world.x, 18, world.z);

    this.pingGroup.add(mesh, column);
    this._pings.push({
      mesh,
      column,
      geom,
      mat,
      colGeom,
      colMat,
      age: 0,
      maxAge: 2.5,
    });
  }

  /**
   * Keep icon medallions razor-sharp and proportionally sized from orbital
   * overview down to street-level 3D close-ups!
   */
  update(elapsed, dt, camera) {
    for (const entry of this._pinEntries) {
      const hovered = entry.id === this._hoveredId;
      const dist = camera.position.distanceTo(entry.root.position);

      // Distance-proportional icon sizing (always crisp & legible, never giant blobs)
      const baseScale = Math.max(2.1, Math.min(6.4, dist * 0.044));
      const mult = entry.isSelected ? 1.32 : hovered ? 1.2 : entry.major ? 1.08 : 0.94;
      const iconScale = baseScale * mult;

      const bob = Math.sin(elapsed * 2.0 + entry.phase) * 0.18;
      entry.badgeSprite.scale.set(iconScale, iconScale, 1);
      entry.badgeSprite.position.y = entry.stemHeight + iconScale * 0.42 + bob;
      entry.badgeSprite.renderOrder = entry.isSelected ? 40 : hovered ? 36 : entry.major ? 16 : 12;

      // Show crisp label only on selected, hovered, or tight street-level zoom
      const showLabel = entry.isSelected || hovered || dist < 44;
      entry.labelSprite.visible = showLabel;
      if (showLabel) {
        const labelW = Math.max(4.6, Math.min(13.5, dist * 0.105)) * (hovered || entry.isSelected ? 1.12 : 1.0);
        entry.labelSprite.scale.set(labelW, labelW * (88 / 512), 1);
        entry.labelSprite.position.y =
          entry.badgeSprite.position.y + iconScale * 0.62 + 0.35;
      }
    }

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
      p.mesh.scale.setScalar(1 + t * 14);
      p.mat.opacity = (1 - t) * 0.9;
      p.colMat.opacity = (1 - t) * 0.5;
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
    for (const tex of this._badgeCache.values()) tex.dispose?.();
    this._badgeCache.clear();
    this._ringGeom.dispose();
    this._dotGeom.dispose();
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
