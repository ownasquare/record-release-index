import type { ManifestEntry, ReleaseManifest } from "./manifest";

const CSV_HEADER = [
  "entry_index",
  "path",
  "size_bytes",
  "size_status",
  "compressed_bytes",
  "read_status",
  "crc32_expected",
  "crc32_actual",
  "compression_method",
  "sha256",
  "duplicate_group",
  "review_unit",
  "detected_type",
  "observations",
] as const;

function safeSpreadsheetValue(value: string): string {
  return /^[\s\uFEFF]*[=+\-@]/u.test(value) ? `'${value}` : value;
}

function csvCell(value: string | number): string {
  const safe = safeSpreadsheetValue(String(value));
  return `"${safe.replaceAll('"', '""')}"`;
}

function entryRow(entry: ManifestEntry): Array<string | number> {
  return [
    entry.index,
    entry.path,
    entry.sizeBytes,
    entry.sizeStatus,
    entry.compressedBytes,
    entry.readStatus,
    entry.crc32Expected,
    entry.crc32Actual ?? "",
    entry.compressionMethod,
    entry.sha256 ?? "",
    entry.duplicateGroup ?? "",
    entry.reviewUnit,
    entry.detectedType,
    entry.observations.join(";"),
  ];
}

export function manifestToCsv(manifest: ReleaseManifest): string {
  return [CSV_HEADER, ...manifest.entries.map(entryRow)]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");
}

export function manifestToJson(manifest: ReleaseManifest): string {
  const deterministicManifest: ReleaseManifest = {
    schemaVersion: manifest.schemaVersion,
    generatedAt: manifest.generatedAt,
    source: {
      name: manifest.source.name,
      bytes: manifest.source.bytes,
      sha256: manifest.source.sha256,
    },
    summary: {
      fileCount: manifest.summary.fileCount,
      directoryCount: manifest.summary.directoryCount,
      readableCount: manifest.summary.readableCount,
      reviewObservationCount: manifest.summary.reviewObservationCount,
      duplicateGroupCount: manifest.summary.duplicateGroupCount,
      duplicateCopyCount: manifest.summary.duplicateCopyCount,
      uniqueReviewCount: manifest.summary.uniqueReviewCount,
    },
    duplicateGroups: manifest.duplicateGroups.map((group) => ({
      id: group.id,
      sha256: group.sha256,
      sizeBytes: group.sizeBytes,
      members: group.members.map((member) => ({
        entryIndex: member.entryIndex,
        path: member.path,
      })),
    })),
    entries: manifest.entries.map((entry) => ({
      index: entry.index,
      path: entry.path,
      compressedBytes: entry.compressedBytes,
      sizeBytes: entry.sizeBytes,
      crc32Expected: entry.crc32Expected,
      crc32Actual: entry.crc32Actual,
      compressionMethod: entry.compressionMethod,
      sha256: entry.sha256,
      detectedType: entry.detectedType,
      observations: [...entry.observations],
      readStatus: entry.readStatus,
      sizeStatus: entry.sizeStatus,
      duplicateGroup: entry.duplicateGroup,
      reviewUnit: entry.reviewUnit,
    })),
    limitations: [...manifest.limitations],
  };
  return `${JSON.stringify(deterministicManifest, null, 2)}\n`;
}
