# Record Release Index Completion Evidence

## Scope completed

- Bounded local ZIP reader with stored and deflate support.
- Exact per-file inventory with stable ordering and source entry indexes.
- SHA-256 candidate grouping followed by byte-for-byte duplicate verification.
- Verified versus declared metadata boundaries for readable and unreadable entries.
- Stable CSV output and explicitly ordered JSON serialization; JSON records its generation time.
- Automatic select/drop workflow with immediate in-place results.
- Friendly recovery, accessibility, responsive layouts, and automatic light/dark appearance.
- Open-source, security, contributor, product, architecture, and hypothesis documentation.

## Validation environment

- Date: 2026-07-27.
- Platform: local macOS browser workflow.
- Node.js: 22.19.0 for supported validation commands.
- Package manager: npm 10.9.3.
- Browser: Playwright Chromium 1.62.
- Data classification: synthetic fixtures only.
- Network boundary: localhost application resources only; no external processing request.
- Warning suppression: none. A conflicting inherited `NO_COLOR` variable was unset so Playwright
  did not emit its unrelated environment warning.

## Passing evidence

- `npm run format:check` — passed.
- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test:unit` — 24 tests passed.
- `npm run build` — passed.
- `npm run test:e2e` — seven tests passed.
- `npm run audit` — passed after a lockfile-wide license check, tracked/non-ignored secret-pattern
  scan, root-license text check, direct-install smoke check, and npm high-severity vulnerability
  audit.
- Browser checks covered first-use clarity, one essential start interaction, select, drop,
  automatic processing, immediate results, downloads, malformed recovery, no external requests,
  forbidden redundant controls, accessibility, phone/tablet/desktop, and light/dark appearance.
- Seven screenshots were inspected at actual pixels; an early theme-transition capture and a
  mobile table clipping weakness were repaired, re-captured, and independently re-inspected.

## Screenshot inventory

- `proof/browser/phone-light-result.png`
- `proof/browser/phone-dark-result.png`
- `proof/browser/tablet-light-result.png`
- `proof/browser/tablet-dark-result.png`
- `proof/browser/desktop-light-result.png`
- `proof/browser/desktop-dark-result.png`
- `proof/browser/error-recovery.png`

## Interaction budget

The shortest successful path is one click/tap to select a ZIP, or one drop action. Local read-only
processing then starts automatically and results render without another action. Downloads are
optional artifact actions and are not required to reach or understand the result.

## Proof labels

- Local workflow proof: passed.
- Browser proof: passed.
- Accessibility check: automated axe reported no serious or critical violations in the tested
  Chromium workflow; this is not a WCAG conformance claim.
- Public GitHub publication proof: recorded externally after the scoped publication stage; this
  source file does not embed its own commit identity.
- Hosted proof: none.
- Production proof: none.
- Provider proof: none.
- Payment proof: none.
- Demand proof: none.
- Official approval or legal eligibility proof: none and not claimed.

The final immutable local and remote commit SHAs and GitHub API readback are stored outside this
self-referential source file in the lane state, completed-app registry record, publisher receipt,
and cross-harness handoff.
