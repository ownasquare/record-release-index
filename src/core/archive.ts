import { inflateSync } from "fflate";
import { crc32, sha256Hex } from "./hash";
import type {
  ArchiveScan,
  ObservationCode,
  ScannedEntry,
  ScanProgressCallback,
} from "./types";

const MIB = 1024 * 1024;
const MAX_ARCHIVE_BYTES = 25 * MIB;
const MAX_ENTRY_COUNT = 2_000;
const MAX_ENTRY_BYTES = 24 * MIB;
const MAX_EXPANDED_BYTES = 48 * MIB;
const MAX_DECLARED_RATIO = 200;

const MALFORMED_MESSAGE = "This file is not a readable ZIP.";
const ZIP64_MESSAGE = "This ZIP uses a size format that is not supported.";
const MULTI_DISK_MESSAGE =
  "This ZIP spans multiple files and cannot be reviewed here.";
const ARCHIVE_LIMIT_MESSAGE = "Choose a ZIP no larger than 25 MiB.";
const ENTRY_COUNT_MESSAGE = "Choose a ZIP with 2,000 entries or fewer.";
const ENTRY_LIMIT_MESSAGE =
  "Choose a ZIP whose entries are each 24 MiB or smaller.";
const EXPANDED_LIMIT_MESSAGE = "Choose a ZIP that expands to 48 MiB or less.";
const RATIO_LIMIT_MESSAGE = "This ZIP expands too much to review safely.";

class FriendlyArchiveError extends Error {}

interface EndRecord {
  offset: number;
  centralOffset: number;
  centralSize: number;
  entryCount: number;
}

interface CentralEntry {
  index: number;
  path: string;
  nameBytes: Uint8Array;
  filenameHadReplacement: boolean;
  flags: number;
  method: number;
  crc32Expected: number;
  compressedBytes: number;
  sizeBytes: number;
  localOffset: number;
  isDirectory: boolean;
  directoryMarkerWithContent: boolean;
  dataStart: number;
  dataEnd: number;
}

const CP437_HIGH =
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ";

function fail(message = MALFORMED_MESSAGE): never {
  throw new FriendlyArchiveError(message);
}

function hasRange(offset: number, length: number, boundary: number): boolean {
  return (
    Number.isInteger(offset) &&
    Number.isInteger(length) &&
    offset >= 0 &&
    length >= 0 &&
    offset <= boundary &&
    length <= boundary - offset
  );
}

function requireRange(offset: number, length: number, boundary: number): void {
  if (!hasRange(offset, length, boundary)) {
    fail();
  }
}

function bytesEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false;
  }
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }
  return true;
}

function decodeFilename(
  bytes: Uint8Array,
  utf8: boolean,
): { path: string; hadReplacement: boolean } {
  let path = "";
  if (utf8) {
    path = new TextDecoder("utf-8").decode(bytes);
  } else {
    for (const byte of bytes) {
      path +=
        byte < 0x80
          ? String.fromCodePoint(byte)
          : (CP437_HIGH[byte - 0x80] ?? "\ufffd");
    }
  }
  return { path, hadReplacement: path.includes("\ufffd") };
}

function rejectZip64Extra(
  view: DataView,
  extraOffset: number,
  extraLength: number,
): void {
  const extraEnd = extraOffset + extraLength;
  let cursor = extraOffset;
  while (cursor < extraEnd) {
    requireRange(cursor, 4, extraEnd);
    const headerId = view.getUint16(cursor, true);
    const fieldLength = view.getUint16(cursor + 2, true);
    cursor += 4;
    requireRange(cursor, fieldLength, extraEnd);
    if (headerId === 0x0001) {
      fail(ZIP64_MESSAGE);
    }
    cursor += fieldLength;
  }
}

function findEndRecord(bytes: Uint8Array, view: DataView): number {
  if (bytes.length < 22) {
    fail();
  }
  const earliestOffset = Math.max(0, bytes.length - 22 - 65_535);
  for (let offset = bytes.length - 22; offset >= earliestOffset; offset -= 1) {
    if (view.getUint32(offset, true) !== 0x06054b50) {
      continue;
    }
    const commentLength = view.getUint16(offset + 20, true);
    if (offset + 22 + commentLength === bytes.length) {
      return offset;
    }
  }
  fail();
}

function parseEndRecord(bytes: Uint8Array, view: DataView): EndRecord {
  const offset = findEndRecord(bytes, view);
  if (offset >= 20 && view.getUint32(offset - 20, true) === 0x07064b50) {
    fail(ZIP64_MESSAGE);
  }

  const diskNumber = view.getUint16(offset + 4, true);
  const centralDisk = view.getUint16(offset + 6, true);
  const entriesOnDisk = view.getUint16(offset + 8, true);
  const entryCount = view.getUint16(offset + 10, true);
  const centralSize = view.getUint32(offset + 12, true);
  const centralOffset = view.getUint32(offset + 16, true);

  if (
    diskNumber === 0xffff ||
    centralDisk === 0xffff ||
    entriesOnDisk === 0xffff ||
    entryCount === 0xffff ||
    centralSize === 0xffffffff ||
    centralOffset === 0xffffffff
  ) {
    fail(ZIP64_MESSAGE);
  }
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) {
    fail(MULTI_DISK_MESSAGE);
  }
  if (entryCount > MAX_ENTRY_COUNT) {
    fail(ENTRY_COUNT_MESSAGE);
  }
  requireRange(centralOffset, centralSize, offset);
  if (centralOffset + centralSize !== offset) {
    fail();
  }
  return { offset, centralOffset, centralSize, entryCount };
}

function isDirectoryRecord(path: string, externalAttributes: number): boolean {
  const dosDirectory = (externalAttributes & 0x10) !== 0;
  const unixFileType = (externalAttributes >>> 16) & 0xf000;
  return path.endsWith("/") || dosDirectory || unixFileType === 0x4000;
}

function parseCentralEntries(
  view: DataView,
  endRecord: EndRecord,
): CentralEntry[] {
  const centralEnd = endRecord.centralOffset + endRecord.centralSize;
  const entries: CentralEntry[] = [];
  let cursor = endRecord.centralOffset;
  let declaredExpandedBytes = 0;

  for (let index = 0; index < endRecord.entryCount; index += 1) {
    requireRange(cursor, 46, centralEnd);
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      fail();
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const crc32Expected = view.getUint32(cursor + 16, true);
    const compressedBytes = view.getUint32(cursor + 20, true);
    const sizeBytes = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const startingDisk = view.getUint16(cursor + 34, true);
    const externalAttributes = view.getUint32(cursor + 38, true);
    const localOffset = view.getUint32(cursor + 42, true);

    if (
      compressedBytes === 0xffffffff ||
      sizeBytes === 0xffffffff ||
      localOffset === 0xffffffff ||
      startingDisk === 0xffff
    ) {
      fail(ZIP64_MESSAGE);
    }
    if (startingDisk !== 0) {
      fail(MULTI_DISK_MESSAGE);
    }

    const variableLength = nameLength + extraLength + commentLength;
    requireRange(cursor + 46, variableLength, centralEnd);
    const nameStart = cursor + 46;
    const nameBytes = new Uint8Array(
      view.buffer,
      view.byteOffset + nameStart,
      nameLength,
    ).slice();
    const extraOffset = nameStart + nameLength;
    rejectZip64Extra(view, extraOffset, extraLength);

    if (sizeBytes > MAX_ENTRY_BYTES) {
      fail(ENTRY_LIMIT_MESSAGE);
    }
    declaredExpandedBytes += sizeBytes;
    if (declaredExpandedBytes > MAX_EXPANDED_BYTES) {
      fail(EXPANDED_LIMIT_MESSAGE);
    }
    if (
      sizeBytes > 0 &&
      (compressedBytes === 0 ||
        sizeBytes / compressedBytes > MAX_DECLARED_RATIO)
    ) {
      fail(RATIO_LIMIT_MESSAGE);
    }

    const decoded = decodeFilename(nameBytes, (flags & 0x0800) !== 0);
    const directoryMarker = isDirectoryRecord(decoded.path, externalAttributes);
    const isLocked = (flags & 0x0041) !== 0;
    const isSupported = method === 0 || method === 8;
    const isDirectory =
      directoryMarker && sizeBytes === 0 && !isLocked && isSupported;
    entries.push({
      index,
      path: decoded.path,
      nameBytes,
      filenameHadReplacement: decoded.hadReplacement,
      flags,
      method,
      crc32Expected,
      compressedBytes,
      sizeBytes,
      localOffset,
      isDirectory,
      directoryMarkerWithContent: directoryMarker && !isDirectory,
      dataStart: 0,
      dataEnd: 0,
    });
    cursor += 46 + variableLength;
  }

  if (cursor !== centralEnd) {
    fail();
  }
  return entries;
}

function localValueMatches(
  localValue: number,
  centralValue: number,
  usesDescriptor: boolean,
): boolean {
  return localValue === centralValue || (usesDescriptor && localValue === 0);
}

function validateLocalEntries(
  bytes: Uint8Array,
  view: DataView,
  centralOffset: number,
  entries: CentralEntry[],
): void {
  const occupiedRanges: Array<{ start: number; end: number }> = [];

  for (const entry of entries) {
    requireRange(entry.localOffset, 30, centralOffset);
    if (view.getUint32(entry.localOffset, true) !== 0x04034b50) {
      fail();
    }
    const localFlags = view.getUint16(entry.localOffset + 6, true);
    const localMethod = view.getUint16(entry.localOffset + 8, true);
    const localCrc = view.getUint32(entry.localOffset + 14, true);
    const localCompressedBytes = view.getUint32(entry.localOffset + 18, true);
    const localSizeBytes = view.getUint32(entry.localOffset + 22, true);
    const localNameLength = view.getUint16(entry.localOffset + 26, true);
    const localExtraLength = view.getUint16(entry.localOffset + 28, true);

    if (localCompressedBytes === 0xffffffff || localSizeBytes === 0xffffffff) {
      fail(ZIP64_MESSAGE);
    }
    if (localFlags !== entry.flags || localMethod !== entry.method) {
      fail();
    }

    const usesDescriptor = (entry.flags & 0x0008) !== 0;
    if (
      !localValueMatches(
        localCompressedBytes,
        entry.compressedBytes,
        usesDescriptor,
      ) ||
      !localValueMatches(localSizeBytes, entry.sizeBytes, usesDescriptor) ||
      !localValueMatches(localCrc, entry.crc32Expected, usesDescriptor)
    ) {
      fail();
    }

    const localNameStart = entry.localOffset + 30;
    const localVariableLength = localNameLength + localExtraLength;
    requireRange(localNameStart, localVariableLength, centralOffset);
    const localName = new Uint8Array(
      view.buffer,
      view.byteOffset + localNameStart,
      localNameLength,
    );
    if (!bytesEqual(localName, entry.nameBytes)) {
      fail();
    }
    rejectZip64Extra(view, localNameStart + localNameLength, localExtraLength);

    const dataStart = localNameStart + localVariableLength;
    requireRange(dataStart, entry.compressedBytes, centralOffset);
    entry.dataStart = dataStart;
    entry.dataEnd = dataStart + entry.compressedBytes;
    occupiedRanges.push({ start: entry.localOffset, end: entry.dataEnd });
  }

  occupiedRanges.sort((left, right) => left.start - right.start);
  for (let index = 1; index < occupiedRanges.length; index += 1) {
    const previous = occupiedRanges[index - 1];
    const current = occupiedRanges[index];
    if (
      previous === undefined ||
      current === undefined ||
      current.start < previous.end
    ) {
      fail();
    }
  }

  if (bytes.length < centralOffset) {
    fail();
  }
}

function pathNeedsReview(path: string): boolean {
  const hasControlCharacter = Array.from(path).some((character) => {
    const codePoint = character.codePointAt(0);
    return (
      codePoint !== undefined &&
      (codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f))
    );
  });
  if (
    path.length === 0 ||
    hasControlCharacter ||
    /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(path) ||
    path.includes("\\") ||
    path.startsWith("/") ||
    /^[a-zA-Z]:/.test(path)
  ) {
    return true;
  }
  return path.split("/").some((part) => part === "..");
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function looksLikeText(bytes: Uint8Array): boolean {
  const sampleLength = Math.min(bytes.length, 4_096);
  if (sampleLength === 0) {
    return false;
  }
  let controlBytes = 0;
  for (let index = 0; index < sampleLength; index += 1) {
    const byte = bytes[index];
    if (byte === undefined || byte === 0) {
      return false;
    }
    if (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13) {
      controlBytes += 1;
    }
  }
  return controlBytes / sampleLength <= 0.05;
}

function fileExtension(path: string): string {
  const filename = path.split("/").at(-1) ?? path;
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(dot + 1).toLowerCase() : "";
}

function detectType(path: string, bytes: Uint8Array): string {
  if (bytes.length === 0) {
    return "empty";
  }
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "pdf";
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "png";
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return "jpeg";
  }
  if (
    startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return "gif";
  }
  if (
    startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWith(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
    startsWith(bytes, [0x50, 0x4b, 0x07, 0x08])
  ) {
    return ["docx", "xlsx", "pptx"].includes(fileExtension(path))
      ? "office_zip"
      : "zip";
  }
  return looksLikeText(bytes) ? "text" : "binary";
}

function hasExtensionMismatch(path: string, detectedType: string): boolean {
  if (detectedType === "empty") {
    return false;
  }
  const expectedByExtension: Record<string, string> = {
    pdf: "pdf",
    png: "png",
    jpg: "jpeg",
    jpeg: "jpeg",
    gif: "gif",
    zip: "zip",
    docx: "office_zip",
    xlsx: "office_zip",
    pptx: "office_zip",
  };
  const expectedType = expectedByExtension[fileExtension(path)];
  return expectedType !== undefined && expectedType !== detectedType;
}

function addPathObservations(
  entry: CentralEntry,
  observations: ObservationCode[],
): void {
  if (pathNeedsReview(entry.path)) {
    observations.push("path_needs_review");
  }
  if (entry.filenameHadReplacement) {
    observations.push("filename_decode_replacement");
  }
  if (
    entry.directoryMarkerWithContent &&
    !observations.includes("path_needs_review")
  ) {
    observations.push("path_needs_review");
  }
}

function inflateBounded(
  compressed: Uint8Array,
  declaredSize: number,
): Uint8Array {
  const boundedOutput = new Uint8Array(declaredSize + 1);
  let inflated: Uint8Array;
  try {
    inflated = inflateSync(compressed, { out: boundedOutput });
  } catch {
    fail();
  }
  if (inflated.length !== declaredSize) {
    fail();
  }
  return inflated.slice();
}

async function scanValidatedZip(
  bytes: Uint8Array,
  onProgress?: ScanProgressCallback,
): Promise<ArchiveScan> {
  if (bytes.byteLength > MAX_ARCHIVE_BYTES) {
    fail(ARCHIVE_LIMIT_MESSAGE);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const endRecord = parseEndRecord(bytes, view);
  const centralEntries = parseCentralEntries(view, endRecord);
  validateLocalEntries(bytes, view, endRecord.centralOffset, centralEntries);

  const archiveSha256 = await sha256Hex(bytes);
  const fileCount = centralEntries.reduce(
    (count, entry) => count + (entry.isDirectory ? 0 : 1),
    0,
  );
  const entries: ScannedEntry[] = [];
  let processed = 0;
  let actualExpandedBytes = 0;

  for (const central of centralEntries) {
    if (central.isDirectory) {
      const compressed = bytes.subarray(central.dataStart, central.dataEnd);
      const content =
        central.method === 0
          ? compressed.slice()
          : inflateBounded(compressed, central.sizeBytes);
      if (content.length !== 0 || crc32(content) !== central.crc32Expected) {
        fail();
      }
      continue;
    }

    const observations: ObservationCode[] = [];
    const isLocked = (central.flags & 0x0041) !== 0;
    const isSupported = central.method === 0 || central.method === 8;
    let scanned: ScannedEntry;

    if (isLocked || !isSupported) {
      if (isLocked) {
        observations.push("locked_entry");
      }
      if (!isSupported) {
        observations.push("unsupported_compression");
      }
      addPathObservations(central, observations);
      scanned = {
        index: central.index,
        path: central.path,
        compressedBytes: central.compressedBytes,
        sizeBytes: central.sizeBytes,
        sizeStatus: "declared",
        crc32Expected: central.crc32Expected,
        crc32Actual: null,
        compressionMethod: central.method,
        readStatus: isLocked ? "locked" : "unsupported",
        sha256: null,
        contentBytes: null,
        detectedType: "unreadable",
        observations,
      };
    } else {
      const compressed = bytes.subarray(central.dataStart, central.dataEnd);
      const content =
        central.method === 0
          ? compressed.slice()
          : inflateBounded(compressed, central.sizeBytes);
      if (content.length !== central.sizeBytes) {
        fail();
      }
      actualExpandedBytes += content.length;
      if (actualExpandedBytes > MAX_EXPANDED_BYTES) {
        fail(EXPANDED_LIMIT_MESSAGE);
      }

      const crc32Actual = crc32(content);
      if (content.length === 0) {
        observations.push("empty_file");
      }
      if (crc32Actual !== central.crc32Expected) {
        observations.push("crc_mismatch");
      }
      const detectedType = detectType(central.path, content);
      if (hasExtensionMismatch(central.path, detectedType)) {
        observations.push("extension_mismatch");
      }
      addPathObservations(central, observations);

      scanned = {
        index: central.index,
        path: central.path,
        compressedBytes: central.compressedBytes,
        sizeBytes: content.length,
        sizeStatus: "verified",
        crc32Expected: central.crc32Expected,
        crc32Actual,
        compressionMethod: central.method,
        readStatus: "readable",
        sha256: await sha256Hex(content),
        contentBytes: content,
        detectedType,
        observations,
      };
    }

    entries.push(scanned);
    processed += 1;
    onProgress?.(processed, fileCount, central.path);
  }

  entries.sort((left, right) => {
    if (left.path === right.path) {
      return left.index - right.index;
    }
    return left.path < right.path ? -1 : 1;
  });

  return {
    archiveSha256,
    archiveBytes: bytes.byteLength,
    directoryCount: centralEntries.length - fileCount,
    entries,
  };
}

export async function scanZipBytes(
  bytes: Uint8Array,
  onProgress?: ScanProgressCallback,
): Promise<ArchiveScan> {
  try {
    return await scanValidatedZip(bytes, onProgress);
  } catch (error) {
    if (error instanceof FriendlyArchiveError) {
      throw error;
    }
    fail();
  }
}
