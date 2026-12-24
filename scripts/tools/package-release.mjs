/**
 * Packages the Foundry VTT v14 3D module into `release/module.json` and
 * `release/cpr-night-city-map.zip` with `module.json` at the archive root.
 */

import { bundleMap } from "./bundle.mjs";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const rootDir = path.resolve(import.meta.dirname, "..", "..");
const releaseDir = path.join(rootDir, "release");
const stageDir = path.join(releaseDir, "cpr-night-city-map");

fs.rmSync(releaseDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "module.json"), "utf8"));

const repo = process.env.GITHUB_REPOSITORY || "Shmiglepuff/cpr-night-city-map";
const rawTag = process.env.RELEASE_TAG || `v${manifest.version}`;
const version = rawTag.replace(/^v/, "");
const tag = `v${version}`;

manifest.version = version;
manifest.url = `https://github.com/${repo}`;
manifest.manifest = `https://github.com/${repo}/releases/latest/download/module.json`;
if (process.env.NCM_LOCAL_BUILD !== "1")
  manifest.download = `https://github.com/${repo}/releases/download/${tag}/cpr-night-city-map.zip`;
manifest.readme = `https://github.com/${repo}/blob/main/README.md`;
manifest.bugs = `https://github.com/${repo}/issues`;

const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
fs.writeFileSync(path.join(releaseDir, "module.json"), manifestText, "utf8");
fs.writeFileSync(path.join(stageDir, "module.json"), manifestText, "utf8");

const includePaths = ["LICENSE", "README.md", "assets", "lang", "styles", "vendor/THREE-LICENSE"];

for (const rel of includePaths) {
  const src = path.join(rootDir, rel);
  const dest = path.join(stageDir, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}

await bundleMap(path.join(stageDir, "scripts"));

const zipPath = path.join(releaseDir, "cpr-night-city-map.zip");
if (process.platform === "win32") {
  // Windows ships bsdtar with ZIP support. Pass each name as an argument
  // so paths containing spaces or apostrophes do not need shell quoting.
  execFileSync("tar.exe", ["-acf", zipPath, ...fs.readdirSync(stageDir)], {
    cwd: stageDir,
    stdio: "inherit",
  });
} else {
  execFileSync("zip", ["-rq", zipPath, "."], {
    cwd: stageDir,
    stdio: "inherit",
  });
}

fs.rmSync(stageDir, { recursive: true, force: true });
console.log(`Packaged ${manifest.id} v${version} -> ${zipPath}`);
