// One-time import of the exact baseline map JPEG (jpegtran -copy none,
// with standard tables). This tool is independent of normal release builds.
import fs from "node:fs";
import assert from "node:assert/strict";
import {
  tables,
  rangeCoder,
  probabilities,
  model,
  reconstruct,
  checksum,
} from "../../assets/map-stream-worker.js";
const [src, dest] = process.argv.slice(2);
const jpg = fs.readFileSync(src);
assert.equal(jpg.length, 2021531);
const header = jpg.subarray(0, 623);
const lookup = tables(header).map((table) => {
  const result = new Uint16Array(65536);
  for (const [key, n] of table.entries()) {
    if (!n) continue;
    const len = n & 31,
      code = n >>> 5;
    result.fill(key * 32 + len, code << (16 - len), (code + 1) << (16 - len));
  }
  return result;
});
let p = header.length,
  bits = 0,
  size = 0;
function fill() {
  while (size < 16) {
    const val = jpg[p++];
    if (val === 255) p++;
    bits = (bits << 8) | val;
    size += 8;
  }
}
function symbol(k) {
  fill();
  const code = lookup[k][(bits >>> (size - 16)) & 65535];
  if (!code) throw Error("Invalid JPEG");
  size -= code & 31;
  return code >>> 5;
}
function signed(n) {
  if (!n) return 0;
  fill();
  const x = (bits >>> (size -= n)) & ((1 << n) - 1);
  return x < 1 << (n - 1) ? x + 1 - (1 << n) : x;
}
const block = new Int16Array(64),
  dc = [0, 0, 0];
function read(part) {
  const c = part < 4 ? 0 : part - 3,
    k = c ? 2 : 0;
  block.fill(0);
  block[0] = dc[c] += signed(symbol(k));
  for (let i = 1; i < 64; i++) {
    const code = symbol(k + 1);
    if (!code) break;
    i += code >> 4;
    block[i] = signed(code & 15);
  }
}
function u32(num) {
  const v = Buffer.alloc(4);
  v.writeUInt32BE(num);
  return v;
}
const chunks = [Buffer.from("NCM1"), u32(checksum(jpg)), header];
const transfer = model(),
  stats = probabilities();
for (let row = 0; row < 142; row += 4) {
  const bytes = [],
    coder = rangeCoder(bytes, true, stats);
  for (let y = row; y < Math.min(142, row + 4); y++)
    for (let x = 0; x < 252; x++)
      for (let part = 0; part < 6; part++) {
        read(part);
        transfer(coder.bit, block, x, part, true);
      }
  coder.finish();
  chunks.push(u32(bytes.length), Buffer.from(bytes));
}
const packet = Buffer.concat(chunks);
console.log("Packed", packet.length);
console.time("reconstruct");
const decoded = await reconstruct(new Blob([packet]).stream());
console.timeEnd("reconstruct");
assert.ok(jpg.equals(decoded), "JPEG did not round-trip");
fs.writeFileSync(dest, packet);
