import path from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const root = path.resolve(import.meta.dirname, "../..");
function gzip(data) {
  return gzipSync(data, { level: 9 }).toString("base64");
}

// Blender street props contain many mirrored parts. Keep the six coordinate
// and normal streams together by axis, with signs separate from magnitudes.
// Triangle indices tend to repeat the relative pattern of the preceding face.
function packStreet(groups, sizes) {
  const parts = [];
  for (const [name, model] of Object.entries(groups)) {
    const target = (sizes[name] = {});
    for (const [part, pair] of Object.entries(model)) {
      target[part] = pair.map((x) => x.length);
      parts.push(pair);
    }
  }
  const bytes = [];
  for (let axis = 0; axis < 6; axis++) {
    const signs = [];
    for (const [a] of parts)
      for (let i = axis; i < a.length; i += 6) {
        const value = a[i];
        if (!Number.isInteger(value) || Math.abs(value) > 0x7fffffff)
          throw Error("Invalid street coordinate");
        let x = Math.abs(value);
        while (x >= 128) {
          bytes.push(128 | (x & 127));
          x >>>= 7;
        }
        bytes.push(x);
        signs.push(+(value < 0));
      }
    for (const sign of signs) bytes.push(sign);
  }
  const high = [];
  for (const [, a] of parts)
    for (let i = 0; i < a.length; i++) {
      const diff = a[i] - (a[i - 3] ?? 0);
      if (!Number.isInteger(diff) || diff < -32768 || diff > 32767)
        throw Error("Street index delta exceeds 16 bits");
      const x = (diff << 1) ^ (diff >> 31);
      bytes.push(x & 255);
      high.push(x >>> 8);
    }
  for (const value of high) bytes.push(value);
  return bytes;
}

export function packMesh(source) {
  const curb = Array.isArray(source),
    stride = curb ? 6 : 3;
  const groups = curb ? source[1] : source,
    sizes = {},
    values = curb ? packStreet(groups, sizes) : [];
  if (!curb)
    for (const [name, model] of Object.entries(groups)) {
      const target = (sizes[name] = {});
      for (const [part, pair] of Object.entries(model)) {
        target[part] = pair.map((a) => a.length);
        for (const [k, a] of pair.entries()) {
          const step = k === 0 ? stride : 1;
          for (let axis = 0; axis < step; axis++) {
            let prev = 0;
            for (let i = axis; i < a.length; i += step) {
              const diff = a[i] - prev;
              if ((diff | 0) !== diff) throw Error("Non-integer mesh delta in " + name);
              let value = ((diff << 1) ^ (diff >> 31)) >>> 0;
              while (value >= 128) {
                values.push((value & 127) | 128);
                value >>>= 7;
              }
              values.push(value);
              prev = a[i];
            }
          }
        }
      }
    }
  const header = Buffer.from(JSON.stringify([stride, curb ? source[0] : null, sizes, curb ? 1 : 0]));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(header.length);
  return gzip(Buffer.concat([size, header, Buffer.from(values)]));
}

const packed = {
  name: "packed-geometry",
  setup(api) {
    api.onLoad({ filter: /[\\/]data[\\/](?:[a-z]+-mesh|overview)\.js$/ }, async ({ path: file }) => {
      const data = await import(pathToFileURL(file));
      const [[name, source]] = Object.entries(data);
      const decoder =
        name === "OVERVIEW"
          ? 'JSON.parse(new TextDecoder().decode(await expandData("' + gzip(JSON.stringify(source)) + '")))'
          : 'await unpackMesh("' + packMesh(source) + '")';
      return {
        contents:
          'import {unpackMesh,expandData} from "../engine/unpack.js"; export const ' +
          name +
          "=" +
          decoder +
          ";",
        resolveDir: path.dirname(file),
      };
    });
  },
};

export async function bundleMap(outdir, overrides = {}, plugins = []) {
  return build({
    absWorkingDir: root,
    entryPoints: ["scripts/main.js"],
    outdir,
    format: "esm",
    target: "es2022",
    platform: "browser",
    bundle: true,
    splitting: true,
    chunkNames: "[name]-[hash]",
    minify: true,
    legalComments: "none",
    plugins: [...plugins, packed],
    ...overrides,
  });
}
