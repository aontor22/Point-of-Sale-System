# Phase 16N-B — Frontend Bundle & Asset Performance Hardening

## Goal

Reduce initial JavaScript pressure and oversized static fallback assets without changing routes, API behavior, permissions, subscription enforcement, database schema, or visible application workflows.

## Changes

- Added conservative Vite manual chunks for stable application-shell dependencies: React, router, Lottie, icons, shared UI primitives, and Axios.
- Kept Vite's normal chunk-size warning threshold; the optimization does not hide warnings by increasing `chunkSizeWarningLimit`.
- Deferred `lottie-react` and the 65 KB authentication animation JSON until the authentication loader is actually rendered.
- Re-rasterized ten SVG files that embedded very large PNG payloads into display-appropriate WebP fallbacks.
- Converted dashboard fallback avatars/products to WebP and enabled lazy/asynchronous image decoding where they are non-critical content.
- Kept the login fallback avatar eager because it is above-the-fold content.

## Asset result

The replaced SVG files contained embedded PNG data and totaled roughly 4.7 MiB in source. Their 3x-display-resolution WebP replacements total less than 100 KiB while preserving the same displayed artwork at 48 px / 104 px UI sizes.

## Safety constraints

- No route removed or renamed.
- No API endpoint or service contract changed.
- No Prisma schema or migration changed.
- No permission/subscription behavior changed.
- POS phone scanner and barcode/QR compatibility remain untouched.
- No chunk warning limit increase is used as a cosmetic workaround.

## Verification

Run:

```bash
node --test \
  backend/tests/critical/phase16n-frontend-stability.contract.test.js \
  backend/tests/critical/phase16n-b-frontend-performance.contract.test.js \
  backend/tests/critical/pos-phone-scanner-compatibility.contract.test.js

npm run lint
npm run check:project
npm run security:check
npm run check:e2e-routes
npm run build
npm --prefix backend test
npm --prefix backend run preflight
```

The production build should be inspected to confirm that the former ~1.09 MB entry chunk has been split into stable vendor chunks and that no new >500 KB chunk is introduced by this phase.
