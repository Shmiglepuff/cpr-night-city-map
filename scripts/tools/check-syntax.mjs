/**
 * Cross-platform syntax, relative-import, and localization parity verifier.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const rootDir = path.resolve(import.meta.dirname, "..", "..");

function walkFiles(dir, extensions, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "release") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, extensions, acc);
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      acc.push(full);
    }
  }
  return acc;
}

const jsFiles = walkFiles(rootDir, [".js", ".mjs"]);
for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
}

// Verify relative static imports resolve to existing files
const importRegex = /from\s+["'](\.[^"']+)["']/g;
for (const file of jsFiles) {
  const src = fs.readFileSync(file, "utf8");
  for (const match of src.matchAll(importRegex)) {
    const resolved = path.resolve(path.dirname(file), match[1]);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Broken relative import "${match[1]}" in ${file}`);
    }
  }
}

// Verify EN/RU i18n key parity
function flattenKeys(obj, prefix = "", out = new Set()) {
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flattenKeys(v, full, out);
    } else {
      out.add(full);
    }
  }
  return out;
}

const en = JSON.parse(fs.readFileSync(path.join(rootDir, "lang", "en.json"), "utf8"));
const ru = JSON.parse(fs.readFileSync(path.join(rootDir, "lang", "ru.json"), "utf8"));
const enKeys = flattenKeys(en);
const ruKeys = flattenKeys(ru);

const missingInRu = [...enKeys].filter((k) => !ruKeys.has(k));
const missingInEn = [...ruKeys].filter((k) => !enKeys.has(k));
if (missingInRu.length || missingInEn.length) {
  throw new Error(
    `Localization mismatch: missing in RU [${missingInRu.join(", ")}], missing in EN [${missingInEn.join(", ")}]`,
  );
}

console.log(
  `OK: ${jsFiles.length} JS/MJS files syntax+imports valid; ${enKeys.size} EN/RU i18n keys matched 100%.`,
);
