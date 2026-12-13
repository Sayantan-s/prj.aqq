# Aqqrue — Bank Feed Redesign & Interactive Architecture Demo

Frontend prototype for the [Aqqrue Bank Feed Case Study](./.docs/Aqqrue-Bank-Feed-Case-Study.pdf), designed both as a clickable end-to-end bookkeeping workflow and an educational visual guide showing **what Aqqrue does**, **what the accountant does**, and **where system/sync faults occur**.

> Live `aqqrue.com/demo` teardown & gap analysis: [AQQRUE_DEMO_ANALYSIS.md](./.docs/AQQRUE_DEMO_ANALYSIS.md)

## Running it

Requires Node.js 22.18 or later and Yarn 1.

```bash
yarn install
yarn dev        # http://localhost:3000
```

Demo state is created in `.data/bank-feed.json` on the first API call. Restore the original state with:

```bash
curl -X POST http://localhost:3000/api/demo/reset
```

Browse and try the API at http://localhost:3000/docs (needs internet access to load Scalar).

> API design, contracts and TanStack Query usage: [API_LLD.md](./.docs/API_LLD.md)
