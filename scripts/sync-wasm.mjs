import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const copies = [
  {
    src: path.join(root, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm'),
    dest: path.join(root, 'public', 'ffmpeg', 'st'),
  },
  {
    src: path.join(root, 'node_modules', '@ffmpeg', 'core-mt', 'dist', 'esm'),
    dest: path.join(root, 'public', 'ffmpeg', 'mt'),
  },
  {
    src: path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs'),
    dest: path.join(root, 'public', 'pdf', 'pdf.worker.min.mjs'),
    isFile: true,
  },
  {
    src: path.join(root, 'node_modules', '7z-wasm', '7zz.wasm'),
    dest: path.join(root, 'public', '7z', '7zz.wasm'),
    isFile: true,
  },
];

for (const item of copies) {
  if (!fs.existsSync(item.src)) {
    console.warn(`[sync-wasm] Missing source: ${item.src}`);
    continue;
  }

  if (item.isFile) {
    fs.mkdirSync(path.dirname(item.dest), { recursive: true });
    fs.copyFileSync(item.src, item.dest);
    console.log(`[sync-wasm] Copied ${path.relative(root, item.dest)}`);
  } else {
    fs.mkdirSync(item.dest, { recursive: true });
    for (const file of fs.readdirSync(item.src)) {
      const from = path.join(item.src, file);
      const to = path.join(item.dest, file);
      if (fs.statSync(from).isFile()) {
        fs.copyFileSync(from, to);
      }
    }
    console.log(`[sync-wasm] Synced ${path.relative(root, item.dest)}`);
  }
}
