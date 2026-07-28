import { deflateSync, strToU8 } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { scanZipBytes } from "../../src/core/archive";

interface FixtureEntry {
  name: string;
  nameBytes?: Uint8Array;
  data?: Uint8Array;
  flags?: number;
  method?: number;
  directory?: boolean;
  expectedCrc?: number;
  declaredCompressedBytes?: number;
  declaredSizeBytes?: number;
}

interface PreparedEntry {
  nameBytes: Uint8Array;
  data: Uint8Array;
  compressed: Uint8Array;
  flags: number;
  method: number;
  expectedCrc: number;
  declaredCompressedBytes: number;
  declaredSizeBytes: number;
  directory: boolean;
  localOffset: number;
}

function fixtureCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeRecord(size: number, write: (view: DataView) => void): Uint8Array {
  const bytes = new Uint8Array(size);
  write(new DataView(bytes.buffer));
  return bytes;
}

function joinBytes(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function findSignature(bytes: Uint8Array, signature: number): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 0; offset <= bytes.length - 4; offset += 1) {
    if (view.getUint32(offset, true) === signature) {
      return offset;
    }
  }
  throw new Error("Fixture signature is missing.");
}

function fixtureZip(
  entries: FixtureEntry[],
  options: { zip64Sentinel?: boolean } = {},
): Uint8Array {
  const localParts: Uint8Array[] = [];
  const prepared: PreparedEntry[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const data = entry.data ?? new Uint8Array();
    const method = entry.method ?? 0;
    const compressed = method === 8 ? deflateSync(data) : data;
    const nameBytes = entry.nameBytes ?? strToU8(entry.name);
    const expectedCrc = entry.expectedCrc ?? fixtureCrc32(data);
    const declaredCompressedBytes =
      entry.declaredCompressedBytes ?? compressed.length;
    const declaredSizeBytes = entry.declaredSizeBytes ?? data.length;
    const flags = entry.flags ?? 0x0800;
    const localHeader = makeRecord(30, (view) => {
      view.setUint32(0, 0x04034b50, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, flags, true);
      view.setUint16(8, method, true);
      view.setUint32(14, expectedCrc, true);
      view.setUint32(18, declaredCompressedBytes, true);
      view.setUint32(22, declaredSizeBytes, true);
      view.setUint16(26, nameBytes.length, true);
      view.setUint16(28, 0, true);
    });

    localParts.push(localHeader, nameBytes, compressed);
    prepared.push({
      nameBytes,
      data,
      compressed,
      flags,
      method,
      expectedCrc,
      declaredCompressedBytes,
      declaredSizeBytes,
      directory: entry.directory ?? entry.name.endsWith("/"),
      localOffset,
    });
    localOffset += localHeader.length + nameBytes.length + compressed.length;
  }

  const centralParts: Uint8Array[] = [];
  for (const entry of prepared) {
    const centralHeader = makeRecord(46, (view) => {
      view.setUint32(0, 0x02014b50, true);
      view.setUint16(4, 0x0314, true);
      view.setUint16(6, 20, true);
      view.setUint16(8, entry.flags, true);
      view.setUint16(10, entry.method, true);
      view.setUint32(16, entry.expectedCrc, true);
      view.setUint32(20, entry.declaredCompressedBytes, true);
      view.setUint32(24, entry.declaredSizeBytes, true);
      view.setUint16(28, entry.nameBytes.length, true);
      view.setUint16(30, 0, true);
      view.setUint16(32, 0, true);
      view.setUint16(34, 0, true);
      view.setUint32(38, entry.directory ? 0x10 : 0, true);
      view.setUint32(42, entry.localOffset, true);
    });
    centralParts.push(centralHeader, entry.nameBytes);
  }

  const central = joinBytes(centralParts);
  const entryCount = entries.length;
  const eocd = makeRecord(22, (view) => {
    view.setUint32(0, 0x06054b50, true);
    view.setUint16(8, options.zip64Sentinel ? 0xffff : entryCount, true);
    view.setUint16(10, options.zip64Sentinel ? 0xffff : entryCount, true);
    view.setUint32(12, central.length, true);
    view.setUint32(16, localOffset, true);
    view.setUint16(20, 0, true);
  });
  return joinBytes([...localParts, central, eocd]);
}

describe("scanZipBytes", () => {
  it("retains duplicate filenames and hashes stored and deflated content", async () => {
    const bytes = fixtureZip([
      { name: "letters/one.txt", data: strToU8("same"), method: 8 },
      { name: "copies/two.txt", data: strToU8("same") },
      { name: "copies/two.txt", data: strToU8("different") },
      { name: "empty.txt" },
    ]);

    const scan = await scanZipBytes(bytes);

    expect(scan.entries.map((entry) => entry.path)).toEqual([
      "copies/two.txt",
      "copies/two.txt",
      "empty.txt",
      "letters/one.txt",
    ]);
    expect(scan.entries[0]?.index).toBe(1);
    expect(scan.entries[1]?.index).toBe(2);
    expect(scan.entries[0]?.sha256).toBe(scan.entries[3]?.sha256);
    expect(scan.entries[1]?.sha256).not.toBe(scan.entries[0]?.sha256);
    expect(scan.entries[2]?.observations).toContain("empty_file");
    expect(scan.entries[0]).toMatchObject({
      readStatus: "readable",
      sizeStatus: "verified",
    });
    expect(scan.entries[0]?.contentBytes).toEqual(strToU8("same"));
    expect(scan.archiveSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects malformed and Zip64 input before returning a partial inventory", async () => {
    await expect(scanZipBytes(strToU8("not a zip"))).rejects.toThrow(
      "This file is not a readable ZIP.",
    );
    await expect(
      scanZipBytes(
        fixtureZip([{ name: "one.txt", data: strToU8("one") }], {
          zip64Sentinel: true,
        }),
      ),
    ).rejects.toThrow(/size format/i);
  });

  it("excludes directories, counts them, and reports deterministic progress", async () => {
    const progress = vi.fn();
    const scan = await scanZipBytes(
      fixtureZip([
        { name: "folder/", directory: true },
        { name: "folder/b.txt", data: strToU8("b") },
        { name: "a.txt", data: strToU8("a") },
      ]),
      progress,
    );

    expect(scan.directoryCount).toBe(1);
    expect(scan.entries.map((entry) => entry.path)).toEqual([
      "a.txt",
      "folder/b.txt",
    ]);
    expect(progress.mock.calls).toEqual([
      [1, 2, "folder/b.txt"],
      [2, 2, "a.txt"],
    ]);
  });

  it("inventories locked and unsupported entries without claiming hashes", async () => {
    const scan = await scanZipBytes(
      fixtureZip([
        { name: "locked.txt", data: strToU8("secret"), flags: 0x0801 },
        { name: "odd.bin", data: strToU8("odd"), method: 99 },
      ]),
    );

    expect(scan.entries[0]).toMatchObject({
      path: "locked.txt",
      sha256: null,
      crc32Actual: null,
      contentBytes: null,
      readStatus: "locked",
      sizeStatus: "declared",
      observations: ["locked_entry"],
    });
    expect(scan.entries[1]).toMatchObject({
      path: "odd.bin",
      sha256: null,
      crc32Actual: null,
      contentBytes: null,
      readStatus: "unsupported",
      sizeStatus: "declared",
      observations: ["unsupported_compression"],
    });
  });

  it("records CRC, path, and filename-decoding observations without inferring unreadable emptiness", async () => {
    const badName = new Uint8Array([
      0x2e, 0x2e, 0x2f, 0x62, 0x61, 0x64, 0xff, 0x2e, 0x74, 0x78, 0x74,
    ]);
    const scan = await scanZipBytes(
      fixtureZip([
        {
          name: "../bad.txt",
          nameBytes: badName,
          data: strToU8("body"),
          expectedCrc: 123,
        },
        { name: "locked-empty.txt", flags: 0x0801 },
      ]),
    );

    expect(scan.entries[0]?.observations).toEqual([
      "crc_mismatch",
      "path_needs_review",
      "filename_decode_replacement",
    ]);
    expect(scan.entries[1]?.observations).toEqual(["locked_entry"]);
  });

  it("decodes legacy filenames as CP437", async () => {
    const scan = await scanZipBytes(
      fixtureZip([
        {
          name: "cafe.txt",
          nameBytes: new Uint8Array([
            0x63, 0x61, 0x66, 0x82, 0x2e, 0x74, 0x78, 0x74,
          ]),
          data: strToU8("body"),
          flags: 0,
        },
      ]),
    );

    expect(scan.entries[0]?.path).toBe("café.txt");
    expect(scan.entries[0]?.observations).not.toContain(
      "filename_decode_replacement",
    );
  });

  it("flags bidi and control characters in untrusted paths", async () => {
    const scan = await scanZipBytes(
      fixtureZip([
        { name: "approved\u202efdp.exe", data: strToU8("body") },
        { name: "line\u0001break.txt", data: strToU8("body") },
      ]),
    );

    expect(scan.entries[0]?.observations).toContain("path_needs_review");
    expect(scan.entries[1]?.observations).toContain("path_needs_review");
  });

  it("inventories a directory-marked entry that declares file content", async () => {
    const scan = await scanZipBytes(
      fixtureZip([{ name: "payload/", data: strToU8("hidden bytes") }]),
    );

    expect(scan.directoryCount).toBe(0);
    expect(scan.entries).toHaveLength(1);
    expect(scan.entries[0]?.path).toBe("payload/");
    expect(scan.entries[0]?.sizeBytes).toBe(12);
    expect(scan.entries[0]?.observations).toContain("path_needs_review");
  });

  it("rejects a directory marker that hides deflated content behind a zero size", async () => {
    await expect(
      scanZipBytes(
        fixtureZip([
          {
            name: "hidden/",
            data: strToU8("hidden bytes"),
            method: 8,
            declaredSizeBytes: 0,
          },
        ]),
      ),
    ).rejects.toThrow(/not a readable ZIP/i);
  });

  it("enforces compressed, entry, expanded, per-entry, and ratio limits", async () => {
    await expect(
      scanZipBytes(new Uint8Array(25 * 1024 * 1024 + 1)),
    ).rejects.toThrow(/25 MiB/i);

    await expect(
      scanZipBytes(
        fixtureZip(
          Array.from({ length: 2001 }, (_, index) => ({
            name: `entry-${index}.txt`,
          })),
        ),
      ),
    ).rejects.toThrow(/2,000/i);

    await expect(
      scanZipBytes(
        fixtureZip([
          {
            name: "huge.bin",
            data: new Uint8Array([1]),
            declaredSizeBytes: 24 * 1024 * 1024 + 1,
            declaredCompressedBytes: 1024 * 1024,
          },
        ]),
      ),
    ).rejects.toThrow(/24 MiB/i);

    await expect(
      scanZipBytes(
        fixtureZip(
          Array.from({ length: 3 }, (_, index) => ({
            name: `large-${index}.bin`,
            data: new Uint8Array([1]),
            declaredSizeBytes: 20 * 1024 * 1024,
            declaredCompressedBytes: 512 * 1024,
          })),
        ),
      ),
    ).rejects.toThrow(/48 MiB/i);

    await expect(
      scanZipBytes(
        fixtureZip([
          {
            name: "ratio.bin",
            data: new Uint8Array([1]),
            declaredSizeBytes: 201,
          },
        ]),
      ),
    ).rejects.toThrow(/expands too much/i);
  });

  it("rejects multi-disk archives and inconsistent central-directory ranges", async () => {
    const multiDisk = fixtureZip([{ name: "one.txt", data: strToU8("one") }]);
    const multiDiskEocd = multiDisk.length - 22;
    new DataView(
      multiDisk.buffer,
      multiDisk.byteOffset,
      multiDisk.byteLength,
    ).setUint16(multiDiskEocd + 4, 1, true);
    await expect(scanZipBytes(multiDisk)).rejects.toThrow(/multiple files/i);

    const badCentralRange = fixtureZip([
      { name: "one.txt", data: strToU8("one") },
    ]);
    const badRangeView = new DataView(
      badCentralRange.buffer,
      badCentralRange.byteOffset,
      badCentralRange.byteLength,
    );
    const badRangeEocd = badCentralRange.length - 22;
    badRangeView.setUint32(
      badRangeEocd + 12,
      badRangeView.getUint32(badRangeEocd + 12, true) + 1,
      true,
    );
    await expect(scanZipBytes(badCentralRange)).rejects.toThrow(
      "This file is not a readable ZIP.",
    );
  });

  it("rejects out-of-range local offsets and local-central header mismatches", async () => {
    const badOffset = fixtureZip([{ name: "one.txt", data: strToU8("one") }]);
    const badOffsetView = new DataView(
      badOffset.buffer,
      badOffset.byteOffset,
      badOffset.byteLength,
    );
    const centralOffset = findSignature(badOffset, 0x02014b50);
    badOffsetView.setUint32(centralOffset + 42, badOffset.length + 10, true);
    await expect(scanZipBytes(badOffset)).rejects.toThrow(
      "This file is not a readable ZIP.",
    );

    for (const mutate of [
      (bytes: Uint8Array) =>
        new DataView(
          bytes.buffer,
          bytes.byteOffset,
          bytes.byteLength,
        ).setUint16(8, 8, true),
      (bytes: Uint8Array) =>
        new DataView(
          bytes.buffer,
          bytes.byteOffset,
          bytes.byteLength,
        ).setUint16(6, 0, true),
      (bytes: Uint8Array) => {
        bytes[30] = 0x78;
      },
    ]) {
      const mismatch = fixtureZip([{ name: "one.txt", data: strToU8("one") }]);
      mutate(mismatch);
      await expect(scanZipBytes(mismatch)).rejects.toThrow(
        "This file is not a readable ZIP.",
      );
    }
  });

  it("rejects inflated lengths that disagree with safe declared bounds", async () => {
    const bytes = fixtureZip([
      {
        name: "short.txt",
        data: strToU8("short"),
        method: 8,
        declaredSizeBytes: 6,
      },
    ]);

    await expect(scanZipBytes(bytes)).rejects.toThrow(
      "This file is not a readable ZIP.",
    );
  });
});
