import * as T from "../../vendor/three.module.min.js";
import { designLot } from "./parcels.js";
import { normalizeDistrictPalette, DEFAULT_DISTRICT_PALETTE } from "../state/district-palettes.js";

const caps = new WeakMap();
function cap(outline) {
  if (!caps.has(outline))
    caps.set(
      outline,
      T.ShapeUtils.triangulateShape(
        outline.map(([x, z]) => new T.Vector2(x, z)),
        [],
      ),
    );
  return caps.get(outline);
}
// Exported for the Blender kit, runtime geometry and automated topology checks.
export function tessellate(part, emit) {
  const { outline, tint } = part;
  const emitCap = (ring, invert, style) => {
    for (const [a, b, c] of cap(outline))
      emit(ring[a], ring[invert ? c : b], ring[invert ? b : c], style, tint, 0);
  };
  if (part.type === "shed") {
    const { w, x, y, z, h, d, style } = part;
    const ring = (t) => outline.map(([u, v]) => [x + u * w, y + v * h, z + t * d]);
    const front = ring(0.5),
      rear = ring(-0.5);
    emitCap(front, false, style);
    emitCap(rear, true, style);
    for (let i = 0; i < front.length; i++) {
      const j = (i + 1) % front.length;
      const roof = outline[j][0] < outline[i][0];
      const key = roof ? 4 : style;
      emit(rear[i], rear[j], front[j], key, roof ? 0x657481 : tint, 0);
      emit(rear[i], front[j], front[i], key, roof ? 0x657481 : tint, 0);
    }
    return;
  }
  const rings = part.layers.map((l) => outline.map(([u, v]) => [l.x + u * l.w, l.y, l.z + v * l.d]));
  emitCap(rings[0], false, 5);
  emitCap(rings.at(-1), true, 4);
  for (let k = 1; k < rings.length; k++) {
    const bottom = rings[k - 1],
      top = rings[k],
      style = part.layers[k - 1].style;
    for (let i = 0; i < bottom.length; i++) {
      const j = (i + 1) % bottom.length;
      const a = bottom[i],
        b = top[i],
        c = top[j],
        d = bottom[j];
      const width = Math.hypot(a[0] - d[0], a[2] - d[2]),
        height = b[1] - a[1];
      const key = style < 3 && (height < 0.117 || width < 0.068) ? 4 : style;
      const U = Math.max(1, Math.round(width / (style === 0 ? 0.217 : 0.293))),
        V = Math.max(1, Math.round(height / (style === 0 ? 0.343 : 0.398)));
      emit(a, b, c, key, tint, U, V, 0);
      emit(a, c, d, key, tint, U, V, 1);
    }
  }
}

// Remove the concealed interfaces between adjoining modules. Work only on
// level caps, where an upper module can cover part of the one underneath.
// The exposed eaves and terraces retain their original material and winding.
const det = (a, b, c) => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
const area = (poly) => {
  let total = 0;
  for (let j = 2; j < poly.length; j++) total += det(poly[0], poly[j - 1], poly[j]);
  return total;
};
function difference(poly, tri, out) {
  const sign = tri.sign;
  let current = poly,
    fragments = [];
  for (let i = 0; i < 3; i++) {
    const a = tri.p[i],
      b = tri.p[(i + 1) % 3],
      inside = [],
      outside = [];
    for (let j = 0; j < current.length; j++) {
      const p = current[j],
        q = current[(j + 1) % current.length];
      const u = sign * det(a, b, p),
        v = sign * det(a, b, q);
      if (u >= -1e-10) inside.push(p);
      if (u <= 1e-10) outside.push(p);
      if ((u > 1e-10 && v < -1e-10) || (u < -1e-10 && v > 1e-10)) {
        const t = u / (u - v);
        const point = [p[0] + t * (q[0] - p[0]), p[1], p[2] + t * (q[2] - p[2])];
        inside.push(point);
        outside.push(point);
      }
    }
    if (inside.length < 3 || Math.abs(area(inside)) < 1e-10) {
      out.push(poly);
      return;
    }
    if (outside.length >= 3 && Math.abs(area(outside)) > 1e-10) fragments.push(outside);
    current = inside;
  }
  out.push(...fragments);
}
export function exterior(parts, emit) {
  const levels = new Map();
  function record(a, b, c, style, tint, U, V, j) {
    if (a[1] !== b[1] || a[1] !== c[1]) {
      emit(a, b, c, style, tint, U, V, j);
      return;
    }
    const y = Math.round(a[1] * 1e7);
    if (!levels.has(y)) levels.set(y, []);
    const row = levels.get(y);
    row.push({
      p: [a, b, c],
      style,
      tint,
      sign: Math.sign(det(a, b, c)),
      x0: Math.min(a[0], b[0], c[0]),
      x1: Math.max(a[0], b[0], c[0]),
      z0: Math.min(a[2], b[2], c[2]),
      z1: Math.max(a[2], b[2], c[2]),
    });
  }
  for (const p of parts) tessellate(p, record);
  for (const row of levels.values()) {
    for (const a of row) {
      let pieces = [a.p];
      for (const b of row) {
        if (!pieces.length) break;
        if (a.sign === b.sign || b.x0 >= a.x1 || b.x1 <= a.x0 || b.z0 >= a.z1 || b.z1 <= a.z0) continue;
        const next = [];
        for (const piece of pieces) difference(piece, b, next);
        pieces = next;
      }
      for (const p of pieces)
        for (let k = 2; k < p.length; k++) {
          if (Math.abs(det(p[0], p[k - 1], p[k])) > 1e-10) emit(p[0], p[k - 1], p[k], a.style, a.tint, 0);
        }
    }
  }
}

export function streetscape(lots, makeMaterial, palette) {
  const group = new T.Group(),
    types = new Map(),
    buckets = new Map(),
    chunks = [];
  group.name = "District architecture";
  const material = makeMaterial();
  material.defines = { PARCEL: 1 };
  const colours = new Map();
  // Finish one district tile at a time instead of retaining boxed XYZ, UV
  // and colour arrays for every triangle in the city until the final upload.
  for (const lot of lots) {
    const key = lot.district + "_" + Math.floor(lot.x / 18) + "_" + Math.floor(lot.z / 18);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(lot);
  }
  for (const [name, tile] of buckets) {
    const district = tile[0].district;
    let capacity = tile.length * 480,
      count = 0;
    let positions = new Float32Array(capacity * 3),
      stock = new Float32Array(capacity * 4),
      tints = new Uint8Array(capacity * 3);
    const grow = (array) => {
      const next = new array.constructor(array.length * 2);
      next.set(array);
      return next;
    };
    for (const lot of tile) {
      const design = designLot(lot);
      const { parts, kind, ...facade } = design;
      lot.kind = kind;
      lot.facade = facade;
      types.set(kind, (types.get(kind) ?? 0) + 1);
      const c = Math.cos(lot.rotY),
        s = Math.sin(lot.rotY);
      const phase = (design.seed % 977) / 977;
      function write(p, u, v, m, ink) {
        if (count === capacity) {
          capacity *= 2;
          positions = grow(positions);
          stock = grow(stock);
          tints = grow(tints);
        }
        const i = count * 3,
          j = count * 4;
        positions[i] = lot.x + c * p[0] + s * p[2];
        positions[i + 1] = p[1];
        positions[i + 2] = lot.z - s * p[0] + c * p[2];
        stock[j] = u;
        stock[j + 1] = v;
        stock[j + 2] = m;
        stock[j + 3] = phase;
        tints[i] = ink[0];
        tints[i + 1] = ink[1];
        tints[i + 2] = ink[2];
        count++;
      }
      function emit(a, b, d, m, tint, U, V = 0, j = 0) {
        if (!colours.has(tint))
          colours.set(
            tint,
            new T.Color(tint).toArray().map((n) => Math.round(255 * n)),
          );
        const ink = colours.get(tint);
        const first = U === 0 ? -1 : 0;
        write(a, first, 0, m, ink);
        write(b, j ? U : first, V, m, ink);
        write(d, U || -1, j ? 0 : V, m, ink);
      }
      exterior(parts, emit);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(positions.slice(0, count * 3), 3));
    geo.setAttribute("stock", new T.BufferAttribute(stock.slice(0, count * 4), 4));
    geo.setAttribute("ink", new T.BufferAttribute(tints.slice(0, count * 3), 3, true));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, material);
    mesh.name = name;
    const shade = new T.Color();
    mesh.onBeforeRender = (renderer, scene, camera, geometry, mat) => {
      if (mat !== material) return;
      mat.uniforms.uZone.value.copy(shade);
      mat.uniformsNeedUpdate = true;
    };
    group.add(mesh);
    chunks.push({ mesh, district, shade });
  }
  material.uniforms.uZone = { value: new T.Color() };
  function applyDistrictPalette(value) {
    const pal = normalizeDistrictPalette(value ?? DEFAULT_DISTRICT_PALETTE);
    for (const c of chunks) c.shade.set(pal[c.district] ?? pal["city-center"]);
  }
  applyDistrictPalette(palette);
  return {
    group,
    types,
    applyDistrictPalette,
    count: lots.length,
    update() {},
    dispose() {
      for (const c of chunks) c.mesh.geometry.dispose();
      material.dispose();
    },
  };
}
