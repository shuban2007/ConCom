---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["src/App.tsx"]
---

# Surface Brief: ConCom Workbench

- **Scope:** Primary application workbench (`index.html`, `src/App.tsx`)
- **Visitor Mode:** Operate (code-led)
- **Audience & Job:** Mobile and desktop users converting and compressing mixed batches of photos, videos, audio tracks, PDFs, office documents, structured data, and archives 100% locally on their own hardware.
- **Constraints:** Vite + React + TypeScript static deploy for Vercel with COOP/COEP headers; strict mobile memory guardrails (<4 GB RAM phones) with explicit manual unlock; lazy-loaded heavy WASM engines; zero server uploads; zero fabricated benchmarks.

## Direction contract

- **THESIS:** ConCom operates like a Swiss prepress proofing desk for local-device conversion, compression, and archive packing: a compact 50/50 Hero and Dropzone greets the visitor with clear explanation and immediate intake, then unlocks a focused 3-option workbench (`1. Convert Format`, `2. Compress Files`, `3. Zip & Archive`) backed by automatic file corruption checking and transparent device-aware scheduling.
- **OWN-WORLD:** Warm optical rag paper (`#F7F6F2`) paired with pure proofing sheets (`#FFFFFF`), 1px registration borders (`#DCD9D0`), and a dense ink-slate top bar (`#181A1F`). Signal vermilion (`#be371d` on solid fills, `#d94326` on registration marks) marks primary actions and compression levels; process teal (`#0B6E8C`) carries format conversion and filtration; amber (`#B45309`) marks warnings/guardrails; archival emerald (`#15803D`) marks archive packing and verified size reductions. Includes a matching dark-room ink-slate palette (`#111317` / `#181B21`). Typography uses `Public Sans` for structure/controls and `JetBrains Mono` strictly for tabular byte counts, extensions, bitrates, and core metrics.
- **STORY:** On arrival, the visitor sees a clean header with ConCom logo and on-device privacy badge `(i)` tip, paired with a balanced 50/50 Hero (3-step overview + automatic hardware readiness) and Dropzone (`Select Files`, `Add Folder`, `Try Sample Files`). Once files drop, headers and magic bytes are inspected locally to flag corrupted or misnamed files, and the 3-card Pipeline Builder reveals strictly compatible format targets, `None / Light / Balanced / Maximum` compression levels, and `Off / Normal ZIP / 7-Zip (.7z) / TAR.GZ` archive packing before executing locally and showing output statistics and download actions.
- **FIRST VIEWPORT:** Compact `#181A1F` header bar (ConCom emblem, `LOCAL ENGINE` pill, privacy `(i)` trigger, dark/light toggle) followed by the 50/50 Hero + crop-marked Dropzone fitting above the fold at both `1440x900` desktop and `390x844` mobile viewports with zero horizontal overflow.
- **FORM:** Swiss Prepress Proofing Sheet, focused post-upload workflow (`HeroDropSection` -> `PipelineBuilder` -> `BatchQueue` -> `SessionAnalytics`) with portal-mounted `InfoTip` `(i)` popovers.
- **FINISH:** Verified across desktop light/dark and mobile `390x844` via Vitest, TypeScript, Vite production build, static checks, and live Chrome CDP capture.
