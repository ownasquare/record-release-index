# Architecture and Decisions

## Product boundary

Record Release Index performs one transformation: one local public-records ZIP becomes an exact
file inventory, byte-verified duplicate groups, a unique-review count, and optional CSV/JSON
manifests. It does not interpret record substance or decide agency obligations.

## Flow

1. `src/app.ts` checks the filename and 25 MiB compressed size before allocating the file buffer.
2. `src/core/archive.ts` locates the end-of-central-directory record, validates the single-disk
   central directory, compares local and central headers, validates offsets and overlap, and
   rejects unsafe declared limits.
3. Stored or deflated readable entries are bounded to the declared output size, CRC checked,
   SHA-256 hashed, narrowly classified, and retained transiently for exact byte comparison.
4. `src/core/manifest.ts` partitions equal-hash/equal-length candidates by actual byte equality,
   assigns stable duplicate and review-unit identifiers, removes transient content bytes, and
   calculates summary counts.
5. `src/core/exports.ts` renders explicitly ordered JSON and spreadsheet-safe CSV. CSV is stable
   for a fixed manifest; JSON intentionally carries the manifest generation time.
6. `src/app.ts` renders results with DOM text nodes and optional direct downloads.

No entry is extracted to disk and no network service participates in the transformation.

## Safety decisions

### Bounded memory

The app accepts at most 25 MiB compressed, 24 MiB per expanded file, 48 MiB total expanded, 2,000
entries, and a 200:1 declared ratio. Deflate receives a `declared size + 1` output buffer so an
untrusted stream cannot allocate an unbounded result before its actual length is checked. The
48 MiB aggregate bound also caps transient content retained for byte comparison.

### Duplicate truth

SHA-256 and length are efficient candidate keys, not the final equality decision. Candidates are
compared byte for byte before receiving a `DUP-*` identifier. This makes the product's
"byte-identical" wording match the implemented transformation even under a synthetic hash
collision.

### Metadata truth

Readable entries use actual verified size, CRC, type observation, and hash. Locked or unsupported
entries use clearly labeled declared sizes, null content facts, and distinct review units. An
empty-file observation is emitted only for readable, verified zero bytes.

### Filename handling

Bit-11 names decode as UTF-8. Legacy names decode as CP437. Invalid UTF-8 replacement, C0/C1
controls, bidirectional controls, absolute/parent paths, backslashes, drive prefixes, and
content-bearing directory markers receive review observations. User-controlled paths enter the
DOM through `textContent`.

### Directory handling

Verified empty directory markers are counted separately. A directory marker that declares content
is inventoried as a file with a path observation. A marker that claims zero expanded bytes while
hiding deflated content is rejected.

### Known signatures

The app recognizes PDF, PNG, JPEG, GIF, ZIP, Office-ZIP-compatible extensions, text, binary, and
empty readable content. It does not parse Office internals or call a mismatch corruption.

### Export hardening

Every CSV cell is quoted. Values whose first significant character is `=`, `+`, `-`, or `@` are
prefixed with an apostrophe, including after Unicode whitespace or a byte-order mark. JSON field
ordering is explicit and transient content bytes are excluded.

## Minimum interaction

Selection or drop is the only required interaction. Processing auto-starts because it is local,
read-only, reversible, and has no permission, payment, network, or mutation effect. Results render
immediately in place. CSV and JSON are optional artifact actions. No redundant run, continue,
confirmation, navigation, result-opening, setup, login, credential, mode, or settings action is
present.

CloudConvert informed the clarity and simplicity benchmark, not a mandatory layout.

## Technology

- Vite and vanilla TypeScript for a small browser surface.
- `fflate` for bounded deflate support.
- Web Crypto for SHA-256.
- Vitest for pure modules.
- Playwright for E2E, accessibility, responsive, and appearance proof.
- Biome for formatting and linting.

The app deliberately avoids a framework, server, database, account system, AI model, and provider.
