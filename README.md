# IskorWrapped?

**Place score, wrapped.** — An independent, non-partisan Philippine civic-data ledger that organizes publicly published **Commission on Audit (COA)** reports, **DPWH** public works records, **Philippine Statistics Authority (PSA)** surveys, and **DOLE-NWPC** regional wage orders across **1,746 Philippine places** (national, island groups, 18 regions, 82 provinces, 149 cities, and 1,491 municipalities).

![IskorWrapped? Civic Ledger Snapshot](public/og-image.jpg)

> **Live site:** [iskorwrapped.site](https://iskorwrapped.site) · **Methodology:** `/method` · **Privacy & Transparency Charter:** `/privacy`

---

## Transparency, Methodology & Non-Accusation Notice

Please read these principles before citing or sharing any figure from this project:

1. **Public records, not a verdict.** Nothing in this repository, on `iskorwrapped.site`, or in its generated PNG posters alleges corruption, criminal wrongdoing, negligence, or proven financial loss by any public official, government office, or private contractor. Every number reflects what appears in cited public datasets as of the snapshot date.
2. **Institutional boundaries are strictly separated.**
   - **COA LGU Audit Records** reflect financial statements and audit observations of the Local Government Unit (City, Municipal, or Provincial Government).
   - **DPWH Project Records** reflect national infrastructure contracts implemented by the Department of Public Works and Highways (typically through District Engineering Offices or Regional Offices) and are **not** procured or controlled by city or municipal halls unless explicitly stated.
   - **PSA & DOLE Indicators** provide regional/provincial economic context and are not performance metrics of any LGU.
3. **Audit observations ≠ missing cash.** Many large COA peso figures are balance-sheet carrying values (e.g., Property, Plant & Equipment or Cash-in-Bank inventory reconciliations), not stolen or missing cash. IskorWrapped? separates **Direct Cash & Spending Flags** from **Property & Ledger Reconciliation Notes** (`bookkeepingNotesPhp`), strictly aligns headline findings to each LGU's latest audited opinion year, extracts stated variances when a finding cites both a variance and a total balance, and excludes PPE/ledger notes and National Government Agency (NGA) summaries from combined scale indicators.
4. **DPWH contract budgets ≠ disbursed cash.** Because the public DPWH Transparency mirror currently publishes `₱0` in its `amountPaid` field, all DPWH peso amounts reflect **contract budgets**, not amounts paid out. A `0%` progress status may reflect award timing, right-of-way delays, weather, or reporting lag rather than abandonment.
5. **Statistical indicators are descriptive, not accusatory.** Contract counts in the `₱48M–₱50M` / `₱95M–₱100M` bands and anonymized contractor-share metrics (computed offline via deterministic SHA-256 hashes with zero contractor names stored and `>= 20` projects / `>= 5` contractor sample-size guards) describe public table distributions only; they do not establish bid rigging, contract splitting, or procurement violations.
6. **Verify primary sources.** Upstream COA records are machine-extracted from official PDFs, and snapshot build dates are distinct from upstream publication dates. Always verify specific figures against the cited COA Annual Audit Report filename/page number or official DPWH contract record.

---

## Dataset Sources, Timeframes & Coverage

| Record Layer | Timeframe | Responsible Institution | Upstream Source | License |
| :--- | :--- | :--- | :--- | :--- |
| **LGU COA Audit Opinions** | CY 2017–2025 | City, Municipal & Provincial LGUs | [BetterGovPH `coa-audits` (Hugging Face)](https://huggingface.co/datasets/bettergovph/coa-audits) | CC0-1.0 |
| **LGU COA Audit Findings** | CY 2021–2025 (aligned to latest opinion year) | City, Municipal & Provincial LGUs | [BetterGovPH `coa-audits` (Hugging Face)](https://huggingface.co/datasets/bettergovph/coa-audits) | CC0-1.0 |
| **LGU Financial Profiles** | CY 2021–2025 | City, Municipal & Provincial LGUs | [BetterGovPH `coa-audits` (Hugging Face)](https://huggingface.co/datasets/bettergovph/coa-audits) | CC0-1.0 |
| **NGA COA Summary** | CY 2025 (shown separately on National view) | National Government Agencies | [BetterGovPH `coa-audits` (Hugging Face)](https://huggingface.co/datasets/bettergovph/coa-audits) | CC0-1.0 |
| **DPWH Public Works** | FY 2022–2025 active cycle (FY 2022–2024 mature finish rate) | National DPWH (DEOs & Regional Offices) | [BetterGovPH `dpwh-transparency-data` (Hugging Face)](https://huggingface.co/datasets/bettergovph/dpwh-transparency-data) | CC0-1.0 |
| **Critical Facilities** | Latest published snapshot | Schools & Health Facilities | [BetterGovPH `critical-facilities` (Hugging Face)](https://huggingface.co/datasets/bettergovph/critical-facilities) | CC0-1.0 |
| **Demographics & Economics** | 2024 Census · 2023 FIES · 2025 Crops · 2026 LFS | Philippine Statistics Authority | [PSA OpenSTAT](https://openstat.psa.gov.ph/) | Public Data |
| **Regional Wage Benchmarks** | 2025–2026 Regional Wage Orders | DOLE-NWPC | [NWPC / DOLE](https://nwpc.dole.gov.ph/) | Public Data |

Everyday scale benchmarks (illustrative comparisons only—not cash available to spend) cite DepEd School-Based Feeding (`₱4,500/child/yr`), PhilHealth Circular No. 2024-0023 (`₱6,350/dialysis session`), EO 64 SSL VI 2026 Teacher I basic pay (`₱380,460/yr`), and the DepEd/DPWH standard classroom benchmark (`₱2.5M/room`).

See [DATA_CHANGELOG.md](DATA_CHANGELOG.md) for snapshot history and `public/data/qa_report.json` for automated QA checks (`1,746` places, `19` regional shards, zero year-alignment mismatches).

---

## Right of Reply & Submitting Corrections

Upstream COA PDFs and DPWH trackers can contain transcription errors, delayed completion updates, or reconciled balances. Any LGU, government office, researcher, or citizen can request a correction by **[opening an Issue in this repository](https://github.com/kryptic08/iskorwrapped/issues)** with:

1. The **Place name** (city, municipality, or province) and metric affected.
2. **Supporting primary documentation** (e.g., official COA Annual Audit Report filename & page number, DPWH Certificate of Completion, or official agency erratum/link).

Verified corrections are applied in the next scheduled snapshot and logged in [DATA_CHANGELOG.md](DATA_CHANGELOG.md).

---

## Privacy & Architecture

- **Zero visitor tracking:** No advertising cookies, no analytics pixels, no third-party font CDNs, and no user accounts. All fonts (`@fontsource/anton`, `@fontsource/syne`, `@fontsource/inter`, `@fontsource/jetbrains-mono`, `@fontsource/barlow-condensed`) are self-hosted.
- **Sharded static delivery:** The browser loads a lightweight `public/data/index.json` (~137 KB gzipped) and fetches regional shards (`public/data/shards/*.json`) on demand.
- **100% client-side PNG posters:** Story exports render locally in browser memory via WebGL2 + `html-to-image` across 6 dark-thermal colorways (**Philippine Flag**, **Sovereign Sun**, **Bayan Crimson**, **Archipelago Blue**, **Kundiman Nocturne**, **Ifugao Terracotta**) with full source citations and non-accusation fine print baked into every saved image.
- **Lazy-loaded regional audio:** Optional sound toggle plays self-hosted 32-second MP3 loops (`public/audio/`) only when tapped by the user—zero external audio requests or tracking.

---

## Regional Audio Credits

| Region | Recording | Performer / Source | License | Source File |
| :--- | :--- | :--- | :--- | :--- |
| **Philippine Heritage (National & regions without a dedicated local file)** | *Malayan (1920 Banda Victor)* | Composed by Francisco Santiago · Banda Victor | `Public Domain` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:1920_recording_of_Malayan_(Foxtrot)_by_Banda_Victor.ogg) |
| **Metro Manila (NCR)** | *Awit ng Maynila* | Composed by Felipe Padilla de León · City of Manila | `Public Domain` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Awit_ng_Maynila_-_Hymn_of_the_City_of_Manila.mp3) |
| **Central Luzon (Region III)** | *Himno ning Kapampangan* | Keem Pamintuan | `CC BY-SA 4.0` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Himno-ning-Kapampangan.ogg) |
| **CALABARZON (Region IV-A)** | *Parini Na! (Quezon Acoustic)* | Clark Aranilla, Andrew Sogocio & Kim De Los Santos | `CC BY-SA 4.0` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Parini_Na!_by_Clark_Aranilla.ogg) |
| **Ilocos Region (Region I)** | *Vigan City Hymn* | Daddydonatello111483 | `CC BY 4.0` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Vigan_Hymn.ogg) |
| **Central Visayas / Cebu (Region VII)** | *Sugbo (Cebu Capitol Choir)* | Angel Cabilao · Cebu Capitol Choir | `Public Domain` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%22Sugbo%22,_Hymn_of_Cebu_Province.ogg) |
| **Davao Region (Region XI)** | *Pinanggang Yuta* | Dioscoro B. Vicentino · Davao Regional Anthem | `Public Domain` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pinanggang_Yuta,_Regional_Anthem_of_Davao.ogg) |
| **Mindanao & BARMM** | *Sinulog a Kamamatuan (Kulintang)* | Philip Dominguez Mercurio (`PhilipDM`) | `CC BY-SA 2.5` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Sinulog_a_Kamamatuan_Ver._1.ogg) |

---

## Local Development

### Prerequisites
- Node.js 20+
- Python 3.11+ (`pandas`, `pyarrow`, `pillow`, `fonttools`) only if rebuilding the datasets or OpenGraph image

### Run the Web App
```bash
npm install
npm run dev
```

### Production Build & Preview
```bash
npm run build
npm run preview
```

### Build & Deploy (Cloudflare Workers Static Assets or Pages CLI)
- **Worker / Project name:** `iskorwrapped` (must match `name` in `wrangler.jsonc`)
- **Build command:** `npm run build`
- **Deploy command (Cloudflare Git / Workers Builds):** `npx wrangler deploy`
- **Build output directory:** `dist`
- **Node version:** `22` (pinned via `.node-version`)
- Configured as an asset-only SPA (`wrangler.jsonc` with `not_found_handling: "single-page-application"`, zero server Worker script), so static requests and bandwidth remain unlimited. Security/cache headers (`public/_headers`) and canonical alias redirects (`public/_redirects`) apply automatically.
- **Alternative (Cloudflare Pages CLI):** `npm run build && npx wrangler pages deploy ./dist --project-name iskorwrapped`

### Rebuild & Validate Data Shards (Optional)
```bash
python scripts/fetch_transparency_data.py
python scripts/build_cowrapped_data.py
python scripts/validate_places_data.py
python scripts/generate_og_image.py
```

---

## Repository Structure

```text
├── public/
│   ├── audio/                 # 8 self-hosted regional MP3 loops (PD / CC BY / CC BY-SA)
│   ├── data/
│   │   ├── index.json         # Search index, national record, provenance & timeframes
│   │   ├── qa_report.json     # Automated data QA gate output
│   │   └── shards/*.json      # 19 regional/top-level place shards
│   ├── og-image.jpg           # 1200×675 OpenGraph social preview image
│   ├── favicon.svg            # Weighing scale brand mark
│   ├── robots.txt
│   ├── sitemap.xml
│   ├── _headers               # Cloudflare Pages security & cache-control headers
│   └── _redirects             # Cloudflare Pages canonical alias redirects
├── scripts/
│   ├── fetch_transparency_data.py
│   ├── build_cowrapped_data.py
│   ├── validate_places_data.py
│   └── generate_og_image.py
├── src/
│   ├── components/            # PlaceExplorer, PlaceStoryViewer, MethodPage, PrivacyTransparencyPage, Heatwave
│   ├── data/placeLoader.ts    # On-demand shard fetcher
│   └── utils/exportPlacePng.ts
├── .node-version              # Pinned Node.js 22 LTS for Cloudflare builds
├── DATA_CHANGELOG.md
├── LICENSE
└── wrangler.jsonc             # Asset-only Cloudflare Workers SPA config (zero Worker compute)
```

---

## License

- **Application source code:** Released under the MIT License (unless otherwise noted).
- **Underlying public datasets:** Dedicated under Creative Commons Zero (`CC0-1.0`) via BetterGovPH (COA Audits, DPWH Transparency Data, Critical Facilities), combined with official public statistics from PSA OpenSTAT and DOLE-NWPC.
