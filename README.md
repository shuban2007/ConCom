# ConCom — Local-Device File Converter, Compressor & Archiver

ConCom is a private, 100% client-side file conversion, compression, and archive workbench that runs directly on your device hardware using WebAssembly and open-source JavaScript engines—with zero server uploads and zero external APIs.

---

## Core Architecture

### 1. Three Mix-and-Match Workflow Options (Shown Post-Upload)
- **Convert Format:** Toggle between `Keep Original` or `Convert To` using the smart compatibility filter (`src/core/filtrationEngine.ts`) showing only valid targets for your uploaded files across 45 formats.
- **Compress Files:** Choose `None`, `Light`, `Balanced`, or `Maximum` (plus optional collapsed fine-tuning for image quality/DPI, video CRF/scaling, audio bitrate, metadata stripping, and DEFLATE level), while automatically preserving the original file if same-format recompression would bloat it.
- **Zip & Archive:** Pick `Off`, `Normal ZIP (.zip)`, `7-Zip (.7z)`, or `TAR.GZ` (either packed into one bundle or per-file), powered by `fflate` and local `7z-wasm` (`7-Zip 24.09` WASM). Also inspects and extracts `.rar` / `.7z` / `.zip` / `.tar` / `.gz` archives locally.

### 2. Local File Health & Corruption Inspector (`src/core/fileInspector.ts`)
- Inspects real magic bytes via `file-type`, verifies container headers/EOFs (`PDF`, `JPG`, `PNG`, `ZIP/OOXML`, `7z`, `RAR`), flags password-locked PDFs, catches 0-byte or HTML-disguised-as-binary downloads, parses structured `JSON`/`XML`/`SVG` validity, and auto-corrects mismatched extensions before processing starts.

### 3. Universal Open-Source Engines
Heavy WASM engines load lazily on demand so mobile page loads stay light:

| Category | Formats Supported | Open-Source Local Engines |
| --- | --- | --- |
| **Photos & Raster/Vector** | `JPG`, `PNG`, `WebP`, `AVIF`, `GIF`, `BMP`, `TIFF`, `SVG`, `ICO`, `HEIC/HEIF` | `@jsquash/jpeg` (MozJPEG), `@jsquash/webp`, `@jsquash/avif`, `@jsquash/png` + `@jsquash/oxipng`, `@jsquash/resize`, `upng-js`, `heic2any`, `utif`, `gifenc`, `dompurify` |
| **Video & Motion** | `MP4`, `WebM`, `MOV`, `MKV`, `AVI`, animated `GIF` & `WebP` | `@ffmpeg/ffmpeg` (`@ffmpeg/core` single-thread & `@ffmpeg/core-mt` multi-thread WASM) |
| **Audio & Speech** | `MP3`, `WAV`, `AAC`, `M4A`, `OGG`, `FLAC`, `OPUS` | `@ffmpeg/ffmpeg` (including video audio-track extraction) |
| **PDF & Office Docs** | `PDF`, `DOCX`, `TXT`, `MD`, `HTML`, `RTF`, `ODT`, `EPUB` | `pdf-lib`, `pdfjs-dist`, `jspdf`, `jspdf-autotable`, `mammoth`, `docx`, `marked`, `turndown`, `fflate` |
| **Spreadsheets & Slides** | `XLSX`, `XLS`, `ODS`, `CSV`, `TSV`, `PPTX` | `xlsx` (SheetJS), `papaparse`, `pptxgenjs`, `fflate` |
| **Data & Archives** | `JSON`, `YAML`, `XML`, `TOML`, `ZIP`, `7Z`, `TAR`, `TAR.GZ`, `RAR` (extract) | `js-yaml`, `fast-xml-parser`, `smol-toml`, `fflate`, `7z-wasm`, `file-type` |

### 4. Automatic Hardware Throttling & Mobile Protection (`src/core/deviceProfiler.ts`, `src/core/batchScheduler.ts`)
- Probes `navigator.hardwareConcurrency`, `navigator.deviceMemory`, mobile/touch heuristics, `crossOriginIsolated` (`SharedArrayBuffer`), `WebCodecs`, `OffscreenCanvas`, and `Save-Data` automatically without requiring manual settings.
- Automatically protects low-memory phones (`<= 4 GB` RAM) by serializing execution, yielding between files, capping media resolution (`1280p`), and flagging oversized media (`65 MB` media / `120 MB` general) with optional manual unlock, while scaling multi-core throughput on desktops.

---

## Development & Deployment

```bash
npm install
npm run dev      # Syncs local WASM/worker assets (FFmpeg, PDF.js, 7z-wasm) and starts Vite dev server
npm test         # Runs Vitest suite
npm run build    # Type-checks and builds production bundle into dist/
```

Vercel deployment includes [vercel.json](vercel.json) with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers so browsers enable `SharedArrayBuffer` for multi-threaded WebAssembly out of the box.
