---
name: ConCom
description: Client-side WebAssembly file conversion and compression workbench styled as a Swiss prepress proofing sheet.
colors:
  signal-vermilion: "#be371d"
  signal-vermilion-deep: "#a52e17"
  signal-vermilion-stroke: "#d94326"
  process-teal: "#0b6e8c"
  process-teal-fill: "#0b6e8c"
  process-teal-tint: "#e8f3f7"
  process-teal-bright: "#2ea7cc"
  header-focus-sky: "#38bdf8"
  archival-emerald: "#15803d"
  archival-emerald-fill: "#15803d"
  archival-emerald-tint: "#ecfdf3"
  guardrail-amber: "#b45309"
  guardrail-amber-tint: "#fef3c7"
  error-crimson: "#b91c1c"
  error-crimson-tint: "#fee2e2"
  optical-rag-paper: "#f7f6f2"
  proofing-sheet: "#ffffff"
  warm-linen-band: "#efece4"
  ink-slate: "#181a1f"
  registration-rule: "#dcd9d0"
  registration-rule-strong: "#bdb8ac"
  press-ink-secondary: "#4e525c"
  press-ink-muted: "#656a75"
  dark-ink-canvas: "#111317"
  dark-slate-sheet: "#181b21"
  dark-slate-band: "#20242c"
  dark-obsidian-header: "#0d0f13"
  dark-rule: "#2c313b"
  dark-rule-strong: "#414856"
  dark-rag-ink: "#eceae4"
  dark-slate-secondary: "#b1b5bf"
  dark-slate-muted: "#8b909c"
typography:
  headline:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline-mobile:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.56
    letterSpacing: "0em"
  title-mobile:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0em"
  body:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: "0em"
  label:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: "0em"
  caption:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0em"
  micro:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "10px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.025em"
  data:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: "0em"
    fontFeature: '"tnum" 1'
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.signal-vermilion}"
    textColor: "{colors.proofing-sheet}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.signal-vermilion-deep}"
  button-secondary:
    backgroundColor: "{colors.proofing-sheet}"
    textColor: "{colors.ink-slate}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-secondary-hover:
    backgroundColor: "{colors.warm-linen-band}"
  button-teal-tint:
    backgroundColor: "{colors.process-teal-tint}"
    textColor: "{colors.process-teal}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-teal-fill:
    backgroundColor: "{colors.process-teal-fill}"
    textColor: "{colors.proofing-sheet}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  button-emerald-fill:
    backgroundColor: "{colors.archival-emerald-fill}"
    textColor: "{colors.proofing-sheet}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  nav-bar:
    backgroundColor: "{colors.ink-slate}"
    textColor: "{colors.optical-rag-paper}"
    typography: "{typography.body}"
    padding: "10px 24px"
  nav-tab-active:
    backgroundColor: "{colors.signal-vermilion}"
    textColor: "{colors.proofing-sheet}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  proofing-card:
    backgroundColor: "{colors.proofing-sheet}"
    textColor: "{colors.ink-slate}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.optical-rag-paper}"
    textColor: "{colors.ink-slate}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  chip-category:
    backgroundColor: "{colors.proofing-sheet}"
    textColor: "{colors.press-ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
  chip-compatible:
    backgroundColor: "{colors.process-teal-tint}"
    textColor: "{colors.process-teal}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
  chip-compatible-hover:
    backgroundColor: "{colors.process-teal-fill}"
    textColor: "{colors.proofing-sheet}"
---

# Design System: ConCom

## Overview

**Creative North Star: "The Swiss Prepress Proofing Sheet"**

ConCom is an archival production workbench for 100% local-device file conversion and compression. Instead of mimicking a cloud upload dropbox with floating gradients or decorative cards, every control sits on warm optical rag paper (`#f7f6f2`) inside pure proofing sheets (`#ffffff`) bounded by crisp `1px` registration hairlines (`#dcd9d0`) and anchored by a dense ink-slate header (`#181a1f`), with an inverse dark-room proofing slate (`#111317` / `#181b21`) toggled from the top bar.

Functional color is disciplined like press ink on stock: signal vermilion (`#be371d` on solid fills for WCAG AA white-text contrast, stepped down from the bright `#d94326` registration crop-mark stroke) initiates batch execution and primary intake; process teal splits into theme-adaptive foreground ink (`--accent-teal`: `#0b6e8c` light / `#2ea7cc` dark) and invariant solid white-text fill (`--accent-teal-fill`: `#0b6e8c`) for filtration actions, while header focus outlines shift to sky blue (`#38bdf8`) against the dark navigation bar; archival emerald likewise pairs foreground ink (`--state-emerald`: `#15803d` light / `#34d399` dark) with an invariant solid white-text fill (`--state-emerald-fill`: `#15803d`) for ZIP exports; and amber (`#b45309`) governs mobile memory guardrails. Typography separates structural controls (`Public Sans`) from measured numeric values, format extensions, bitrates, and byte counts (`JetBrains Mono` with tabular figures), keeping mixed-batch queues readable on both `390px` phones and wide desktop monitors without fabricated metrics or decorative clutter.

**Key Characteristics:**
- Warm optical rag canvas (`#f7f6f2`) paired with pure proofing sheets (`#ffffff`) and `1px` registration rules (`#dcd9d0`) in light mode, inverted to a cool dark-room slate (`#111317` / `#181b21`) on toggle.
- Signal vermilion (`#be371d`) reserved for execution triggers while process teal owns filtration (`#0b6e8c` fill / `#2ea7cc` dark ink) and header keyboard focus rings step up to `#38bdf8` on dark ink slate.
- `Public Sans` for interface hierarchy and controls paired strictly with `JetBrains Mono` (`tabular-nums`) for numeric values, format extensions, bitrates, and byte counts.
- Prepress corner crop ticks (`#d94326`) on the file intake box and hairline horizontal byte-delta gauges (`260ms` smooth ease-out) inside every completed queue row.
- Immediate first-viewport actionability via a balanced 50/50 Hero and crop-marked Dropzone split (`HeroDropSection`), revealing the 3-card `PipelineBuilder`, file health badges, and batch controls only after files are uploaded.

## Colors

A tactile press-stock palette anchored in warm rag paper and deep ink slate, with two functional accents (vermilion execution, teal filtration) and three strict semantic status inks, separating foreground inks from white-text solid fills across light and dark polarities.

### Primary
- **Signal Vermilion** (`#be371d`): Primary CTA fills (`Select Files`, active sticky batch execution button, `Save`), active compression preset button (`Balanced` / `Maximum`), and media range/checkbox `accent-color`. Clears WCAG AA white-text contrast (`5.59:1`).
- **Signal Vermilion Deep** (`#a52e17`): Light-mode hover fill for primary vermilion execution buttons (`6.99:1` contrast with `#ffffff`); shifts to `#d14024` under `.dark`.
- **Signal Vermilion Stroke** (`#d94326`): `2px` corner registration crop marks on the `HeroDropSection` container, directional route arrows, and compression card icons (`Minimize2`); shifts to `#f06448` under `.dark`.

### Secondary
- **Process Teal** (`#0b6e8c`): Light-mode foreground `--accent-teal` for conversion card icon (`ArrowRightLeft`), `Try Sample Files` and `Merge PDFs` outlines/text, `Format Auto-Fixed` health pill, ZIP deflate slider `accent-color`, link hover states, and body `:focus-visible` keyboard rings (`2px solid`).
- **Process Teal Fill** (`#0b6e8c`): Theme-invariant `--accent-teal-fill` solid background for `#ffffff` text (`5.80:1` WCAG AA contrast in both light and dark modes): active `Convert To` mode toggle, active universal target chips, and `Merge PDFs:hover`.
- **Process Teal Tint** (`#e8f3f7`): Soft wash behind batch-universal target chips, `Try Sample Files`, `Merge PDFs`, `Queued` / `Processing` pills, `Format Auto-Fixed` health tags, and active drag-over dropzone fill (shifts to `rgba(46, 167, 204, 0.14)` under `.dark`).
- **Process Teal Bright** (`#2ea7cc`): Dark-mode luminance shift for `--accent-teal` text, icons, borders, progress fills, and body `:focus-visible` outlines against `#181b21` slate surfaces.
- **Header Focus Sky** (`#38bdf8`): Dedicated `header :focus-visible` keyboard outline (`2px solid`, `outline-offset: 2px`) inside `TopNav` against `#181a1f` (`8.13:1`) and `#0d0f13` (`8.95:1`) dark header surfaces.

### Tertiary
- **Archival Emerald** (`#15803d`): Light-mode `--state-emerald` for verified file health badges (`Verified`), archive packing tags (`Bundle -> .7z`), verified size-reduction deltas (`-27.4%`), hairline savings bar fills, and hero device readiness icons (shifts to `#34d399` under `.dark`).
- **Archival Emerald Fill** (`#15803d`): Theme-invariant `--state-emerald-fill` solid background for `#ffffff` text (`5.02:1` WCAG AA contrast in both light and dark modes) on active Option 3 Archive mode pills (`Off` / `Normal ZIP` / `7-Zip (.7z)` / `TAR.GZ`) and `Download` bundle CTAs.
- **Archival Emerald Tint** (`#ecfdf3`): Soft wash behind `Verified` file health pills and verified savings deltas (shifts to `rgba(52, 211, 153, 0.12)` under `.dark`).
- **Guardrail Amber** (`#b45309`): `Partial Header` inspection warnings, mobile memory guardrail alerts (`>= 65 MB` media warning on phones), and expanded size-delta gauge fills (shifts to `#fbbf24` under `.dark`).
- **Guardrail Amber Tint** (`#fef3c7`): Background wash for mobile memory guardrail banners and partial-header warnings (shifts to `rgba(251, 191, 36, 0.12)` under `.dark`).
- **Error Crimson** (`#b91c1c`): Corrupted file health alerts (`Corrupted / Unreadable`), `Remove Broken`, `Clear All`, `Retry` trigger, and active batch cancellation hover state (shifts to `#f87171` under `.dark`).
- **Error Crimson Tint** (`#fee2e2`): Alert background wash for global notices, corrupted file callouts, and row-level conversion errors (shifts to `rgba(248, 113, 113, 0.14)` under `.dark`).

### Neutral
- **Optical Rag Paper** (`#f7f6f2`): Root page canvas, form input/select backgrounds, hero summary subcards, and top bar brand text.
- **Proofing Sheet** (`#ffffff`): Primary elevated surface for `HeroDropSection` cards, `PipelineBuilder` cards, `BatchQueue` rows, `SessionAnalytics`, `InfoTip` popovers, and footer.
- **Warm Linen Band** (`#efece4`): Secondary recessed surface for segmented control tracks, icon wells, and progress bar tracks.
- **Ink Slate** (`#181a1f`): Top navigation bar background (`--bg-header`), primary light-mode text ink (`--ink-primary`), active `Keep Original` / `One Bundle` toggle fill, and active processing cancel CTA base.
- **Registration Rule** (`#dcd9d0`): Default `1px` border dividing proofing sheets, option cards, filter sections, and icon wells.
- **Registration Rule Strong** (`#bdb8ac`): Emphasized `1px` border on the dropzone perimeter, `InfoTip` popovers, secondary action buttons, and scrollbar thumbs.
- **Press Ink Secondary** (`#4e525c`): Descriptive subtitles, card captions, and helper explanations.
- **Press Ink Muted** (`#656a75`): Summary field labels (`Original Size`, `Difference`), muted file extensions, and footer attribution.
- **Dark Ink Canvas** (`#111317`): Dark-room root canvas (`--bg-canvas` under `.dark`).
- **Dark Slate Sheet** (`#181b21`): Dark-room proofing sheet card surface (`--bg-surface` under `.dark`).
- **Dark Slate Band** (`#20242c`): Dark-room recessed track and well fill (`--bg-band` under `.dark`).
- **Dark Obsidian Header** (`#0d0f13`): Dark-room top navigation bar (`--bg-header` under `.dark`).
- **Dark Rule** (`#2c313b`): Dark-room `1px` registration rule (`--border-rule` under `.dark`).
- **Dark Rule Strong** (`#414856`): Dark-room emphasized `1px` border (`--border-strong` under `.dark`).
- **Dark Rag Ink** (`#eceae4`): Dark-room primary text (`--ink-primary` under `.dark`).
- **Dark Slate Secondary** (`#b1b5bf`): Dark-room secondary copy (`--ink-secondary` under `.dark`).
- **Dark Slate Muted** (`#8b909c`): Dark-room muted labels and metadata (`--ink-muted` under `.dark`).

### Named Rules
**The Signal Rarity Rule.** Signal vermilion (`#be371d`) is reserved for primary batch execution (`Select Files`, active run CTA, `Save`) and Option 2 compression selection; process teal (`--accent-teal-fill` `#0b6e8c` / `--accent-teal`) owns Option 1 conversion & compatibility filtering; archival emerald (`--state-emerald-fill` `#15803d` / `--state-emerald`) owns Option 3 archive bundling, health verification, and byte-savings metrics.

**The Semantic Proofing Rule.** Verified file health (`Verified`) and measured byte reductions own archival emerald; partial headers and mobile memory guardrails own guardrail amber; corrupted files and conversion errors own error crimson; decorative chroma is prohibited.

## Typography

**Display Font:** Public Sans (with `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `sans-serif` fallback) — ConCom opens directly on a focused `1.75rem` (`28px`) desktop / `1.35rem` (`21.6px`) mobile Hero headline (`<h1>`).
**Body Font:** Public Sans (with `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `sans-serif` fallback) — self-hosted variable font (`100–900`) in `/fonts/public-sans-latin*.woff2`.
**Label/Mono Font:** JetBrains Mono (with `ui-monospace`, `SFMono-Regular`, `Menlo`, `monospace` fallback) — self-hosted variable font (`100–800`) in `/fonts/jetbrains-mono-latin*.woff2`.

**Character:** Swiss neo-grotesque clarity from `Public Sans` gives dense 3-step controls and `(i)` guidance steady legibility from `14px` down to `10px`, while `JetBrains Mono` with locked tabular numerals aligns file sizes, byte deltas, CPU core counts, quality sliders, and format extensions into clean columns.

### Hierarchy
- **Headline** (`700`, `1.75rem` desktop / `1.35rem` mobile, `line-height: 1.25`, `letter-spacing: -0.025em`): `<h1>` Hero statement (`Convert, compress & zip — right on your device.`).
- **Title** (`700`, `1.125rem` desktop / `1rem` mobile on Dropzone & `Your Files`; `0.875rem` on Option cards, `line-height: 1.43–1.56`, `letter-spacing: 0em`): Dropzone prompt, navigation wordmark (`1rem`), 3-option card headings, and queue row filenames (`600` weight).
- **Body** (`400`–`500`, `0.875rem` primary copy and desktop CTAs / `0.75rem` compact controls, `line-height: 1.33–1.43`, `letter-spacing: 0em`): Hero copy, option summaries, buttons, selects, and `InfoTip` popover prose.
- **Caption & Micro** (`500`–`600`, `11px` caption / `10px` micro, `line-height: 1.5`, `letter-spacing: 0em` or `0.025em` on `LOCAL ENGINE`): Card helper hints, health status tags, summary field captions, and `LOCAL ENGINE` header pill (`10px`).
- **Data** (`500`–`700`, `0.75rem`–`0.875rem` primary / `11px` badge metadata, `line-height: 1.33–1.5`, `font-variant-numeric: tabular-nums`): Strictly scoped via `.font-data` to numeric values (`4`, `45`, core counts, queue counts), format extensions (`SVG`, `PNG`, `CSV`, `XLSX`, `7Z`), quality/CRF/DPI/bitrate readouts, and byte/delta readouts (`611 B`, `11.1 KB`, `-27.4%`). Structural words, compression preset names (`None`, `Light`, `Balanced`, `Maximum`), and labels (`Original Size`, `New Size`, `Difference`) remain in `Public Sans`.

### Named Rules
**The Tabular Data Separation Rule.** Only numeric values, format extensions, tuning parameters, and byte counts render in `JetBrains Mono` with `tabular-nums` (`.font-data`), while `Public Sans` carries all structural headings, labels, preset names, and prose.

## Layout

ConCom uses a centered single-column proofing workbench (`max-w-6xl` / `1152px`) with `16px` horizontal padding on mobile and `24px` above `640px` (`sm`), vertical container padding of `20px` (`py-5`), and `16px`–`20px` (`space-y-4` / `space-y-5`) vertical rhythm.

Before files are added, `HeroDropSection` renders a symmetric 50/50 2-column grid (`lg:grid-cols-2 lg:items-stretch`) pairing the concise left Hero card (logo, `h1`, 3-step summary strip, auto-probed device readiness footer + `(i)` tip) beside the right crop-marked Dropzone (`Select Files`, `Add Folder`, `Try Sample Files`, format category tags), stacked tightly so the primary action fits inside `390x844` mobile without horizontal overflow.

Once files load, `HeroDropSection` condenses into a single-row top intake strip, and progressive post-upload UI reveals:
1. Compact batch health & device readiness bar (`ready` / `corrupted` counts, auto capacity note, `(i)` popover, `Remove Broken` / `Merge PDFs` actions).
2. `PipelineBuilder` (`grid md:grid-cols-3`): Option 1 (`Convert Format`), Option 2 (`Compress Files` with `None / Light / Balanced / Maximum` + collapsed fine-tuning), and Option 3 (`Zip & Archive` with `Off / Normal ZIP / 7-Zip (.7z) / TAR.GZ` + `One Bundle / Zip Each File` toggle and RAR read-only `(i)` popover).
3. `BatchQueue` stacked rows (`3` columns on `lg+`, stacking cleanly on phones) with health pills, filtered target `<select>`, progress bars, byte deltas, and `Save` buttons.
4. Sticky floating action CTA (`isProcessing || runnableCount > 0`) and `SessionAnalytics` summary card (`Original Size`, `New/Final Size`, `Difference`, and emerald bundle download).

### Named Rules
**The First-Viewport Proofing Rule.** The top registration bar and 50/50 Hero + crop-marked Dropzone sit cleanly above the fold on both `1440x900` desktop and `390x844` mobile viewports, with heavy options revealed strictly after upload.

## Elevation & Depth

ConCom is a crisp flat-by-default registration system where hierarchy comes from `1px` registration borders (`#dcd9d0` / `#bdb8ac`) and gentle tonal shifts between optical rag paper (`#f7f6f2`), pure proofing sheets (`#ffffff`), and warm linen bands (`#efece4`). Cards rest near the page plane (`--shadow-sheet`), escalating to `shadow-lg` on the sticky batch execution button and `shadow-xl` on portal-mounted `InfoTip` `(i)` popovers (`z-index: 90`).

### Shadow Vocabulary
- **Proofing Sheet Lift** (`box-shadow: 0 2px 10px rgba(24, 26, 31, 0.05)` light; `0 4px 16px rgba(0, 0, 0, 0.32)` dark via `--shadow-sheet`): Resting lift on `HeroDropSection`, `PipelineBuilder`, `BatchQueue` rows, and `SessionAnalytics`.
- **Active Segment Micro-Shadow** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)` via `shadow-xs`): Subtle lift on active segmented switches (`Keep Original` / `Convert To`, `One Bundle` / `Zip Each File`).
- **Floating Execution Bar & Popover Lift** (`shadow-lg` sticky CTA; `shadow-xl` `InfoTip` portal dialogs): Clear separation over scrolling cards and viewport edges.

### Named Rules
**The Hairline Registration Rule.** Proofing surfaces rely on `1px` registration borders (`#dcd9d0` / `#bdb8ac`) and warm tonal contrast rather than shadow stacking.

## Shapes

Geometry follows technical proofing tolerances: rectangular containers with tight radii (`4px`, `6px`, `8px`), reserving `rounded-full` (`9999px`) strictly for circular `(i)` triggers (`InfoTip`) and hairline `4px`–`6px` progress/delta bars in `BatchQueue`.

### Named Rules
**The Crop-Mark Framing Rule.** Only the `HeroDropSection` Dropzone carries four `10px × 10px` `2px` corner crop ticks (`#d94326`), keeping option cards and queue rows visually quiet.

## Components

Every component uses `150ms–180ms` color transitions, `0.4–0.6` disabled opacity, `2px solid var(--accent-teal)` keyboard focus outlines on body controls, and `2px solid #38bdf8` (`header :focus-visible`) inside the dark `TopNav` bar.

- **`TopNav`:** Sticky dark `#181a1f` header anchoring `/logo.png` in a `32px` white tile, `ConCom` wordmark + `LOCAL ENGINE` badge (`10px`), on-device privacy pill with `(i)` `InfoTip`, and dark/light theme toggle.
- **`HeroDropSection`:** 50/50 Hero (`h1`, summary strip, 3-step cards, device readiness footer) + dashed crop-marked Dropzone (`Select Files`, `Add Folder`, `Try Sample Files`, category tags); collapses to a single-row intake bar once files exist.
- **`PipelineBuilder`:** 3-card post-upload action deck (`Convert Format`, `Compress Files`, `Zip & Archive`) plus batch health strip and collapsible fine-tuning sliders.
- **`InfoTip`:** Portal-rendered `position: fixed` accessible `(i)` dialog positioned dynamically inside viewport bounds with Escape and outside-click dismissal.
- **`BatchQueue`:** File rows combining icon well, magic-byte health pill (`Verified`, `Format Auto-Fixed`, `Partial Header`, `Corrupted / Unreadable`), filtered target `<select>`, compression/bundle status, byte-delta hairline gauge, and individual `Save`.
- **`SessionAnalytics`:** Concise output telemetry (`Original Size`, `New/Final Size`, `Difference`) paired with one-click emerald `.zip` / `.7z` / `.tar.gz` bundle export.

## Do's and Don'ts

### Do:
- **Do** preserve `1px` registration borders (`#dcd9d0` light, `#2c313b` dark) and warm optical rag / dark-slate tonal layering across cards and tracks.
- **Do** scope `.font-data` strictly to numbers, format codes, tuning metrics, and byte sizes, keeping prose and labels in `Public Sans`.
- **Do** keep `InfoTip` popovers mounted via React Portal (`position: fixed`) so card borders and overflow containers never clip tooltips.
- **Do** surface honest format capabilities (e.g., local `.rar` inspection/extraction via `7z-wasm` vs `.zip`/`.7z`/`.tar.gz` creation) clearly via `(i)` explanations rather than hiding limitations or faking support.

### Don't:
- **Don't** clutter the initial screen with pre-upload tuning sliders, giant format matrices, or manual hardware profile switches.
- **Don't** replace crisp `lucide-react` icons or the `/logo.png` brand emblem with Unicode emojis.
- **Don't** re-export a larger compressed file when same-format optimization increases size, or render `#ffffff` text over light-shift dark accents (`--accent-teal-fill` / `--state-emerald-fill` only).
