export function createSampleFiles(): File[] {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#F7F6F2"/>
  <rect x="24" y="24" width="592" height="352" fill="#FFFFFF" stroke="#181A1F" stroke-width="2"/>
  <rect x="24" y="24" width="592" height="48" fill="#181A1F"/>
  <text x="44" y="54" font-family="sans-serif" font-size="18" font-weight="700" fill="#F7F6F2">CONCOM PREPRESS SPECIMEN</text>
  <circle cx="140" cy="210" r="76" fill="#0B6E8C"/>
  <rect x="260" y="134" width="152" height="152" fill="#D94326"/>
  <polygon points="510,134 584,286 436,286" fill="#15803D"/>
</svg>`;

  const csvData = [
    'asset_id,category,source_format,target_format,engine,size_kb',
    'A-101,image,heic,webp,jSquash-WASM,2480',
    'A-102,video,mov,mp4,FFmpeg-WASM,41200',
    'A-103,document,docx,pdf,Mammoth-DOCX,840',
    'A-104,spreadsheet,xlsx,csv,SheetJS-XLSX,315',
    'A-105,data,yaml,json,Structured-Data,28',
  ].join('\n');

  const jsonData = JSON.stringify(
    {
      workbench: 'ConCom Local Engine',
      processing: '100% Client-Side',
      throttleProfiles: [
        { tier: 'phone-eco', maxConcurrentJobs: 1, videoMaxDimension: 1280 },
        { tier: 'balanced', maxConcurrentJobs: 2, videoMaxDimension: 1920 },
        { tier: 'laptop-turbo', maxConcurrentJobs: 6, videoMaxDimension: null },
      ],
    },
    null,
    2
  );

  const mdData = `# ConCom Batch Specimen

This Markdown file tests **local document conversion** inside your browser without uploading a single byte.

## Included Engines
- **Images:** MozJPEG, WebP, AVIF, OxiPNG, HEIC, TIFF, SVG, ICO
- **Media:** FFmpeg WebAssembly (single & multi-thread)
- **Office:** PDF-Lib, PDF.js, Mammoth, DOCX, SheetJS, PptxGenJS, ODT, EPUB
`;

  return [
    new File([svgMarkup], 'specimen-diagram.svg', { type: 'image/svg+xml' }),
    new File([csvData], 'batch-inventory.csv', { type: 'text/csv' }),
    new File([jsonData], 'device-profiles.json', { type: 'application/json' }),
    new File([mdData], 'local-guide.md', { type: 'text/markdown' }),
  ];
}
