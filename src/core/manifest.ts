import type { ArchiveScan, ScannedEntry } from "./types";

export interface DuplicateMember {
  entryIndex: number;
  path: string;
}

export interface DuplicateGroup {
  id: string;
  sha256: string;
  sizeBytes: number;
  members: DuplicateMember[];
}

export type ManifestEntry = Omit<ScannedEntry, "contentBytes"> & {
  duplicateGroup: string | null;
  reviewUnit: string;
};

export interface ReleaseManifest {
  schemaVersion: "record-release-index/v1";
  generatedAt: string;
  source: {
    name: string;
    bytes: number;
    sha256: string;
  };
  summary: {
    fileCount: number;
    directoryCount: number;
    readableCount: number;
    reviewObservationCount: number;
    duplicateGroupCount: number;
    duplicateCopyCount: number;
    uniqueReviewCount: number;
  };
  duplicateGroups: DuplicateGroup[];
  entries: ManifestEntry[];
  limitations: string[];
}

interface ExactContentGroup {
  sha256: string;
  sizeBytes: number;
  positions: number[];
}

const LIMITATIONS = [
  "This inventory does not determine the completeness of the release.",
  "This inventory makes no responsiveness determination for any file or request.",
  "This inventory does not determine whether any redaction is required, sufficient, or lawful.",
  "Matching bytes do not establish a record's authenticity, origin, or chain of custody.",
  "This inventory is not a records management or retention decision.",
  "This inventory is not legal advice and does not make a legal decision.",
  "Unreadable entries cannot be compared by content and remain separate review units.",
] as const;

function compareText(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left === right) return true;
  if (left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function comparableContent(
  entry: ScannedEntry,
): entry is ScannedEntry & { contentBytes: Uint8Array; sha256: string } {
  return (
    entry.readStatus === "readable" &&
    entry.contentBytes !== null &&
    entry.sha256 !== null
  );
}

function comparePositions(
  leftPosition: number,
  rightPosition: number,
  entries: ScannedEntry[],
): number {
  const left = entries[leftPosition];
  const right = entries[rightPosition];
  if (!left || !right) return leftPosition - rightPosition;
  return (
    compareText(left.path, right.path) ||
    left.index - right.index ||
    leftPosition - rightPosition
  );
}

function orderedPositions(
  positions: number[],
  entries: ScannedEntry[],
): number[] {
  return [...positions].sort((left, right) =>
    comparePositions(left, right, entries),
  );
}

function compareGroups(
  left: ExactContentGroup,
  right: ExactContentGroup,
  entries: ScannedEntry[],
): number {
  const leftFirst = left.positions[0];
  const rightFirst = right.positions[0];
  if (leftFirst === undefined || rightFirst === undefined) {
    return left.positions.length - right.positions.length;
  }
  return (
    comparePositions(leftFirst, rightFirst, entries) ||
    left.sizeBytes - right.sizeBytes ||
    compareText(left.sha256, right.sha256)
  );
}

function exactContentGroups(entries: ScannedEntry[]): ExactContentGroup[] {
  const candidates = new Map<string, ExactContentGroup[]>();
  const groups: ExactContentGroup[] = [];

  entries.forEach((entry, position) => {
    if (!comparableContent(entry)) return;

    const candidateKey = `${entry.sha256}:${entry.sizeBytes}`;
    let partitions = candidates.get(candidateKey);
    if (!partitions) {
      partitions = [];
      candidates.set(candidateKey, partitions);
    }

    const matchingGroup = partitions.find((group) => {
      const representativePosition = group.positions[0];
      if (representativePosition === undefined) return false;
      const representative = entries[representativePosition];
      return (
        representative !== undefined &&
        comparableContent(representative) &&
        equalBytes(entry.contentBytes, representative.contentBytes)
      );
    });

    if (matchingGroup) {
      matchingGroup.positions.push(position);
      return;
    }

    const group: ExactContentGroup = {
      sha256: entry.sha256,
      sizeBytes: entry.sizeBytes,
      positions: [position],
    };
    partitions.push(group);
    groups.push(group);
  });

  return groups
    .map((group) => ({
      ...group,
      positions: orderedPositions(group.positions, entries),
    }))
    .sort((left, right) => compareGroups(left, right, entries));
}

function publicEntry(
  entry: ScannedEntry,
  duplicateGroup: string | null,
  reviewUnit: string,
): ManifestEntry {
  const { contentBytes, ...observableFields } = entry;
  void contentBytes;
  return {
    ...observableFields,
    duplicateGroup,
    reviewUnit,
  };
}

function stableId(prefix: string, position: number): string {
  return `${prefix}-${String(position + 1).padStart(3, "0")}`;
}

export function buildManifest(
  scan: ArchiveScan,
  sourceName: string,
  generatedAt: string,
): ReleaseManifest {
  const contentGroups = exactContentGroups(scan.entries);
  const contentGroupByPosition = new Map<number, ExactContentGroup>();
  for (const group of contentGroups) {
    for (const position of group.positions) {
      contentGroupByPosition.set(position, group);
    }
  }

  const reviewGroups: ExactContentGroup[] = [...contentGroups];
  scan.entries.forEach((entry, position) => {
    if (contentGroupByPosition.has(position)) return;
    reviewGroups.push({
      sha256: entry.sha256 ?? "",
      sizeBytes: entry.sizeBytes,
      positions: [position],
    });
  });
  reviewGroups.sort((left, right) => compareGroups(left, right, scan.entries));

  const reviewUnitByPosition = new Map<number, string>();
  reviewGroups.forEach((group, groupPosition) => {
    const reviewUnit = stableId("REV", groupPosition);
    for (const position of group.positions) {
      reviewUnitByPosition.set(position, reviewUnit);
    }
  });

  const duplicateContentGroups = contentGroups.filter(
    (group) => group.positions.length > 1,
  );
  const duplicateGroupByPosition = new Map<number, string>();
  const duplicateGroups = duplicateContentGroups.map(
    (group, groupPosition): DuplicateGroup => {
      const id = stableId("DUP", groupPosition);
      const members = group.positions.map((position) => {
        const entry = scan.entries[position];
        if (!entry) {
          throw new Error(
            "The archive inventory changed during manifest creation.",
          );
        }
        duplicateGroupByPosition.set(position, id);
        return {
          entryIndex: entry.index,
          path: entry.path,
        };
      });
      return {
        id,
        sha256: group.sha256,
        sizeBytes: group.sizeBytes,
        members,
      };
    },
  );

  const entries = scan.entries.map((entry, position) => {
    const reviewUnit = reviewUnitByPosition.get(position);
    if (!reviewUnit) {
      throw new Error(
        "The archive inventory changed during manifest creation.",
      );
    }
    return publicEntry(
      entry,
      duplicateGroupByPosition.get(position) ?? null,
      reviewUnit,
    );
  });

  return {
    schemaVersion: "record-release-index/v1",
    generatedAt,
    source: {
      name: sourceName,
      bytes: scan.archiveBytes,
      sha256: scan.archiveSha256,
    },
    summary: {
      fileCount: scan.entries.length,
      directoryCount: scan.directoryCount,
      readableCount: scan.entries.filter(
        (entry) => entry.readStatus === "readable",
      ).length,
      reviewObservationCount: scan.entries.reduce(
        (count, entry) => count + entry.observations.length,
        0,
      ),
      duplicateGroupCount: duplicateGroups.length,
      duplicateCopyCount: duplicateGroups.reduce(
        (count, group) => count + group.members.length - 1,
        0,
      ),
      uniqueReviewCount: reviewGroups.length,
    },
    duplicateGroups,
    entries,
    limitations: [...LIMITATIONS],
  };
}
