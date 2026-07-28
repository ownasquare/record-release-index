# Record Release Index Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a credential-free local browser app that turns one public-records production ZIP into an exact file inventory, byte-identical duplicate groups, a unique-review count, and downloadable CSV/JSON manifests.

**Architecture:** A small Vite/TypeScript browser app reads the selected ZIP entirely in memory. A bounded central-directory parser rejects unsafe archive shapes before decompression, `fflate` inflates supported entries, Web Crypto produces SHA-256 values, and pure manifest/export modules classify only observable file facts. The UI auto-starts this read-only work after file selection, renders progress and results in place, and exposes only optional artifact-download actions.

**Tech Stack:** Node.js 22, TypeScript 7, Vite 8, fflate 0.8, Vitest 4, Playwright 1.62, axe-core Playwright, Biome 2, browser Web Crypto, semantic HTML, and CSS.

---

## File structure

- `package.json`, `package-lock.json`: locked dependencies and release commands.
- `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `biome.json`: build, test, browser, lint, and format contracts.
- `index.html`: the only application route and semantic mount point.
- `src/core/types.ts`: shared archive, observation, duplicate, and manifest types.
- `src/core/hash.ts`: SHA-256 and ZIP CRC-32 helpers.
- `src/core/archive.ts`: bounded central-directory parsing and supported-entry inflation.
- `src/core/manifest.ts`: stable duplicate grouping, review counts, content-signature observations, and summary creation.
- `src/core/exports.ts`: stable CSV and explicitly ordered JSON rendering; JSON includes the
  manifest generation time.
- `src/app.ts`: file/drop controller, progress, results, recovery, and downloads.
- `src/main.ts`: app bootstrap only.
- `src/styles.css`: mobile-first responsive light/dark presentation.
- `tests/unit/archive.test.ts`, `manifest.test.ts`, `exports.test.ts`: deterministic core and failure coverage.
- `tests/e2e/record-release-index.spec.ts`: real workflow, accessibility, interaction-budget, responsive, light/dark, recovery, and screenshot proof.
- `scripts/audit.mjs`: bounded secret and dependency-license audit.
- `docs/product/*.md`, `docs/record-release-index/completion.md`, `docs/handoffs/*.mdc`: product boundaries, architecture, monetization hypothesis, completion evidence, and continuation truth.
- `proof/browser/`, `proof/release/validation-receipt.json`: inspected browser evidence and release gate.

## Durable state discipline

Before each implementation, validation, documentation, release-readiness, publication, registry,
and closeout stage, run:

`/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py status --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json`

Start a production stage only when the receipt says `status=active` and
`closeout_only=false`. When `closeout_only=true`, stop production but continue the allowed
evidence-preservation and handoff closeout. Before each checkpoint, replace the complete JSON array in
`/Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
and remove only work proven by the immediately preceding tests. The qualification stage first
uses:

- Research and plan:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage research_complete --completed-step qualification-and-plan-validated --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`

Then use the matching exact command after each major production increment:

- Tasks 1–3 core implementation:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage implementation --completed-step core-implementation-validated --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
- Task 4 browser implementation:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage implementation --completed-step browser-implementation-validated --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
- Validation:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage validation --completed-step validation-passed --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
- Documentation:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage documentation --completed-step documentation-complete --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
- Release readiness:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage release_ready --completed-step release-ready --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
- Publication:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage github_published --completed-step github-published --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
- Registry:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage registry_closed --completed-step registry-closed --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
- Closeout:
  `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage closeout --completed-step closeout-complete --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`

### Task 1: Create the runnable repository

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `biome.json`
- Create: `.gitignore`
- Create: `index.html`

- [ ] **Step 1: Create exact package scripts and pinned dependencies**

```json
{
  "name": "record-release-index",
  "version": "1.0.0",
  "description": "Create a local exact inventory and duplicate-aware manifest from one public-records ZIP.",
  "type": "module",
  "private": true,
  "license": "MIT",
  "engines": { "node": ">=22.12 <23" },
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "build": "tsc --noEmit && vite build",
    "test": "vitest run",
    "test:unit": "vitest run tests/unit",
    "test:e2e": "playwright test",
    "format": "biome format --write .",
    "format:check": "biome format .",
    "lint": "biome lint .",
    "typecheck": "tsc --noEmit",
    "audit": "node scripts/audit.mjs && npm audit --audit-level=high",
    "check": "npm run format:check && npm run lint && npm run typecheck && npm test && npm run build"
  },
  "dependencies": { "fflate": "0.8.3" },
  "devDependencies": {
    "@axe-core/playwright": "4.12.1",
    "@biomejs/biome": "2.5.5",
    "@playwright/test": "1.62.0",
    "@types/node": "26.1.2",
    "typescript": "7.0.2",
    "vite": "8.1.5",
    "vitest": "4.1.10"
  }
}
```

- [ ] **Step 2: Exclude only generated and transient paths**

```gitignore
node_modules/
dist/
playwright-report/
test-results/
.DS_Store
*.log
```

- [ ] **Step 3: Create strict TypeScript and Vite contracts**

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noFallthroughCasesInSwitch": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  },
  "include": ["src", "tests", "*.ts"]
}
```

```ts
// vite.config.ts
import { defineConfig } from "vite";

export default defineConfig({
  server: { host: "127.0.0.1", port: 4199, strictPort: true },
  preview: { host: "127.0.0.1", port: 4199, strictPort: true },
});
```

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "node", coverage: { reporter: ["text", "json-summary"] } },
});
```

```ts
// playwright.config.ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:4199", trace: "retain-on-failure" },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:4199",
    reuseExistingServer: false,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
```

- [ ] **Step 4: Initialize `main`, install, and smoke the package graph**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/git init -b main`

Expected: exit 0 and branch `main`.

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm install`

Expected: exit 0 and a new `package-lock.json`.

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm ls --depth=0`

Expected: exit 0 with exactly the pinned direct dependencies.

### Task 2: Specify and implement bounded ZIP parsing

**Files:**
- Create: `src/core/types.ts`
- Create: `src/core/hash.ts`
- Create: `src/core/archive.ts`
- Test: `tests/unit/archive.test.ts`

- [ ] **Step 1: Write failing archive tests**

```ts
import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { scanZipBytes } from "../../src/core/archive";

describe("scanZipBytes", () => {
  it("preserves nested files and hashes byte-identical entries", async () => {
    const bytes = zipSync({
      "letters/one.txt": strToU8("same"),
      "copies/two.txt": strToU8("same"),
      "empty.txt": new Uint8Array(),
    });
    const scan = await scanZipBytes(bytes);
    expect(scan.entries.map((entry) => entry.path)).toEqual([
      "copies/two.txt",
      "empty.txt",
      "letters/one.txt",
    ]);
    expect(scan.entries[0]?.sha256).toBe(scan.entries[2]?.sha256);
    expect(scan.entries[1]?.sizeBytes).toBe(0);
  });

  it("rejects malformed input before returning a partial inventory", async () => {
    await expect(scanZipBytes(strToU8("not a zip"))).rejects.toThrow(
      "This file is not a readable ZIP.",
    );
  });
});
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:unit -- tests/unit/archive.test.ts`

Expected: FAIL because `src/core/archive.ts` does not exist.

- [ ] **Step 3: Define the exact shared types**

```ts
export type ObservationCode =
  | "empty_file"
  | "crc_mismatch"
  | "locked_entry"
  | "unsupported_compression"
  | "extension_mismatch"
  | "path_needs_review"
  | "filename_decode_replacement";

export interface ScannedEntry {
  index: number;
  path: string;
  compressedBytes: number;
  sizeBytes: number;
  readStatus: "readable" | "locked" | "unsupported";
  sizeStatus: "verified" | "declared";
  crc32Expected: number;
  crc32Actual: number | null;
  compressionMethod: number;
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
```

- [ ] **Step 4: Implement hashes and archive bounds**

```ts
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
```

`processFile` must reject `file.size > 25 MiB` before `file.arrayBuffer()`. As an independent
defense, `scanZipBytes` must:

1. reject a received byte buffer over 25 MiB before parsing it;
2. locate and validate the end-of-central-directory record;
3. reject Zip64, multi-disk archives, inconsistent local/central headers, and any offset or byte
   range outside the source buffer with one of the approved friendly errors;
4. reject more than 2,000 entries, more than 48 MiB expanded bytes, any one entry over 24 MiB,
   or a declared compression ratio above 200:1, and enforce the same byte ceilings against actual
   inflated lengths before accumulating output;
5. retain duplicate filenames as separate indexed entries;
6. read methods 0 and 8 from local headers, mark encryption and other methods without claiming a
   hash, mark their sizes as declared, handle zero-compressed-byte entries without division, and
   never write entry bytes to disk;
7. compare CRC-32, hash readable bytes, retain at most the 48 MiB aggregate ceiling for exact
   in-memory comparison, release those transient bytes when the manifest is created, report
   progress, and stable-sort by path then original index;
8. count directory records separately and exclude them from file rows without describing a
   directory marker as an empty file; a directory-marked entry with declared content remains a
   reviewable file row with `path_needs_review`.

For method 8, pass a `declaredSize + 1` output buffer to `inflateSync` and reject any result whose
actual length differs from the declared length. This bounds allocation before untrusted
decompression can exceed the per-entry or aggregate limit.

Observation rules are executable and narrow:

- decode bit-11 filenames as UTF-8 and legacy filenames as CP437; emit
  `filename_decode_replacement` only when decoding actually yields U+FFFD;
- emit `path_needs_review` for empty, C0/C1 control, bidirectional-control, backslash, absolute,
  drive-letter, parent-path, or content-bearing directory-marker paths;
- emit `extension_mismatch` only for the known PDF, PNG, JPEG, GIF, and ZIP signature map; treat
  ZIP magic as compatible with DOCX, XLSX, and PPTX extensions without claiming the container has
  valid Office internals;
- emit `empty_file` only for readable content whose actual inflated length is verified as zero;
- never infer an empty file or content type from locked or unsupported entry metadata.

- [ ] **Step 5: Run focused tests**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:unit -- tests/unit/archive.test.ts`

Expected: PASS for valid, malformed, bounded, locked, unsupported-method, duplicate-name, and CRC
fixtures, plus multi-disk, Zip64, local/central mismatch, invalid offset, declared-size mismatch,
actual-size overflow, zero-compressed-byte, and aggregate-inflation cases.

### Task 3: Specify and implement manifests

**Files:**
- Create: `src/core/manifest.ts`
- Create: `src/core/exports.ts`
- Test: `tests/unit/manifest.test.ts`
- Test: `tests/unit/exports.test.ts`

- [ ] **Step 1: Write failing grouping tests**

```ts
import { describe, expect, it } from "vitest";
import { buildManifest } from "../../src/core/manifest";

it("groups only equal hashes with equal byte lengths", () => {
  const manifest = buildManifest(
    {
      archiveSha256: "a".repeat(64),
      archiveBytes: 20,
      directoryCount: 0,
      entries: [
        {
          index: 0,
          path: "a.txt",
          compressedBytes: 4,
          sizeBytes: 4,
          readStatus: "readable",
          sizeStatus: "verified",
          crc32Expected: 1,
          crc32Actual: 1,
          compressionMethod: 0,
          sha256: "b".repeat(64),
          contentBytes: new Uint8Array([1, 2, 3, 4]),
          detectedType: "text",
          observations: [],
        },
        {
          index: 1,
          path: "b.txt",
          compressedBytes: 4,
          sizeBytes: 4,
          readStatus: "readable",
          sizeStatus: "verified",
          crc32Expected: 1,
          crc32Actual: 1,
          compressionMethod: 0,
          sha256: "b".repeat(64),
          contentBytes: new Uint8Array([1, 2, 3, 4]),
          detectedType: "text",
          observations: [],
        },
      ],
    },
    "records.zip",
    "2026-07-27T17:00:00.000Z",
  );
  expect(manifest.summary.fileCount).toBe(2);
  expect(manifest.summary.uniqueReviewCount).toBe(1);
  expect(manifest.duplicateGroups[0]?.id).toBe("DUP-001");
});
```

Add a second test that assigns the same synthetic SHA-256 and length to two different
`contentBytes` arrays and asserts `duplicateGroupCount === 0`. This proves the byte comparison,
not the candidate hash key, controls the exact-duplicate claim.

- [ ] **Step 2: Run the test and verify failure**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:unit -- tests/unit/manifest.test.ts`

Expected: FAIL because `buildManifest` is missing.

- [ ] **Step 3: Implement the manifest contract**

```ts
export interface ReleaseManifest {
  schemaVersion: "record-release-index/v1";
  generatedAt: string;
  source: { name: string; bytes: number; sha256: string };
  summary: {
    fileCount: number;
    directoryCount: number;
    readableCount: number;
    reviewObservationCount: number;
    duplicateGroupCount: number;
    duplicateCopyCount: number;
    uniqueReviewCount: number;
  };
  duplicateGroups: Array<{
    id: string;
    sha256: string;
    sizeBytes: number;
    members: Array<{ entryIndex: number; path: string }>;
  }>;
  entries: Array<
    Omit<ScannedEntry, "contentBytes"> & { duplicateGroup: string | null; reviewUnit: string }
  >;
  limitations: string[];
}
```

`buildManifest` must stable-sort hash-and-length groups, assign `DUP-001` labels, retain every row,
then byte-compare every candidate before assigning exact-duplicate membership. It must identify
members by both entry index and path, count one review unit per byte-distinct readable file plus
one per unreadable entry, omit transient `contentBytes` from exports, and include explicit
limitations that the output is not a completeness, responsiveness, redaction, authenticity,
records-management, or legal decision.

- [ ] **Step 4: Implement spreadsheet-safe exports**

```ts
function safeSpreadsheetValue(value: string): string {
  return /^[\s\uFEFF]*[=+\-@]/u.test(value) ? `'${value}` : value;
}

function csvCell(value: string | number): string {
  const safe = safeSpreadsheetValue(String(value));
  return `"${safe.replaceAll('"', '""')}"`;
}

export function manifestToCsv(manifest: ReleaseManifest): string {
  const header = [
    "entry_index",
    "path",
    "size_bytes",
    "size_status",
    "compressed_bytes",
    "read_status",
    "sha256",
    "duplicate_group",
    "review_unit",
    "detected_type",
    "observations",
  ];
  const rows = manifest.entries.map((entry) => [
    entry.index,
    entry.path,
    entry.sizeBytes,
    entry.sizeStatus,
    entry.compressedBytes,
    entry.readStatus,
    entry.sha256 ?? "",
    entry.duplicateGroup ?? "",
    entry.reviewUnit,
    entry.detectedType,
    entry.observations.join(";"),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

export function manifestToJson(manifest: ReleaseManifest): string {
  return `${JSON.stringify(
    {
      schemaVersion: manifest.schemaVersion,
      generatedAt: manifest.generatedAt,
      source: manifest.source,
      summary: manifest.summary,
      duplicateGroups: manifest.duplicateGroups,
      entries: manifest.entries,
      limitations: manifest.limitations,
    },
    null,
    2,
  )}\n`;
}
```

- [ ] **Step 5: Run manifest and export tests**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:unit -- tests/unit/manifest.test.ts tests/unit/exports.test.ts`

Expected: PASS including deterministic order, exact grouping, unreadable rows, formula-safe CSV,
leading-whitespace formula values, quoted commas, hostile filenames, duplicate filenames,
content-signature observations, and stable JSON.

### Task 4: Build the minimum-interaction UI

**Files:**
- Create: `src/app.ts`
- Create: `src/main.ts`
- Create: `src/styles.css`
- Modify: `index.html`
- Test: `tests/e2e/record-release-index.spec.ts`

- [ ] **Step 1: Write the primary Playwright test**

```ts
import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

test("selecting one ZIP auto-runs and renders results", async ({ page }) => {
  await page.goto("/");
  const bytes = zipSync({
    "records/one.txt": strToU8("same"),
    "records/two.txt": strToU8("same"),
    "records/empty.txt": new Uint8Array(),
  });
  await page.getByLabel("Choose a records ZIP").setInputFiles({
    name: "public-records.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(bytes),
  });
  await expect(page.getByRole("heading", { name: "Inventory ready" })).toBeVisible();
  await expect(page.getByText("3 files")).toBeVisible();
  await expect(page.getByText("1 exact duplicate group")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "View results" })).toHaveCount(0);
});
```

- [ ] **Step 2: Run the E2E test and verify failure**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:e2e -- --grep auto-runs`

Expected: FAIL because the browser workflow is missing.

- [ ] **Step 3: Implement automatic read-only initiation**

```ts
export function initApp(root: HTMLElement): void {
  const input = root.querySelector<HTMLInputElement>("#zip-input");
  if (!input) throw new Error("App input is missing.");
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) void processFile(file);
  });
}

async function processFile(file: File): Promise<void> {
  if (!file.name.toLowerCase().endsWith(".zip")) {
    renderError("Choose a ZIP file and try again.");
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    renderError("Choose a ZIP that is 25 MiB or smaller and try again.");
    return;
  }
  renderProgress(file.name);
  try {
    const scan = await scanZipBytes(new Uint8Array(await file.arrayBuffer()), renderProgressValue);
    const manifest = buildManifest(scan, file.name, new Date().toISOString());
    renderResult(manifest);
  } catch (error) {
    renderError(friendlyArchiveError(error));
  }
}

function friendlyArchiveError(error: unknown): string {
  const approved = new Set([
    "This file is not a readable ZIP. Choose another ZIP and try again.",
    "This ZIP uses a format that is not supported. Choose another ZIP and try again.",
    "This ZIP is too large to check safely. Choose a smaller ZIP and try again.",
  ]);
  const message = error instanceof Error ? error.message : "";
  return approved.has(message) ? message : "This ZIP could not be checked. Choose another ZIP and try again.";
}
```

The result renderer must use live status text, summary cards, duplicate groups, observations, a
responsive table, and optional `Download CSV` / `Download JSON` buttons. The empty-state label is
the file-drop target and the clear replacement action in every state. No separate run, view,
continue, navigation, mode, login, credential, or settings action is allowed.
All user-controlled archive names and paths must be inserted with DOM `textContent`, never raw
HTML.

- [ ] **Step 4: Implement the responsive style contract**

```css
:root {
  color-scheme: light dark;
  --background: #f4f7f6;
  --surface: #ffffff;
  --ink: #102421;
  --muted: #526763;
  --accent: #087f6d;
  --accent-strong: #066655;
  --line: #cad8d4;
  --warning: #a75512;
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #091310;
    --surface: #10211d;
    --ink: #edf8f5;
    --muted: #a9c1bb;
    --accent: #5fd6bb;
    --accent-strong: #93ead7;
    --line: #2b4640;
    --warning: #ffbd73;
  }
}

body {
  margin: 0;
  min-width: 320px;
  background: var(--background);
  color: var(--ink);
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.drop-zone:focus-within {
  outline: 3px solid color-mix(in srgb, var(--accent) 55%, transparent);
  outline-offset: 4px;
}
```

- [ ] **Step 5: Run E2E and accessibility assertions**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:e2e`

Expected: PASS for selection, drop, auto-run, progress, result, CSV/JSON downloads, replacement,
malformed ZIP, archive limits, hostile filenames, keyboard access, forbidden controls, and axe
checks.

### Task 5: Prove responsive light/dark behavior

**Files:**
- Modify: `tests/e2e/record-release-index.spec.ts`
- Create: `proof/browser/*.png`

- [ ] **Step 1: Capture the proof matrix**

```ts
for (const proof of [
  { name: "phone-light", width: 390, height: 844, scheme: "light" as const },
  { name: "phone-dark", width: 390, height: 844, scheme: "dark" as const },
  { name: "tablet-light", width: 1024, height: 768, scheme: "light" as const },
  { name: "tablet-dark", width: 1024, height: 768, scheme: "dark" as const },
  { name: "desktop-light", width: 1440, height: 1000, scheme: "light" as const },
  { name: "desktop-dark", width: 1440, height: 1000, scheme: "dark" as const },
]) {
  await page.setViewportSize({ width: proof.width, height: proof.height });
  await page.emulateMedia({ colorScheme: proof.scheme });
  await page.screenshot({
    path: `proof/browser/${proof.name}-result.png`,
    fullPage: true,
  });
}
```

- [ ] **Step 2: Run the browser suite**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:e2e`

Expected: PASS with six result screenshots and one malformed-input recovery screenshot.

- [ ] **Step 3: Inspect every screenshot**

Open every PNG at original detail. Verify the task surface is immediately understandable, progress
and results are visible, tables do not cause page overflow, focus/action hierarchy is clear, both
schemes have strong contrast, and no synthetic fixture appears to be real public data.

Expected: each screenshot is explicitly recorded as inspected or repaired and re-captured.

### Task 6: Add open-source and product documentation

**Files:**
- Create: `README.md`
- Create: `LICENSE`
- Create: `SECURITY.md`
- Create: `CONTRIBUTING.md`
- Create: `CHANGELOG.md`
- Create: `docs/product/architecture-and-decisions.md`
- Create: `docs/product/monetization-hypothesis.md`
- Create: `docs/record-release-index/completion.md`
- Create: `docs/handoffs/record-release-index.mdc`

- [ ] **Step 1: Document the exact product boundary**

```markdown
## What the result means

- Equal SHA-256 and byte length creates a comparison candidate; the app verifies the candidate
  byte for byte before naming an exact duplicate.
- Every file entry remains listed; the app never removes or withholds a duplicate. Directory
  markers are counted separately, while any directory-marked entry with declared content remains
  a reviewable file row.
- A review observation is a local file fact or narrow signature mismatch, not a conclusion that a
  record is corrupt, authentic, responsive, complete, accessible, legally sufficient, approved,
  or eligible.
```

- [ ] **Step 2: Document the minimum-interaction path**

```markdown
## Minimum interaction

Select or drop one ZIP. Processing starts automatically because the operation is local, read-only,
reversible, and has no payment, permission, network, or source-mutation effect. Results render in
place. CSV and JSON downloads are optional artifact actions, not required result-navigation steps.
```

- [ ] **Step 3: Execute every documented command**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm ci`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run check`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run audit`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:e2e`

Expected: all commands exit 0.

### Task 7: Audit and create the validation receipt

**Files:**
- Create: `scripts/audit.mjs`
- Create: `proof/release/validation-receipt.json`

- [ ] **Step 1: Implement bounded audit checks**

Implement the authoritative checks in `scripts/audit.mjs` and keep this plan descriptive so a stale
embedded implementation cannot override the executable source:

- scan every tracked and non-ignored text candidate, including `.env` basenames and common
  private-key, OpenAI, GitHub, npm, AWS, and Slack token signatures;
- read every `package-lock.json` `node_modules/*` entry, reject missing or unapproved/incompatible
  license metadata, and fail when the lock inventory is empty;
- require every direct dependency and dev dependency in the lock and installed at the exact locked
  name and version;
- compare the complete normalized root `LICENSE` text and `package.json` MIT metadata; and
- report only the bounded scope actually inspected.

- [ ] **Step 2: Run the release gate**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run format`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run check`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run audit`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/local/bin/npm run test:e2e`

Expected: all required tests, type checks, lint, format, dependency, secret, license, build, and
browser checks pass with no warning suppression.

- [ ] **Step 3: Write the receipt**

```json
{
  "schema_version": 1,
  "app": "record-release-index",
  "classification": "local_open_source_experiment",
  "tests_passed": true,
  "secret_scan_passed": true,
  "license_check_passed": true,
  "package_install_smoke_passed": true,
  "local_workflow_proof": {
    "status": "passed",
    "fixture": "synthetic-public-records.zip",
    "network_required": false
  },
  "browser_proof": {
    "status": "passed",
    "playwright": true,
    "screenshots_inspected": true,
    "viewports": ["phone", "tablet", "desktop"],
    "color_schemes": ["light", "dark"]
  }
}
```

### Task 8: Commit, publish, and close out

**Files:**
- Modify: `docs/record-release-index/completion.md`
- Modify: `docs/handoffs/record-release-index.mdc`
- Create outside app after publication: completed-app registry record and refreshed automation handoff.

- [ ] **Step 1: Create the validated local commit**

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/git status --short`

Expected: only intentional app paths.

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/git add .gitignore CHANGELOG.md CONTRIBUTING.md LICENSE README.md SECURITY.md biome.json index.html package-lock.json package.json playwright.config.ts tsconfig.json vite.config.ts vitest.config.ts src tests scripts docs proof`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/git commit -m feat:add-record-release-index`

Expected: one app-only commit on `main`.

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/git status --short`

Run: `/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/git rev-parse HEAD`

Expected: clean output followed by the recorded local SHA.

Run:
`/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py --argv-b64 WyIvYmluL3NoIiwiLWMiLCJ1bnNldCBOT19DT0xPUjsgUEFUSD0vdXNyL2xvY2FsL2JpbjovdXNyL2JpbjovYmluIGV4ZWMgL3Vzci9sb2NhbC9iaW4vbnBtIHJ1biB0ZXN0OnVuaXQiXQ`

Expected: the 24-test critical transformation smoke passes at the committed SHA.

- [ ] **Step 2: Publish through the scoped helper**

Run:

```bash
/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py --argv-b64 WyIvTGlicmFyeS9GcmFtZXdvcmtzL1B5dGhvbi5mcmFtZXdvcmsvVmVyc2lvbnMvMy4xMS9iaW4vcHl0aG9uMyIsIi9Vc2Vycy9mb3J0dW5ldmlleXJhLy5jb2RleC9iaW4vY29kZXgtYWktcHJvamVjdC1naXRodWItcHVibGlzaC5weSIsIi0tcmVwby1wYXRoIiwiL1VzZXJzL2ZvcnR1bmV2aWV5cmEvRG9jdW1lbnRzL0dpdGh1Yi9haS1wcm9qZWN0cy9mYWN0b3J5LWFwcHMvbGFuZS0xOS9yZWNvcmQtcmVsZWFzZS1pbmRleCIsIi0tcmVwby1uYW1lIiwicmVjb3JkLXJlbGVhc2UtaW5kZXgiLCItLXZhbGlkYXRpb24tcmVjZWlwdCIsIi9Vc2Vycy9mb3J0dW5ldmlleXJhL0RvY3VtZW50cy9HaXRodWIvYWktcHJvamVjdHMvZmFjdG9yeS1hcHBzL2xhbmUtMTkvcmVjb3JkLXJlbGVhc2UtaW5kZXgvcHJvb2YvcmVsZWFzZS92YWxpZGF0aW9uLXJlY2VpcHQuanNvbiIsIi0tZGVzY3JpcHRpb24iLCJDcmVhdGUgYSBsb2NhbCBleGFjdCBpbnZlbnRvcnkgYW5kIGR1cGxpY2F0ZS1hd2FyZSBtYW5pZmVzdCBmcm9tIG9uZSBwdWJsaWMtcmVjb3JkcyBaSVAuIl0
```

Expected: public `ownasquare/record-release-index`, default branch `main`, and equal local/remote
SHAs without changing the global GitHub CLI account.

- [ ] **Step 3: Record GitHub and complete state**

Read the publisher receipt, require repository URL
`https://github.com/ownasquare/record-release-index`, and require equal literal `local_head` and
`remote_head` values. Encode one direct argument array containing `/usr/bin/python3`,
`/Users/fortunevieyra/.codex/bin/codex-app-factory-state.py`, `record-github`, the exact state path,
the fixed repository URL, and the two literal receipt SHAs. Run that array through
`codex-secret-safe-exec.py --argv-b64` and retain the executed value in the global handoff.

Create the immutable completed-app record under
`/Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/registry/apps/`,
replace
`/Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`
with `[]`, then run:

`/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py checkpoint --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json --stage registry_closed --completed-step registry-closeout --next-steps-file /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19-record-release-index-next-steps.json`

Finally run:

`/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/.codex/bin/codex-app-factory-state.py complete-app --state /Users/fortunevieyra/Documents/Github/ai-projects/docs/1000-apps-100-days/state/lane-19.json`

Expected: `status=complete`, `stage=closeout`, `next_step_count=0`,
`github_push_verified=true`.

- [ ] **Step 4: Complete learning and handoff**

Run:

`/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /Library/Frameworks/Python.framework/Versions/3.11/bin/python3 /Users/fortunevieyra/.codex/bin/codex-self-improve.py post-run --automation-id 1000-apps-lane-19-civic-permits-public-service --pretty`

Refresh these exact artifacts with the run time and exact evidence:

- `/Users/fortunevieyra/.codex/automations/1000-apps-lane-19-civic-permits-public-service/memory.md`
- `/Users/fortunevieyra/.codex/automations/1000-apps-lane-19-civic-permits-public-service/handoff.mdc`
- `/Users/fortunevieyra/.codex/automations/1000-apps-lane-19-civic-permits-public-service/automation.toml`
- `/Users/fortunevieyra/Documents/Github/beladed.com/docs/handoffs/2026-07-27-codex-record-release-index.handoff.mdc`

Run the mirror-sync command identified by the self-learning system, then read back lane status,
TOML `next_steps`, app-local/automation/global handoffs, memory, and mirror-sync receipt before
closeout:

`/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /Users/fortunevieyra/.codex/bin/sync-codex-automations.sh sync`

`/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py -- /usr/bin/python3 /Users/fortunevieyra/Documents/Github/beladed.com/docs/automation/scripts/audit_automation_intelligence.py --output /Users/fortunevieyra/Documents/Github/beladed.com/docs/automation/automation-intelligence-audit-summary.json`

Expected: no stale path, unresolved queue item, false proof label, or placeholder remains.
