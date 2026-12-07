import React from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  Database,
  FileText,
  Music2,
  Scale,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { PlacesDataset } from '../types';
import {
  BRAND,
  computeCivicEquivalents,
  formatNumberCompact,
  formatPesoCompact,
} from '../config';
import { FOLK_TRACK_INFO } from '../utils/regionalFolkAudio';
import {
  PH_2026_META,
  PH_2026_METHOD_SOURCES,
} from '../data/ph2026YearInReview';
import { SiteNav, CreatorCredit, type AppRoute } from './SiteNav';

interface MethodPageProps {
  dataset: PlacesDataset | null;
  onNavigate: (route: AppRoute) => void;
  onOpenNational?: () => void;
}

function toBrowsableSourceUrl(url: string): string {
  if (url.includes('/resolve/main/')) {
    return url.replace('/resolve/main/', '/blob/main/');
  }
  if (url.includes('openstat.psa.gov.ph/PXWeb/api/')) {
    return 'https://openstat.psa.gov.ph/';
  }
  return url;
}

function getSourceHostLabel(url: string): string {
  if (url.includes('huggingface.co')) return 'Hugging Face';
  if (url.includes('openstat.psa.gov.ph')) return 'PSA OpenSTAT';
  return 'Source page';
}

export const MethodPage: React.FC<MethodPageProps> = ({
  dataset,
  onNavigate,
  onOpenNational,
}) => {
  const national = dataset?.places['ph-national'];
  const natEq = national
    ? computeCivicEquivalents(national.totalFlaggedAndStalledPhp)
    : null;
  const tf = dataset?.timeframes;
  const ms = dataset?.summary.matchStats;

  return (
    <div className="min-h-screen bg-[#0c0f17] text-[#f2f0ea] flex flex-col">
      <SiteNav
        route="/method"
        onNavigate={onNavigate}
        onOpenNational={onOpenNational}
      />

      <main className="flex-1 max-w-[1040px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <header className="space-y-4 border-b border-[#f2f0ea]/[0.08] pb-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs text-[#8e97ab] hover:text-[#f2f0ea] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Back to Philippines overview</span>
          </button>

          <div className="text-xs font-mono-num text-[#8e97ab]">
            /method · Plain-English guide to sources, timeframes &amp; methodology
          </div>

          <h1 className="font-display text-4xl sm:text-6xl leading-[1.0] tracking-[-0.02em] text-[#f2f0ea]">
            How we count what got built, what auditors observed, and your civic
            twin
          </h1>

          <p className="text-base text-[#9ea6b8] max-w-[46rem] leading-relaxed">
            We organize publicly published Commission on Audit (COA) reports,
            DPWH project trackers, Philippine Statistics Authority (PSA)
            surveys, and DOLE regional wage orders by geographic place.
          </p>
          <p className="text-sm text-[#fcd116] max-w-[46rem] leading-relaxed">
            LGU COA audits and national DPWH project budgets belong to separate
            government institutions. Property/ledger reconciliation notes and
            National Government Agency (NGA) summaries are kept separate from
            direct spending flags and are excluded from combined scale totals.
          </p>
        </header>

        {/* Timeframe & Coverage Matrix */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#fcd116]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              Dataset timeframes &amp; geographic coverage
            </h2>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#0d111a] border-b border-[#f2f0ea]/[0.08] text-[#8e97ab]">
                <tr>
                  <th className="py-3 px-4 font-medium">Record layer</th>
                  <th className="py-3 px-4 font-medium">Exact timeframe</th>
                  <th className="py-3 px-4 font-medium">Responsible institution</th>
                  <th className="py-3 px-4 font-medium text-right">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f0ea]/[0.06] text-[#9ea6b8]">
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#f2f0ea]">
                    LGU COA audit opinions
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-[#fcd116]">
                    {tf?.coaOpinions ?? 'CY 2017–2025'}
                  </td>
                  <td className="py-2.5 px-4">City, Municipal &amp; Provincial LGUs</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">
                    {ms
                      ? `${ms.leafLgusAudited.toLocaleString()} / ${ms.leafLgusTotal.toLocaleString()} LGUs`
                      : '1,603 / 1,640 LGUs'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#f2f0ea]">
                    LGU COA audit findings
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-[#fcd116]">
                    {tf?.coaFindings ?? 'CY 2021–2025 (aligned to latest opinion year)'}
                  </td>
                  <td className="py-2.5 px-4">City, Municipal &amp; Provincial LGUs</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">
                    {dataset ? `${dataset.summary.coaFindingsAnalyzed.toLocaleString()} findings` : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#f2f0ea]">
                    LGU financial profiles
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-[#f2f0ea]">
                    {tf?.coaFinancials ?? 'CY 2021–2025'}
                  </td>
                  <td className="py-2.5 px-4">City, Municipal &amp; Provincial LGUs</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">
                    Revenue, Expenses, Assets, Liabilities, Cash
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#f2f0ea]">
                    NGA COA summary
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-[#7aa8ff]">
                    {tf?.ngaCoa ?? 'CY 2025 (shown separately on National view)'}
                  </td>
                  <td className="py-2.5 px-4">National Government Agencies</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">
                    {national?.ngaCoa2025
                      ? `${national.ngaCoa2025.findingsCount.toLocaleString()} findings`
                      : '429 findings'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#f2f0ea]">
                    DPWH public works
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-[#4cc38a]">
                    {tf?.dpwhActive ?? 'FY 2022–2025 funded cycle (upstream mirror cutoff: Jan 14, 2026)'}
                  </td>
                  <td className="py-2.5 px-4">National DPWH (DEOs &amp; Regional Offices)</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">
                    {ms
                      ? `${ms.dpwhMatchedProvinceBudgetPct}% prov · ${ms.dpwhMatchedLguBudgetPct}% LGU`
                      : '92.1% prov · 79.0% LGU'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#f2f0ea]">
                    PSA &amp; DOLE benchmarks
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-[#9ea6b8]">
                    {tf
                      ? `${tf.psaCensus} · ${tf.psaFies} · ${tf.psaCrops} · ${tf.psaLabor}`
                      : '2024 Census · 2023 FIES · 2025 Crops · 2026 LFS'}
                  </td>
                  <td className="py-2.5 px-4">PSA OpenSTAT &amp; DOLE-NWPC</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">
                    All 18 Regions · 1,746 places
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 1. How Nationwide City Leaderboards Are Ranked */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#fcd116]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              1. How Top Performing Cities and Highest Direct Flags + 0% Works are ranked
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#111520] border border-[#4cc38a]/25 p-5 space-y-2">
              <div className="text-xs font-mono-num text-[#4cc38a]">
                Top Performing Cities
              </div>
              <h3 className="text-sm font-medium text-[#f2f0ea]">
                FY 2022–2024 finish rate + clean state audits
              </h3>
              <p className="text-xs text-[#9ea6b8] leading-relaxed">
                We score Philippine cities with at least 20 mature 2022–2024
                public works, 50,000+ residents, and an Unmodified latest COA
                opinion—combining consecutive clean audit years, the 2022–2024
                finish rate, completed project count, and low direct flags + 0%
                DPWH budgets per resident.
              </p>
            </div>

            <div className="rounded-xl bg-[#111520] border border-[#ff7a86]/25 p-5 space-y-2">
              <div className="text-xs font-mono-num text-[#ff7a86]">
                Highest Direct Flags + 0% DPWH Works
              </div>
              <h3 className="text-sm font-medium text-[#f2f0ea]">
                Direct COA spending flags + 0% DPWH budgets only
              </h3>
              <p className="text-xs text-[#9ea6b8] leading-relaxed">
                Only cities with non-zero direct COA spending flags or major 0%
                DPWH contract budgets appear here. Property, Plant &amp;
                Equipment (PPE) and ledger reconciliation notes—and clean-audit
                cities with zero direct flags like Pasig City—are never added
                into this ranking.
              </p>
            </div>
          </div>
        </section>

        {/* 2. How City / Place Twin Matching Works */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight
              className="w-4 h-4 text-[#7aa8ff]"
              strokeWidth={1.5}
            />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              2. How City &amp; Place Twin matching works
            </h2>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-3 text-xs text-[#9ea6b8] leading-relaxed">
            <p>
              Every city, municipality, province, and region is compared against
              peers at the same tier—preferring a twin from a different province
              or region so you can compare across the archipelago.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
              <div className="rounded-lg bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                <div className="font-mono-num text-[#fcd116] font-semibold">
                  36% weight
                </div>
                <div className="text-[#f2f0ea] font-medium mt-0.5">
                  Project finish rate
                </div>
                <div className="text-[11px] text-[#8e97ab] mt-0.5">
                  Share of mature FY 2022–2024 DPWH projects completed
                </div>
              </div>
              <div className="rounded-lg bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                <div className="font-mono-num text-[#fcd116] font-semibold">
                  34% weight
                </div>
                <div className="text-[#f2f0ea] font-medium mt-0.5">
                  Direct + 0% per person
                </div>
                <div className="text-[11px] text-[#8e97ab] mt-0.5">
                  Direct COA spending flags + 0% DPWH budgets divided by population
                </div>
              </div>
              <div className="rounded-lg bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                <div className="font-mono-num text-[#fcd116] font-semibold">
                  20% weight
                </div>
                <div className="text-[#f2f0ea] font-medium mt-0.5">
                  Projects built
                </div>
                <div className="text-[11px] text-[#8e97ab] mt-0.5">
                  Log-scaled count of finished DPWH roads, schools &amp; flood works
                </div>
              </div>
              <div className="rounded-lg bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                <div className="font-mono-num text-[#fcd116] font-semibold">
                  10% weight
                </div>
                <div className="text-[#f2f0ea] font-medium mt-0.5">
                  Clean audit share
                </div>
                <div className="text-[11px] text-[#8e97ab] mt-0.5">
                  Share of Unmodified COA audit years (CY 2017–2025)
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Integrity Safeguards & Plain-English Labels */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#8e97ab]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              3. Data integrity safeguards &amp; neutral definitions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2">
              <div className="text-xs font-mono-num text-[#fcd116]">
                Strict Year Alignment &amp; Variance Extraction (COA)
              </div>
              <h3 className="text-sm font-medium text-[#f2f0ea]">
                Opinion-year matching + variance vs. carrying-value separation
              </h3>
              <p className="text-xs text-[#9ea6b8] leading-relaxed">
                Headline findings are strictly matched to each LGU&apos;s latest
                audited opinion year (preventing prior-year 2023/2024 notes from
                appearing under a CY 2025 Unmodified opinion). When a COA text
                excerpt states both an unreconciled variance and a total balance
                sheet carrying value, our parser extracts the smaller variance
                while preserving the reported balance for context.
              </p>
            </div>

            <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2">
              <div className="text-xs font-mono-num text-[#fcd116]">
                DPWH Transparency Mirror (FY 2022–2025 · Cutoff {tf?.dpwhSnapshotCutoff ?? '2026-01-14'})
              </div>
              <h3 className="text-sm font-medium text-[#f2f0ea]">
                Contract budgets, snapshot-dated waits &amp; pre-bid exclusion
              </h3>
              <p className="text-xs text-[#9ea6b8] leading-relaxed">
                We analyze{' '}
                {dataset
                  ? dataset.summary.dpwhContractsAnalyzed.toLocaleString()
                  : '106,174'}{' '}
                DPWH records. Because the public mirror reports ₱0 in{' '}
                <span className="font-mono-num text-[#f2f0ea]">amountPaid</span>,
                peso amounts reflect contract budgets. Unfunded ₱0 &ldquo;For
                Procurement&rdquo; rows are excluded from 0% stall counts,
                unfinished backlogs, and mature FY 2022–2024 finish rates, and
                0% wait durations are anchored strictly to the upstream DPWH
                snapshot cutoff (
                <span className="font-mono-num text-[#f2f0ea]">
                  {tf?.dpwhSnapshotLabel ?? 'Jan 14, 2026 (latest startDate: Nov 24, 2025)'}
                </span>
                ) so no phantom days accrue after the mirror stopped syncing.
                DPWH works belong to national DPWH offices, not city or
                municipal halls.
              </p>
            </div>

            <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2">
              <div className="text-xs font-mono-num text-[#fcd116]">
                Contract Band &amp; Anonymized Contractor Patterns
              </div>
              <h3 className="text-sm font-medium text-[#f2f0ea]">
                ₱48M–₱50M / ₱95M–₱100M band &amp; sample-size guards
              </h3>
              <p className="text-xs text-[#9ea6b8] leading-relaxed">
                We count DPWH contracts in the ₱48M–₱50M and ₱95M–₱100M bands
                and measure top-contractor concentration using deterministic
                offline SHA-256 hashes (zero company names stored). Concentration
                personas require at least 20 contracts and 5 unique contractors
                to avoid small-sample distortion. Neither pattern implies unlawful
                splitting or bid rigging.
              </p>
            </div>

            <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2">
              <div className="text-xs font-mono-num text-[#fcd116]">
                2024 Census &amp; DOLE Regional Wage Orders
              </div>
              <h3 className="text-sm font-medium text-[#f2f0ea]">
                Scale benchmark in minimum-wage days per family
              </h3>
              <p className="text-xs text-[#9ea6b8] leading-relaxed">
                We divide a place&apos;s combined direct COA flags + 0% DPWH
                budgets (excluding asset/ledger book notes) by estimated
                families (2024 Census population ÷ 4.1) and regional non-agri
                daily minimum wage. This illustrates relative scale only—not
                cash available or recoverable.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Official 2025–2026 Unit Prices Behind Scale Benchmarks */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#fcd116]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              4. Official 2025–2026 prices behind scale benchmarks
            </h2>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#0d111a] border-b border-[#f2f0ea]/[0.08] text-[#8e97ab]">
                <tr>
                  <th className="py-3 px-4 font-medium">Everyday benchmark</th>
                  <th className="py-3 px-4 font-medium">Official unit price</th>
                  <th className="py-3 px-4 font-medium">Reference</th>
                  <th className="py-3 px-4 font-medium text-right">
                    Philippines scale
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f0ea]/[0.06]">
                <tr>
                  <td className="py-3 px-4 font-medium text-[#f2f0ea]">
                    Kids fed school lunch (1 yr)
                  </td>
                  <td className="py-3 px-4 font-mono-num text-[#fcd116]">
                    ₱4,500 / child
                  </td>
                  <td className="py-3 px-4 text-[#9ea6b8]">
                    DepEd School-Based Feeding (180 days × ₱25/day)
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-[#f2f0ea]">
                    {natEq ? formatNumberCompact(natEq.kidsFedYear) : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#f2f0ea]">
                    Free dialysis treatments
                  </td>
                  <td className="py-3 px-4 font-mono-num text-[#4cc38a]">
                    ₱6,350 / session
                  </td>
                  <td className="py-3 px-4 text-[#9ea6b8]">
                    PhilHealth Circular No. 2024-0023 hemodialysis package
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-[#4cc38a]">
                    {natEq ? formatNumberCompact(natEq.dialysisSessions) : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#f2f0ea]">
                    Public school teachers (1 yr)
                  </td>
                  <td className="py-3 px-4 font-mono-num text-[#7aa8ff]">
                    ₱380,460 / year
                  </td>
                  <td className="py-3 px-4 text-[#9ea6b8]">
                    EO 64 SSL VI 2026 Teacher I (SG-11 Step 1) basic pay
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-[#7aa8ff]">
                    {natEq ? formatNumberCompact(natEq.teachersYear) : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#f2f0ea]">
                    New classrooms
                  </td>
                  <td className="py-3 px-4 font-mono-num text-[#f2f0ea]">
                    ₱2,500,000 / room
                  </td>
                  <td className="py-3 px-4 text-[#9ea6b8]">
                    Standard DepEd / DPWH public school classroom benchmark
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-[#f2f0ea]">
                    {natEq ? formatNumberCompact(natEq.classrooms) : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-[#f2f0ea]">
                    Min-wage days per family
                  </td>
                  <td className="py-3 px-4 font-mono-num text-[#fcd116]">
                    Regional daily wage
                  </td>
                  <td className="py-3 px-4 text-[#9ea6b8]">
                    2025–2026 DOLE-NWPC regional wage orders ÷ 2024 Census families
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-[#fcd116]">
                    {national
                      ? `${national.wrappedRecap.familyWorkdaysLost} days / family`
                      : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {national && (
            <div className="text-xs text-[#8e97ab] space-y-1">
              <div>
                National combined indicator (direct LGU COA spending flags{' '}
                <strong className="text-[#f2f0ea] font-mono-num">
                  {formatPesoCompact(national.coa.directSpendingFlagsPhp)}
                </strong>{' '}
                + 0% DPWH budgets{' '}
                <strong className="text-[#f2f0ea] font-mono-num">
                  {formatPesoCompact(national.dpwh.stalledBudgetPhp)}
                </strong>
                ):{' '}
                <strong className="text-[#fcd116] font-mono-num">
                  {formatPesoCompact(national.totalFlaggedAndStalledPhp)}
                </strong>
                .
              </div>
              <div>
                Shown separately: LGU property/ledger notes (
                <span className="font-mono-num text-[#f2f0ea]">
                  {formatPesoCompact(national.coa.bookkeepingNotesPhp)}
                </span>
                ) and CY 2025 NGA COA observations (
                <span className="font-mono-num text-[#f2f0ea]">
                  {formatPesoCompact(national.ngaCoa2025?.totalFlaggedPhp ?? 0)}
                </span>
                ).
              </div>
            </div>
          )}
        </section>

        {/* 5. Source File Manifest & Cryptographic Provenance */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              5. Source file manifest &amp; reference benchmarks
            </h2>
          </div>

          <p className="text-xs text-[#9ea6b8] leading-relaxed">
            Links below open the upstream dataset repository or portal page in your browser—they do not trigger automatic file downloads. Core datasets are hosted on Hugging Face by{' '}
            <a
              href="https://huggingface.co/bettergovph"
              target="_blank"
              rel="noreferrer"
              className="text-[#fcd116] underline underline-offset-2"
            >
              BetterGovPH
            </a>{' '}
            (
            <a
              href="https://huggingface.co/datasets/bettergovph/coa-audits"
              target="_blank"
              rel="noreferrer"
              className="text-[#f2f0ea] hover:text-[#fcd116] underline underline-offset-2"
            >
              coa-audits
            </a>
            ,{' '}
            <a
              href="https://huggingface.co/datasets/bettergovph/dpwh-transparency-data"
              target="_blank"
              rel="noreferrer"
              className="text-[#f2f0ea] hover:text-[#fcd116] underline underline-offset-2"
            >
              dpwh-transparency-data
            </a>
            ,{' '}
            <a
              href="https://huggingface.co/datasets/bettergovph/critical-facilities"
              target="_blank"
              rel="noreferrer"
              className="text-[#f2f0ea] hover:text-[#fcd116] underline underline-offset-2"
            >
              critical-facilities
            </a>
            ) and{' '}
            <a
              href="https://openstat.psa.gov.ph/"
              target="_blank"
              rel="noreferrer"
              className="text-[#f2f0ea] hover:text-[#fcd116] underline underline-offset-2"
            >
              PSA OpenSTAT
            </a>
            .
          </p>

          {dataset?.provenance?.files && dataset.provenance.files.length > 0 && (
            <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#0d111a] border-b border-[#f2f0ea]/[0.08] text-[#8e97ab]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Source file</th>
                    <th className="py-3 px-4 font-medium text-right">Rows</th>
                    <th className="py-3 px-4 font-medium text-right">Size</th>
                    <th className="py-3 px-4 font-medium">SHA-256</th>
                    <th className="py-3 px-4 font-medium">Cached</th>
                    <th className="py-3 px-4 font-medium text-right">Dataset page</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2f0ea]/[0.06]">
                  {dataset.provenance.files.map((item) => {
                    const browseUrl = item.url ? toBrowsableSourceUrl(item.url) : null;
                    return (
                    <tr key={item.file}>
                      <td className="py-2.5 px-4 font-mono-num text-[#f2f0ea]">
                        {item.file}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-[#9ea6b8]">
                        {item.rows ? item.rows.toLocaleString() : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-[#9ea6b8]">
                        {item.bytes ? `${(item.bytes / 1e6).toFixed(2)} MB` : '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-[#8e97ab]">
                        {item.sha256 ? item.sha256.slice(0, 12) : '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-[#9ea6b8]">
                        {item.retrievedAt ? item.retrievedAt.slice(0, 10) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {browseUrl ? (
                          <a
                            href={browseUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#fcd116] hover:underline underline-offset-4 whitespace-nowrap"
                          >
                            <span>{getSourceHostLabel(browseUrl)}</span>
                            <ArrowUpRight className="w-3 h-3" strokeWidth={1.5} />
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {dataset?.provenance?.referenceBenchmarks && (
            <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2.5 text-xs">
              <div className="font-medium text-[#f2f0ea]">
                Embedded reference benchmarks
              </div>
              <ul className="space-y-1.5 text-[#9ea6b8]">
                {dataset.provenance.referenceBenchmarks.map((bm) => (
                  <li key={bm.name} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span>
                      <strong className="text-[#f2f0ea] font-medium">{bm.name}</strong>{' '}
                      · {bm.timeframe} ({bm.note})
                    </span>
                    <a
                      href={bm.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#fcd116] hover:underline underline-offset-2 inline-flex items-center gap-1"
                    >
                      <span>Agency site</span>
                      <ArrowUpRight className="w-3 h-3" strokeWidth={1.5} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* 6. Right of Reply & Public Corrections */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              6. Right of reply &amp; primary-source corrections
            </h2>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 text-xs text-[#9ea6b8] leading-relaxed space-y-2.5">
            <p>
              Upstream COA PDFs and DPWH trackers can contain transcription
              errors, delayed status updates, or reconciled balances. Any LGU,
              agency, or citizen can submit a correction with supporting primary
              documents (e.g., COA Annual Audit Report page, DPWH Certificate of
              Completion, or official erratum)
              {BRAND.correctionsRepoUrl ? (
                <>
                  {' '}
                  via{' '}
                  <a
                    href={`${BRAND.correctionsRepoUrl}/issues`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#fcd116] underline underline-offset-2"
                  >
                    our public GitHub repository
                  </a>
                  .
                </>
              ) : (
                ' through our public GitHub repository (link will be published once live).'
              )}
            </p>
            <p>
              Read the full Transparency, Methodology &amp; Non-Accusation
              Charter on{' '}
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/privacy');
                }}
                className="text-[#fcd116] underline underline-offset-2"
              >
                Privacy &amp; transparency
              </a>
              .
            </p>
          </div>
        </section>

        {/* 7. Optional Regional Audio Credits */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Music2 className="w-4 h-4 text-[#7aa8ff]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              7. Regional audio credits &amp; open licenses
            </h2>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 text-xs text-[#9ea6b8] leading-relaxed space-y-3">
            <p>
              The story viewer includes an optional, click-activated regional
              soundtrack selector. Each 32-second loop is trimmed from an open-licensed
              or public-domain recording and self-hosted under{' '}
              <span className="font-mono-num text-[#f2f0ea]">/audio/</span> so it
              lazy-loads only when you tap play—with zero third-party requests or tracking.
            </p>
            <div className="divide-y divide-[#f2f0ea]/[0.08] border-t border-[#f2f0ea]/[0.08]">
              {Object.values(FOLK_TRACK_INFO).map((track) => (
                <div
                  key={track.src}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                >
                  <div>
                    <div className="text-[#f2f0ea] font-medium">
                      {track.title}{' '}
                      <span className="text-[#8e97ab] font-normal">
                        · {track.regionLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8e97ab]">
                      {track.artist} · {track.license}
                    </div>
                  </div>
                  <a
                    href={track.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#fcd116] hover:underline underline-offset-2 inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Wikimedia Commons</span>
                    <ArrowUpRight className="w-3 h-3" strokeWidth={1.5} />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8. Philippines-Only 2026 Year-in-Review Sources */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#fcd116]" strokeWidth={1.5} />
            <h2 className="font-heading font-semibold text-xl text-[#f2f0ea]">
              8. Philippines 2026 Year-in-Review citations (National story only)
            </h2>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 text-xs text-[#9ea6b8] leading-relaxed space-y-3">
            <p>
              The nationwide <strong className="text-[#f2f0ea]">Philippines</strong>{' '}
              Wrapped includes three additional 2026 Year-in-Review slides covering{' '}
              <span className="font-mono-num text-[#f2f0ea]">
                {PH_2026_META.coverageWindow}
              </span>{' '}
              (verified as of{' '}
              <span className="font-mono-num text-[#f2f0ea]">
                {PH_2026_META.verifiedAsOf}
              </span>
              ). These slides appear only on the national overview and are not
              attributed to any city, municipality, or province. All governance
              entries cite strictly institutional court decisions, laws, and
              docket totals—with zero personal names and no imputation of guilt
              on pending cases.
            </p>
            <div className="divide-y divide-[#f2f0ea]/[0.08] border-t border-[#f2f0ea]/[0.08]">
              {PH_2026_METHOD_SOURCES.map((row) => (
                <div key={row.category} className="py-2.5 space-y-1">
                  <div className="text-[#f2f0ea] font-medium">
                    {row.category}
                  </div>
                  <p className="text-[#9ea6b8]">{row.items}</p>
                  <div className="text-[11px] font-mono-num text-[#8e97ab]">
                    Primary sources: {row.publishers}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#f2f0ea]/[0.08] bg-[#090c13]">
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#8e97ab]">
          <div className="space-y-1">
            <div>
              {BRAND.name} · {BRAND.domain}
            </div>
            <CreatorCredit />
          </div>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/privacy');
            }}
            className="inline-flex items-center gap-1 text-[#9ea6b8] hover:text-[#f2f0ea] transition-colors"
          >
            <span>Privacy &amp; transparency</span>
            <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </a>
        </div>
      </footer>
    </div>
  );
};
