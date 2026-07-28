export type ObservationCode =
  | "empty_file"
  | "crc_mismatch"
  | "locked_entry"
  | "unsupported_compression"
  | "extension_mismatch"
  | "path_needs_review"
  | "filename_decode_replacement";

export type ReadStatus = "readable" | "locked" | "unsupported";

export type SizeStatus = "verified" | "declared";

export interface ScannedEntry {
  index: number;
  path: string;
  compressedBytes: number;
  sizeBytes: number;
  sizeStatus: SizeStatus;
  crc32Expected: number;
  crc32Actual: number | null;
  compressionMethod: number;
  readStatus: ReadStatus;
  sha256: string | null;
  contentBytes: Uint8Array | null;
  detectedType: string;
  observations: ObservationCode[];
}

export interface ArchiveScan {
  archiveSha256: string;
  archiveBytes: number;
  directoryCount: number;
  entries: ScannedEntry[];
}

export type ScanProgressCallback = (
  processed: number,
  total: number,
  path: string,
) => void;
