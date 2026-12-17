<div align="center">

<img src="public/logo.png" alt="ConCom Logo" width="84" height="84" />

# ConCom

**Private, local-device file conversion, compression & archive workbench.**  
*Drop any mix of photos, videos, audio, PDFs, Office documents, data files, or archives — processed directly on your device hardware with zero uploads.*

<p>
  <a href="https://concom.antideploy.app">
    <img src="https://img.shields.io/badge/Live_App-concom.antideploy.app-15803d?style=for-the-badge&logo=vercel&logoColor=white" alt="Live App on Antideploy" />
  </a>
  <img src="https://img.shields.io/badge/Processing-100%25_On--Device-0b6e8c?style=for-the-badge" alt="100% On-Device Processing" />
  <img src="https://img.shields.io/badge/Formats-45_Supported-be371d?style=for-the-badge" alt="45 Formats Supported" />
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/WebAssembly-7z_%7C_FFmpeg_%7C_jSquash-654ff0?style=flat-square&logo=webassembly&logoColor=white" alt="WebAssembly Codecs" />
  <img src="https://img.shields.io/badge/Tests-Vitest_12_Passing-15803d?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 12 Passing" />
</p>

<p>
  <a href="https://concom.antideploy.app">Live Workbench</a> &nbsp;&middot;&nbsp;
  <a href="#-3-step-mix--match-workflow">Workflow</a> &nbsp;&middot;&nbsp;
  <a href="#-supported-formats--open-source-engines">Formats &amp; Engines</a> &nbsp;&middot;&nbsp;
  <a href="#-smart-safety--hardware-protection">Health &amp; Throttling</a> &nbsp;&middot;&nbsp;
  <a href="#-quick-start">Quick Start</a>
</p>

</div>

---

## ✨ Why ConCom?

Most browser "converters" upload your private files to third-party servers, impose artificial wait queues or size paywalls, choke on mixed-format folders, or crash phone tabs with unthrottled workers.

ConCom flips that model completely:

| Pillar | What ConCom Does Locally |
| :--- | :--- |
| 🔒 **Zero Uploads, True Privacy** | Every codec, PDF engine, spreadsheet parser, and archive compressor runs inside your browser using **WebAssembly** and JS workers. Works even offline once loaded. |
| 🩺 **Pre-Flight Corruption Check** | Before processing a byte, [`fileInspector.ts`](src/core/fileInspector.ts) reads real magic headers via `file-type`, validates PDFs/images/archives/JSON/XML/SVG, catches HTML error pages saved with binary extensions, flags encrypted PDFs, and auto-fixes mismatched extensions. |
| 🎛️ **Clean Progressive UI** | Opens on a balanced 50/50 Hero + Dropzone view with accessible `(i)` helper popovers. Format targets, compression controls, and archive options stay hidden until files are loaded — and only compatible routes are shown. |
| 📱 **Automatic Hardware Scaling** | [`deviceProfiler.ts`](src/core/deviceProfiler.ts) inspects CPU cores, `deviceMemory`, mobile/touch heuristics, and `crossOriginIsolated` (`SharedArrayBuffer`) automatically — throttling phone concurrency safely while scaling laptop multi-core batches without manual switches. |

---

## 🔄 3-Step Mix & Match Workflow

Once you drop files or entire folders, choose **any 1, any 2, or all 3 actions** together:

```mermaid
flowchart LR
    A["Drop Files or Folders"] --> B["Magic-Byte Health &<br/>Compatibility Check"]
    B --> C{"Mix & Match Pipeline"}
    C --> D["1. Convert Format<br/>Filtered to valid targets"]
    C --> E["2. Compress Files<br/>None · Light · Balanced · Max"]
    C --> F["3. Zip & Archive<br/>Off · ZIP · 7z · TAR.GZ"]
    D & E & F --> G["Device-Aware Batch Scheduler"]
    G --> H["Download Files or Bundle"]
```

1. **🔄 Convert Format (`Keep Original` vs `Convert To`)**  
   ConCom's filtration graph ([`filtrationEngine.ts`](src/core/filtrationEngine.ts)) cross-checks every file in a mixed batch, shows **batch-compatible** output formats at the top, and lets you customize individual rows by fidelity tier (`Lossless / Exact`, `High-Fidelity Format`, `Document & Data Export`, `Extract Content`).
2. **🗜️ Compress Files (`None` · `Light` · `Balanced` · `Maximum`)**  
   Adjusts image quality/resize targets, video CRF/resolution, audio bitrate, metadata stripping, and DEFLATE/LZMA2 compression level — plus optional collapsed fine-tuning sliders. Choosing **None** passes untouched files straight through without lossy re-encoding, and ConCom automatically preserves smaller original bytes if same-format optimization ever increases file size.
3. **📦 Zip & Archive (`Off` · `Normal ZIP` · `7-Zip (.7z)` · `TAR.GZ`)**  
   Pack outputs either into **one combined archive** or **individually wrapped files** powered by `fflate` and local `7z-wasm` (`7-Zip 24.09` WASM). Also inspects CRC integrity and unpacks/repacks `.rar`, `.7z`, `.zip`, `.tar`, and `.gz` archives right in the browser *(note: creating new `.rar` archives is proprietary to WinRAR/RARLAB and documented right inside the UI via `(i)` tip)*.

---

## 🧩 Supported Formats & Open-Source Engines

ConCom supports **45 registered formats** across 7 categories. Heavy WASM runtimes lazy-load strictly on demand so initial page loads stay fast:

| Category | Formats Supported | Open-Source Local Engines | Key Capabilities |
| :--- | :--- | :--- | :--- |
| 🖼️ **Photos & Vector** | `JPG`, `PNG`, `WebP`, `AVIF`, `GIF`, `BMP`, `TIFF`, `SVG`, `ICO`, `HEIC` / `HEIF` | `@jsquash/jpeg` (MozJPEG), `@jsquash/webp`, `@jsquash/avif`, `@jsquash/png`, `@jsquash/oxipng`, `@jsquash/resize`, `upng-js`, `heic2any`, `utif`, `gifenc`, `dompurify`, `browser-image-compression` | Cross-convert iPhone `HEIC`, lossless PNG/Oxipng crunch, SVG sanitization & raster export, multi-size `.ico` |
| 🎬 **Video & Motion** | `MP4`, `WebM`, `MOV`, `MKV`, `AVI`, animated `GIF` & `WebP` | `@ffmpeg/ffmpeg` (`@ffmpeg/core` ST & `@ffmpeg/core-mt` MT WASM) | Codec transcoding, CRF & max-dimension scaling, audio track extraction, clip-to-GIF/WebP |
| 🎵 **Audio & Speech** | `MP3`, `WAV`, `AAC` / `M4A`, `OGG`, `FLAC`, `OPUS` | `@ffmpeg/ffmpeg` | Lossless/lossy transcoding, configurable kbps bitrate (`64k`–`320k`) |
| 📄 **PDF & Rich Docs** | `PDF`, `DOCX`, `TXT`, `MD`, `HTML`, `RTF`, `ODT`, `EPUB` | `pdf-lib`, `pdfjs-dist`, `jspdf`, `jspdf-autotable`, `mammoth`, `docx`, `marked`, `turndown`, `fflate` | Merge multi-PDFs, compress PDFs, render PDF pages to PNG/JPG/WebP or extract text, Markdown ↔ DOCX/HTML/EPUB/ODT |
| 📊 **Sheets & Decks** | `XLSX`, `XLS`, `ODS`, `CSV`, `TSV`, `PPTX` | `xlsx` (SheetJS), `papaparse`, `pptxgenjs`, `fflate` | Clean spreadsheet conversions (`CSV ↔ XLSX ↔ ODS`), export tables & docs into `.pptx` slide decks or `.pdf` |
| 🧠 **Structured Data** | `JSON`, `YAML`, `XML`, `TOML` | `js-yaml`, `fast-xml-parser`, `smol-toml` | Lossless cross-format serialization & minification under compression presets |
| 📦 **Archives** | `ZIP`, `7z`, `TAR`, `GZ` / `TAR.GZ`, `RAR` *(inspect & extract)* | `7z-wasm`, `fflate`, `file-type` | Create `.zip`, `.7z` (LZMA2), `.tar.gz`; inspect CRC integrity; unpack & convert `.rar`/`.7z`/`.zip` into open formats |

---

## 🩺 Smart Safety & Hardware Protection

- **File Integrity Inspector (`src/core/fileInspector.ts`):**
  - Verifies magic numbers via `file-type` instead of trusting filename suffixes alone (`image.jpg` containing PNG data gets auto-corrected cleanly).
  - Detects `0`-byte files, truncated JPEG (`FF D9`) / PNG (`IEND`) / PDF (`%%EOF`) / ZIP (`EOCD`) containers, HTML error pages masquerading as downloads, password-encrypted PDFs (`/Encrypt`), and invalid JSON/XML/SVG markup.
- **Device-Aware Batch Scheduler (`src/core/batchScheduler.ts`):**
  - Serializes heavy WASM engines (`FFmpeg`, `7z-wasm`, `AVIF`) so WebAssembly linear heaps never collide.
  - Detects low-memory phones (`<= 4 GB RAM` / mobile UA), enforces memory guardrails (`65 MB` media / `120 MB` general) with one-click manual bypass (`Unlock Limits`), and yields frames between files to keep mobile tabs responsive.
- **COOP/COEP Multi-Thread Support:**
  - Configured in [`vite.config.ts`](vite.config.ts) and [`vercel.json`](vercel.json) (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`) so browsers automatically unlock `SharedArrayBuffer` and `@ffmpeg/core-mt` where supported, falling back cleanly to single-threaded WASM elsewhere.

---

## 🗂️ Project Structure

```text
ConCom/
├── public/
│   ├── fonts/               # Self-hosted Public Sans & JetBrains Mono variable fonts
│   ├── logo.png             # Brand emblem & favicons (favicon.png, favicon.ico, apple-touch-icon.png)
│   └── 7z/, ffmpeg/, pdf/   # Synced locally via scripts/sync-wasm.mjs (gitignored)
├── scripts/
│   └── sync-wasm.mjs        # Copies WASM & PDF worker assets from node_modules
├── src/
│   ├── components/
│   │   ├── TopNav.tsx       # Theme-reactive top bar, brand logo, privacy tip & light/dark toggle
│   │   ├── HeroDropSection.tsx  # 50/50 Hero + crop-marked dropzone (collapses on upload)
│   │   ├── PipelineBuilder.tsx  # 3-card post-upload controls (Convert / Compress / Zip)
│   │   ├── BatchQueue.tsx       # Per-file health badges, compatible route switcher & byte gauges
│   │   ├── SessionAnalytics.tsx # Input vs output summary & bundle (.zip / .7z / .tar.gz) CTA
│   │   └── InfoTip.tsx          # Portal-mounted accessible (i) guidance popovers
│   ├── core/
│   │   ├── formatRegistry.ts    # 45 formats, MIME maps & extension/magic matching
│   │   ├── filtrationEngine.ts  # Directed route graph & mixed-batch target solver
│   │   ├── fileInspector.ts     # Magic-byte, EOF, encryption & syntax health validation
│   │   ├── deviceProfiler.ts    # Hardware detection, presets & mobile guardrails
│   │   └── batchScheduler.ts    # Sequential heavy-WASM + concurrent light-worker scheduler
│   └── engines/                 # Modular codecs (image, media, pdf, office, data, archive)
├── tests/
│   └── concom.test.ts           # Vitest suite (formats, inspector, 7z-wasm, pdf, office, data)
├── vercel.json                  # COOP/COEP headers for SharedArrayBuffer MT-WASM
└── vite.config.ts               # Vite + React + Tailwind v4 configuration
```

---

## 🚀 Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/shuban2007/ConCom.git
cd ConCom

# 2. Install dependencies (automatically syncs local WASM/worker assets)
npm install

# 3. Start local development server (http://localhost:3000)
npm run dev

# 4. Run unit & codec test suite
npm test

# 5. Typecheck & build production bundle into dist/
npm run build
```

### Live Hosting

ConCom is hosted live at **[https://concom.antideploy.app](https://concom.antideploy.app)** as a static Vite build with zero backend servers or storage buckets—your files remain strictly on your own device from start to finish.
