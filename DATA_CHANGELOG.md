# Data changelog

## 2026-12-07 (v2.1) — DPWH pre-award exclusion & upstream snapshot-cutoff hardening

- **Excluded unfunded `₱0` `"For Procurement"` rows from DPWH stall, backlog, and mature finish-rate counts:** Removed `6,332` zero-peso pre-bidding rows (`2,250` in FY 2024 + `4,082` in FY 2025) from `stalledCount` (now `3,739` funded `0%` / `Terminated` contracts with the same `₱124.18B` budget), `zombieCount`, per-sector `*Stalled` counters, and the FY 2022–2024 `pastYearsTotal` denominator.
- **Anchored `maxFrozenDays` to upstream DPWH snapshot cutoff:** Derived `dpwhSnapshotCutoff` (`2026-01-14`, latest `startDate: 2025-11-24`) directly from `dpwh_transparency_data.parquet` instead of `today()`, eliminating ~11 months of phantom elapsed wait time after the upstream mirror stopped syncing.
- **Snapshot-dated UI labels & terminated-contract clarity:** Renamed the `overdueCount` (`151`) card in `PlaceExplorer.tsx` to `Terminated contracts` (matching the underlying DPWH field), updated Slide 2 and PNG colophon copy to reflect snapshot-dated status, and documented the upstream DPWH cutoff on `/method`.

## 2026-12-06 (v2) — Integrity, timeframe alignment, sharding & transparency overhaul

- **Sharded data delivery:** Split the 13.72 MB `public/data/places.json` monolith into `public/data/index.json` (1.19 MB raw; ~210 KB gzipped with `national` + `searchIndex`) and 19 lazy-loaded shards in `public/data/shards/*.json` (`top.json` + 18 regional `reg-*.json` files).
- **Strict COA opinion-year alignment:** Matched each LGU's headline COA findings (`coa.flaggedPhp`, `coa.topFindings`) strictly to its latest audited opinion year (`coa.latestYear`) and added explicit `coa.findingsYear` and `coa.financeYear` fields. Eliminated 112 stale-year mismatches where prior-year 2023/2024 notes appeared under CY 2025 `Unmodified` opinions (e.g., Pasig City).
- **Conservative variance extraction:** Added `extract_coa_amount()` to extract stated unreconciled variances when a COA finding text cites both a variance and a total balance-sheet carrying value, preserving `reportedBalancePhp` for full transparency.
- **Decoupled bookkeeping & NGA totals from `totalFlaggedAndStalledPhp`:** Defined `totalFlaggedAndStalledPhp = coa.directSpendingFlagsPhp + dpwh.stalledBudgetPhp` across all 1,746 places. Property/ledger reconciliation notes (`bookkeepingNotesPhp`) and National Government Agency observations (`ngaCoa2025`) remain visible in their own sections and are excluded from combined indicators and everyday scale equivalents.
- **Neutralized labels & fixed edge cases:** Replaced intent-imputing persona/profile labels, prevented `"Not Audited"` LGUs from receiving clean personas, added `>= 20` projects and `>= 5` unique contractors sample-size guards on contractor concentration, fixed NGA `"nan"` agency names, fixed deterministic SHA-256 contractor hashing, computed `REF_DATE` dynamically, and fixed NIR PSA FIES / crop footnote matching.
- **Complete provenance & QA gate:** Added `critical_facilities.json` and `referenceBenchmarks` to `provenance`, embedded top-level `timeframes` and `summary.matchStats`, and upgraded `scripts/validate_places_data.py` to enforce all integrity invariants across `index.json` and all 19 shards.
- **Self-hosted fonts, Cloudflare Pages & transparency charter:** Replaced Google Fonts with self-hosted `@fontsource/*` packages, added a 6-part Transparency & Non-Accusation Charter with GitHub Issues right-of-reply (`https://github.com/kryptic08/iskorwrapped/issues`), added in-app WebView PNG save fallback, and configured Cloudflare Pages headers, canonical redirects, and SPA routing.

## 2026-12-06 (v1) — Provenance and interpretation safeguards

- Added a source manifest with cached input file names, source URLs, file timestamps, SHA-256 hashes, byte sizes, and row counts.
- Added a pre-publication dataset validator for place schema, numeric values, hierarchy references, and aggregate audit-opinion labeling.
- Split non-leaf aggregate audit summaries from COA's official opinion field. Aggregate records now use `Aggregate`; the calculated summary is stored separately.
- Regenerated `public/data/places.json` from the locally cached inputs. The snapshot build timestamp is distinct from input file timestamps; cached timestamps do not establish when a source record was published or verified.
- Reworded key app and PNG labels to distinguish COA observations from DPWH stalled or terminated contract budgets. Combined calculations remain for legacy comparative scores and are now disclosed as rough indicators, not proven losses.

## Known limitations

- Locality assignment for DPWH projects uses DEO assignments and scope text matching (`92.1%` of budget matched to provinces, `79.0%` to specific cities/municipalities). Multi-locality works remain at higher roll-up tiers.
- Because the public DPWH Transparency mirror reports `₱0` in `amountPaid` across active rows, DPWH peso values represent contract budgets, not amounts disbursed.
- COA source material relies on automated PDF extraction and classification; selected excerpts should be checked against the cited report filename and page number.
- `DATA_TEST_REPORT.md` and `FEASIBILITY_REPORT.md` describe an earlier legislator-data prototype and are not evidence for the current place-based dataset.
