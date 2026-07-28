# Security Policy

## Supported version

Security fixes target the current `main` branch.

## Reporting

Do not include real public records, personal information, credentials, or exploit payloads in a
public issue. Prefer the repository's private GitHub vulnerability-reporting flow when available.
If private reporting is unavailable, open a minimal issue asking the maintainer to enable a private
channel; do not disclose sensitive details.

## Security boundary

- Selected ZIP bytes remain in browser memory.
- The app makes no external processing or telemetry request.
- Archive entries are never extracted to disk.
- Source bytes are never altered.
- Local/central header consistency, byte ranges, expansion limits, CRC-32, and supported methods
  are checked before results are trusted.
- User-controlled filenames are inserted with DOM `textContent`, not raw HTML.
- CSV exports quote cells and neutralize spreadsheet formula prefixes.

The 25 MiB compressed, 24 MiB per-entry, and 48 MiB aggregate expanded limits are deliberate
memory and decompression-safety boundaries. Do not raise them without new browser memory proof and
adversarial archive tests.

## Out of scope

The app does not detect malware, determine authenticity, validate redactions, decide whether a
record is responsive, or certify legal or records-management compliance.
