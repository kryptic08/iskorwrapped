import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  EyeOff,
  GitBranch,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type { PlacesDataset } from '../types';
import { BRAND } from '../config';
import { SiteNav, CreatorCredit, type AppRoute } from './SiteNav';

interface PrivacyTransparencyPageProps {
  dataset: PlacesDataset | null;
  onNavigate: (route: AppRoute) => void;
  onOpenNational?: () => void;
}

export const PrivacyTransparencyPage: React.FC<
  PrivacyTransparencyPageProps
> = ({ dataset, onNavigate, onOpenNational }) => {
  const ms = dataset?.summary.matchStats;

  return (
    <div className="min-h-screen bg-[#0c0f17] text-[#f2f0ea] flex flex-col">
      <SiteNav
        route="/privacy"
        onNavigate={onNavigate}
        onOpenNational={onOpenNational}
      />

      <main className="flex-1 max-w-[1040px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Header */}
        <header className="space-y-4 border-b border-[#f2f0ea]/[0.08] pb-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs text-[#8e97ab] hover:text-[#f2f0ea] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Back to ledger</span>
          </button>

          <div className="text-xs font-mono-num text-[#8e97ab]">
            /privacy · Privacy policy, transparency &amp; non-accusation charter
          </div>

          <h1 className="font-display text-4xl sm:text-6xl leading-[1.0] tracking-[-0.02em] text-[#f2f0ea]">
            Privacy and transparency charter
          </h1>

          <p className="text-base text-[#9ea6b8] max-w-[46rem] leading-relaxed">
            {BRAND.name} ({BRAND.domain}) is an independent, non-partisan
            civic-data project that organizes publicly published Philippine
            government records by geographic place—without visitor tracking and
            without profiling officials or naming private contractors.
          </p>
        </header>

        {/* Three Core Commitments */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2.5">
            <Lock className="w-4 h-4 text-[#fcd116]" strokeWidth={1.5} />
            <h2 className="text-sm font-medium text-[#f2f0ea]">
              Zero visitor tracking &amp; self-hosted fonts
            </h2>
            <p className="text-xs text-[#9ea6b8] leading-relaxed">
              We set zero advertising cookies, zero analytics pixels, zero
              third-party font CDNs, and require zero user accounts. All fonts
              and static JSON shards are served from the same origin, and your
              searches stay inside your browser tab.
            </p>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2.5">
            <EyeOff className="w-4 h-4 text-[#fcd116]" strokeWidth={1.5} />
            <h2 className="text-sm font-medium text-[#f2f0ea]">
              Place-first, zero contractor profiles
            </h2>
            <p className="text-xs text-[#9ea6b8] leading-relaxed">
              We do not create profiles of individual politicians or name
              private contractors; contractor shares use offline SHA-256 hashes.
              Verbatim COA excerpts may reference institutional offices or named
              public facilities exactly as published in official COA reports.
            </p>
          </div>

          <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-2.5">
            <ShieldCheck className="w-4 h-4 text-[#fcd116]" strokeWidth={1.5} />
            <h2 className="text-sm font-medium text-[#f2f0ea]">
              100% client-side PNG rendering
            </h2>
            <p className="text-xs text-[#9ea6b8] leading-relaxed">
              When you save a 1080×1920 {BRAND.name} image, your own browser
              renders the WebGL2 Heatwave and Canvas PNG locally in memory with
              primary-source citations baked into the footer.
            </p>
          </div>
        </section>

        {/* 6-Part Transparency, Methodology & Non-Accusation Charter */}
        <section className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] divide-y divide-[#f2f0ea]/[0.08]">
          <div className="p-6 space-y-2">
            <h2 className="font-heading font-semibold text-base text-[#f2f0ea]">
              1. Purpose &amp; non-accusation notice
            </h2>
            <p className="text-sm text-[#9ea6b8] leading-relaxed">
              Nothing on {BRAND.domain} or in its shareable graphics alleges
              corruption, criminal wrongdoing, negligence, or proven financial
              loss by any public official, government office, or private
              contractor. Every figure reflects what appears in the cited
              public dataset as of the snapshot date.
            </p>
          </div>

          <div className="p-6 space-y-2">
            <h2 className="font-heading font-semibold text-base text-[#f2f0ea]">
              2. Institutional boundaries (LGU Hall vs. National Agencies)
            </h2>
            <ul className="space-y-2 text-sm text-[#9ea6b8] list-disc pl-5 leading-relaxed">
              <li>
                <strong className="text-[#f2f0ea] font-medium">
                  COA LGU Audit Reports:
                </strong>{' '}
                Reflect the financial statements and audit observations of the
                Local Government Unit (City, Municipal, or Provincial
                Government).
              </li>
              <li>
                <strong className="text-[#f2f0ea] font-medium">
                  DPWH Project Records:
                </strong>{' '}
                Reflect national infrastructure contracts implemented by the
                Department of Public Works and Highways (typically through
                District Engineering Offices or Regional Offices) and are{' '}
                <strong className="text-[#f2f0ea] font-medium">not</strong>{' '}
                procured or controlled by the City or Municipal Hall unless
                explicitly stated.
              </li>
              <li>
                <strong className="text-[#f2f0ea] font-medium">
                  PSA &amp; DOLE Indicators:
                </strong>{' '}
                Provide regional/provincial economic context and are not
                performance metrics of any local government.
              </li>
            </ul>
          </div>

          <div className="p-6 space-y-2">
            <h2 className="font-heading font-semibold text-base text-[#f2f0ea]">
              3. How to read audit, project &amp; pattern figures
            </h2>
            <ul className="space-y-2 text-sm text-[#9ea6b8] list-disc pl-5 leading-relaxed">
              <li>
                <strong className="text-[#f2f0ea] font-medium">
                  COA audit observations ≠ missing cash:
                </strong>{' '}
                Many large COA peso figures represent balance-sheet carrying
                values (such as Property, Plant &amp; Equipment or Cash-in-Bank
                accounts requiring inventory reconciliation), not stolen or
                unspent funds. We separate <em>Direct Cash &amp; Spending Flags</em>{' '}
                from <em>Property &amp; Ledger Reconciliation Notes</em>, align
                findings to each LGU&apos;s latest opinion year, and extract
                stated variances when a finding cites both a variance and a
                total balance.
              </li>
              <li>
                <strong className="text-[#f2f0ea] font-medium">
                  DPWH contract budgets ≠ disbursed cash:
                </strong>{' '}
                Because the public DPWH Transparency mirror currently publishes{' '}
                <span className="font-mono-num text-[#f2f0ea]">₱0</span> in its{' '}
                <span className="font-mono-num text-[#f2f0ea]">amountPaid</span>{' '}
                column, all DPWH peso amounts represent{' '}
                <strong className="text-[#f2f0ea] font-medium">
                  contract budgets
                </strong>
                , not amounts paid out. A 0% progress status may reflect award
                timing, right-of-way delays, weather, or reporting lag rather
                than abandonment.
              </li>
              <li>
                <strong className="text-[#f2f0ea] font-medium">
                  Geographic matching coverage:
                </strong>{' '}
                Of{' '}
                <span className="font-mono-num text-[#f2f0ea]">
                  {ms ? ms.dpwhTotalContracts.toLocaleString() : '106,174'}
                </span>{' '}
                tracked DPWH contracts,{' '}
                <span className="font-mono-num text-[#f2f0ea]">
                  {ms
                    ? `${ms.dpwhMatchedProvinceCount.toLocaleString()} (${ms.dpwhMatchedProvinceBudgetPct}% of budget)`
                    : '103,176 (92.1% of budget)'}
                </span>{' '}
                match to provinces and{' '}
                <span className="font-mono-num text-[#f2f0ea]">
                  {ms
                    ? `${ms.dpwhMatchedLguCount.toLocaleString()} (${ms.dpwhMatchedLguBudgetPct}% of budget)`
                    : '92,395 (79.0% of budget)'}
                </span>{' '}
                match to specific cities or municipalities via DEO and scope
                text. Multi-locality or regional corridor works remain at the
                Province, Region, or National roll-up levels.
              </li>
              <li>
                <strong className="text-[#f2f0ea] font-medium">
                  Contract-band &amp; contractor share indicators:
                </strong>{' '}
                Counts in the ₱48M–₱50M / ₱95M–₱100M band and anonymized
                contractor-share percentages describe statistical distributions
                in public contract tables. They do not establish bid rigging,
                contract splitting, or any violation of procurement law.
              </li>
            </ul>
          </div>

          <div className="p-6 space-y-2">
            <h2 className="font-heading font-semibold text-base text-[#f2f0ea]">
              4. Source provenance, snapshot dates &amp; data processing
            </h2>
            <p className="text-sm text-[#9ea6b8] leading-relaxed">
              Your browser downloads the lightweight ledger index (
              <span className="font-mono-num text-[#f2f0ea]">
                /data/index.json
              </span>
              ) and fetches only the regional JSON shards (
              <span className="font-mono-num text-[#f2f0ea]">
                /data/shards/*.json
              </span>
              ) needed for places you inspect. We do not log search queries, IP
              addresses, or downloaded images. Every published snapshot embeds
              SHA-256 hashes, byte sizes, row counts, and retrieval notes on{' '}
              <a
                href="/method"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/method');
                }}
                className="text-[#fcd116] underline underline-offset-2"
              >
                /method
              </a>
              . Snapshot build dates ({dataset?.generatedAt.slice(0, 10) ?? '—'})
              are distinct from upstream publication dates. Because upstream COA
              records are machine-extracted from official PDFs, users and
              journalists should verify any excerpt against the cited COA Annual
              Audit Report filename and page number.
            </p>
          </div>

          <div id="corrections" className="p-6 space-y-2.5 scroll-mt-24">
            <h2 className="font-heading font-semibold text-base text-[#f2f0ea]">
              5. Right of reply &amp; public record correction policy
            </h2>
            <p className="text-sm text-[#9ea6b8] leading-relaxed">
              Official records can contain upstream transcription errors,
              delayed status updates, or reconciled audit balances. Any LGU,
              government agency, researcher, or citizen may submit a correction
              supported by primary public documentation (such as a cited COA
              Annual Audit Report page, a DPWH Certificate of Completion, or an
              official agency erratum).
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {BRAND.correctionsRepoUrl ? (
                <a
                  href={`${BRAND.correctionsRepoUrl}/issues`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#fcd116] text-[#080b14] text-xs font-semibold hover:bg-[#f0c50f] transition-colors"
                >
                  <GitBranch className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Submit a correction on GitHub</span>
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1a2030] border border-[#f2f0ea]/[0.12] text-xs font-medium text-[#fcd116]">
                  <GitBranch className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Public GitHub repository for corrections — link coming soon</span>
                </span>
              )}
              <span className="text-xs text-[#8e97ab]">
                Verified corrections are applied in the next scheduled snapshot
                and documented in our public Data Changelog.
              </span>
            </div>
          </div>

          <div className="p-6 space-y-2">
            <h2 className="font-heading font-semibold text-base text-[#f2f0ea]">
              6. Open data licensing
            </h2>
            <p className="text-sm text-[#9ea6b8] leading-relaxed">
              Underlying COA Annual Financial Reports, DPWH Transparency
              records, and Critical Facilities datasets are dedicated under
              Creative Commons Zero (CC0-1.0) via BetterGovPH, combined with
              official Philippine Statistics Authority (PSA OpenSTAT 2022–2026)
              surveys and DOLE-NWPC regional wage orders.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#f2f0ea]/[0.08] bg-[#090c13]">
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#8e97ab]">
          <div className="space-y-1">
            <div>{BRAND.name} · Public records, made easier to read</div>
            <CreatorCredit />
          </div>
          <a
            href="/method"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/method');
            }}
            className="inline-flex items-center gap-1 text-[#9ea6b8] hover:text-[#f2f0ea] transition-colors"
          >
            <span>Read methodology</span>
            <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </a>
        </div>
      </footer>
    </div>
  );
};
