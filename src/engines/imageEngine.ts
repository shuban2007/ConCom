import DOMPurify from 'dompurify';
import { ConversionOptions, DeviceProfile, FormatId } from '../types';
import { getMimeTypeForFormat } from '../core/formatRegistry';

export interface ImageConvertResult {
  blob: Blob;
  filename: string;
}

function replaceExtension(filename: string, ext: string): string {
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return `${base}.${ext}`;
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

async function blobToImageDataViaBrowser(blob: Blob): Promise<ImageData> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      const canvas = createCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        bitmap.close();
        throw new Error('2D canvas context unavailable');
      }
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      return ctx.getImageData(0, 0, canvas.width, canvas.height);
    } catch {
      // Fallback to HTMLImageElement for SVG or unsupported bitmap cases
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image in browser'));
      el.src = url;
    });
    const w = img.naturalWidth || img.width || 1024;
    const h = img.naturalHeight || img.height || 1024;
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function prepareSvgBlob(rawSvg: string): Blob {
  const clean = DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true, svgFilters: true } });
  const parser = new DOMParser();
  const doc = parser.parseFromString(clean, 'image/svg+xml');
  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.nodeName.toLowerCase() !== 'svg') {
    throw new Error('Invalid or empty SVG file');
  }

  const hasWidth = svgEl.hasAttribute('width');
  const hasHeight = svgEl.hasAttribute('height');
  const viewBox = svgEl.getAttribute('viewBox');

  if ((!hasWidth || !hasHeight) && viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      if (!hasWidth) svgEl.setAttribute('width', String(parts[2]));
      if (!hasHeight) svgEl.setAttribute('height', String(parts[3]));
    }
  }
  if (!svgEl.hasAttribute('width')) svgEl.setAttribute('width', '1024');
  if (!svgEl.hasAttribute('height')) svgEl.setAttribute('height', '1024');

  const serialized = new XMLSerializer().serializeToString(svgEl);
  return new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
}

export async function decodeImageToImageData(
  file: File,
  sourceFormat: FormatId
): Promise<ImageData> {
  if (sourceFormat === 'heic') {
    const heicMod = await import('heic2any');
    const heic2any = heicMod.default;
    const converted = await heic2any({
      blob: file,
      toType: 'image/png',
      quality: 1,
    });
    const outBlob = Array.isArray(converted) ? converted[0] : converted;
    return blobToImageDataViaBrowser(outBlob);
  }

  if (sourceFormat === 'tiff') {
    const UTIF = await import('utif');
    const buffer = await file.arrayBuffer();
    const ifds = UTIF.decode(buffer);
    if (!ifds || ifds.length === 0) {
      throw new Error('No readable image frame found in TIFF');
    }
    UTIF.decodeImage(buffer, ifds[0], ifds);
    const rgba = UTIF.toRGBA8(ifds[0]);
    const w = ifds[0].width;
    const h = ifds[0].height;
    return new ImageData(new Uint8ClampedArray(rgba), w, h);
  }

  if (sourceFormat === 'svg') {
    const raw = await file.text();
    const svgBlob = prepareSvgBlob(raw);
    return blobToImageDataViaBrowser(svgBlob);
  }

  // Try native browser decode first, fallback to WASM codecs if needed
  try {
    return await blobToImageDataViaBrowser(file);
  } catch (err) {
    const buffer = await file.arrayBuffer();
    let decoded: ImageData | null = null;
    if (sourceFormat === 'webp') {
      const { decode } = await import('@jsquash/webp');
      decoded = await decode(buffer);
    } else if (sourceFormat === 'avif') {
      const { decode } = await import('@jsquash/avif');
      decoded = await decode(buffer);
    } else if (sourceFormat === 'jpg') {
      const { decode } = await import('@jsquash/jpeg');
      decoded = await decode(buffer);
    } else if (sourceFormat === 'png') {
      const { decode } = await import('@jsquash/png');
      decoded = await decode(buffer);
    }
    if (decoded) return decoded;
    throw err;
  }
}

async function resizeIfNeeded(
  imageData: ImageData,
  maxDimension: number | null
): Promise<ImageData> {
  if (!maxDimension || maxDimension <= 0) return imageData;
  const { width, height } = imageData;
  if (width <= maxDimension && height <= maxDimension) return imageData;

  const scale = maxDimension / Math.max(width, height);
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  try {
    const { default: resize } = await import('@jsquash/resize');
    return await resize(imageData, { width: targetW, height: targetH });
  } catch {
    const srcCanvas = createCanvas(width, height);
    const srcCtx = srcCanvas.getContext('2d');
    if (!srcCtx) return imageData;
    srcCtx.putImageData(imageData, 0, 0);

    const dstCanvas = createCanvas(targetW, targetH);
    const dstCtx = dstCanvas.getContext('2d');
    if (!dstCtx) return imageData;
    dstCtx.imageSmoothingEnabled = true;
    dstCtx.imageSmoothingQuality = 'high';
    dstCtx.drawImage(srcCanvas, 0, 0, targetW, targetH);
    return dstCtx.getImageData(0, 0, targetW, targetH);
  }
}

function encodeBmp(imageData: ImageData): Blob {
  const { width, height, data } = imageData;
  const rowStride = width * 4;
  const pixelBytes = rowStride * height;
  const headerSize = 54;
  const buffer = new ArrayBuffer(headerSize + pixelBytes);
  const view = new DataView(buffer);

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42); // B
  view.setUint8(1, 0x4d); // M
  view.setUint32(2, headerSize + pixelBytes, true);
  view.setUint32(6, 0, true);
  view.setUint32(10, headerSize, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, -height, true); // top-down
  view.setUint16(26, 1, true);
  view.setUint16(28, 32, true); // BGRA
  view.setUint32(30, 0, true);
  view.setUint32(34, pixelBytes, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);

  const out = new Uint8Array(buffer, headerSize);
  for (let i = 0; i < data.length; i += 4) {
    out[i] = data[i + 2]; // B
    out[i + 1] = data[i + 1]; // G
    out[i + 2] = data[i]; // R
    out[i + 3] = data[i + 3]; // A
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

async function imageDataToCanvasBlob(
  imageData: ImageData,
  mimeType: string,
  quality?: number,
  flattenOpaque = false
): Promise<Blob> {
  const canvas = createCanvas(imageData.width, imageData.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  if (flattenOpaque) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const tmp = createCanvas(imageData.width, imageData.height);
  tmp.getContext('2d')!.putImageData(imageData, 0, 0);
  ctx.drawImage(tmp, 0, 0);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Browser canvas could not encode ${mimeType}`));
      },
      mimeType,
      quality
    );
  });
}

function flattenWhiteBackground(imageData: ImageData): ImageData {
  const out = new Uint8ClampedArray(imageData.data.length);
  const src = imageData.data;
  for (let i = 0; i < src.length; i += 4) {
    const alpha = src[i + 3] / 255;
    out[i] = Math.round(src[i] * alpha + 255 * (1 - alpha));
    out[i + 1] = Math.round(src[i + 1] * alpha + 255 * (1 - alpha));
    out[i + 2] = Math.round(src[i + 2] * alpha + 255 * (1 - alpha));
    out[i + 3] = 255;
  }
  return new ImageData(out, imageData.width, imageData.height);
}

async function encodeIco(imageData: ImageData): Promise<Blob> {
  const sizes = [256, 64, 32, 16];
  const entries: Array<{ size: number; png: Uint8Array }> = [];

  const srcCanvas = createCanvas(imageData.width, imageData.height);
  srcCanvas.getContext('2d')!.putImageData(imageData, 0, 0);

  for (const size of sizes) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const scale = Math.min(size / imageData.width, size / imageData.height);
    const drawW = Math.max(1, Math.round(imageData.width * scale));
    const drawH = Math.max(1, Math.round(imageData.height * scale));
    const dx = Math.floor((size - drawW) / 2);
    const dy = Math.floor((size - drawH) / 2);
    ctx.drawImage(srcCanvas, dx, dy, drawW, drawH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('ICO PNG frame failed'))), 'image/png');
    });
    entries.push({ size, png: new Uint8Array(await pngBlob.arrayBuffer()) });
  }

  const headerLen = 6 + entries.length * 16;
  const totalBytes = headerLen + entries.reduce((sum, e) => sum + e.png.byteLength, 0);
  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // ICONDIR
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true); // type = 1 (icon)
  view.setUint16(4, entries.length, true);

  let dataOffset = headerLen;
  entries.forEach((entry, index) => {
    const dirOffset = 6 + index * 16;
    view.setUint8(dirOffset, entry.size === 256 ? 0 : entry.size);
    view.setUint8(dirOffset + 1, entry.size === 256 ? 0 : entry.size);
    view.setUint8(dirOffset + 2, 0);
    view.setUint8(dirOffset + 3, 0);
    view.setUint16(dirOffset + 4, 1, true);
    view.setUint16(dirOffset + 6, 32, true);
    view.setUint32(dirOffset + 8, entry.png.byteLength, true);
    view.setUint32(dirOffset + 12, dataOffset, true);
    bytes.set(entry.png, dataOffset);
    dataOffset += entry.png.byteLength;
  });

  return new Blob([buffer], { type: 'image/x-icon' });
}

export async function convertImageFile(
  file: File,
  sourceFormat: FormatId,
  targetFormat: FormatId,
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void
): Promise<ImageConvertResult> {
  // SVG -> SVG clean minification
  if (sourceFormat === 'svg' && targetFormat === 'svg') {
    onProgress(35, 'Sanitizing & compacting SVG markup…');
    const raw = await file.text();
    const clean = DOMPurify.sanitize(raw, { USE_PROFILES: { svg: true, svgFilters: true } });
    const minified = clean
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .trim();
    onProgress(95, 'Finalizing SVG…');
    return {
      blob: new Blob([minified], { type: 'image/svg+xml' }),
      filename: replaceExtension(file.name, 'svg'),
    };
  }

  onProgress(20, `Decoding ${sourceFormat.toUpperCase()} pixels…`);
  let imageData = await decodeImageToImageData(file, sourceFormat);

  // Enforce optional resize cap or eco safety cap on ultra-large photos on phones
  const phonePixelCap =
    profile.effectiveTier === 'phone-eco' && !profile.guardrailsUnlocked ? 3840 : null;
  const maxDim =
    options.imageMaxDimension && phonePixelCap
      ? Math.min(options.imageMaxDimension, phonePixelCap)
      : options.imageMaxDimension ?? phonePixelCap;

  if (maxDim) {
    onProgress(40, `Resizing within ${maxDim}px bound…`);
    imageData = await resizeIfNeeded(imageData, maxDim);
  }

  const quality100 = Math.max(10, Math.min(100, Math.round(options.imageQuality * 100)));
  onProgress(60, `Encoding ${targetFormat.toUpperCase()} locally…`);

  let blob: Blob;

  switch (targetFormat) {
    case 'jpg': {
      const flat = flattenWhiteBackground(imageData);
      try {
        const { encode } = await import('@jsquash/jpeg');
        const buf = await encode(flat, { quality: quality100 });
        blob = new Blob([buf], { type: 'image/jpeg' });
      } catch {
        blob = await imageDataToCanvasBlob(flat, 'image/jpeg', options.imageQuality, true);
      }
      break;
    }

    case 'webp': {
      try {
        const { encode } = await import('@jsquash/webp');
        const buf = await encode(imageData, {
          quality: quality100,
          lossless: options.preset === 'light' && quality100 >= 95 ? 1 : 0,
        });
        blob = new Blob([buf], { type: 'image/webp' });
      } catch {
        blob = await imageDataToCanvasBlob(imageData, 'image/webp', options.imageQuality);
      }
      break;
    }

    case 'avif': {
      try {
        const { encode } = await import('@jsquash/avif');
        // Adaptive speed: faster encode on Phone Eco to preserve battery/thermals
        const speed = profile.effectiveTier === 'phone-eco' ? 8 : 6;
        const buf = await encode(imageData, {
          quality: quality100,
          speed,
        });
        blob = new Blob([buf], { type: 'image/avif' });
      } catch {
        blob = await imageDataToCanvasBlob(imageData, 'image/avif', options.imageQuality);
      }
      break;
    }

    case 'png': {
      try {
        if (options.imageQuality < 0.9) {
          // Lossy palette quantization via UPNG (TinyPNG-like savings)
          const UPNG = await import('upng-js');
          const colors =
            options.imageQuality <= 0.6 ? 96 : options.imageQuality <= 0.78 ? 192 : 256;
          const rgbaBuffer = imageData.data.slice().buffer;
          let pngBuf = UPNG.encode([rgbaBuffer], imageData.width, imageData.height, colors);

          if (profile.effectiveTier !== 'phone-eco') {
            try {
              const { optimise } = await import('@jsquash/oxipng');
              pngBuf = await optimise(pngBuf, { level: 2 });
            } catch {
              // keep UPNG output
            }
          }
          blob = new Blob([pngBuf], { type: 'image/png' });
        } else {
          const { encode } = await import('@jsquash/png');
          let pngBuf = await encode(imageData);
          if (profile.effectiveTier === 'laptop-turbo') {
            try {
              const { optimise } = await import('@jsquash/oxipng');
              pngBuf = await optimise(pngBuf, { level: 2 });
            } catch {
              // keep encoded png
            }
          }
          blob = new Blob([pngBuf], { type: 'image/png' });
        }
      } catch {
        blob = await imageDataToCanvasBlob(imageData, 'image/png');
      }
      break;
    }

    case 'gif': {
      const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
      const rgba = imageData.data;
      const palette = quantize(rgba, 256, { format: 'rgba4444', oneBitAlpha: true });
      const index = applyPalette(rgba, palette, 'rgba4444');
      const encoder = GIFEncoder();
      encoder.writeFrame(index, imageData.width, imageData.height, {
        palette,
        transparent: true,
      });
      encoder.finish();
      blob = new Blob([encoder.bytes().slice()], { type: 'image/gif' });
      break;
    }

    case 'tiff': {
      const UTIF = await import('utif');
      const buf = UTIF.encodeImage(
        new Uint8Array(imageData.data),
        imageData.width,
        imageData.height
      );
      blob = new Blob([buf], { type: 'image/tiff' });
      break;
    }

    case 'bmp': {
      blob = encodeBmp(imageData);
      break;
    }

    case 'ico': {
      blob = await encodeIco(imageData);
      break;
    }

    default: {
      blob = await imageDataToCanvasBlob(
        imageData,
        getMimeTypeForFormat(targetFormat),
        options.imageQuality
      );
    }
  }

  onProgress(96, 'Image ready');
  return {
    blob,
    filename: replaceExtension(file.name, targetFormat),
  };
}
