// Build bản máy cầm tay: một file game.js dạng IIFE (Powerboat chạy script thường, không chạy ES module)
// cùng index.html, phông chữ TTF. Kết quả ở dist-handheld/.
import { build } from 'vite';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'dist-handheld');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  root,
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: out,
    emptyOutDir: false,
    target: 'es2020',
    assetsInlineLimit: 1024 * 1024,
    lib: { entry: resolve(root, 'src/hh/main.js'), formats: ['iife'], name: 'BarricadeNights', fileName: () => 'game.js' },
  },
});
cpSync(resolve(root, 'handheld/static'), out, { recursive: true });
console.log('dist-handheld/ ready');
