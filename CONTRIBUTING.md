# Contributing

Contributions should preserve the local-only, evidence-bounded product contract.

## Setup

```bash
npm ci
npm run dev
```

## Before a change

- Keep the primary path to file selection or drop followed by automatic in-place results.
- Add an interaction only when it is essential to the outcome or safety and document why.
- Do not add accounts, credentials, providers, telemetry, uploads, settings, or legal conclusions.
- Keep every file entry visible; never silently remove duplicate or unreadable entries.
- Treat filenames and ZIP metadata as untrusted.

## Test

```bash
npm run format
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e
npm run audit
```

Add Vitest coverage for pure archive, manifest, and export behavior. Use Playwright only for browser
end-to-end behavior. Do not add Cypress E2E.

All fixtures must be synthetic and free of personal or public-record data. A parser change needs
malformed, boundary, and regression tests. A visible change needs phone, tablet, desktop, light,
dark, accessibility, and screenshot inspection proof.

## Pull requests

Explain the user-visible outcome, safety boundary, new interactions, test evidence, and proof
classification. Do not claim hosted, production, provider, payment, buyer, demand, legal, approval,
or eligibility proof.
