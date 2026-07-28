import { describe, expect, it } from "vitest";
import { manifestToCsv, manifestToJson } from "../../src/core/exports";
import { buildManifest } from "../../src/core/manifest";
import type { ArchiveScan, ScannedEntry } from "../../src/core/types";

function scannedEntry(
  index: number,
  path: string,
  detectedType = "text/plain",
): ScannedEntry {
  return {
    index,
    path,
    compressedBytes: 7,
    sizeBytes: 9,
    crc32Expected: 42,
    crc32Actual: 42,
    compressionMethod: 8,
    sha256: `${index + 1}`.repeat(64),
    detectedType,
    observations: [],
    readStatus: "readable",
    sizeStatus: "verified",
    contentBytes: new Uint8Array(9).fill(index + 1),
  };
}

function manifestFor(entries: ScannedEntry[]) {
  const scan: ArchiveScan = {
    archiveSha256: "a".repeat(64),
    archiveBytes: 900,
    directoryCount: 1,
    entries,
  };
  return buildManifest(scan, "synthetic.zip", "2026-07-27T20:00:00.000Z");
}

describe("manifestToCsv", () => {
  it("quotes commas, quotes, and line breaks without losing entry text", () => {
    const manifest = manifestFor([
      scannedEntry(0, 'notes/a,"quoted".txt'),
      scannedEntry(1, "notes/two\nlines.txt"),
    ]);
    const csv = manifestToCsv(manifest);

    expect(csv).toContain('"notes/a,""quoted"".txt"');
    expect(csv).toContain('"notes/two\nlines.txt"');
    expect(csv.split("\n", 1)[0]).toBe(
      '"entry_index","path","size_bytes","size_status","compressed_bytes","read_status","crc32_expected","crc32_actual","compression_method","sha256","duplicate_group","review_unit","detected_type","observations"',
    );
  });

  it("neutralizes spreadsheet formulas even after leading whitespace", () => {
    const manifest = manifestFor([
      scannedEntry(0, '=HYPERLINK("https://example.invalid")', "@type"),
      scannedEntry(1, " \t\r\n+SUM(1,1)", "-type"),
    ]);
    const csv = manifestToCsv(manifest);

    expect(csv).toContain('"\'=HYPERLINK(""https://example.invalid"")"');
    expect(csv).toContain('"\' \t\r\n+SUM(1,1)"');
    expect(csv).toContain('"\'@type"');
    expect(csv).toContain('"\'-type"');
  });

  it("preserves hostile and duplicate filenames as inert quoted data", () => {
    const hostile = '<img src=x onerror="alert(1)">,=cmd.txt';
    const manifest = manifestFor([
      scannedEntry(7, hostile),
      {
        ...scannedEntry(9, hostile),
        sha256: "8".repeat(64),
        contentBytes: new Uint8Array(9).fill(8),
      },
    ]);
    const csv = manifestToCsv(manifest);
    const json = manifestToJson(manifest);

    expect(manifest.entries.map((item) => item.path)).toEqual([
      hostile,
      hostile,
    ]);
    expect(csv).toContain('"<img src=x onerror=""alert(1)"">,=cmd.txt"');
    expect(
      JSON.parse(json).entries.map((item: { path: string }) => item.path),
    ).toEqual([hostile, hostile]);
    expect(json).not.toContain("contentBytes");
  });

  it("renders the same bytes for the same manifest", () => {
    const manifest = manifestFor([
      scannedEntry(0, "records/évidence.txt"),
      scannedEntry(1, "records/plain.txt"),
    ]);

    expect(manifestToCsv(manifest)).toBe(manifestToCsv(manifest));
  });
});

describe("manifestToJson", () => {
  it("renders deterministic pretty JSON with the complete manifest", () => {
    const manifest = manifestFor([
      scannedEntry(0, "records/one.txt"),
      scannedEntry(1, "records/two.txt"),
    ]);
    const first = manifestToJson(manifest);
    const second = manifestToJson(manifest);

    expect(first).toBe(second);
    expect(first.endsWith("\n")).toBe(true);
    expect(JSON.parse(first)).toEqual(manifest);
    expect(first.indexOf('"schemaVersion"')).toBeLessThan(
      first.indexOf('"generatedAt"'),
    );
    expect(first.indexOf('"source"')).toBeLessThan(first.indexOf('"summary"'));
  });
});
