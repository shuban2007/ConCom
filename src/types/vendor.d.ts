declare module 'utif' {
  export interface UtifIfd {
    width: number;
    height: number;
    data: Uint8Array;
    [tag: string]: unknown;
  }
  export function decode(buffer: ArrayBuffer): UtifIfd[];
  export function decodeImage(buffer: ArrayBuffer, ifd: UtifIfd, ifds: UtifIfd[]): void;
  export function toRGBA8(ifd: UtifIfd): Uint8Array;
  export function encodeImage(
    rgba: ArrayBufferLike | Uint8Array,
    width: number,
    height: number,
    metadata?: Record<string, unknown>
  ): ArrayBuffer;
}

declare module 'upng-js' {
  export function encode(
    bufs: ArrayBuffer[],
    w: number,
    h: number,
    cnum?: number,
    dels?: number[],
    forbidPlte?: boolean
  ): ArrayBuffer;
  export function decode(buff: ArrayBuffer): {
    width: number;
    height: number;
    data: Uint8Array;
  };
  export function toRGBA8(out: unknown): ArrayBuffer[];
}

declare module 'gifenc' {
  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: Record<string, unknown>
  ): number[][];
  export function applyPalette(
    rgba: Uint8Array | Uint8ClampedArray,
    palette: number[][],
    format?: string
  ): Uint8Array;
  export function GIFEncoder(options?: { initialCapacity?: number; auto?: boolean }): {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options?: {
        palette?: number[][];
        transparent?: boolean;
        transparentIndex?: number;
        delay?: number;
        repeat?: number;
      }
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  };
}
