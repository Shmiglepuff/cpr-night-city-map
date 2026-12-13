/**
 * Ultra-minimalist flat Cyberpunk 2077-style 3D Map Icons with Zoom-Based LOD:
 * - ZERO hexagons, ZERO vertical poles/sticks, ZERO visual clutter.
 * - Clean thin vector glyphs rendered in strict authentic CP2077 HUD tones
 *   (Electric Cyan #56f0ff, Cyberpunk Gold #fcee0a, Tactical Coral #ff4d6a).
 * - 3-tier Zoom LOD:
 *     Tier 1 (always visible): Key landmarks, Fixers, selected/hovered & custom user pins
 *     Tier 2 (mid zoom < 112): Ripperdocs, Megacorps, Clubs, Gangs, Transit
 *     Tier 3 (close zoom < 68): All 65+ local spots (Apartments, Vendors, Parks, etc.)
 */

import { DISTRICT_LABELS } from "../data/locations.js";
import { pixelToWorld } from "./coords.js";

/** Primary iconic Night City hubs always visible even from orbital overview. */
const TIER_1_PIN_IDS = new Set([
  "nc-arasaka-tower",
  "nc-afterlife",
  "nc-viks-clinic",
  "nc-lizzies-bar",
  "nc-clouds",
  "nc-el-coyote",
  "nc-embers",
  "nc-dogtown-stadium",
  "nc-black-sapphire",
  "nc-morro-spaceport",
  "nc-sunset-motel",
  "nc-konpeki-plaza",
  "nc-gim",
  "nc-arroyo-market",
  "nc-regina-office",
  "nc-wakako-parlor",
  "nc-padre-church",
  "nc-el-capitan",
  "nc-dino-dinovic",
  "nc-heavy-hearts",
  "nc-dakota-garage",
]);

/**
 * Resolve strict cohesive Cyberpunk 2077 HUD tint for a pin category.
 *
 * @param {string} categoryId
 * @param {boolean} isGmOnly
 * @returns {string}
 */
export function resolveCp2077IconColor(categoryId, isGmOnly = false) {
  if (isGmOnly) return "#c084fc";
  if (categoryId === "fixer" || categoryId === "gig" || categoryId === "note") {
    return "#f6c453";
  }
  if (categoryId === "gang" || categoryId === "corp") {
    return "#ff4d63";
  }
  return "#4ce6ff";
}

/**
 * Determine a pin's zoom visibility tier (`1` = always, `2` = mid zoom, `3` = close zoom).
 * Custom user-created pins (non-`nc-*` ids) are always Tier 1 so GM/player pins never vanish.
 *
 * @param {object} pin
 * @returns {1|2|3}
 */
export function getPinLodTier(pin) {
  if (!pin?.id || !String(pin.id).startsWith("nc-")) return 1;
  if (TIER_1_PIN_IDS.has(pin.id)) return 1;
  if (["ripperdoc", "corp", "club", "gang", "transit"].includes(pin.category)) {
    return 2;
  }
  return 3;
}

/**
 * Draw razor-thin, flat minimalist Cyberpunk 2077 vector icon silhouettes
 * centered at (0, 0) within `[-34..+34]` (NO hexagon frame, NO border box!).
 */
function drawFlatCp2077Glyph(ctx, categoryId, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (categoryId) {
    case "ripperdoc": {
      // Clean thin cyber-medical cross
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 24);
      ctx.moveTo(-24, 0);
      ctx.lineTo(24, 0);
      ctx.lineWidth = 8.5;
      ctx.stroke();
      break;
    }
    case "fixer": {
      // Crisp hollow/filled Cyberpunk fixer star-reticle
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const r = i % 2 === 0 ? 25 : 9;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "gig": {
      // Minimalist tactical crosshair reticle
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(0, -11);
      ctx.moveTo(0, 11);
      ctx.lineTo(0, 26);
      ctx.moveTo(-26, 0);
      ctx.lineTo(-11, 0);
      ctx.moveTo(11, 0);
      ctx.lineTo(26, 0);
      ctx.stroke();
      break;
    }
    case "club": {
      // Thin neon martini glass outline
      ctx.beginPath();
      ctx.moveTo(-21, -20);
      ctx.lineTo(21, -20);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(0, 22);
      ctx.moveTo(-12, 22);
      ctx.lineTo(12, 22);
      ctx.stroke();
      break;
    }
    case "corp": {
      // Sleek sharp corporate monolith silhouette
      ctx.beginPath();
      ctx.moveTo(-14, 24);
      ctx.lineTo(-14, -14);
      ctx.lineTo(0, -26);
      ctx.lineTo(14, -14);
      ctx.lineTo(14, 24);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 24);
      ctx.lineWidth = 3.2;
      ctx.stroke();
      break;
    }
    case "gang": {
      // Minimalist cyber skull glyph
      ctx.beginPath();
      ctx.arc(0, -4, 17, Math.PI * 0.82, Math.PI * 0.18, false);
      ctx.lineTo(11, 13);
      ctx.lineTo(11, 22);
      ctx.lineTo(-11, 22);
      ctx.lineTo(-11, 13);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-6, -3, 3.3, 0, Math.PI * 2);
      ctx.arc(6, -3, 3.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "safehouse": {
      // Thin crisp apartment / safehouse chevron-roof outline
      ctx.beginPath();
      ctx.moveTo(-22, -2);
      ctx.lineTo(0, -22);
      ctx.lineTo(22, -2);
      ctx.moveTo(-15, -7);
      ctx.lineTo(-15, 21);
      ctx.lineTo(15, 21);
      ctx.lineTo(15, -7);
      ctx.stroke();
      break;
    }
    case "vendor": {
      // Thin isometric wireframe cube
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(20, -11);
      ctx.lineTo(20, 12);
      ctx.lineTo(0, 23);
      ctx.lineTo(-20, 12);
      ctx.lineTo(-20, -11);
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-20, -11);
      ctx.lineTo(0, 0);
      ctx.lineTo(20, -11);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 23);
      ctx.stroke();
      break;
    }
    case "transit": {
      // Crisp orbital / fast-travel double chevron
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.lineTo(0, -14);
      ctx.lineTo(16, 4);
      ctx.moveTo(-16, 18);
      ctx.lineTo(0, 0);
      ctx.lineTo(16, 18);
      ctx.stroke();
      break;
    }
    case "landmark": {
      // Thin hollow diamond marker
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(16, 0);
      ctx.lineTo(0, 23);
      ctx.lineTo(-16, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // Clean tactical waypoint ring + center dot
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Create a cached 128x128 flat frameless Cyberpunk 2077 icon texture with a
 * subtle dark backdrop blur so thin glyphs stay razor-sharp over the red city.
 */
function createFlatIconTexture(THREE, categoryId, colorHex, isSelected) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const cx = size / 2;
  const cy = size / 2;

  // Clean matte dark-slate circular backdrop with hairline ring so thin icons pop crisply
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = isSelected ? "rgba(12, 24, 34, 0.95)" : "rgba(8, 18, 26, 0.84)";
  ctx.fill();
  ctx.lineWidth = isSelected ? 3.5 : 2.2;
  ctx.strokeStyle = isSelected ? "#ffffff" : colorHex;
  ctx.globalAlpha = isSelected ? 0.96 : 0.62;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.84, 0.84);
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = isSelected ? 10 : 5;
  drawFlatCp2077Glyph(ctx, categoryId, isSelected ? "#ffffff" : colorHex);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a razor-clean, minimal frameless floating text label (shown on hover,
 * select, or tight street zoom — zero heavy black boxes!).
 */
function createMinimalLabelTexture(THREE, title, colorHex, isSelected) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 72;
  const ctx = canvas.getContext("2d");

  const text = String(title || "Marker").slice(0, 34).toUpperCase();
  ctx.font = '600 24px "Tektur", "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Crisp dark-navy text halo instead of a heavy box
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(8, 18, 26, 0.94)";
  ctx.strokeText(text, 256, 36, 488);

  ctx.fillStyle = isSelected ? "#ffffff" : "#eef6fc";
  ctx.fillText(text, 256, 36, 488);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Unified Cyberpunk 2077 holographic district typography (strict cohesive
 * pale-cyan/red HUD lettering — zero rainbow circus labels!).
 */
export function buildDistrictHoloLabels(THREE, lang = "en") {
  const group = new THREE.Group();
  group.name = "DistrictHoloLabels";
  const disposables = [];

  for (const d of DISTRICT_LABELS) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 84;
    const ctx = canvas.getContext("2d");
    const text = (d[lang] ?? d.en).toUpperCase();

    ctx.font = '700 30px "Tektur", "Rubik", "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(8, 19, 27, 0.92)";
    ctx.strokeText(text, 256, 42);
    ctx.fillStyle = "rgba(232, 242, 250, 0.88)";
    ctx.fillText(text, 256, 42);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.82,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    const pos = pixelToWorld(d.x + d.width / 2, d.y);
    sprite.position.set(pos.x, 10.2, pos.z);
    sprite.scale.set(17.5, 2.9, 1);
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
 * Manages ultra-minimalist flat Cyberpunk 2077 icons with 3-tier Zoom LOD and 3D pings.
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
    this._iconCache = new Map();
    this._hoveredId = null;
    this._bypassLod = false;
  }

  #getIconTexture(categoryId, colorHex, isSelected) {
    const key = `${categoryId}|${colorHex}|${isSelected ? 1 : 0}`;
    if (this._iconCache.has(key)) return this._iconCache.get(key);
    const tex = createFlatIconTexture(this.THREE, categoryId, colorHex, isSelected);
    this._iconCache.set(key, tex);
    return tex;
  }

  /**
   * When the user explicitly filters by a category or search term, show ALL
   * matching pins regardless of zoom tier!
   *
   * @param {boolean} bypass
   */
  setBypassLod(bypass) {
    this._bypassLod = Boolean(bypass);
  }

  /**
   * Rebuild flat icon sprites from the current visible pin array (ZERO sticks, ZERO hex frames!).
   */
  setPins(pins, selectedPinId = null) {
    this.#clearPins();

    const { THREE } = this;
    for (const pin of pins) {
      const colorHex = resolveCp2077IconColor(pin.category, Boolean(pin.gmOnly));
      const isSelected = pin.id === selectedPinId;
      const tier = getPinLodTier(pin);
      const world = pixelToWorld(pin.x, pin.y);

      // Float cleanly just above district rooftop level — zero tall poles!
      const isCore = Math.hypot(world.x + 1.1, world.z - 2.3) < 20;
      const floatY = isCore ? 9.5 : 3.8;

      const root = new THREE.Group();
      root.position.set(world.x, floatY, world.z);

      const iconTex = this.#getIconTexture(pin.category, colorHex, isSelected);
      const iconMat = new THREE.SpriteMaterial({
        map: iconTex,
        transparent: true,
        opacity: 1,
        depthTest: false,
      });
      const iconSprite = new THREE.Sprite(iconMat);
      iconSprite.renderOrder = isSelected ? 40 : tier === 1 ? 20 : 12;
      iconSprite.userData.pinId = pin.id;
      root.add(iconSprite);

      const labelTex = createMinimalLabelTexture(THREE, pin.name, colorHex, isSelected);
      const labelMat = new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.visible = isSelected;
      labelSprite.renderOrder = isSelected ? 45 : 26;
      labelSprite.userData.pinId = pin.id;
      root.add(labelSprite);

      this.group.add(root);
      this._hitMeshes.push(iconSprite, labelSprite);
      this._disposables.push(iconMat, labelTex, labelMat);
      this._pinEntries.push({
        id: pin.id,
        root,
        iconSprite,
        iconMat,
        labelSprite,
        tier,
        isSelected,
      });
    }
  }

  /**
   * Raycast strictly against currently visible icons/labels (respecting Zoom LOD!).
   */
  pickPin(raycaster) {
    const visibleTargets = this._hitMeshes.filter(
      (obj) => obj.visible && obj.parent?.visible && (obj.material?.opacity ?? 1) > 0.15,
    );
    if (visibleTargets.length === 0) return null;
    const hits = raycaster.intersectObjects(visibleTargets, false);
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
    const colorInt = new THREE.Color(ping.color || "#56f0ff").getHex();

    const mat = new THREE.MeshBasicMaterial({
      color: colorInt,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const geom = new THREE.RingGeometry(0.8, 1.4, 40);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(world.x, 0.35, world.z);

    this.pingGroup.add(mesh);
    this._pings.push({ mesh, geom, mat, age: 0, maxAge: 2.2 });
  }

  /**
   * Smooth 3-tier Zoom LOD:
   * - Far overview (`camDist > 112`): ONLY Tier 1 key landmarks & user pins!
   * - Mid zoom (`camDist 68..112`): Tier 2 fades smoothly in!
   * - Close street zoom (`camDist < 68`): ALL 65+ Tier 3 pins appear smoothly!
   */
  update(_elapsed, dt, camera, camDistance = null) {
    const zoomDist = camDistance ?? camera.position.length();

    for (const entry of this._pinEntries) {
      const hovered = entry.id === this._hoveredId;
      const forceShow = entry.isSelected || hovered || this._bypassLod;

      // Smooth LOD alpha based on camera zoom distance
      let lodAlpha = 1;
      if (!forceShow) {
        if (entry.tier === 2) {
          lodAlpha = Math.max(0, Math.min(1, (116 - zoomDist) / 22));
        } else if (entry.tier === 3) {
          lodAlpha = Math.max(0, Math.min(1, (72 - zoomDist) / 18));
        }
      }

      const visible = lodAlpha > 0.04;
      entry.root.visible = visible;
      if (!visible) continue;

      entry.iconMat.opacity = lodAlpha;

      const dist = camera.position.distanceTo(entry.root.position);
      // Constant screen-space sizing: crisp & delicate at every zoom (zero foreground blow-up!)
      const baseScale = Math.max(0.45, Math.min(4.0, dist * 0.028));
      const mult = entry.isSelected ? 1.36 : hovered ? 1.22 : entry.tier === 1 ? 1.06 : 0.88;
      const iconScale = baseScale * mult;

      entry.iconSprite.scale.set(iconScale, iconScale, 1);
      entry.iconSprite.renderOrder = entry.isSelected ? 42 : hovered ? 38 : entry.tier === 1 ? 20 : 12;

      // Show clean minimal label ONLY for selected, hovered, or tight street close-up (`dist < 38`)
      const showLabel = entry.isSelected || hovered || (dist < 38 && lodAlpha > 0.7);
      entry.labelSprite.visible = showLabel;
      if (showLabel) {
        const labelW =
          Math.max(1.2, Math.min(10.0, dist * 0.105)) *
          (entry.isSelected || hovered ? 1.12 : 0.95);
        entry.labelSprite.scale.set(labelW, labelW * (72 / 512), 1);
        entry.labelSprite.position.y = iconScale * 0.66 + dist * 0.008;
      }
    }

    for (let i = this._pings.length - 1; i >= 0; i -= 1) {
      const p = this._pings[i];
      p.age += dt;
      const t = p.age / p.maxAge;
      if (t >= 1) {
        this.pingGroup.remove(p.mesh);
        p.geom.dispose();
        p.mat.dispose();
        this._pings.splice(i, 1);
        continue;
      }
      p.mesh.scale.setScalar(1 + t * 14);
      p.mat.opacity = (1 - t) * 0.9;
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
    for (const tex of this._iconCache.values()) tex.dispose?.();
    this._iconCache.clear();
    for (const p of this._pings) {
      this.pingGroup.remove(p.mesh);
      p.geom.dispose();
      p.mat.dispose();
    }
    this._pings = [];
  }
}
