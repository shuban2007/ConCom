import React from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: 'How does ConCom process my files without uploading them?',
    a: 'ConCom runs WebAssembly and local JavaScript codecs (including jSquash, FFmpeg.wasm, PDF.js, pdf-lib, and 7z-wasm) directly inside your browser memory so files never leave your phone or computer.',
  },
  {
    q: 'Which file formats and archive types are supported?',
    a: 'ConCom supports 45 formats covering JPG, PNG, WebP, AVIF, HEIC, SVG, MP4, WebM, MOV, MP3, WAV, FLAC, PDF, DOCX, XLSX, CSV, PPTX, JSON, YAML, XML, TOML, plus creating Normal ZIP, 7-Zip (.7z), and TAR.GZ archives and inspecting/extracting RAR files locally.',
  },
  {
    q: 'How does corruption detection and phone memory protection work?',
    a: 'Every uploaded file has its real magic bytes and container structure inspected on your device to catch empty files, truncated streams, encrypted PDFs, or wrong extensions, while batch concurrency adapts automatically to your device cores and RAM.',
  },
  {
    q: 'Can ConCom convert, compress, and zip in a single run?',
    a: 'Yes. Once you drop files, you can combine format conversion, compression level (None, Light, Balanced, or Maximum), and archive packing into one combined bundle or separate zipped files.',
  },
];

const FaqSection: React.FC = () => {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="glass-panel rounded-2xl p-4 sm:p-6"
    >
      <div className="mb-3.5 flex items-center gap-2">
        <HelpCircle className="h-4 w-4 shrink-0 text-[var(--accent-teal)]" />
        <h2 id="faq-heading" className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
          Frequently Asked Questions
        </h2>
      </div>

      <div className="grid items-start gap-2.5 sm:grid-cols-2">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.q}
            className="glass-subcard group rounded-xl px-3.5 py-2.5 text-xs transition-colors"
          >
            <summary className="flex list-none items-center justify-between gap-2 font-semibold text-[var(--ink-primary)] marker:hidden">
              <span>{item.q}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <p className="mt-2 border-t border-[var(--border-rule)] pt-2 leading-relaxed text-[var(--ink-secondary)]">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
};

export default FaqSection;
