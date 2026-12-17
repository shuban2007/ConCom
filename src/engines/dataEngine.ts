import DOMPurify from 'dompurify';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import * as yaml from 'js-yaml';
import { marked } from 'marked';
import Papa from 'papaparse';
import { parse as parseToml, stringify as stringifyToml, TomlTable } from 'smol-toml';
import TurndownService from 'turndown';
import { ConversionOptions, FormatId } from '../types';
import { getMimeTypeForFormat } from '../core/formatRegistry';
import { renderTableToPdfBlob, renderTextToPdfBlob } from './pdfEngine';

function replaceExtension(filename: string, ext: string): string {
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return `${base}.${ext}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function stripHtmlToText(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body?.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
  }
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function htmlToMarkdown(html: string): string {
  const cleanHtml = DOMPurify.sanitize(html);
  const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
  return td.turndown(cleanHtml);
}

export function markdownToHtml(md: string, title = 'Document'): string {
  const rendered = marked.parse(md, { async: false }) as string;
  const safeBody = DOMPurify.sanitize(rendered);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 2.5rem auto; padding: 0 1.25rem; line-height: 1.65; color: #181a1f; }
    pre, code { background: #f3f2ed; padding: 0.15rem 0.35rem; border-radius: 4px; font-family: monospace; }
    pre { padding: 1rem; overflow-x: auto; }
    table { border-collapse: collapse; width: 100%; margin: 1.25rem 0; }
    th, td { border: 1px solid #d6d3cb; padding: 0.5rem 0.75rem; text-align: left; }
    th { background: #f7f6f2; }
  </style>
</head>
<body>
${safeBody}
</body>
</html>`;
}

export function parseStructuredData(raw: string, format: FormatId): unknown {
  switch (format) {
    case 'json':
      return JSON.parse(raw);
    case 'yaml':
      return yaml.load(raw);
    case 'xml': {
      const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        parseTagValue: true,
      });
      return parser.parse(raw);
    }
    case 'toml':
      return parseToml(raw);
    default:
      throw new Error(`Unsupported structured input: ${format}`);
  }
}

export function serializeStructuredData(
  value: unknown,
  format: FormatId,
  compact: boolean
): string {
  switch (format) {
    case 'json':
      return compact ? JSON.stringify(value) : JSON.stringify(value, null, 2);
    case 'yaml':
      return yaml.dump(value, { indent: 2, lineWidth: 120, noRefs: true });
    case 'xml': {
      const builder = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        format: !compact,
        indentBy: '  ',
      });
      const wrapped =
        value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value as object).length === 1
          ? value
          : Array.isArray(value)
            ? { root: { item: value } }
            : { root: value ?? {} };
      return `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(wrapped)}`;
    }
    case 'toml': {
      const table: TomlTable =
        value && typeof value === 'object' && !Array.isArray(value)
          ? (value as TomlTable)
          : ({ data: value } as TomlTable);
      return stringifyToml(table);
    }
    default:
      throw new Error(`Unsupported structured output: ${format}`);
  }
}

export function extractTabularRowsFromData(value: unknown): {
  headers: string[];
  rows: string[][];
  records: Record<string, unknown>[];
} {
  let records: Record<string, unknown>[] = [];

  if (Array.isArray(value)) {
    records = value.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : { value: item }
    );
  } else if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const firstArrayKey = Object.keys(obj).find((k) => Array.isArray(obj[k]));
    if (firstArrayKey && Array.isArray(obj[firstArrayKey])) {
      const arr = obj[firstArrayKey] as unknown[];
      records = arr.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? (item as Record<string, unknown>)
          : { value: item }
      );
    } else {
      records = Object.entries(obj).map(([key, val]) => ({
        key,
        value: typeof val === 'object' ? JSON.stringify(val) : val,
      }));
    }
  } else {
    records = [{ value }];
  }

  const headerSet = new Set<string>();
  for (const rec of records) {
    for (const k of Object.keys(rec)) headerSet.add(k);
  }
  const headers = Array.from(headerSet);
  const rows = records.map((rec) =>
    headers.map((h) => {
      const v = rec[h];
      if (v === null || v === undefined) return '';
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    })
  );

  return { headers, rows, records };
}

export function rowsToMarkdownTable(headers: string[], rows: string[][]): string {
  if (headers.length === 0) return '';
  const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const headerLine = `| ${headers.map(esc).join(' | ')} |`;
  const sepLine = `| ${headers.map(() => '---').join(' | ')} |`;
  const bodyLines = rows.map((r) => `| ${headers.map((_, i) => esc(r[i] ?? '')).join(' | ')} |`);
  return [headerLine, sepLine, ...bodyLines].join('\n');
}

export function rowsToHtmlTable(headers: string[], rows: string[][], title: string): string {
  const ths = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = rows
    .map(
      (r) =>
        `<tr>${headers.map((_, i) => `<td>${escapeHtml(r[i] ?? '')}</td>`).join('')}</tr>`
    )
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: system-ui, sans-serif; padding: 2rem; color: #181a1f; }
    table { border-collapse: collapse; width: 100%; font-size: 0.9rem; }
    th, td { border: 1px solid #dcd9d0; padding: 0.45rem 0.65rem; text-align: left; }
    th { background: #181a1f; color: #ffffff; }
    tr:nth-child(even) td { background: #f7f6f2; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <table>
    <thead><tr>${ths}</tr></thead>
    <tbody>${trs}</tbody>
  </table>
</body>
</html>`;
}

export async function convertTextOrDataFile(
  file: File,
  sourceFormat: FormatId,
  targetFormat: FormatId,
  options: ConversionOptions,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  onProgress(20, `Parsing ${sourceFormat.toUpperCase()} locally…`);
  const raw = await file.text();
  const baseTitle = file.name.replace(/\.[^.]+$/, '');
  const compact = options.preset === 'max' || options.preset === 'balanced';

  // 1. Structured Data Sources (JSON, YAML, XML, TOML)
  if (['json', 'yaml', 'xml', 'toml'].includes(sourceFormat)) {
    const parsed = parseStructuredData(raw, sourceFormat);
    onProgress(60, `Transforming to ${targetFormat.toUpperCase()}…`);

    if (['json', 'yaml', 'xml', 'toml'].includes(targetFormat)) {
      const output = serializeStructuredData(parsed, targetFormat, compact);
      return {
        blob: new Blob([output], { type: getMimeTypeForFormat(targetFormat) }),
        filename: replaceExtension(file.name, targetFormat),
      };
    }

    const { headers, rows, records } = extractTabularRowsFromData(parsed);

    if (targetFormat === 'csv' || targetFormat === 'tsv') {
      const csvText = Papa.unparse(records, {
        delimiter: targetFormat === 'tsv' ? '\t' : ',',
      });
      return {
        blob: new Blob([csvText], { type: getMimeTypeForFormat(targetFormat) }),
        filename: replaceExtension(file.name, targetFormat),
      };
    }

    if (targetFormat === 'md') {
      const md = `# ${baseTitle}\n\n${rowsToMarkdownTable(headers, rows)}`;
      return {
        blob: new Blob([md], { type: 'text/markdown' }),
        filename: replaceExtension(file.name, 'md'),
      };
    }

    if (targetFormat === 'html') {
      const html = rowsToHtmlTable(headers, rows, baseTitle);
      return {
        blob: new Blob([html], { type: 'text/html' }),
        filename: replaceExtension(file.name, 'html'),
      };
    }

    if (targetFormat === 'txt') {
      const txt = JSON.stringify(parsed, null, 2);
      return {
        blob: new Blob([txt], { type: 'text/plain' }),
        filename: replaceExtension(file.name, 'txt'),
      };
    }

    if (targetFormat === 'pdf') {
      const pdfBlob =
        headers.length > 0 && rows.length > 0 && headers.length <= 10
          ? await renderTableToPdfBlob(headers, rows, baseTitle)
          : await renderTextToPdfBlob(JSON.stringify(parsed, null, 2), baseTitle);
      return { blob: pdfBlob, filename: replaceExtension(file.name, 'pdf') };
    }
  }

  // 2. Prose Formats (TXT, MD, HTML)
  if (sourceFormat === 'txt') {
    if (targetFormat === 'html') {
      const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><title>${escapeHtml(
        baseTitle
      )}</title></head><body><pre style="font-family:monospace;white-space:pre-wrap;max-width:780px;margin:2rem auto;">${escapeHtml(
        raw
      )}</pre></body></html>`;
      return { blob: new Blob([html], { type: 'text/html' }), filename: replaceExtension(file.name, 'html') };
    }
    if (targetFormat === 'md') {
      return {
        blob: new Blob([raw], { type: 'text/markdown' }),
        filename: replaceExtension(file.name, 'md'),
      };
    }
    if (targetFormat === 'json') {
      const lines = raw.split(/\r?\n/);
      const json = JSON.stringify({ title: baseTitle, lineCount: lines.length, lines }, null, compact ? 0 : 2);
      return {
        blob: new Blob([json], { type: 'application/json' }),
        filename: replaceExtension(file.name, 'json'),
      };
    }
    if (targetFormat === 'csv') {
      const lines = raw.split(/\r?\n/).map((line, i) => ({ line: i + 1, text: line }));
      const csv = Papa.unparse(lines);
      return { blob: new Blob([csv], { type: 'text/csv' }), filename: replaceExtension(file.name, 'csv') };
    }
    if (targetFormat === 'pdf') {
      const pdfBlob = await renderTextToPdfBlob(raw, baseTitle);
      return { blob: pdfBlob, filename: replaceExtension(file.name, 'pdf') };
    }
  }

  if (sourceFormat === 'md') {
    if (targetFormat === 'html') {
      const html = markdownToHtml(raw, baseTitle);
      return { blob: new Blob([html], { type: 'text/html' }), filename: replaceExtension(file.name, 'html') };
    }
    if (targetFormat === 'txt') {
      const html = marked.parse(raw, { async: false }) as string;
      const text = stripHtmlToText(html);
      return { blob: new Blob([text], { type: 'text/plain' }), filename: replaceExtension(file.name, 'txt') };
    }
    if (targetFormat === 'pdf') {
      const html = marked.parse(raw, { async: false }) as string;
      const text = stripHtmlToText(html);
      const pdfBlob = await renderTextToPdfBlob(text, baseTitle);
      return { blob: pdfBlob, filename: replaceExtension(file.name, 'pdf') };
    }
  }

  if (sourceFormat === 'html') {
    const clean = DOMPurify.sanitize(raw, { WHOLE_DOCUMENT: true });
    if (targetFormat === 'html') {
      const minified = clean
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/>\s+</g, '><')
        .replace(/\s{2,}/g, ' ')
        .trim();
      return { blob: new Blob([minified], { type: 'text/html' }), filename: replaceExtension(file.name, 'html') };
    }
    if (targetFormat === 'md') {
      const md = htmlToMarkdown(clean);
      return { blob: new Blob([md], { type: 'text/markdown' }), filename: replaceExtension(file.name, 'md') };
    }
    if (targetFormat === 'txt') {
      const txt = stripHtmlToText(clean);
      return { blob: new Blob([txt], { type: 'text/plain' }), filename: replaceExtension(file.name, 'txt') };
    }
    if (targetFormat === 'pdf') {
      const txt = stripHtmlToText(clean);
      const pdfBlob = await renderTextToPdfBlob(txt, baseTitle);
      return { blob: pdfBlob, filename: replaceExtension(file.name, 'pdf') };
    }
  }

  throw new Error(`Data conversion ${sourceFormat} → ${targetFormat} not handled`);
}
