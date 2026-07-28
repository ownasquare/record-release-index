import { describe, expect, it } from "vitest";
import { buildManifest } from "../../src/core/manifest";
import type {
  ArchiveScan,
  ObservationCode,
  ScannedEntry,
} from "../../src/core/types";

function entry(
  index: number,
  path: string,
  sha256: string | null,
  sizeBytes: number,
  contentBytes: Uint8Array | null = sha256 === null
    ? null
    : new Uint8Array(sizeBytes).fill(7),
  observations: ObservationCode[] = [],
): ScannedEntry {
  return {
    index,
    path,
    compressedBytes: Math.max(1, sizeBytes),
    sizeBytes,
    crc32Expected: 123,
    crc32Actual: sha256 === null ? null : 123,
    compressionMethod: 8,
    sha256,
    detectedType: "text/plain",
    observations,
    readStatus: contentBytes === null ? "locked" : "readable",
    sizeStatus: contentBytes === null ? "declared" : "verified",
    contentBytes,
  };
}

function scan(entries: ScannedEntry[], directoryCount = 2): ArchiveScan {
  return {
    archiveSha256: "a".repeat(64),
    archiveBytes: 4_096,
    directoryCount,
    entries,
  };
}

describe("buildManifest", () => {
  it("groups only non-null equal hashes with equal byte lengths", () => {
    const sameHash = "b".repeat(64);
    const manifest = buildManifest(
      scan([
        entry(0, "records/a.txt", sameHash, 4),
        entry(1, "records/b.txt", sameHash, 4),
        entry(2, "records/c.txt", sameHash, 5),
        entry(3, "records/unreadable.bin", null, 4),
      ]),
      "records.zip",
      "2026-07-27T17:00:00.000Z",
    );

    expect(manifest.duplicateGroups).toEqual([
      {
        id: "DUP-001",
        sha256: sameHash,
        sizeBytes: 4,
        members: [
          { entryIndex: 0, path: "records/a.txt" },
          { entryIndex: 1, path: "records/b.txt" },
        ],
      },
    ]);
    expect(manifest.entries.map((item) => item.duplicateGroup)).toEqual([
      "DUP-001",
      "DUP-001",
      null,
      null,
    ]);
    expect(manifest.summary.uniqueReviewCount).toBe(3);
  });

  it("retains every entry and counts every unreadable entry as its own review unit", () => {
    const sameHash = "c".repeat(64);
    const sourceEntries = [
      entry(0, "a.txt", sameHash, 10, new Uint8Array(10).fill(4), [
        "extension_mismatch",
      ]),
      entry(1, "b.txt", sameHash, 10, new Uint8Array(10).fill(4)),
      entry(2, "locked.bin", null, 25, null, ["locked_entry"]),
      entry(3, "unknown.bin", null, 25, null, [
        "unsupported_compression",
        "extension_mismatch",
      ]),
    ];

    const manifest = buildManifest(
      scan(sourceEntries, 3),
      "release.zip",
      "2026-07-27T18:00:00.000Z",
    );

    expect(manifest.entries).toHaveLength(sourceEntries.length);
    expect(manifest.entries.map((item) => item.path)).toEqual(
      sourceEntries.map((item) => item.path),
    );
    expect(manifest.entries[2]?.reviewUnit).not.toBe(
      manifest.entries[3]?.reviewUnit,
    );
    expect(manifest.entries[0]?.reviewUnit).toBe(
      manifest.entries[1]?.reviewUnit,
    );
    expect(manifest.summary).toEqual({
      fileCount: 4,
      directoryCount: 3,
      readableCount: 2,
      reviewObservationCount: 4,
      duplicateGroupCount: 1,
      duplicateCopyCount: 1,
      uniqueReviewCount: 3,
    });
  });

  it("assigns duplicate IDs by stable path order rather than discovery order", () => {
    const zHash = "d".repeat(64);
    const aHash = "e".repeat(64);
    const manifest = buildManifest(
      scan([
        entry(0, "zeta/one.txt", zHash, 8),
        entry(1, "zeta/two.txt", zHash, 8),
        entry(2, "alpha/one.txt", aHash, 9),
        entry(3, "alpha/two.txt", aHash, 9),
      ]),
      "release.zip",
      "2026-07-27T18:00:00.000Z",
    );

    expect(manifest.duplicateGroups.map((group) => group.id)).toEqual([
      "DUP-001",
      "DUP-002",
    ]);
    expect(manifest.duplicateGroups[0]?.members).toEqual([
      { entryIndex: 2, path: "alpha/one.txt" },
      { entryIndex: 3, path: "alpha/two.txt" },
    ]);
    expect(manifest.entries.map((item) => item.duplicateGroup)).toEqual([
      "DUP-002",
      "DUP-002",
      "DUP-001",
      "DUP-001",
    ]);
  });

  it("does not call hash-and-size collisions exact duplicates without equal bytes", () => {
    const collisionHash = "9".repeat(64);
    const manifest = buildManifest(
      scan([
        entry(
          0,
          "collision/one.bin",
          collisionHash,
          3,
          new Uint8Array([1, 2, 3]),
        ),
        entry(
          1,
          "collision/two.bin",
          collisionHash,
          3,
          new Uint8Array([1, 2, 4]),
        ),
      ]),
      "collision.zip",
      "2026-07-27T18:30:00.000Z",
    );

    expect(manifest.duplicateGroups).toEqual([]);
    expect(manifest.summary.uniqueReviewCount).toBe(2);
    expect(manifest.entries.map((item) => item.duplicateGroup)).toEqual([
      null,
      null,
    ]);
  });

  it("preserves duplicate filename identity and omits raw content bytes", () => {
    const sameHash = "8".repeat(64);
    const bytes = new Uint8Array([5, 6, 7]);
    const manifest = buildManifest(
      scan([
        entry(7, "same-name.txt", sameHash, 3, bytes),
        entry(9, "same-name.txt", sameHash, 3, bytes.slice()),
      ]),
      "duplicate-name.zip",
      "2026-07-27T18:45:00.000Z",
    );

    expect(manifest.entries).toHaveLength(2);
    expect(manifest.duplicateGroups[0]?.members).toEqual([
      { entryIndex: 7, path: "same-name.txt" },
      { entryIndex: 9, path: "same-name.txt" },
    ]);
    expect(manifest.entries[0]).toMatchObject({
      readStatus: "readable",
      sizeStatus: "verified",
    });
    expect(manifest.entries[0]).not.toHaveProperty("contentBytes");
    expect(manifest.entries[1]).not.toHaveProperty("contentBytes");
  });

  it("builds the complete source contract and explicit decision limitations", () => {
    const manifest = buildManifest(
      scan([entry(0, "one.txt", "f".repeat(64), 3)], 0),
      "agency release.zip",
      "2026-07-27T19:00:00.000Z",
    );

    expect(manifest.schemaVersion).toBe("record-release-index/v1");
    expect(manifest.generatedAt).toBe("2026-07-27T19:00:00.000Z");
    expect(manifest.source).toEqual({
      name: "agency release.zip",
      bytes: 4_096,
      sha256: "a".repeat(64),
    });

    const limitations = manifest.limitations.join(" ").toLowerCase();
    for (const requiredBoundary of [
      "completeness",
      "responsiveness",
      "redaction",
      "authenticity",
      "records management",
      "legal",
    ]) {
      expect(limitations).toContain(requiredBoundary);
    }
  });
});
