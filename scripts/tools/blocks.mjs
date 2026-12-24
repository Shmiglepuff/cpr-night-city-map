// Reproduce real parcel dimensions from the reference map in an editable kit.
// node scripts/tools/blocks.mjs <export directory>
import fs from "node:fs";
import path from "node:path";
import { designLot } from "../engine/parcels.js";
import { tessellate } from "../engine/parcel-mesh.js";
import { planFrontages } from "../engine/frontages.js";
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const sites = [
  {
    id: "center2",
    x: -10.857303010412853,
    z: 8.786381512493426,
    w: 1.464918379150238,
    d: 1.481232403727062,
    h: 5.482461456778983,
    infill: false,
    district: "city-center",
    rotY: 3.1066860685499065,
    base: 0.006,
    depth: 0.059,
    yard: { D: 0.6900127816935027, min: -0.006 },
  },
  {
    id: "watson2",
    x: -16.352046304094074,
    z: -41.3795038813674,
    w: 1.4691883532007923,
    d: 1.1338556900748982,
    h: 4.23571066771486,
    infill: false,
    district: "watson",
    rotY: -0.06981317007977318,
    base: 0.006,
    depth: 0.059,
    yard: { D: 0.32671048689139487, min: -0.006 },
  },
  {
    id: "docks2",
    x: 18.78057579192325,
    z: -68.90822663783413,
    w: 1.4242886589284054,
    d: 1.0277541204846932,
    h: 2.2260467633707455,
    infill: false,
    district: "watson",
    rotY: -1.0995574287564276,
    base: 0.010680740441923556,
    depth: 0.062033980288565334,
    yard: { D: 0.4430000000000002, min: -0.009381542574690116 },
  },
  {
    id: "west",
    x: 33.15428356139523,
    z: 5.421132583515941,
    w: 1.2021129585159012,
    d: 0.9080547787979013,
    h: 4.011223957552343,
    infill: false,
    district: "westbrook",
    rotY: 0.9773843811168245,
    base: 0.006,
    depth: 0.059,
    yard: { D: 0.845, min: -0.006 },
  },
  {
    id: "heywood2",
    x: -25.123465893723232,
    z: 20.175437513183624,
    w: 1.5178586142704822,
    d: 1.7589776402067394,
    h: 10.212424671752547,
    infill: false,
    district: "heywood",
    rotY: -0.03490658503988659,
    base: 0.006,
    depth: 0.059,
    yard: { D: 0.521, min: -0.006 },
  },
  {
    id: "mill",
    x: 36.73129868280407,
    z: 17.34530530930092,
    w: 1.0091245963962518,
    d: 1.2506294784095138,
    h: 3.1892030568122145,
    infill: false,
    district: "santo-domingo",
    rotY: 2.548180707911721,
    base: 0.006,
    depth: 0.059,
    yard: { D: 0.4528245006620588, min: -0.006 },
  },
  {
    id: "rancho2",
    x: 53.20213529917805,
    z: 35.004788346941474,
    w: 1.4865947944846938,
    d: 1.1618813083399786,
    h: 1.087015192648396,
    infill: false,
    district: "santo-domingo",
    rotY: 0.9773843811168245,
    base: 0.006001223447362799,
    depth: 0.05900121867870287,
    yard: { D: 0.845, min: -0.006001161579208899 },
  },
  {
    id: "coast2",
    x: -10.48048223173505,
    z: 48.23350682275841,
    w: 1.3068167644024828,
    d: 1.2450412443358452,
    h: 3.6993300479687594,
    infill: false,
    district: "pacifica",
    rotY: 3.7524578917878086,
    base: 0.006,
    depth: 0.059,
    yard: { D: 0.4597528735049875, min: -0.006 },
  },
  {
    id: "fort",
    x: -2.1292093184638134,
    z: 60.16036058760615,
    w: 1.347748393178359,
    d: 1.5885199733374642,
    h: 2.5057727936389727,
    infill: false,
    district: "dogtown",
    rotY: -0.9599310885968813,
    base: 0.006,
    depth: 0.059,
    yard: { D: 0.3936208624169498, min: -0.006 },
  },
  {
    id: "port",
    x: -53.9,
    z: -21.7,
    w: 3.98,
    d: 4.7,
    h: 2.496,
    rotY: 0.15,
    index: 2,
    district: "morro-rock",
    base: 0.006,
    depth: 0.059,
    yard: { D: 1.43, min: -0.006 },
  },
  {
    id: "desert2",
    x: 88,
    z: 11.7,
    w: 1.93,
    d: 1.758,
    h: 0.941,
    rotY: 0.18,
    index: 1,
    district: "badlands",
    base: 4.170856411421427,
    depth: 0.2957648682832877,
  },
];
const fixed = planFrontages([], { lights: [] }, () => 0);
const samples = [];
for (const site of sites) {
  const raw = { ...site, rotY: 0, base: 0 },
    design = designLot(raw);
  raw.facade = design;
  const solids = design.parts.map((p) => {
    const v = [],
      idx = new Map(),
      faces = [];
    const vertex = (q) => {
      const key = q.join();
      if (!idx.has(key)) {
        idx.set(key, v.length);
        v.push(q);
      }
      return idx.get(key);
    };
    tessellate(p, (a, b, c, mat, tint) => faces.push([vertex(a), vertex(b), vertex(c), mat, tint]));
    return { v, faces };
  });
  const scene = planFrontages([raw], { lights: [] }, () => 0);
  const local = scene.details
    .slice(fixed.details.length)
    .map(([x, y, z, ...rest]) => [x - site.x, y, z - site.z, ...rest]);
  samples.push({ district: site.district, name: design.kind, solids, details: local, depth: raw.depth });
}
fs.writeFileSync(path.join(out, "blocks.json"), JSON.stringify(samples));
