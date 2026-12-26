import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const srcDir = resolve(rootDir, 'node_modules/@mediapipe/tasks-vision/wasm');
const destDir = resolve(rootDir, 'public/models/wasm');

if (!existsSync(srcDir)) {
  console.error(`[sync-wasm] Missing source directory: ${srcDir}`);
  process.exit(1);
}

const files = readdirSync(srcDir);
if (!files.includes('vision_wasm_internal.wasm')) {
  console.error(`[sync-wasm] Expected vision_wasm_internal.wasm inside ${srcDir}`);
  process.exit(1);
}

rmSync(destDir, { recursive: true, force: true });
mkdirSync(destDir, { recursive: true });
cpSync(srcDir, destDir, { recursive: true });

console.log(`[sync-wasm] Synced ${files.length} MediaPipe WASM asset(s) to public/models/wasm/`);
