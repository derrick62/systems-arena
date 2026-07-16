#!/usr/bin/env node

/**
 * Summarize Vite build assets after `npm run build`.
 *
 * This intentionally reads the emitted files instead of parsing terminal
 * output, so it stays useful in CI logs and on Windows shells.
 */

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const projectRoot = path.resolve(__dirname, "..");
const assetsDir = path.join(projectRoot, "build", "assets");

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`;
}

function readAssets() {
  if (!fs.existsSync(assetsDir)) {
    console.error("No build assets found. Run `npm run build` first.");
    process.exit(1);
  }

  return fs
    .readdirSync(assetsDir)
    .filter((fileName) => fileName.endsWith(".js") || fileName.endsWith(".css"))
    .map((fileName) => {
      const filePath = path.join(assetsDir, fileName);
      const content = fs.readFileSync(filePath);

      return {
        fileName,
        rawBytes: content.length,
        gzipBytes: zlib.gzipSync(content).length,
        type: path.extname(fileName).slice(1),
      };
    })
    .sort((a, b) => b.rawBytes - a.rawBytes);
}

function routeName(fileName) {
  return fileName.replace(/-[A-Za-z0-9_]+(?=\.(js|css)$)/, "");
}

const assets = readAssets();
const largestJs = assets.filter((asset) => asset.type === "js").slice(0, 15);
const largestCss = assets.filter((asset) => asset.type === "css").slice(0, 10);

console.log("Largest JS assets");
console.table(
  largestJs.map((asset) => ({
    route: routeName(asset.fileName),
    raw: formatKb(asset.rawBytes),
    gzip: formatKb(asset.gzipBytes),
    file: asset.fileName,
  })),
);

console.log("Largest CSS assets");
console.table(
  largestCss.map((asset) => ({
    route: routeName(asset.fileName),
    raw: formatKb(asset.rawBytes),
    gzip: formatKb(asset.gzipBytes),
    file: asset.fileName,
  })),
);
