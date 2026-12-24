// Quarter-turns preserve the original footprint by swapping the two axes.
export function faceStreets(lots, routes) {
  const segments = [];
  for (const { h, deck, width, id } of routes) {
    if (h) continue;
    for (let j = 1; j < deck.length; j++) {
      const a = deck[j - 1],
        b = deck[j],
        u = b.x - a.x,
        v = b.z - a.z;
      segments.push([a.x, a.z, u, v, 1 / (u * u + v * v || 1), width, id]);
    }
  }
  for (const lot of lots) {
    let best = 3.15 ** 2,
      dx,
      dz,
      span,
      id;
    for (const [x, z, u, v, inv, w, key] of segments) {
      if (Math.abs(x - lot.x) > 4 || Math.abs(z - lot.z) > 4) continue;
      const a = x - lot.x,
        b = z - lot.z,
        t = Math.min(1, Math.max(0, -(u * a + v * b) * inv));
      const X = a + t * u,
        Z = b + t * v,
        ds = X * X + Z * Z;
      if (ds < best) {
        best = ds;
        dx = X;
        dz = Z;
        span = w;
        id = key;
      }
    }
    if (dx === undefined || !best) continue;
    const turn = Math.round(((Math.atan2(dx, dz) - lot.rotY) * 2) / Math.PI);
    lot.rotY += (turn * Math.PI) / 2;
    if (Math.abs(turn) % 2) [lot.w, lot.d] = [lot.d, lot.w];
    const dist = Math.sqrt(best),
      c = Math.cos(lot.rotY),
      s = Math.sin(lot.rotY);
    lot.street = {
      id,
      dist,
      angle: Math.atan2(dx, dz),
      clearance:
        dist -
        span / 2 -
        (0.5 * (Math.abs(dx * c - dz * s) * lot.w + Math.abs(dx * s + dz * c) * lot.d)) / dist,
    };
  }
  return lots;
}
