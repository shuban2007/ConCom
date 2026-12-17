# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Everyday users and power users on mobile phones, tablets, and laptops/desktops who need to convert and compress single files or large mixed-format batches locally without uploading sensitive media or office documents to external servers.

## Product Purpose

ConCom is a 100% client-side, local-device file conversion, compression, and archive workbench. Users drop mixed batches of images, videos, audio tracks, PDFs, office documents, spreadsheets, presentations, structured data files, or archives; automatic header inspection verifies file integrity and catches corrupted or misnamed files; and progressive post-upload cards let users combine format conversion, multi-level compression (`None`, `Light`, `Balanced`, `Maximum`), and archive packing (`Normal ZIP`, `7-Zip`, `TAR.GZ`) plus local `.rar` inspection and extraction directly on their own hardware.

## Positioning

Unlike cloud-hosted converters that upload user files, impose arbitrary queue paywalls, or overwhelm users with cluttered settings before upload, ConCom opens on a focused 50/50 Hero and Dropzone view, keeps hardware protection automatic under the hood, inspects uploaded file health locally, and reveals only compatible output targets and relevant controls after files arrive.

## Operating Context

- **First Viewport:** Compact dark header with ConCom logo, privacy indicator `(i)` popover, and dark/light theme toggle; followed by a balanced 50/50 split pairing a concise 3-step explanation Hero (with automatic CPU/device readiness) alongside the interactive multi-file Dropzone on desktop (`lg+`) and stacked above the fold on mobile (`390x844`).
- **Deployment Target:** Vite + React + TypeScript single-page application deployed as static assets on Vercel (`concom.vercel.app`), including Cross-Origin Opener/Embedder Policy (`COOP`/`COEP`) headers to unlock multi-threaded WebAssembly (`SharedArrayBuffer`) where supported, with seamless single-threaded fallback.
- **Mixed-Format Batching:** Users frequently upload heterogeneous files together (e.g., HEIC photos, MP4 clips, DOCX reports, XLSX sheets, PDFs, RAR/7z archives) and need per-file health validation plus shared-compatible target filtering rather than confusing manual matrices.

## Capabilities and Constraints

- **Private Local Processing:** Zero server uploads, zero external conversion APIs, and zero telemetry tracking.
- **Universal Format Coverage via Open-Source Engines (45 registered formats):**
  - *Images:* JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, SVG, ICO, HEIC/HEIF
  - *Video & Audio:* MP4, WebM, MOV, MKV, AVI, GIF (animated), MP3, WAV, AAC/M4A, OGG, FLAC, OPUS
  - *Office & Documents:* PDF, DOCX, TXT, MD, HTML, RTF, ODT, EPUB, XLSX, XLS, ODS, CSV, TSV, PPTX
  - *Data & Archives:* JSON, YAML, XML, TOML, ZIP, 7z, TAR, GZIP/TAR.GZ (create & extract), plus RAR4/RAR5 (local integrity check, extraction & repack via `7z-wasm`; new `.rar` creation is proprietary and clearly noted via `(i)` tip)
- **File Health & Corruption Detection:** Inspects magic bytes (`file-type`), EOF/header integrity, HTML-disguised-as-binary errors, encryption flags, and structured markup syntax before queuing, flagging corrupted files and auto-correcting mismatched file extensions.
- **Automatic Hardware Throttling & Mobile Memory Guardrails:** Automatically profiles `navigator.hardwareConcurrency`, `navigator.deviceMemory`, mobile/touch heuristics, `crossOriginIsolated` state, and low-memory conditions under the hood—capping phone concurrency, enforcing `65 MB` media / `120 MB` general mobile guardrails with explicit unlock, and preventing output bloat when same-format recompression grows a file.
- **Contextual Help (`InfoTip`):** Non-intrusive `(i)` portal popovers explain file checks, compression presets, archive/RAR behavior, and privacy guarantees without cluttering the interface.

## Brand Commitments

- **Name:** ConCom
- **Core Promise:** Private, local-device conversion & compression ("No data leaves your browser").

## Evidence on Hand

- Existing repository at `https://github.com/shuban2007/ConCom` (`package.json`, `README.md`, `index.html`, `App.tsx`, `constants.ts`, `types.ts`, `services/conversionService.ts`, `components/*`).
- No verified third-party benchmark figures or user testimonials exist; performance telemetry shown in the UI must reflect real local measurements from actual file conversions processed in-session.

## Product Principles

1. **Local Power, Safely Governed:** Maximize available local CPU/WASM throughput on capable laptops while protecting mobile phones from thermal throttling and tab memory crashes via strict guardrails with transparent manual override.
2. **Honest Compatibility First:** Never expose broken or placeholder conversions; every option surfaced by the filtration engine must execute a real open-source conversion or compression pipeline.
3. **Mixed-Batch Clarity:** Let users inspect, filter, override, and track mixed file queues at a glance without fighting single-format restrictions.
4. **Zero-Friction First Viewport:** Put file intake, capability transparency, and active format filtering immediately at hand on the opening screen.
