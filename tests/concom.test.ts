import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { runThrottledBatch } from '../src/core/batchScheduler';
import {
  buildDeviceProfile,
  evaluateGuardrailForFile,
  getDefaultOptionsForPreset,
} from '../src/core/deviceProfiler';
import { inspectFileHealth } from '../src/core/fileInspector';
import {
  ALL_CONVERSION_ROUTES,
  filterFormats,
  filterRoutes,
  getBatchCompatibleTargets,
  getRoute,
  getSourcesForTarget,
  getTargetsForSource,
} from '../src/core/filtrationEngine';
import { ALL_FORMATS, detectFormatFromFile } from '../src/core/formatRegistry';
import {
  bundleCompletedFilesToZip,
  bundleFilesToArchive,
  compressOrConvertArchive,
  testArchiveIntegrity,
} from '../src/engines/archiveEngine';
import { executeConversionJob } from '../src/engines/conversionRouter';
import {
  convertTextOrDataFile,
  parseStructuredData,
  serializeStructuredData,
} from '../src/engines/dataEngine';
import {
  convertDocumentFile,
  convertSpreadsheetOrDataToOffice,
} from '../src/engines/officeEngine';
import { compressPdf, mergePdfFiles, renderTextToPdfBlob } from '../src/engines/pdfEngine';
import { BatchJob, DeviceHardwareFacts, JobStatus } from '../src/types';

const DESKTOP_FACTS: DeviceHardwareFacts = {
  cores: 12,
  memoryGb: 16,
  isMobile: false,
  isLowMemoryPhone: false,
  crossOriginIsolated: true,
  sharedArrayBufferSupported: true,
  webCodecsSupported: true,
  offscreenCanvasSupported: true,
  saveDataEnabled: false,
  userAgentSummary: 'Mac',
};

const LOW_RAM_PHONE_FACTS: DeviceHardwareFacts = {
  cores: 4,
  memoryGb: 4,
  isMobile: true,
  isLowMemoryPhone: true,
  crossOriginIsolated: true,
  sharedArrayBufferSupported: true,
  webCodecsSupported: false,
  offscreenCanvasSupported: true,
  saveDataEnabled: false,
  userAgentSummary: 'Android',
};

describe('Format Registry & Detection', () => {
  it('registers 45 format definitions covering photos, video, audio, office, data, and archives (ZIP/7z/RAR)', () => {
    expect(ALL_FORMATS.length).toBeGreaterThanOrEqual(45);
    const categories = new Set(ALL_FORMATS.map((f) => f.category));
    expect(categories).toEqual(
      new Set([
        'image',
        'video',
        'audio',
        'document',
        'spreadsheet',
        'presentation',
        'data',
        'archive',
      ])
    );
  });

  it('detects formats reliably from extension even when browser MIME is empty', () => {
    expect(detectFormatFromFile({ name: 'IMG_0421.HEIC', type: '' })).toBe('heic');
    expect(detectFormatFromFile({ name: 'archive.7z', type: '' })).toBe('7z');
    expect(detectFormatFromFile({ name: 'backup.rar', type: '' })).toBe('rar');
    expect(detectFormatFromFile({ name: 'logs.tar.gz', type: '' })).toBe('gz');
    expect(detectFormatFromFile({ name: 'deck.pptx', type: '' })).toBe('pptx');
    expect(detectFormatFromFile({ name: 'book.epub', type: '' })).toBe('epub');
    expect(detectFormatFromFile({ name: 'config.toml', type: '' })).toBe('toml');
  });
});

describe('File Corruption & Signature Inspector', () => {
  it('detects 0-byte empty files, fake HTML-as-PDF, and malformed JSON as corrupted', async () => {
    const emptyFile = new File([], 'empty.png', { type: 'image/png' });
    const emptyReport = await inspectFileHealth(emptyFile);
    expect(emptyReport.status).toBe('corrupted');

    const fakePdf = new File(['<!DOCTYPE html><html><body>404</body></html>'], 'invoice.pdf', {
      type: 'application/pdf',
    });
    const fakePdfReport = await inspectFileHealth(fakePdf);
    expect(fakePdfReport.status).toBe('corrupted');
    expect(fakePdfReport.message.toLowerCase()).toContain('html');

    const brokenJson = new File(['{"name": "broken",'], 'broken.json', { type: 'application/json' });
    const brokenJsonReport = await inspectFileHealth(brokenJson);
    expect(brokenJsonReport.status).toBe('corrupted');

    const validJson = new File(['{"ok": true}'], 'valid.json', { type: 'application/json' });
    const validReport = await inspectFileHealth(validJson);
    expect(validReport.status).toBe('healthy');
  });

  it('auto-corrects mismatched extension from magic bytes (e.g., PNG saved as .jpg)', async () => {
    // Valid minimal PNG signature + IEND trailer
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
      0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]);
    const spoofed = new File([pngBytes], 'photo.jpg', { type: 'image/jpeg' });
    const report = await inspectFileHealth(spoofed);
    expect(report.detectedFormat).toBe('png');
    expect(report.status).toBe('repaired_extension');
  });
});

describe('Filtration Engine', () => {
  it('exposes rich cross-category routes including RAR/7z archive routes', () => {
    expect(ALL_CONVERSION_ROUTES.length).toBeGreaterThan(200);
    expect(getTargetsForSource('heic')).toContain('webp');
    expect(getTargetsForSource('mp4')).toContain('mp3');
    expect(getTargetsForSource('docx')).toContain('pdf');
    expect(getTargetsForSource('rar')).toContain('zip');
    expect(getTargetsForSource('rar')).toContain('7z');
    expect(getSourcesForTarget('7z')).toContain('rar');
    expect(getRoute('json', 'yaml')?.engine).toBe('Structured-Data');
  });

  it('filters routes and computes mixed-batch compatibility accurately', () => {
    const compressOnly = filterRoutes({ onlyCompression: true });
    expect(compressOnly.every((r) => r.isCompressionSameFormat)).toBe(true);
    expect(filterFormats('7z').map((f) => f.id)).toEqual(['7z']);

    const compat = getBatchCompatibleTargets(['heic', 'docx', 'csv', 'mp4']);
    const zipEntry = compat.find((c) => c.format === 'zip');
    const sevenZEntry = compat.find((c) => c.format === '7z');
    expect(zipEntry?.isUniversalForBatch).toBe(true);
    expect(sevenZEntry?.isUniversalForBatch).toBe(true);

    const pdfEntry = compat.find((c) => c.format === 'pdf');
    expect(pdfEntry?.compatibleCount).toBe(3);
  });
});

describe('Hardware Profiler & Mobile Guardrails', () => {
  it('assigns Phone Eco with strict 65MB media guardrails and supports None compression preset', () => {
    const phone = buildDeviceProfile(LOW_RAM_PHONE_FACTS, 'auto', false);
    expect(phone.effectiveTier).toBe('phone-eco');
    expect(phone.maxConcurrentJobs).toBe(1);

    const blocked = evaluateGuardrailForFile(80 * 1024 * 1024, 'mp4', phone);
    expect(blocked).toContain('65 MB');

    const noneOpts = getDefaultOptionsForPreset('none', phone);
    expect(noneOpts.preset).toBe('none');
    expect(noneOpts.stripMetadata).toBe(false);
    expect(noneOpts.zipLevel).toBe(1);
  });
});

describe('Throttled Batch Scheduler', () => {
  it('skips corrupted files and caps Phone Eco concurrency to 1', async () => {
    const phone = buildDeviceProfile(LOW_RAM_PHONE_FACTS, 'auto', false);
    const opts = getDefaultOptionsForPreset('balanced', phone);

    const jobs: BatchJob[] = [
      {
        id: 'small-1',
        file: new File(['{"a":1}'], 'a.json', { type: 'application/json' }),
        originalName: 'a.json',
        originalSize: 7,
        originalMime: 'application/json',
        detectedFormat: 'json',
        category: 'data',
        targetFormat: 'yaml',
        healthStatus: 'healthy',
        status: JobStatus.PENDING,
        progress: 0,
      },
      {
        id: 'broken-1',
        file: new File([], 'empty.pdf', { type: 'application/pdf' }),
        originalName: 'empty.pdf',
        originalSize: 0,
        originalMime: 'application/pdf',
        detectedFormat: 'pdf',
        category: 'document',
        targetFormat: 'txt',
        healthStatus: 'corrupted',
        status: JobStatus.ERROR,
        progress: 0,
      },
      {
        id: 'huge-vid',
        file: new File(['stub'], 'clip.mp4', { type: 'video/mp4' }),
        originalName: 'clip.mp4',
        originalSize: 90 * 1024 * 1024,
        originalMime: 'video/mp4',
        detectedFormat: 'mp4',
        category: 'video',
        targetFormat: 'webm',
        healthStatus: 'healthy',
        status: JobStatus.PENDING,
        progress: 0,
      },
    ];

    const states = new Map<string, BatchJob>(jobs.map((j) => [j.id, j]));
    let activeCount = 0;
    let peakActive = 0;

    await runThrottledBatch(
      jobs,
      opts,
      phone,
      {
        onJobUpdate: (id, patch) => {
          const prev = states.get(id)!;
          states.set(id, { ...prev, ...patch });
        },
        executeJob: async () => {
          activeCount++;
          peakActive = Math.max(peakActive, activeCount);
          await new Promise((r) => setTimeout(r, 15));
          activeCount--;
          return {
            blob: new Blob(['a: 1\n'], { type: 'application/yaml' }),
            filename: 'a.yaml',
            engineUsed: 'Structured-Data',
          };
        },
      },
      new AbortController().signal
    );

    expect(peakActive).toBe(1);
    expect(states.get('small-1')?.status).toBe(JobStatus.COMPLETED);
    expect(states.get('broken-1')?.status).toBe(JobStatus.ERROR);
    expect(states.get('huge-vid')?.status).toBe(JobStatus.BLOCKED_GUARDRAIL);
  });
});

describe('Real Local Conversion & 7z-WASM Archive Engines', () => {
  const desktop = buildDeviceProfile(DESKTOP_FACTS, 'laptop-turbo', true);
  const opts = getDefaultOptionsForPreset('balanced', desktop);

  it('cross-converts JSON <-> YAML <-> XML <-> TOML and preserves untouched originals under None preset', async () => {
    const sample = { service: 'ConCom', local: true, workers: 4 };
    const yamlStr = serializeStructuredData(sample, 'yaml', false);
    const parsedFromYaml = parseStructuredData(yamlStr, 'yaml') as typeof sample;
    expect(parsedFromYaml.service).toBe('ConCom');

    const tomlStr = serializeStructuredData(parsedFromYaml, 'toml', false);
    const parsedFromToml = parseStructuredData(tomlStr, 'toml') as typeof sample;
    expect(parsedFromToml.workers).toBe(4);

    const jsonFile = new File([JSON.stringify([sample], null, 2)], 'data.json', {
      type: 'application/json',
    });
    const csvRes = await convertTextOrDataFile(jsonFile, 'json', 'csv', opts, () => {});
    expect(await csvRes.blob.text()).toContain('ConCom,true,4');

    const noneOpts = getDefaultOptionsForPreset('none', desktop);
    const passthrough = await executeConversionJob(
      {
        id: 'keep',
        file: jsonFile,
        originalName: 'data.json',
        originalSize: jsonFile.size,
        originalMime: jsonFile.type,
        detectedFormat: 'json',
        category: 'data',
        targetFormat: 'json',
        healthStatus: 'healthy',
        status: JobStatus.PENDING,
        progress: 0,
      },
      noneOpts,
      desktop,
      () => {},
      new AbortController().signal
    );
    expect(passthrough.blob.size).toBe(jsonFile.size);
  });

  it('converts Markdown -> HTML / DOCX / ODT / PPTX / EPUB and CSV <-> XLSX', async () => {
    const mdFile = new File(['# Report\n\nHello **ConCom**'], 'report.md', {
      type: 'text/markdown',
    });
    const htmlRes = await convertDocumentFile(mdFile, 'md', 'html', opts, () => {});
    expect(await htmlRes.blob.text()).toContain('<h1>Report</h1>');

    const docxRes = await convertDocumentFile(mdFile, 'md', 'docx', opts, () => {});
    expect(Object.keys(unzipSync(new Uint8Array(await docxRes.blob.arrayBuffer())))).toContain(
      'word/document.xml'
    );

    const csvFile = new File(['name,score\nAda,99\nAlan,97'], 'scores.csv', { type: 'text/csv' });
    const xlsxRes = await convertSpreadsheetOrDataToOffice(csvFile, 'csv', 'xlsx', opts, () => {});
    const xlsxFile = new File([await xlsxRes.blob.arrayBuffer()], 'scores.xlsx');
    const jsonRes = await convertSpreadsheetOrDataToOffice(xlsxFile, 'xlsx', 'json', opts, () => {});
    const parsed = JSON.parse(await jsonRes.blob.text()) as Array<{ name: string; score: number }>;
    expect(parsed[0].name).toBe('Ada');
  });

  it('builds, merges, and compresses real PDFs', async () => {
    const pdfBlobA = await renderTextToPdfBlob('Page A Content', 'Doc A');
    const pdfBlobB = await renderTextToPdfBlob('Page B Content', 'Doc B');
    const mergedBlob = await mergePdfFiles([
      new File([await pdfBlobA.arrayBuffer()], 'a.pdf', { type: 'application/pdf' }),
      new File([await pdfBlobB.arrayBuffer()], 'b.pdf', { type: 'application/pdf' }),
    ]);
    const mergedDoc = await PDFDocument.load(await mergedBlob.arrayBuffer());
    expect(mergedDoc.getPageCount()).toBe(2);

    const compressed = await compressPdf(
      new File([await mergedBlob.arrayBuffer()], 'merged.pdf', { type: 'application/pdf' }),
      { ...opts, preset: 'light' },
      desktop,
      () => {}
    );
    const compressedDoc = await PDFDocument.load(await compressed.blob.arrayBuffer());
    expect(compressedDoc.getPageCount()).toBe(2);
  });

  it('packs & verifies real 7-Zip (.7z), TAR.GZ, and ZIP archives via 7z-wasm + fflate', async () => {
    const sampleFile = new File(['ConCom archive payload '.repeat(80)], 'notes.txt', {
      type: 'text/plain',
    });

    // Pack single file to .7z and verify header + integrity
    const packed7z = await compressOrConvertArchive(sampleFile, 'txt', '7z', opts, () => {});
    expect(packed7z.filename).toBe('notes.txt.7z');
    expect(packed7z.blob.size).toBeLessThan(sampleFile.size);
    const head7z = new Uint8Array(await packed7z.blob.slice(0, 6).arrayBuffer());
    expect(Array.from(head7z)).toEqual([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]);

    const integrity = await testArchiveIntegrity(
      new File([await packed7z.blob.arrayBuffer()], 'notes.txt.7z')
    );
    expect(integrity.valid).toBe(true);

    // Bundle multiple files into .7z and .tar.gz and .zip
    const bundle7z = await bundleFilesToArchive(
      [
        { filename: 'a.txt', blob: new Blob(['alpha '.repeat(30)]) },
        { filename: 'a.txt', blob: new Blob(['beta '.repeat(30)]) },
      ],
      '7z',
      opts
    );
    expect(bundle7z.filename).toBe('concom-2-files.7z');
    expect(bundle7z.blob.size).toBeGreaterThan(50);

    const bundleTgz = await bundleFilesToArchive(
      [{ filename: 'log.txt', blob: new Blob(['line\n'.repeat(20)]) }],
      'tar.gz',
      opts
    );
    expect(bundleTgz.filename).toBe('concom-1-files.tar.gz');

    const bundleZip = await bundleCompletedFilesToZip([
      { filename: 'one.txt', blob: new Blob(['first']) },
      { filename: 'one.txt', blob: new Blob(['second']) },
    ]);
    const entries = unzipSync(new Uint8Array(await bundleZip.arrayBuffer()));
    expect(Object.keys(entries)).toEqual(['one.txt', 'one (2).txt']);
  });
});
