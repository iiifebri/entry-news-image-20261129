// Sunday 29 November 2026 — The Day in World News (make.fun news-image-20261129).
// Node 22, standard library only. No clock, no randomness, no network: the same
// entry.png beside this file always produces the same copy and the same report.
//
// The picture itself is entry.png, rendered separately (HTML + Playwright) and
// sitting beside this file. This program does two things, in order:
//   1. Copies ./entry.png to MAKEFUN_OUTPUT_DIR (or /output, the folder the
//      grader mounts) as entry.png.
//   2. Reads the picture's own header and checks it against the gate limits:
//      at most 1 MiB, at most 1024x1024 pixels, and a genuine PNG or JPEG.
//      Each limit it breaks is printed to stderr, one line per limit.
//      The copy happens either way, exactly like the starter kit: it is the
//      gate, not this program, that refuses an oversized picture.
//
// Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BYTE_LIMIT = 1_048_576;
const SIDE_LIMIT = 1024;

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, 'entry.png');
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const target = join(targetDir, 'entry.png');

mkdirSync(targetDir, { recursive: true });
copyFileSync(source, target);

const problems = checkPicture(source);
for (const problem of problems) console.error(problem);

// Every gate limit the picture at `path` breaks, as stderr lines: a header
// naming the file, then one indented line per broken limit. Empty when the
// picture is inside every limit.
function checkPicture(path: string): string[] {
  const bytes = statSync(path).size;
  const data = readFileSync(path);
  const size = readPictureSize(data);
  const issues: string[] = [];
  if (bytes > BYTE_LIMIT) {
    issues.push(`too big: entry.png is ${bytes.toLocaleString('en-US')} bytes, limit ${BYTE_LIMIT.toLocaleString('en-US')}`);
  }
  if (size === null) {
    issues.push('not a picture: entry.png is neither a PNG nor a JPEG (judged by its first bytes, not its name)');
  } else {
    if (size.width > SIDE_LIMIT || size.height > SIDE_LIMIT) {
      issues.push(`too wide or tall: entry.png is ${size.width}x${size.height} px, limit ${SIDE_LIMIT}x${SIDE_LIMIT}`);
    }
    if (size.width < 1 || size.height < 1) {
      issues.push(`empty picture: entry.png is ${size.width}x${size.height} px`);
    }
  }
  if (issues.length === 0) return [];
  const summary = size === null
    ? `${bytes.toLocaleString('en-US')} bytes`
    : `${bytes.toLocaleString('en-US')} bytes, ${size.width}x${size.height} px`;
  return [
    `main.ts: entry.png (${summary}) copied to ${target}, but it breaks ${issues.length} gate limit${issues.length === 1 ? '' : 's'}:`,
    ...issues.map((line) => `  ${line}`),
  ];
}

// Pixel size straight from the file header: the PNG IHDR chunk, or the first
// frame header (SOF) of a JPEG. Null when the bytes are neither format.
function readPictureSize(data: Buffer): { width: number; height: number } | null {
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const isPng = data.length >= 24
    && pngSignature.every((byte, i) => data[i] === byte)
    && data.toString('ascii', 12, 16) === 'IHDR';
  if (isPng) return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  if (data.length < 3 || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return null;

  // JPEG: walk the marker segments until a frame header (SOF) reports the size.
  // SOF markers run 0xC0-0xCF, except 0xC4 (Huffman table), 0xC8 (JPG), and
  // 0xCC (arithmetic coding); 0xD9 (end) and 0xDA (scan start) mean no SOF ahead.
  let offset = 2;
  while (offset + 9 <= data.length && data[offset] === 0xff) {
    const marker = data[offset + 1]!;
    if (marker === 0xff) { offset += 1; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { offset += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: data.readUInt16BE(offset + 7), height: data.readUInt16BE(offset + 5) };
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    offset += 2 + data.readUInt16BE(offset + 2);
  }
  return null;
}
