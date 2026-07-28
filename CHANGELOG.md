# Changelog

All notable changes are documented here.

## 1.0.0 — 2026-07-27

- Added bounded local ZIP parsing with central/local header validation and no disk extraction.
- Added SHA-256 candidate grouping plus byte-for-byte exact duplicate verification.
- Added verified/declared size and readable/locked/unsupported status boundaries.
- Added stable CSV output and explicitly ordered JSON serialization with spreadsheet-injection
  protection; JSON records its generation time.
- Added automatic select/drop processing and immediate in-place results.
- Added responsive light/dark presentation, accessibility checks, and friendly recovery.
- Added 24 unit tests and seven Playwright end-to-end tests with inspected browser proof.
