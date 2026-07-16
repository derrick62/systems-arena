/**
 * Copy Monaco's static AMD/minified assets into public/.
 *
 * @monaco-editor/react supports loading Monaco from static local assets.
 * Keeping this path stable avoids editor bundling changes during the Vite
 * migration and keeps the editor offline-friendly.
 */

const fs = require("fs");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const source = path.join(projectRoot, "node_modules", "monaco-editor", "min", "vs");
const target = path.join(projectRoot, "public", "monaco", "vs");

if (!fs.existsSync(source)) {
  console.error(`Monaco assets not found at ${source}`);
  process.exit(1);
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.cpSync(source, target, { recursive: true });

console.log(`Copied Monaco assets to ${path.relative(projectRoot, target)}`);
