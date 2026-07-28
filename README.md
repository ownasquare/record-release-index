# Record Release Index

Record Release Index turns one public-records production ZIP into a local file inventory,
byte-verified duplicate groups, a unique-review count, and downloadable CSV and JSON manifests.
It runs entirely in the browser: no upload, account, credential, provider, telemetry, or source
mutation.

This is a local open-source experiment. It is not an agency system, records-management decision,
legal review, completeness check, redaction check, official approval, or eligibility
determination.

## Use

1. Select or drop one ZIP.
2. Processing starts automatically because it is local, read-only, and reversible.
3. Review the in-place summary, duplicate groups, and file inventory.
4. Download CSV or JSON only when an artifact is useful.

There is no separate run, continue, navigation, confirmation, or view-results step.

## What the result means

- The app uses SHA-256 and byte length to find comparison candidates, then verifies candidates
  byte for byte before calling them exact duplicates.
- Every file entry remains listed. Duplicate grouping never removes a file.
- Directory markers are counted separately. A directory-marked entry with declared content stays
  in the file inventory with a review observation.
- Readable sizes are verified from actual bytes. Locked and unsupported entries retain clearly
  labeled declared sizes and remain separate review units.
- Observations are narrow file facts: empty readable content, CRC mismatch, locked content,
  unsupported compression, known extension/signature mismatch, a risky path marker, or a filename
  decoding replacement.

## Input boundaries

- ZIP file: at most 25 MiB compressed.
- File entries: at most 2,000.
- One file: at most 24 MiB expanded.
- All entries: at most 48 MiB expanded.
- Declared expansion ratio: at most 200:1.
- Supported content methods: stored (`0`) and deflate (`8`).
- Zip64 and multi-disk archives are not supported.
- Locked and unsupported-method entries are inventoried without a content hash.

The parser validates central and local headers, offsets, ranges, declared and actual inflated
lengths, CRC-32 values, directory markers, and archive overlap before returning an inventory. It
never extracts files to disk.

## Local development

Requirements: Node.js 22.12 or newer within the Node 22 release line.

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:4199`.

## Validation

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e
npm run audit
```

Vitest covers deterministic core transformations and adversarial ZIP failures. Playwright is used
only for end-to-end browser behavior, accessibility, downloads, interaction budget, responsive
layouts, and automatic light/dark appearance.

## Export schema

CSV and JSON preserve each file entry's zero-based source index, path, verified or declared size
status, compressed bytes, read status, CRC values, compression method, SHA-256 when readable,
duplicate group, review unit, detected type, and observations. The UI presents the same index as a
one-based entry number. CSV cells are quoted and spreadsheet formula prefixes are neutralized,
including after leading whitespace.

## Limits of the result

The output does not decide whether a release is complete, responsive, authentic, accessible,
properly redacted, legally sufficient, retained correctly, approved, or eligible. A CRC mismatch
or extension observation is a review prompt, not a corruption or misconduct conclusion. Keep the
source ZIP as the record copy.

## Project documents

- [Architecture and decisions](docs/product/architecture-and-decisions.md)
- [Monetization hypothesis](docs/product/monetization-hypothesis.md)
- [Completion evidence](docs/record-release-index/completion.md)
- [Security policy](SECURITY.md)
- [Contribution guide](CONTRIBUTING.md)

## License

MIT. See [LICENSE](LICENSE).
