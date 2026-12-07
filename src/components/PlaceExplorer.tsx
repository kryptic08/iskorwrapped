import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Clock,
  Database,
  Droplets,
  FileSearch,
  GraduationCap,
  HeartPulse,
  Layers,
  MapPin,
  Scale,
  Search,
  ShieldCheck,
  Trophy,
  Utensils,
  X,
} from 'lucide-react';
import type { PlaceRecord, PlaceSearchItem, PlacesDataset } from '../types';
import {
  BRAND,
  HEATWAVE_PALETTES,
  PLACE_LEVEL_LABELS,
  computeCivicEquivalents,
  formatNumberCompact,
  formatPesoCompact,
} from '../config';
import { HeatwaveStage, WeighingScaleLogo } from './ThermalVisuals';
import { SiteNav, CreatorCredit, type AppRoute } from './SiteNav';
import { AnimatePresence, motion } from 'motion/react';
import RotatingText, { type RotatingTextRef } from './RotatingText';

interface PlaceExplorerProps {
  dataset: PlacesDataset;
  onOpenWrapped: (place: PlaceRecord) => void;
  onOpenPlaceById: (id: string) => void;
  ensurePlaceLoaded: (id: string) => Promise<PlaceRecord | null>;
  onNavigate: (route: AppRoute) => void;
  isComparisonPage?: boolean;
}

type PlaceSortKey =
  | 'total'
  | 'built'
  | 'finishRate2224'
  | 'directFlags'
  | 'lguDebt'
  | 'lguSurplus'
  | 'revGrowth'
  | 'megaProjects'
  | 'workdaysLost'
  | 'frozenDays'
  | 'zombie'
  | 'thresholdCluster'
  | 'top1Repeat'
  | 'sleepingCash'
  | 'streak9Yr'
  | 'missingGps'
  | 'coaFlagged'
  | 'stalled'
  | 'unaccounted'
  | 'unliquidated'
  | 'calamity'
  | 'procurement'
  | 'disallowances'
  | 'noSatellite'
  | 'citizenReports';

const SORT_OPTIONS: { key: PlaceSortKey; label: string; short: string }[] = [
  { key: 'total', label: 'Combined direct COA flags + 0% DPWH budgets', short: 'Direct + 0% DPWH' },
  { key: 'built', label: 'Projects built (DPWH)', short: 'Projects Built' },
  { key: 'finishRate2224', label: '2022–2024 finish rate (DPWH)', short: '2022–24 Finish %' },
  { key: 'directFlags', label: 'Direct cash & spending flags (COA)', short: 'Cash / Spending' },
  { key: 'lguDebt', label: 'Public liabilities (COA)', short: 'Public Liabilities' },
  { key: 'lguSurplus', label: 'Budget surplus / deficit (COA)', short: 'Surplus / Deficit' },
  { key: 'revGrowth', label: '5-year LGU revenue growth', short: '5-Yr Growth' },
  { key: 'megaProjects', label: '₱100M+ mega-projects (DPWH)', short: '₱100M+ Works' },
  { key: 'workdaysLost', label: 'Scale in min-wage days per family', short: 'Scale Days / Family' },
  { key: 'frozenDays', label: 'Longest wait at 0% (DPWH)', short: 'Longest Wait' },
  { key: 'zombie', label: 'Earlier-year unfinished works (2022–2024)', short: 'Old Unfinished' },
  { key: 'thresholdCluster', label: 'DPWH contracts in ₱48M–₱50M / ₱95M–₱100M band', short: 'Threshold Band' },
  { key: 'top1Repeat', label: 'Top 1 anonymous contractor share', short: '1 Contractor %' },
  { key: 'sleepingCash', label: 'Ending LGU cash balance (COA)', short: 'Ending LGU Cash' },
  { key: 'streak9Yr', label: 'Years with modified audit opinions', short: 'Years Modified' },
  { key: 'missingGps', label: 'DPWH works missing GPS coordinates', short: 'No Map Pin' },
  { key: 'coaFlagged', label: 'Total COA observations (incl. accounting notes)', short: 'All COA Notes' },
  { key: 'stalled', label: 'DPWH projects at 0% progress', short: 'Stuck at 0%' },
  { key: 'unaccounted', label: 'Unreconciled accounting balances (COA)', short: 'Unreconciled' },
  { key: 'unliquidated', label: 'Unliquidated cash advances (COA)', short: 'Cash Advances' },
  { key: 'calamity', label: 'DRRM & trust fund notes (COA)', short: 'DRRM / Trust' },
  { key: 'procurement', label: 'Procurement documentation notes (COA)', short: 'Procurement Notes' },
  { key: 'disallowances', label: 'Disallowed / suspended disbursements (COA)', short: 'Disallowed / Susp.' },
  { key: 'noSatellite', label: 'DPWH works without satellite check', short: 'No Satellite Check' },
  { key: 'citizenReports', label: 'Citizen portal reports (DPWH)', short: 'Citizen Reports' },
];

function plainAuditBadge(opinion: string, cleanStreakYears = 0): string {
  const low = (opinion || '').toLowerCase();
  if (low.includes('not audited')) {
    return 'No recent audit';
  }
  if (low.includes('aggregate')) {
    return 'Aggregate summary';
  }
  if (low.includes('unmodified') || low.includes('unqualified') || low.includes('clean')) {
    return cleanStreakYears > 1
      ? `Clean audit (${cleanStreakYears} yrs)`
      : 'Clean audit';
  }
  if (low.includes('adverse') || low.includes('disclaimer')) {
    return 'Adverse / Disclaimer';
  }
  if (low.includes('qualified') || low.includes('modified')) {
    return 'Modified opinion';
  }
  return cleanStreakYears > 0 ? 'Clean audit' : 'Audited';
}

function getSortMetric(
  place: PlaceRecord,
  key: PlaceSortKey
): { raw: number; text: string } {
  switch (key) {
    case 'built':
      return {
        raw: place.dpwh.completedCount,
        text: `${place.dpwh.completedCount.toLocaleString()} built`,
      };
    case 'finishRate2224':
      return {
        raw: place.dpwh.pastYearsFinishRatePct,
        text: `${place.dpwh.pastYearsFinishRatePct}%`,
      };
    case 'directFlags':
      return {
        raw: place.coa.directSpendingFlagsPhp,
        text: formatPesoCompact(place.coa.directSpendingFlagsPhp),
      };
    case 'lguDebt':
      return {
        raw: place.coa.lguLiabilitiesPhp,
        text: formatPesoCompact(place.coa.lguLiabilitiesPhp),
      };
    case 'lguSurplus':
      return {
        raw: place.coa.lguSurplusDeficitPhp,
        text:
          place.coa.lguSurplusDeficitPhp >= 0
            ? `+${formatPesoCompact(place.coa.lguSurplusDeficitPhp)}`
            : `-${formatPesoCompact(Math.abs(place.coa.lguSurplusDeficitPhp))}`,
      };
    case 'revGrowth':
      return {
        raw: place.coa.revenueGrowth5YrPct,
        text:
          place.coa.revenueGrowth5YrPct > 0
            ? `+${place.coa.revenueGrowth5YrPct}%`
            : `${place.coa.revenueGrowth5YrPct}%`,
      };
    case 'megaProjects':
      return {
        raw: place.dpwh.megaProjectsCount,
        text: `${place.dpwh.megaProjectsCount.toLocaleString()} (${formatPesoCompact(place.dpwh.megaProjectsBudgetPhp)})`,
      };
    case 'workdaysLost':
      return {
        raw: place.wrappedRecap.familyWorkdaysLost,
        text: `${place.wrappedRecap.familyWorkdaysLost}d`,
      };
    case 'frozenDays':
      return {
        raw: place.dpwh.maxFrozenDays,
        text:
          place.dpwh.maxFrozenDays > 0
            ? `${place.dpwh.maxFrozenDays.toLocaleString()} days`
            : '0 days',
      };
    case 'zombie':
      return {
        raw: place.dpwh.zombieBudgetPhp,
        text: formatPesoCompact(place.dpwh.zombieBudgetPhp),
      };
    case 'thresholdCluster':
      return {
        raw: place.dpwh.thresholdClusterBudgetPhp,
        text: formatPesoCompact(place.dpwh.thresholdClusterBudgetPhp),
      };
    case 'top1Repeat':
      return {
        raw: place.dpwh.top1ContractorSharePct,
        text:
          place.dpwh.top1ContractorSharePct > 0
            ? `${place.dpwh.top1ContractorSharePct}%`
            : '—',
      };
    case 'sleepingCash':
      return {
        raw: place.coa.lguCashPhp,
        text: formatPesoCompact(place.coa.lguCashPhp),
      };
    case 'streak9Yr':
      return {
        raw:
          place.coa.signals.streak9YrAudited > 0
            ? place.coa.signals.streak9YrFlagged
            : place.coa.nonUnmodifiedLgus,
        text:
          place.coa.signals.streak9YrAudited > 0
            ? `${place.coa.signals.streak9YrFlagged}/${place.coa.signals.streak9YrAudited} yrs`
            : `${place.coa.nonUnmodifiedLgus} towns`,
      };
    case 'missingGps':
      return {
        raw: place.dpwh.missingGpsBudgetPhp,
        text: formatPesoCompact(place.dpwh.missingGpsBudgetPhp),
      };
    case 'coaFlagged': {
      const val =
        place.coa.flaggedPhp + (place.ngaCoa2025?.totalFlaggedPhp ?? 0);
      return { raw: val, text: formatPesoCompact(val) };
    }
    case 'stalled':
      return {
        raw: place.dpwh.stalledBudgetPhp,
        text: formatPesoCompact(place.dpwh.stalledBudgetPhp),
      };
    case 'unaccounted':
      return {
        raw: place.coa.signals.unaccountedAssetsPhp,
        text: formatPesoCompact(place.coa.signals.unaccountedAssetsPhp),
      };
    case 'unliquidated':
      return {
        raw: place.coa.signals.unliquidatedAdvancesPhp,
        text: formatPesoCompact(place.coa.signals.unliquidatedAdvancesPhp),
      };
    case 'calamity':
      return {
        raw: place.coa.signals.calamityTrustPhp,
        text: formatPesoCompact(place.coa.signals.calamityTrustPhp),
      };
    case 'procurement':
      return {
        raw: place.coa.signals.procurementPhp,
        text: formatPesoCompact(place.coa.signals.procurementPhp),
      };
    case 'disallowances':
      return {
        raw: place.coa.signals.disallowancesPhp,
        text: formatPesoCompact(place.coa.signals.disallowancesPhp),
      };
    case 'noSatellite':
      return {
        raw: place.dpwh.noSatelliteBudgetPhp,
        text: formatPesoCompact(place.dpwh.noSatelliteBudgetPhp),
      };
    case 'citizenReports':
      return {
        raw: place.dpwh.citizenReportsTotal,
        text: `${place.dpwh.citizenReportsTotal.toLocaleString()} reports`,
      };
    case 'total':
    default:
      return {
        raw: place.totalFlaggedAndStalledPhp,
        text: formatPesoCompact(place.totalFlaggedAndStalledPhp),
      };
  }
}

export const PlaceExplorer: React.FC<PlaceExplorerProps> = ({
  dataset,
  onOpenWrapped,
  onOpenPlaceById,
  ensurePlaceLoaded,
  onNavigate,
  isComparisonPage = false,
}) => {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [activeResultIndex, setActiveResultIndex] = useState(-1);
  const [browseId, setBrowseId] = useState<string>('ph-national');
  const [loadingPlace, setLoadingPlace] = useState(false);
  const [expandedFindingIdx, setExpandedFindingIdx] = useState<number | null>(null);
  const [sortKey, setSortKey] = useState<PlaceSortKey>('total');
  const [compareSearch, setCompareSearch] = useState('');
  const [compareFocused, setCompareFocused] = useState(false);
  const [heroBeat, setHeroBeat] = useState<'built' | 'public'>('built');
  const [punFlipped, setPunFlipped] = useState(false);
  const rotatingRef = useRef<RotatingTextRef>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const compareInputRef = useRef<HTMLInputElement>(null);
  const resultRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const summaryRef = useRef<HTMLElement>(null);

  const searchItems = dataset.searchIndex;

  const national = dataset.places['ph-national'];
  const currentPlace = dataset.places[browseId] || national;

  useEffect(() => {
    setExpandedFindingIdx(null);
  }, [currentPlace.id]);

  const inspectPlace = async (id: string, scrollToSummary = false) => {
    setLoadingPlace(true);
    try {
      const loaded = await ensurePlaceLoaded(id);
      if (loaded) {
        setBrowseId(id);
        if (scrollToSummary) {
          window.setTimeout(() => {
            summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 40);
        }
      }
    } finally {
      setLoadingPlace(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setHeroBeat('built');
    setPunFlipped(false);

    if (
      isComparisonPage ||
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let cancelled = false;
    let timerId: number | undefined;

    const schedule = (fn: () => void, ms: number) => {
      timerId = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
    };

    const runCycle = () => {
      schedule(() => {
        setHeroBeat('public');
        setPunFlipped(false);
        schedule(() => {
          setPunFlipped(true);
          rotatingRef.current?.next();
          schedule(() => {
            setHeroBeat('built');
            setPunFlipped(false);
            runCycle();
          }, 2300);
        }, 1200);
      }, 3200);
    };

    runCycle();

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [isComparisonPage]);

  const ancestry = useMemo(() => {
    const chain: PlaceRecord[] = [];
    let cur: PlaceRecord | undefined = currentPlace;
    while (cur) {
      chain.unshift(cur);
      cur = cur.parentId ? dataset.places[cur.parentId] : undefined;
    }
    return chain;
  }, [currentPlace, dataset.places]);

  const childPlaces = useMemo(() => {
    return currentPlace.childrenIds
      .map((cid) => dataset.places[cid])
      .filter((p): p is PlaceRecord => Boolean(p))
      .sort(
        (a, b) =>
          getSortMetric(b, sortKey).raw - getSortMetric(a, sortKey).raw ||
          b.totalFlaggedAndStalledPhp - a.totalFlaggedAndStalledPhp
      );
  }, [currentPlace, dataset.places, sortKey]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return searchItems
      .filter((p) => {
        const hay = `${p.name} ${p.breadcrumb.join(' ')} ${p.level}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
      .sort((a, b) => {
        const aExact = a.name.toLowerCase().startsWith(q) ? 1 : 0;
        const bExact = b.name.toLowerCase().startsWith(q) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return b.totalFlaggedAndStalledPhp - a.totalFlaggedAndStalledPhp;
      })
      .slice(0, 5);
  }, [query, searchItems]);

  const placeOptions: PlaceSearchItem[] = useMemo(
    () =>
      query.trim()
        ? searchResults
        : searchItems
            .filter(
              (place) =>
                place.level === 'province' ||
                place.level === 'city' ||
                place.level === 'municipality'
            )
            .sort((a, b) => a.name.localeCompare(b.name))
            .slice(0, 5),
    [query, searchResults, searchItems]
  );

  const dismissKeyboard = () => {
    inputRef.current?.blur();
    compareInputRef.current?.blur();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const selectSearchResult = (place: PlaceSearchItem) => {
    dismissKeyboard();
    setQuery('');
    setFocused(false);
    setBrowseOpen(false);
    onOpenPlaceById(place.id);
  };

  const compareMatches = useMemo(() => {
    const q = compareSearch.trim().toLowerCase();
    if (!q) return [];
    return searchItems
      .filter((place) => {
        const hay = `${place.name} ${place.breadcrumb.join(' ')} ${place.psgcCode ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const aExact = a.name.toLowerCase().startsWith(q) ? 1 : 0;
        const bExact = b.name.toLowerCase().startsWith(q) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return b.totalFlaggedAndStalledPhp - a.totalFlaggedAndStalledPhp;
      })
      .slice(0, 6);
  }, [compareSearch, searchItems]);

  const { life, infra, dpwh, coa, wrappedRecap, placeTwin } = currentPlace;
  const coaSignals = coa.signals;
  const currentCoaCombined = coa.flaggedPhp;
  const eq = computeCivicEquivalents(currentPlace.totalFlaggedAndStalledPhp);

  const totProj = Math.max(1, dpwh.totalProjects);
  const compPct = Math.round((dpwh.completedCount / totProj) * 1000) / 10;
  const stallPct = Math.round((dpwh.stalledCount / totProj) * 1000) / 10;
  const ongoingPct = Math.max(
    0,
    Math.round((100 - compPct - stallPct) * 10) / 10
  );

  const roadsAndBridgesBuilt = infra.roadsBuilt + infra.bridgesBuilt;
  const clinicsAndWaterBuilt = infra.healthBuilt + infra.waterBuilt;
  const dpwhTrend = dpwh.yearlyTrend || [];
  const maxDpwhYearPhp = Math.max(1, ...dpwhTrend.map((pt) => pt.budgetPhp));

  const topPerformingCities =
    national.nationalHighlights?.topPerformingCities.slice(0, 5) ?? [];
  const topMoneyLeftCities =
    national.nationalHighlights?.topMoneyLeftCities.slice(0, 5) ?? [];
  const topStalledDpwhCities =
    national.nationalHighlights?.topStalledDpwhCities?.slice(0, 5) ?? [];

  const childLevelLabel =
    currentPlace.level === 'national'
      ? 'Island groups'
      : currentPlace.level === 'island'
      ? 'Regions'
      : currentPlace.level === 'region'
      ? 'Provinces'
      : 'Cities and towns';

  const activeSortOption =
    SORT_OPTIONS.find((o) => o.key === sortKey) ?? SORT_OPTIONS[0];

  return (
    <div className="min-h-screen bg-[#0c0f17] text-[#f2f0ea] flex flex-col">
      <SiteNav
        route={isComparisonPage ? '/compare' : '/'}
        onNavigate={onNavigate}
        onOpenNational={() => onOpenWrapped(national)}
      />

      {/* SECTION 1: HERO & LIVE 9:16 WRAPPED PREVIEW */}
      {!isComparisonPage && <section className="border-b border-[#f2f0ea]/[0.08] bg-[#090c13]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center">
          {/* Left Column: Plain-English Headline + Search + Primary Action */}
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-mono-num text-[#8e97ab]">
              Philippine public records Wrapped ·{' '}
              {dataset.summary.totalPlaces.toLocaleString()} places · COA CY{' '}
              2017–2025 &amp; DPWH FY 2022–2025 (data ended{' '}
              {dataset.timeframes?.dpwhSnapshotCutoff === '2026-01-14'
                ? 'Jan 2026'
                : dataset.timeframes?.dpwhSnapshotCutoff ?? 'Jan 2026'}
              , not live status)
            </div>

            <h1 className="font-display text-4xl sm:text-6xl xl:text-[68px] leading-[1.02] tracking-[-0.02em] text-[#f2f0ea] grid">
              {/* Height-reserving invisible line to prevent layout shift across title beats */}
              <span
                aria-hidden="true"
                className="col-start-1 row-start-1 invisible pointer-events-none select-none"
              >
                From the data available to the public—{'{Place}'}{' '}
                <span className="inline-flex py-[0.1em] px-[0.28em]">
                  IskorWrapped?
                </span>
              </span>

              <AnimatePresence mode="wait" initial={false}>
                {heroBeat === 'built' ? (
                  <motion.span
                    key="built"
                    initial={{ y: 18, opacity: 0, filter: 'blur(6px)' }}
                    animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                    exit={{ y: -16, opacity: 0, filter: 'blur(6px)' }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    className="col-start-1 row-start-1"
                  >
                    What your town built—and what money got left hanging
                  </motion.span>
                ) : (
                  <motion.span
                    key="public"
                    initial={{ y: 18, opacity: 0, filter: 'blur(6px)' }}
                    animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                    exit={{ y: -16, opacity: 0, filter: 'blur(6px)' }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    className="col-start-1 row-start-1"
                  >
                    From the data available to the public—
                    <span className="text-[#9ea6b8]">{'{Place}'}</span>{' '}
                    <RotatingText
                      ref={rotatingRef}
                      texts={['IskorWrapped?', 'See the Score.']}
                      auto={false}
                      loop={false}
                      effect="flip"
                      direction="up"
                      staggerDuration={0.022}
                      staggerFrom="first"
                      highlight
                      highlightColor={punFlipped ? '#4cc38a' : '#fcd116'}
                      mainClassName="inline-flex align-baseline transition-colors duration-200"
                    />
                  </motion.span>
                )}
              </AnimatePresence>
            </h1>

            <p className="text-base sm:text-lg text-[#9ea6b8] max-w-[39rem] leading-relaxed">
              Pick the Philippines, a province, city, or town to see what got
              built, what showed 0% in the DPWH snapshot, and what state
              auditors asked offices to explain—plus what those amounts look
              like in everyday public needs
            </p>

            {/* Search Control */}
            <div className="relative max-w-[39rem]">
              <div
                className={`flex items-center h-12 rounded-xl bg-[#131824] border transition-colors ${
                  focused
                    ? 'border-[#fcd116]'
                    : 'border-[#f2f0ea]/[0.12] hover:border-[#f2f0ea]/[0.20]'
                }`}
              >
                <Search
                  className="w-4 h-4 text-[#8e97ab] ml-4 shrink-0"
                  strokeWidth={1.5}
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setTimeout(() => setFocused(false), 180)}
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={focused && (query.trim().length > 0 || browseOpen)}
                  aria-controls="place-search-options"
                  aria-activedescendant={placeOptions[activeResultIndex] ? `place-option-${placeOptions[activeResultIndex].id}` : undefined}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveResultIndex(-1);
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && placeOptions.length > 0) {
                      e.preventDefault();
                      setFocused(true);
                      setBrowseOpen(true);
                      setActiveResultIndex((index) => {
                        const next = e.key === 'ArrowDown'
                          ? index < 0 ? 0 : (index + 1) % placeOptions.length
                          : index < 0 ? placeOptions.length - 1 : (index - 1 + placeOptions.length) % placeOptions.length;
                        requestAnimationFrame(() => resultRefs.current[next]?.scrollIntoView({ block: 'nearest' }));
                        return next;
                      });
                    } else if (e.key === 'Enter' && placeOptions.length > 0 && (query.trim() || browseOpen)) {
                      e.preventDefault();
                      selectSearchResult(placeOptions[activeResultIndex] ?? placeOptions[0]);
                    } else if (e.key === 'Escape') {
                      setBrowseOpen(false);
                    }
                  }}
                  placeholder="Search a province, city, or town"
                  aria-label="Search Philippine place"
                  className="w-full h-full bg-transparent px-3 text-sm text-[#f2f0ea] placeholder:text-[#8e97ab] focus:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="w-8 h-8 mr-2 rounded-md text-[#8e97ab] hover:text-[#f2f0ea] hover:bg-[#1a2030] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                ) : null}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setBrowseOpen((open) => !open);
                    setFocused(true);
                    inputRef.current?.focus();
                  }}
                  aria-label={browseOpen ? 'Hide place list' : 'Show place list'}
                  aria-expanded={browseOpen}
                  className="h-9 w-9 mr-1 rounded-lg text-[#9ea6b8] hover:text-[#f2f0ea] hover:bg-[#1a2030] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform ${browseOpen ? 'rotate-180' : ''}`} strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => query.trim() && placeOptions.length > 0 && selectSearchResult(placeOptions[activeResultIndex] ?? placeOptions[0])}
                  aria-label="Open the first matching place"
                  disabled={!query.trim() || searchResults.length === 0}
                  className="h-9 w-9 mr-1 rounded-lg bg-[#fcd116] text-[#080b14] hover:bg-[#f0c50f] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              {focused && (query.trim().length > 0 || browseOpen) && (
                <div className="absolute left-0 right-0 mt-2 w-full min-w-0 max-w-full rounded-xl bg-[#131824] border border-[#f2f0ea]/[0.14] shadow-[0_20px_50px_rgba(0,0,0,0.65)] overflow-x-hidden overflow-y-visible z-40">
                  {placeOptions.length > 0 ? (
                    <ul id="place-search-options" role="listbox" className="divide-y divide-[#f2f0ea]/[0.06] min-w-0">
                      {placeOptions.map((place, index) => (
                        <li key={place.id} className="min-w-0">
                          <div className={`min-w-0 px-4 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 transition-colors ${index === activeResultIndex ? 'bg-[#1a2030]' : 'hover:bg-[#1a2030]'}`}>
                            <button
                              ref={(node) => { resultRefs.current[index] = node; }}
                              id={`place-option-${place.id}`}
                              type="button"
                              role="option"
                              aria-selected={index === activeResultIndex}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setActiveResultIndex(index)}
                              onClick={() => {
                                selectSearchResult(place);
                              }}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-sm font-medium text-[#f2f0ea] truncate">
                                  {place.name}
                                </span>
                                <span className="text-xs font-mono-num text-[#8e97ab] shrink-0">
                                  {PLACE_LEVEL_LABELS[place.level]}
                                </span>
                              </div>
                              <div className="text-xs text-[#8e97ab] mt-0.5 break-words">
                                {place.breadcrumb.join(' › ')} ·{' '}
                                <span className="text-[#fcd116]">
                                  {place.personaTitle}
                                </span>
                              </div>
                            </button>
                            <div className="flex items-center justify-between sm:justify-end gap-3 min-w-0 sm:shrink-0">
                              <div className="text-left sm:text-right font-mono-num min-w-0">
                                <div className="text-xs text-[#fcd116]">
                                  {formatPesoCompact(place.directSpendingFlagsPhp)} direct · {formatPesoCompact(place.dpwhStalledBudgetPhp)} 0% DPWH
                                </div>
                                <div className="text-[10.5px] text-[#8e97ab]">
                                  COA CY {place.coaLatestYear} · not proven loss
                                </div>
                              </div>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => selectSearchResult(place)}
                                className="h-7 px-2.5 rounded-md bg-[#fcd116] text-[#080b14] text-xs font-medium hover:bg-[#f0c50f] transition-colors cursor-pointer"
                              >
                                Wrapped
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4 text-sm text-[#8e97ab]">
                      No place matched &ldquo;{query.trim()}&rdquo;
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Primary + Secondary actions */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onOpenWrapped(currentPlace)}
                className="h-11 px-5 rounded-lg bg-[#fcd116] hover:bg-[#f0c50f] active:scale-[0.98] text-[#080b14] text-sm font-medium inline-flex items-center gap-2 transition-[background-color,transform] cursor-pointer"
              >
                <span>Open {currentPlace.name} Wrapped</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <a
                href="/compare"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/compare');
                }}
                className="h-11 px-4 rounded-lg bg-[#131824] hover:bg-[#1a2030] border border-[#f2f0ea]/[0.12] text-sm font-medium text-[#f2f0ea] inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Compare places</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
              </a>
            </div>
          </div>

          {/* Right Column: Sleek, Open 9:16 Wrapped Preview Card */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end gap-2">
            <button
              type="button"
              onClick={() => onOpenWrapped(currentPlace)}
              className="group relative w-full max-w-[336px] aspect-[9/16] rounded-2xl overflow-hidden bg-[#080b14] border border-[#f2f0ea]/[0.14] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fcd116]"
            >
              <HeatwaveStage
                palette={HEATWAVE_PALETTES[0]}
                variant="preview"
                shape="question"
              />

              <div className="relative z-10 h-full p-5 flex flex-col justify-between">
                {/* Card Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <WeighingScaleLogo className="w-4 h-4" color="#fcd116" />
                    <span className="font-heading font-semibold text-xs text-[#f2f0ea]">
                      {BRAND.name}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-num text-white/75">
                    {BRAND.domain}
                  </span>
                </div>

                {/* Open Focal Space */}
                <div className="my-auto pt-12 pb-3 space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#090d17]/75 border border-[#fcd116]/45 text-[11px] font-mono-num text-[#fcd116] font-medium backdrop-blur-sm">
                    <Award className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span>{wrappedRecap.personaTitle}</span>
                  </div>
                  <div className="font-display text-[42px] leading-[0.94] text-white">
                    {currentPlace.name}
                  </div>
                  <div className="text-xs text-white/85">
                    {dpwh.pastYearsFinishRatePct}% of 2022–2024 projects finished ·{' '}
                    {wrappedRecap.familyWorkdaysLost} workdays/family
                  </div>
                </div>

                {/* Clean 2-Metric Comparison + CTA */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-[#090d17]/85 border border-white/14 p-3 backdrop-blur-md">
                      <div className="text-[11px] font-medium text-[#4cc38a]">
                        Built (2022–25)
                      </div>
                      <div className="mt-0.5 font-display text-3xl leading-[0.92] text-white">
                        {dpwh.completedCount.toLocaleString()}
                      </div>
                      <div className="mt-1 text-[11px] text-white/75">
                        public projects
                      </div>
                    </div>

                    <div
                      className="rounded-xl border border-[#ce1126]/55 p-3 backdrop-blur-md"
                      style={{ backgroundColor: 'rgba(130, 16, 30, 0.56)' }}
                    >
                      <div className="text-[11px] font-medium text-[#fcd116]">
                        Direct COA + 0% DPWH
                      </div>
                      <div className="mt-0.5 font-display text-3xl leading-[0.92] text-[#fcd116]">
                        {formatPesoCompact(currentPlace.totalFlaggedAndStalledPhp)}
                      </div>
                      <div className="mt-1 text-[11px] text-white/80">
                        {formatPesoCompact(dpwh.stalledBudgetPhp)} at 0% · CY {coa.latestYear}
                      </div>
                    </div>
                  </div>

                  <div className="w-full rounded-xl bg-[#fcd116] px-3.5 py-2.5 flex items-center justify-between text-[#080b14] text-xs font-semibold">
                    <span>
                      {currentPlace.level === 'national'
                        ? 'Open 9-slide PH Wrapped'
                        : 'Open 6-slide Wrapped'}
                    </span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                    />
                  </div>
                  <div className="text-[9.5px] font-mono-num text-white/65 text-center leading-tight">
                    COA to CY {coa.latestYear} · DPWH as of Jan 2026 (not live status)
                  </div>
                </div>
              </div>
            </button>

            <div className="w-full max-w-[336px] text-[11px] font-mono-num text-[#8e97ab] text-right">
              LGU COA CY {coa.latestYear} · National DPWH FY 2022–2025 · Excludes asset book values
            </div>
          </div>
        </div>
      </section>}

      {/* HOME BAND 2: LIVE PLACE RECAP SNAPSHOT */}
      {!isComparisonPage && (
        <section className="border-b border-[#f2f0ea]/[0.08] bg-[#0c0f17]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-xs font-mono-num text-[#fcd116]">
                  2026 Edition snapshot · {currentPlace.name}
                </div>
                <h2 className="font-heading font-semibold text-2xl text-[#f2f0ea] tracking-[-0.01em] mt-0.5">
                  The numbers behind the Wrapped
                </h2>
              </div>
              <a
                href="/compare"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/compare');
                }}
                className="text-xs font-medium text-[#fcd116] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                <span>Compare all {dataset.summary.totalPlaces.toLocaleString()} places &amp; city rankings</span>
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Built & Finished */}
              <div className="rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#8e97ab]">
                  <span>National DPWH works</span>
                  <span className="font-mono-num text-[#4cc38a]">FY 2022–2025</span>
                </div>
                <div className="font-display text-4xl leading-none text-white">
                  {dpwh.completedCount.toLocaleString()}
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  {formatPesoCompact(dpwh.completedBudgetPhp)} finished ·{' '}
                  <strong className="text-[#4cc38a] font-medium">
                    {dpwh.pastYearsFinishRatePct}%
                  </strong>{' '}
                  of 2022–2024 projects done ·{' '}
                  {dpwh.matchedLguBudgetPct !== undefined && dpwh.matchedLguBudgetPct < 100
                    ? `${dpwh.matchedLguBudgetPct}% matched to LGUs`
                    : `Avg ${formatPesoCompact(dpwh.avgProjectBudgetPhp)}`}
                </p>
              </div>

              {/* 2. State Audits */}
              <div className="rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#8e97ab]">
                  <span>LGU COA audit observations</span>
                  <span className="font-mono-num text-[#fcd116]">CY {coa.latestYear}</span>
                </div>
                <div className="font-display text-4xl leading-none text-[#fcd116]">
                  {formatPesoCompact(coa.directSpendingFlagsPhp)}
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  Direct cash &amp; spending flags (
                  {coa.findingsYear ? `CY ${coa.findingsYear}` : `0 in CY ${coa.latestYear}`}) ·{' '}
                  <strong className="text-[#f2f0ea] font-medium">
                    {formatPesoCompact(coa.bookkeepingNotesPhp)}
                  </strong>{' '}
                  separate asset &amp; ledger notes
                </p>
              </div>

              {/* 3. Local Budgets & Debt */}
              <div className="rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#8e97ab]">
                  <span>Local budget &amp; liabilities</span>
                  <span className="font-mono-num text-[#9ea6b8]">
                    CY {coa.financeYear ?? coa.latestYear}
                  </span>
                </div>
                <div className="font-display text-4xl leading-none text-[#f2f0ea]">
                  {formatPesoCompact(coa.lguRevenuePhp)}
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  Collected (+{coa.revenueGrowth5YrPct}% vs 2021) ·{' '}
                  {coa.budgetSpendRatePct}% spent · Liabilities{' '}
                  <strong className="text-[#f2f0ea] font-medium">
                    ₱{Math.round(coa.debtPerResidentPhp).toLocaleString()}
                  </strong>{' '}
                  per resident
                </p>
              </div>

              {/* 4. What that could have been used for */}
              <div className="rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#8e97ab]">
                  <span>Scale equivalent</span>
                  <span className="font-mono-num text-[#7aa8ff]">Direct + 0%</span>
                </div>
                <div className="font-display text-4xl leading-none text-[#7aa8ff]">
                  {formatNumberCompact(eq.classrooms)}
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  Classrooms equivalent ({formatPesoCompact(currentPlace.totalFlaggedAndStalledPhp)} direct COA + 0% DPWH, excl. property notes; not cash to spend)
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* HOME BAND 3: HOW WE GATHER & CHECK THESE RECORDS (PROVENANCE & DISCLAIMER) */}
      {!isComparisonPage && (
        <section className="bg-[#090c13]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-xs font-mono-num text-[#4cc38a]">
                  Data sourcing &amp; factual disclaimer
                </div>
                <h2 className="font-heading font-semibold text-2xl text-[#f2f0ea] tracking-[-0.01em] mt-0.5">
                  How we gather &amp; verify public records
                </h2>
              </div>
              <span className="text-xs font-mono-num text-[#8e97ab]">
                Snapshot: {dataset.generatedAt.slice(0, 10)} · {dataset.provenance?.files?.length ?? 7} verified files
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#f2f0ea]">
                  <Database className="w-4 h-4 text-[#8e97ab]" strokeWidth={1.5} />
                  <span>1. Official public datasets</span>
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  Commission on Audit Annual Financial Reports (CY 2017–2025), DPWH public works trackers (FY 2022–2025), 2024 PSA Census, and DOLE wage orders.
                </p>
              </div>

              <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#f2f0ea]">
                  <FileSearch className="w-4 h-4 text-[#8e97ab]" strokeWidth={1.5} />
                  <span>2. Automated sanity checks</span>
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  Separates direct cash/spending flags from property book-value notes, filters OCR unit outliers, excludes ₱0 early 2026 placeholders from stalls, and keeps COA PDF page citations.
                </p>
              </div>

              <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#f2f0ea]">
                  <ShieldCheck className="w-4 h-4 text-[#8e97ab]" strokeWidth={1.5} />
                  <span>3. Institutional boundaries</span>
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  LGU COA reports cover city/town halls; DPWH projects are national-agency works. Zero private firms are named—contractor shares use offline hashes.
                </p>
              </div>

              <div className="rounded-xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#f2f0ea]">
                  <Scale className="w-4 h-4 text-[#8e97ab]" strokeWidth={1.5} />
                  <span>4. Public records, not a verdict</span>
                </div>
                <p className="text-xs text-[#9ea6b8] leading-relaxed">
                  State audit notes and 0% progress counts reflect what official reports publish—they do not establish legal guilt, misuse, or proven cash loss on their own.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#9ea6b8]">
              <span>
                Why CY 2025 audits &amp; 2022–2025 works? Official 2026 COA audits are not yet published and early 2026 DPWH rows are ₱0 placeholders.
              </span>
              <div className="flex items-center gap-4">
                <a
                  href="/method"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/method');
                  }}
                  className="text-[#fcd116] hover:underline underline-offset-4 inline-flex items-center gap-1"
                >
                  <span>Full methodology &amp; file manifest</span>
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
                <a
                  href="/privacy#corrections"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }}
                  className="hover:text-[#f2f0ea] transition-colors"
                >
                  Submit a correction
                </a>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }}
                  className="hover:text-[#f2f0ea] transition-colors"
                >
                  Privacy &amp; transparency
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {isComparisonPage && (
        <section className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-2">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-2xl">
              <div className="text-xs font-mono-num text-[#fcd116]">Explore the ledger</div>
              <h1 className="mt-1.5 font-display text-4xl sm:text-5xl leading-[0.98] text-[#f2f0ea]">Compare places</h1>
              <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#9ea6b8]">
                Compare national DPWH project progress (FY 2022–2025), LGU state audits (COA CY 2017–2025), and local budgets across {dataset.summary.totalPlaces.toLocaleString()} places
              </p>
            </div>

            {/* Quick Place Finder on /compare */}
            <div className="relative w-full lg:w-[360px] shrink-0">
              <div className="flex items-center h-11 rounded-xl bg-[#131824] border border-[#f2f0ea]/[0.12] focus-within:border-[#fcd116] transition-colors">
                <Search className="w-4 h-4 text-[#8e97ab] ml-3.5 shrink-0" strokeWidth={1.5} />
                <input
                  ref={compareInputRef}
                  type="text"
                  value={compareSearch}
                  onFocus={() => setCompareFocused(true)}
                  onBlur={() => setTimeout(() => setCompareFocused(false), 180)}
                  onChange={(e) => setCompareSearch(e.target.value)}
                  placeholder="Jump to a city, province, or town"
                  aria-label="Jump to place on compare page"
                  className="w-full h-full bg-transparent px-3 text-sm text-[#f2f0ea] placeholder:text-[#8e97ab] focus:outline-none"
                />
                {compareSearch && (
                  <button
                    type="button"
                    onClick={() => setCompareSearch('')}
                    aria-label="Clear compare search"
                    className="w-8 h-8 mr-1.5 rounded-md text-[#8e97ab] hover:text-[#f2f0ea] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                )}
              </div>

              {compareFocused && compareSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-[#131824] border border-[#f2f0ea]/[0.14] shadow-2xl overflow-hidden z-40">
                  {compareMatches.length > 0 ? (
                    <ul className="divide-y divide-[#f2f0ea]/[0.06]">
                      {compareMatches.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              dismissKeyboard();
                              void inspectPlace(m.id, true);
                              setCompareSearch('');
                              setCompareFocused(false);
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#1a2030] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#f2f0ea] truncate">{m.name}</div>
                              <div className="text-xs text-[#8e97ab] truncate">{m.breadcrumb.join(' › ')}</div>
                            </div>
                            <span className="text-xs font-mono-num text-[#fcd116] shrink-0">
                              {PLACE_LEVEL_LABELS[m.level]}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-3 text-xs text-[#8e97ab]">
                      No place matched &ldquo;{compareSearch.trim()}&rdquo;
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {isComparisonPage && <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* SECTION 2A: NATIONWIDE HIGHLIGHTS LEADERBOARD (SHOWN WHEN VIEWING PHILIPPINES) */}
        {currentPlace.level === 'national' &&
          (topPerformingCities.length > 0 || topMoneyLeftCities.length > 0) && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-num text-[#fcd116]">
                    Nationwide city highlights
                  </div>
                  <h2 className="font-heading font-semibold text-2xl text-[#f2f0ea] tracking-[-0.01em] mt-0.5">
                    Cities getting things built vs. cities with the most money
                    left hanging
                  </h2>
                </div>
                <div className="text-xs text-[#8e97ab]">
                  Click any city to inspect its full record or open its Wrapped
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Left Card: Top Performing Cities */}
                <div className="rounded-2xl bg-[#111520] border border-[#4cc38a]/25 overflow-hidden flex flex-col">
                  <div className="px-5 py-4 border-b border-[#f2f0ea]/[0.08] bg-[#0e151f] flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Trophy
                          className="w-4 h-4 text-[#4cc38a] shrink-0"
                          strokeWidth={1.75}
                        />
                        <h3 className="font-heading font-semibold text-lg text-[#f2f0ea]">
                          Top Performing Cities
                        </h3>
                      </div>
                      <p className="text-xs text-[#9ea6b8]">
                        Cities finishing a high share of public projects with
                        clean state audits
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-num text-[#4cc38a] shrink-0">
                      Top 5
                    </span>
                  </div>

                  <ul className="divide-y divide-[#f2f0ea]/[0.06] flex-1">
                    {topPerformingCities.map((city, idx) => {
                      return (
                        <li
                          key={city.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#161c2a] transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-[#4cc38a]/15 border border-[#4cc38a]/35 text-[#4cc38a] font-mono-num text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <span className="font-medium text-sm text-[#f2f0ea]">
                                  {city.name}
                                </span>
                                <span className="text-xs text-[#8e97ab]">
                                  {city.contextLabel}
                                </span>
                              </div>
                              <div className="text-xs font-mono-num text-[#9ea6b8] mt-0.5">
                                <span className="text-[#f2f0ea]">
                                  {city.builtCount.toLocaleString()} built
                                </span>{' '}
                                ·{' '}
                                <span className="text-[#4cc38a]">
                                  {city.finishRatePct}% finished
                                </span>{' '}
                                · {plainAuditBadge(city.coaOpinion, city.cleanStreakYears)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 pl-9 sm:pl-0">
                            <button
                              type="button"
                              onClick={() => void inspectPlace(city.id, true)}
                              className="h-8 px-2.5 rounded-md bg-[#1a2030] hover:bg-[#232b40] border border-[#f2f0ea]/[0.10] text-xs text-[#f2f0ea] transition-colors cursor-pointer"
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenPlaceById(city.id)}
                              className="h-8 px-2.5 rounded-md bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] text-xs font-medium transition-colors cursor-pointer"
                            >
                              Wrapped
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Right Card: Highest Direct Flags + 0% DPWH */}
                <div className="rounded-2xl bg-[#111520] border border-[#ff7a86]/25 overflow-hidden flex flex-col">
                  <div className="px-5 py-4 border-b border-[#f2f0ea]/[0.08] bg-[#191119] flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className="w-4 h-4 text-[#ff7a86] shrink-0"
                          strokeWidth={1.75}
                        />
                        <h3 className="font-heading font-semibold text-lg text-[#f2f0ea]">
                          Highest Direct Flags + 0% Works
                        </h3>
                      </div>
                      <p className="text-xs text-[#9ea6b8]">
                        Direct COA spending flags + 0% DPWH budgets (excludes PPE book values)
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-num text-[#ff7a86] shrink-0">
                      Top 5
                    </span>
                  </div>

                  <ul className="divide-y divide-[#f2f0ea]/[0.06] flex-1">
                    {topMoneyLeftCities.map((city, idx) => {
                      return (
                        <li
                          key={city.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#161c2a] transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-[#ce1126]/20 border border-[#ff7a86]/35 text-[#ff7a86] font-mono-num text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <span className="font-medium text-sm text-[#f2f0ea]">
                                  {city.name}
                                </span>
                                <span className="text-xs text-[#8e97ab]">
                                  {city.contextLabel}
                                </span>
                              </div>
                              <div className="text-xs font-mono-num text-[#9ea6b8] mt-0.5">
                                <span className="text-[#fcd116] font-semibold">
                                  {formatPesoCompact(city.moneyLeftHangingPhp)}
                                </span>{' '}
                                · {plainAuditBadge(city.coaOpinion || '')} ·{' '}
                                <span className="text-[#ff7a86]">
                                  {city.stalledCount.toLocaleString()} at 0%
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 pl-9 sm:pl-0">
                            <button
                              type="button"
                              onClick={() => void inspectPlace(city.id, true)}
                              className="h-8 px-2.5 rounded-md bg-[#1a2030] hover:bg-[#232b40] border border-[#f2f0ea]/[0.10] text-xs text-[#f2f0ea] transition-colors cursor-pointer"
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenPlaceById(city.id)}
                              className="h-8 px-2.5 rounded-md bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] text-xs font-medium transition-colors cursor-pointer"
                            >
                              Wrapped
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </section>
          )}

        {/* SECTION 2B: BY-PLACE LAYMAN SUMMARY + PLACE TWIN + HUMAN COST */}
        <section ref={summaryRef} className="space-y-5 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="text-xs font-mono-num text-[#8e97ab]">
                {currentPlace.breadcrumb.join(' › ')} ·{' '}
                <span className="text-[#fcd116] font-semibold">
                  {wrappedRecap.personaTitle}
                </span>
                {wrappedRecap.peerCount > 1 && (
                  <span>
                    {' '}
                    · Rank #{wrappedRecap.perCapitaRank} of{' '}
                    {wrappedRecap.peerCount} peers (per person)
                  </span>
                )}
              </div>
              <h2 className="font-heading font-semibold text-2xl text-[#f2f0ea] tracking-[-0.01em] mt-0.5">
                {currentPlace.name} at a glance
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {currentPlace.level !== 'national' && (
                <button
                  type="button"
                  onClick={() => setBrowseId('ph-national')}
                  className="h-9 px-3 rounded-lg bg-[#131824] hover:bg-[#1a2030] border border-[#f2f0ea]/[0.12] text-xs text-[#9ea6b8] hover:text-[#f2f0ea] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Back to Philippines</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenWrapped(currentPlace)}
                className="h-9 px-3.5 rounded-lg bg-[#131824] hover:bg-[#1a2030] border border-[#fcd116]/35 text-xs font-medium text-[#fcd116] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Open 6-slide Wrapped</span>
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* TWO-COLUMN LEAD SUMMARY: WHAT GOT BUILT vs MONEY LEFT HANGING */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Lead Statement Card: "[Place] built [N] public projects" */}
            <div className="lg:col-span-6 rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4cc38a]">
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                    <span>National DPWH works in {currentPlace.name} (FY 2022–2025)</span>
                  </span>
                  <span className="text-xs font-mono-num text-[#8e97ab]">
                    {dpwh.totalProjects.toLocaleString()} contracts
                    {dpwh.matchedLguBudgetPct !== undefined && dpwh.matchedLguBudgetPct < 100
                      ? ` · ${dpwh.matchedLguBudgetPct}% matched to LGUs`
                      : ''}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-4xl sm:text-[42px] leading-[1.0] tracking-[-0.015em] text-[#f2f0ea]">
                    {currentPlace.name} built{' '}
                    <span className="text-[#4cc38a]">
                      {dpwh.completedCount.toLocaleString()}
                    </span>{' '}
                    public projects
                  </h3>
                  <p className="mt-2 text-sm text-[#9ea6b8]">
                    worth{' '}
                    <strong className="text-[#f2f0ea] font-mono-num">
                      {formatPesoCompact(dpwh.completedBudgetPhp)}
                    </strong>{' '}
                    ·{' '}
                    <strong className="text-[#4cc38a] font-mono-num">
                      {dpwh.pastYearsFinishRatePct}% finish rate
                    </strong>{' '}
                    <span className="text-xs text-[#8e97ab]">
                      (projects funded 2022–2024)
                    </span>
                  </p>
                </div>

                {/* Plain Project Status Bar */}
                <div>
                  <div className="h-2.5 rounded-full bg-[#1a2030] overflow-hidden flex">
                    <div
                      className="h-full bg-[#4cc38a]"
                      style={{ width: `${compPct}%` }}
                    />
                    <div
                      className="h-full bg-[#0038a8]"
                      style={{ width: `${ongoingPct}%` }}
                    />
                    <div
                      className="h-full bg-[#ce1126]"
                      style={{
                        width: `${Math.max(
                          dpwh.stalledCount > 0 ? 3 : 0,
                          stallPct
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[11px] font-mono-num text-[#8e97ab] mt-1.5">
                    <span>
                      Finished {compPct}% · In progress {ongoingPct}%
                    </span>
                    <span className="text-[#ff7a86]">
                      Stuck at 0%: {stallPct}%
                    </span>
                  </div>
                </div>
              </div>

              {/* 4 Plain Built Categories */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8e97ab]">
                    <MapPin className="w-3.5 h-3.5 text-[#fcd116]" strokeWidth={1.5} />
                    <span>Roads &amp; Bridges</span>
                  </div>
                  <div className="mt-1.5 font-display text-3xl leading-none text-[#f2f0ea]">
                    {roadsAndBridgesBuilt.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8e97ab]">
                    <Droplets className="w-3.5 h-3.5 text-[#7aa8ff]" strokeWidth={1.5} />
                    <span>Flood Walls</span>
                  </div>
                  <div className="mt-1.5 font-display text-3xl leading-none text-[#f2f0ea]">
                    {infra.floodBuilt.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8e97ab]">
                    <GraduationCap
                      className="w-3.5 h-3.5 text-[#4cc38a]"
                      strokeWidth={1.5}
                    />
                    <span>School Buildings</span>
                  </div>
                  <div className="mt-1.5 font-display text-3xl leading-none text-[#f2f0ea]">
                    {infra.schoolsBuilt.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8e97ab]">
                    <Building2
                      className="w-3.5 h-3.5 text-[#ff7a86]"
                      strokeWidth={1.5}
                    />
                    <span>Clinics &amp; Water Systems</span>
                  </div>
                  <div className="mt-1.5 font-display text-3xl leading-none text-[#f2f0ea]">
                    {clinicsAndWaterBuilt.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Plain-English Metrics Card: "[Place] money left hanging & red flags" */}
            <div className="lg:col-span-6 rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileSearch
                    className="w-4 h-4 text-[#ff7a86]"
                    strokeWidth={1.75}
                  />
                  <h3 className="font-heading font-semibold text-lg text-[#f2f0ea]">
                    {currentPlace.name} audit &amp; project indicators
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-[#ce1126]/20 border border-[#ff7a86]/30 font-mono-num text-xs font-semibold text-[#fcd116]">
                  {formatPesoCompact(currentPlace.totalFlaggedAndStalledPhp)} direct COA + 0% DPWH
                </span>
              </div>

              <div className="space-y-2.5">
                {/* 1. Stuck at 0% */}
                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#ff7a86]">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>DPWH contracts at 0% progress (National agency)</span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#9ea6b8]">
                      Funded contract budgets (excl. ₱0 For Procurement) · Longest wait to snapshot cutoff:{' '}
                      <strong className="text-[#f2f0ea] font-mono-num">
                        {dpwh.maxFrozenDays.toLocaleString()} days
                      </strong>
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-mono-num">
                    <div className="text-base font-semibold text-[#f2f0ea]">
                      {dpwh.stalledCount.toLocaleString()} projects (
                      {formatPesoCompact(dpwh.stalledBudgetPhp)})
                    </div>
                  </div>
                </div>

                {/* 2. Old unfinished projects (2022–2024) */}
                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-[#fcd116]">
                      Earlier-year DPWH works unfinished (FY 2022–2024)
                    </div>
                    <div className="mt-0.5 text-xs text-[#9ea6b8]">
                      Implemented by DPWH District / Regional Offices, not LGU Hall
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-mono-num">
                    <div className="text-base font-semibold text-[#f2f0ea]">
                      {dpwh.zombieCount.toLocaleString()} projects (
                      {formatPesoCompact(dpwh.zombieBudgetPhp)})
                    </div>
                  </div>
                </div>

                {/* 3. LGU State Audit Observations (Direct Cash/Spending vs Property & Bookkeeping) */}
                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3.5 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <div className="text-xs font-medium text-[#f2f0ea]">
                        LGU state audit observations · CY {coa.latestYear}{' '}
                        <span className="text-[11px] font-normal text-[#8e97ab]">
                          ({plainAuditBadge(coa.opinion, coaSignals.cleanStreak)})
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8e97ab] mt-0.5">
                        {coa.findingsYear
                          ? `CY ${coa.findingsYear} COA findings split into direct spending vs. asset/ledger reconciliation notes.`
                          : `0 CY ${coa.latestYear} findings published in dataset; asset/ledger balances shown separately.`}
                      </div>
                    </div>
                    <div className="font-mono-num text-base font-semibold text-[#ff7a86] shrink-0">
                      {formatPesoCompact(currentCoaCombined)}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#f2f0ea]/[0.06] text-[11px]">
                    <div>
                      <div className="text-[#8e97ab]">
                        Direct cash &amp; spending flags
                      </div>
                      <div className="font-mono-num text-[#ff7a86] font-semibold mt-0.5">
                        {formatPesoCompact(coa.directSpendingFlagsPhp)}{' '}
                        <span className="text-[#8e97ab] font-normal">
                          ({coa.directSpendingFlagsCount})
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[#8e97ab]">
                        Property &amp; ledger notes
                      </div>
                      <div className="font-mono-num text-[#f2f0ea] font-semibold mt-0.5">
                        {formatPesoCompact(coa.bookkeepingNotesPhp)}{' '}
                        <span className="text-[#8e97ab] font-normal">
                          ({coa.bookkeepingNotesCount})
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[#8e97ab]">
                        Ending LGU bank cash (CY {coa.financeYear ?? coa.latestYear})
                      </div>
                      <div className="font-mono-num text-[#fcd116] font-semibold mt-0.5">
                        {formatPesoCompact(coa.lguCashPhp)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Contracts in ₱48M–₱50M / ₱95M–₱100M band + top 1 anonymous contractor share */}
                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#7aa8ff]">
                      <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>DPWH contracts in ₱48M–₱50M / ₱95M–₱100M band</span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#9ea6b8]">
                      Top 1 anonymous contractor share:{' '}
                      <strong className="text-[#f2f0ea] font-mono-num">
                        {dpwh.top1ContractorSharePct}%
                      </strong>{' '}
                      across {dpwh.uniqueContractors.toLocaleString()} contractors (pattern only)
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-mono-num">
                    <div className="text-base font-semibold text-[#f2f0ea]">
                      {dpwh.thresholdClusterCount.toLocaleString()} contracts (
                      {formatPesoCompact(dpwh.thresholdClusterBudgetPhp)})
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CITY / PLACE TWIN CARD (SHOWN WHEN placeTwin EXISTS) */}
          {placeTwin && (
            <div
              className="rounded-2xl border border-[#fcd116]/35 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              style={{
                background:
                  'linear-gradient(120deg, rgba(0, 56, 168, 0.24) 0%, rgba(17, 21, 32, 0.96) 52%, rgba(206, 17, 38, 0.20) 100%)',
              }}
            >
              <div className="space-y-1.5 max-w-[46rem]">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono-num text-[#fcd116]">
                  <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{currentPlace.name}&apos;s closest civic twin</span>
                </div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h3 className="font-display text-3xl sm:text-4xl leading-none text-white">
                    {placeTwin.name}
                  </h3>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#0c0f17]/80 border border-[#fcd116]/40 text-xs font-mono-num text-[#fcd116]">
                    {placeTwin.contextLabel} · {placeTwin.matchPct}% match
                  </span>
                </div>
                <p className="text-sm text-[#cfd5e2] leading-relaxed">
                  Both finished around{' '}
                  <strong className="text-white font-mono-num">
                    {wrappedRecap.deliveryRatePct}%
                  </strong>{' '}
                  vs{' '}
                  <strong className="text-white font-mono-num">
                    {placeTwin.deliveryRatePct}%
                  </strong>{' '}
                  of their public projects and have similar money left hanging
                  per person ({placeTwin.builtCount.toLocaleString()} built in{' '}
                  {placeTwin.name}).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void inspectPlace(placeTwin.id)}
                  className="h-10 px-4 rounded-lg bg-[#131824] hover:bg-[#1c2336] border border-[#f2f0ea]/[0.16] text-xs sm:text-sm font-medium text-[#f2f0ea] transition-colors cursor-pointer"
                >
                  Switch to {placeTwin.name}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPlaceById(placeTwin.id)}
                  className="h-10 px-4 rounded-lg bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Open Twin Wrapped</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}

          {/* WHAT THAT MONEY COULD HAVE PAID FOR STRIP */}
          <div
            className="rounded-2xl border border-[#fcd116]/30 p-5 space-y-4"
            style={{ backgroundColor: 'rgba(0, 56, 168, 0.20)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono-num text-[#fcd116]">
                  Scale benchmark for {formatPesoCompact(currentPlace.totalFlaggedAndStalledPhp)} (Direct COA flags + 0% DPWH budgets)
                </div>
                <div className="mt-0.5 text-[11px] text-[#9ea6b8]">
                  Excludes PPE property/ledger book values &amp; NGA totals · Rough scale indicator only, not cash available to spend
                </div>
              </div>
              <div className="text-[11px] text-[#9ea6b8]">
                Official 2025–2026 Philippine public service prices
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-[#fcd116]">
                  <Scale className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                  <span>Days of min-wage pay per family</span>
                </div>
                <div className="mt-1.5 font-display text-4xl leading-none text-[#fcd116]">
                  {wrappedRecap.familyWorkdaysLost}d
                </div>
                <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                  at ₱{life.minWageNonAgriPhp}/day local wage
                </div>
              </div>

              <div className="sm:border-l sm:border-[#f2f0ea]/[0.10] sm:pl-4">
                <div className="flex items-center gap-1.5 text-xs text-[#f2f0ea]">
                  <Utensils
                    className="w-3.5 h-3.5 text-[#fcd116] shrink-0"
                    strokeWidth={1.5}
                  />
                  <span>Kids fed school lunch (1 yr)</span>
                </div>
                <div className="mt-1.5 font-slim text-4xl leading-none text-white">
                  {formatNumberCompact(eq.kidsFedYear)}
                </div>
                <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                  ₱4,500 / child (180 school days)
                </div>
              </div>

              <div className="lg:border-l lg:border-[#f2f0ea]/[0.10] lg:pl-4">
                <div className="flex items-center gap-1.5 text-xs text-[#f2f0ea]">
                  <HeartPulse
                    className="w-3.5 h-3.5 text-[#4cc38a] shrink-0"
                    strokeWidth={1.5}
                  />
                  <span>Free dialysis treatments</span>
                </div>
                <div className="mt-1.5 font-display text-4xl leading-none text-[#4cc38a]">
                  {formatNumberCompact(eq.dialysisSessions)}
                </div>
                <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                  ₱6,350 / PhilHealth session
                </div>
              </div>

              <div className="sm:border-l sm:border-[#f2f0ea]/[0.10] sm:pl-4">
                <div className="flex items-center gap-1.5 text-xs text-[#f2f0ea]">
                  <Briefcase
                    className="w-3.5 h-3.5 text-[#7aa8ff] shrink-0"
                    strokeWidth={1.5}
                  />
                  <span>Public school teachers (1 yr)</span>
                </div>
                <div className="mt-1.5 font-slim text-4xl leading-none text-[#7aa8ff]">
                  {formatNumberCompact(eq.teachersYear)}
                </div>
                <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                  ₱380,460 starting yearly pay
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1 border-t sm:border-t-0 lg:border-l border-[#f2f0ea]/[0.10] pt-3 sm:pt-0 lg:pl-4">
                <div className="flex items-center gap-1.5 text-xs text-[#f2f0ea]">
                  <GraduationCap
                    className="w-3.5 h-3.5 text-[#fcd116] shrink-0"
                    strokeWidth={1.5}
                  />
                  <span>New classrooms</span>
                </div>
                <div className="mt-1.5 font-display text-4xl leading-none text-white">
                  {formatNumberCompact(eq.classrooms)}
                </div>
                <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                  ₱2.5M standard public classroom
                </div>
              </div>
            </div>
          </div>

          {/* LOCAL FINANCES, PROJECT PACE & EVERYDAY ACCESS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Card A (4 cols): Local Budget Collected vs Spent + Public Debt */}
            <div className="lg:col-span-4 rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading font-semibold text-base text-[#f2f0ea]">
                  Local budget &amp; public debt
                </h3>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-mono-num font-semibold ${
                    coa.lguSurplusDeficitPhp >= 0
                      ? 'bg-[#4cc38a]/15 text-[#4cc38a]'
                      : 'bg-[#ce1126]/20 text-[#ff7a86]'
                  }`}
                >
                  {coa.lguSurplusDeficitPhp >= 0 ? 'Surplus +' : 'Deficit -'}
                  {formatPesoCompact(Math.abs(coa.lguSurplusDeficitPhp))}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="text-[11px] text-[#8e97ab]">
                    Budget collected
                  </div>
                  <div className="mt-1 font-display text-3xl leading-none text-[#f2f0ea]">
                    {formatPesoCompact(coa.lguRevenuePhp)}
                  </div>
                  <div className="mt-1 text-[11px] font-mono-num text-[#4cc38a]">
                    {coa.revenueGrowth5YrPct >= 0 ? '+' : ''}
                    {coa.revenueGrowth5YrPct}% in 5 yrs
                  </div>
                </div>

                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="text-[11px] text-[#8e97ab]">
                    Budget spent
                  </div>
                  <div className="mt-1 font-slim text-4xl leading-[0.88] text-[#fcd116]">
                    {coa.budgetSpendRatePct > 0
                      ? `${coa.budgetSpendRatePct}%`
                      : '—'}
                  </div>
                  <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                    {formatPesoCompact(coa.lguExpensesPhp)} spent
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8e97ab]">Public debt owed</span>
                  <span className="font-mono-num font-semibold text-[#ff7a86]">
                    {formatPesoCompact(coa.lguLiabilitiesPhp)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono-num text-[#9ea6b8]">
                  <span>₱{coa.debtPerResidentPhp.toLocaleString('en-PH')} per person</span>
                  <span>Assets {formatPesoCompact(coa.lguAssetsPhp)}</span>
                </div>
              </div>
            </div>

            {/* Card B (5 cols): 4-Year Public Works Spending (2022–2025) */}
            <div className="lg:col-span-5 rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading font-semibold text-base text-[#f2f0ea]">
                  4-year public works spending
                </h3>
                <span className="text-[11px] font-mono-num text-[#fcd116]">
                  Peak: {dpwh.peakDpwhYear} (
                  {formatPesoCompact(dpwh.peakDpwhBudgetPhp)})
                </span>
              </div>

              <div className="h-[112px] flex items-end gap-3 pt-2">
                {dpwhTrend.map((pt) => {
                  const hPct =
                    pt.budgetPhp > 0
                      ? Math.max(12, Math.round((pt.budgetPhp / maxDpwhYearPhp) * 100))
                      : 6;
                  const isPeak = pt.year === dpwh.peakDpwhYear;
                  return (
                    <div
                      key={pt.year}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1"
                    >
                      <span className="text-[11px] font-mono-num text-[#9ea6b8] leading-none">
                        {formatPesoCompact(pt.budgetPhp).replace('₱', '')}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-md"
                          style={{
                            height: `${hPct}%`,
                            backgroundColor: isPeak ? '#fcd116' : '#0038a8',
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-mono-num text-[#f2f0ea] leading-none">
                        {pt.year}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#f2f0ea]/[0.08] text-xs font-mono-num">
                <div>
                  <div className="text-[10.5px] text-[#8e97ab]">Avg project</div>
                  <div className="text-[#f2f0ea] font-semibold mt-0.5">
                    {formatPesoCompact(dpwh.avgProjectBudgetPhp)}
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8e97ab]">
                    ₱100M+ mega works
                  </div>
                  <div className="text-[#fcd116] font-semibold mt-0.5">
                    {dpwh.megaProjectsCount.toLocaleString()} (
                    {formatPesoCompact(dpwh.megaProjectsBudgetPhp)})
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8e97ab]">
                    Terminated contracts
                  </div>
                  <div className="text-[#ff7a86] font-semibold mt-0.5">
                    {dpwh.terminatedCount.toLocaleString()} terminated
                  </div>
                </div>
              </div>
            </div>

            {/* Card C (3 cols): Everyday Community Access */}
            <div className="lg:col-span-3 rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-heading font-semibold text-base text-[#f2f0ea]">
                  Everyday community access
                </h3>
                <p className="text-xs text-[#8e97ab] mt-0.5">
                  Mapped public schools &amp; health facilities vs. residents
                </p>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="text-[11px] text-[#8e97ab]">
                    1 public school per
                  </div>
                  <div className="mt-0.5 font-display text-3xl leading-none text-[#4cc38a]">
                    {infra.peoplePerSchool > 0
                      ? `${infra.peoplePerSchool.toLocaleString()} people`
                      : '—'}
                  </div>
                  <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                    {infra.mappedSchools.toLocaleString()} schools ·{' '}
                    {infra.schoolsStalled.toLocaleString()} school works at 0%
                  </div>
                </div>

                <div className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3">
                  <div className="text-[11px] text-[#8e97ab]">
                    1 hospital / clinic per
                  </div>
                  <div className="mt-0.5 font-display text-3xl leading-none text-[#7aa8ff]">
                    {infra.peoplePerHealthFacility > 0
                      ? `${infra.peoplePerHealthFacility.toLocaleString()} people`
                      : '—'}
                  </div>
                  <div className="mt-1 text-[11px] font-mono-num text-[#9ea6b8]">
                    {infra.mappedHospitals.toLocaleString()} clinics ·{' '}
                    {infra.healthStalled.toLocaleString()} health works at 0%
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2-Column Audit Trail & Project Oversight Signals for currentPlace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left (7 cols): Official COA Audit Trail + Cited Findings */}
            <div className="lg:col-span-7 rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading font-semibold text-base text-[#f2f0ea]">
                    LGU state audit trail ({currentPlace.name})
                  </h3>
                  <p className="text-xs text-[#8e97ab] mt-0.5">
                    Historical COA audit opinions &amp; cited report findings (source file + page)
                  </p>
                </div>
                <span className="text-xs font-mono-num text-[#fcd116]">
                  Opinion CY {coa.latestYear}
                  {coa.findingsYear && coa.findingsYear !== coa.latestYear
                    ? ` · Notes CY ${coa.findingsYear}`
                    : ''}
                </span>
              </div>

              {coa.opinionHistory && coa.opinionHistory.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {coa.opinionHistory.slice(-7).map((item) => {
                    const low = (item.opinion || '').toLowerCase();
                    const clean = low.includes('unmodified') || low.includes('unqualified');
                    return (
                      <span
                        key={item.year}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-mono-num ${
                          clean
                            ? 'bg-[#4cc38a]/10 border-[#4cc38a]/30 text-[#4cc38a]'
                            : 'bg-[#ff7a86]/10 border-[#ff7a86]/30 text-[#ff7a86]'
                        }`}
                      >
                        {item.year}: {clean ? 'Clean' : item.opinion}
                      </span>
                    );
                  })}
                </div>
              )}

              {coa.topFindings && coa.topFindings.length > 0 ? (
                <ul className="divide-y divide-[#f2f0ea]/[0.06] border-t border-[#f2f0ea]/[0.06]">
                  {coa.topFindings.slice(0, 3).map((finding, idx) => {
                    const isExpanded = expandedFindingIdx === idx;
                    const needsExpand = finding.text.length > 200;
                    return (
                      <li key={`${finding.year}-${idx}`} className="pt-3 pb-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
                          <span className="text-[#fcd116]">
                            CY {finding.year} · {finding.sourceFile}
                            {finding.sourcePage ? `, p. ${finding.sourcePage}` : ''}
                          </span>
                          <span className="text-[#f2f0ea] shrink-0">
                            {formatPesoCompact(finding.amountPhp)}
                          </span>
                        </div>
                        {finding.reportedBalancePhp ? (
                          <div className="text-[11px] font-mono-num text-[#7aa8ff]">
                            Extracted variance/exception: {formatPesoCompact(finding.amountPhp)} (out of {formatPesoCompact(finding.reportedBalancePhp)} reported account balance)
                          </div>
                        ) : null}
                        <p className="text-xs text-[#9ea6b8] leading-relaxed">
                          {isExpanded || !needsExpand
                            ? finding.text
                            : `${finding.text.slice(0, 200).trimEnd()}…`}
                        </p>
                        {needsExpand && (
                          <button
                            type="button"
                            onClick={() => setExpandedFindingIdx(isExpanded ? null : idx)}
                            className="text-[11px] text-[#fcd116] hover:underline underline-offset-2 cursor-pointer"
                          >
                            {isExpanded ? 'Show shorter excerpt' : 'Read full excerpt'}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="text-xs text-[#8e97ab] border-t border-[#f2f0ea]/[0.06] pt-3">
                  {currentPlace.childrenIds.length > 0
                    ? 'Aggregate roll-up view—select an individual province, city, or municipality to read cited PDF page findings.'
                    : `No CY ${coa.latestYear} audit findings published for this locality in the current COA dataset.`}
                </div>
              )}

              <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-[#8e97ab]">
                <span>Verify against the cited COA Annual Audit Report PDF page.</span>
                <a
                  href="https://huggingface.co/datasets/bettergovph/coa-audits"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#fcd116] hover:underline underline-offset-2 shrink-0"
                >
                  <span>COA dataset</span>
                  <ArrowUpRight className="w-3 h-3" strokeWidth={1.5} />
                </a>
              </div>
            </div>

            {/* Right (5 cols): Project Verification & Oversight Signals */}
            <div className="lg:col-span-5 rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading font-semibold text-base text-[#f2f0ea]">
                    DPWH verification &amp; oversight trail
                  </h3>
                  <p className="text-xs text-[#8e97ab] mt-0.5">
                    National DPWH contract checks (FY 2022–2025 · contract budgets, not cash paid)
                  </p>
                </div>
                <a
                  href="https://huggingface.co/datasets/bettergovph/dpwh-transparency-data"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#fcd116] hover:underline underline-offset-2 shrink-0"
                >
                  <span>DPWH source</span>
                  <ArrowUpRight className="w-3 h-3" strokeWidth={1.5} />
                </a>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] px-3.5 py-2.5">
                  <span className="text-[#9ea6b8]">Projects without map pin (GPS)</span>
                  <span className="font-mono-num text-[#f2f0ea]">
                    {dpwh.missingGpsCount.toLocaleString()} ({formatPesoCompact(dpwh.missingGpsBudgetPhp)})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] px-3.5 py-2.5">
                  <span className="text-[#9ea6b8]">No aerial satellite verification</span>
                  <span className="font-mono-num text-[#f2f0ea]">
                    {dpwh.noSatelliteCount.toLocaleString()} ({formatPesoCompact(dpwh.noSatelliteBudgetPhp)})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] px-3.5 py-2.5">
                  <span className="text-[#9ea6b8]">Older 2022–2024 still unfinished</span>
                  <span className="font-mono-num text-[#fcd116]">
                    {dpwh.zombieCount.toLocaleString()} ({formatPesoCompact(dpwh.zombieBudgetPhp)})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] px-3.5 py-2.5">
                  <span className="text-[#9ea6b8]">Terminated / cancelled contracts</span>
                  <span className="font-mono-num text-[#ff7a86]">
                    {dpwh.terminatedCount.toLocaleString()} ({formatPesoCompact(dpwh.terminatedBudgetPhp)})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] px-3.5 py-2.5">
                  <span className="text-[#9ea6b8]">Citizen reports filed on portal</span>
                  <span className="font-mono-num text-[#7aa8ff]">
                    {dpwh.citizenReportsTotal.toLocaleString()} across {dpwh.citizenReportedCount.toLocaleString()} works
                  </span>
                </div>
              </div>

              {dpwh.topFlagged && dpwh.topFlagged.length > 0 && (
                <div className="pt-2 border-t border-[#f2f0ea]/[0.06] space-y-1.5">
                  <div className="text-[11px] font-mono-num text-[#8e97ab]">
                    Sample DPWH contract IDs on record
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {dpwh.topFlagged.slice(0, 3).map((item) => (
                      <span
                        key={item.contractId}
                        title={item.description}
                        className="px-2 py-1 rounded bg-[#0c0f17] border border-[#f2f0ea]/[0.08] text-[11px] font-mono-num text-[#f2f0ea]"
                      >
                        {item.contractId} · {item.infraYear} · {formatPesoCompact(item.budgetPhp)} ({item.progress}%)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Dedicated NGA CY 2025 COA Summary on National View */}
          {currentPlace.ngaCoa2025 && (
            <div className="rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.09] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-num text-[#7aa8ff]">
                    Shown separately · National Government Agencies (NGA COA CY 2025)
                  </div>
                  <h3 className="font-heading font-semibold text-base text-[#f2f0ea] mt-0.5">
                    National agency audit observations ({formatPesoCompact(currentPlace.ngaCoa2025.totalFlaggedPhp)} across {currentPlace.ngaCoa2025.findingsCount.toLocaleString()} findings)
                  </h3>
                </div>
                <span className="text-[11px] font-mono-num text-[#8e97ab]">
                  Excluded from LGU totals &amp; scale comparisons
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {currentPlace.ngaCoa2025.topFindings.slice(0, 2).map((nf, i) => (
                  <div key={i} className="rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.07] p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 font-mono-num">
                      <span className="text-[#fcd116]">{nf.category}{nf.sourcePage ? ` · p. ${nf.sourcePage}` : ''}</span>
                      <span className="text-[#f2f0ea]">{formatPesoCompact(nf.amountPhp)}</span>
                    </div>
                    <p className="text-[#9ea6b8] leading-relaxed">{nf.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[#0d111a] border border-[#f2f0ea]/[0.07] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#8e97ab]">
            <span>
              Gathered from public COA reports (CY 2017–2025), DPWH tracker (2022–2025), 2024 PSA Census, and DOLE wage boards. Audit flags are questions to answer, not legal verdicts.
            </span>
            <a
              href="/method"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/method');
              }}
              className="text-[#fcd116] hover:underline underline-offset-4 shrink-0"
            >
              Read methodology
            </a>
          </div>

          {currentPlace.level === 'national' &&
            topStalledDpwhCities.length > 0 && (
              <div className="rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono-num text-[#ff7a86]">
                    Also tracked · Cities with the largest 0% public works backlog
                  </div>
                  <div className="text-xs text-[#9ea6b8] mt-0.5">
                    Ranked purely by DPWH projects sitting at 0% progress (even
                    when a city&apos;s own state audit is clean)
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {topStalledDpwhCities.slice(0, 5).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => void inspectPlace(c.id, true)}
                      className="px-3 py-1.5 rounded-lg bg-[#0c0f17] hover:bg-[#1a2030] border border-[#f2f0ea]/[0.08] text-xs font-mono-num text-[#f2f0ea] transition-colors cursor-pointer"
                    >
                      {c.name}{' '}
                      <span className="text-[#ff7a86]">
                        {formatPesoCompact(c.stalledProjectsPhp)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
        </section>

        {/* SECTION 3: GEOGRAPHIC DRILL-DOWN TABLE */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-heading font-semibold text-2xl text-[#f2f0ea] tracking-[-0.01em]">
                Compare places from Philippines down to City &amp; Town
              </h2>
              <nav
                aria-label="Geographic path"
                className="flex items-center flex-wrap gap-1 text-sm"
              >
                {ancestry.map((node, i) => {
                  const isCurrent = i === ancestry.length - 1;
                  return (
                    <React.Fragment key={node.id}>
                      {i > 0 && (
                        <ChevronRight
                          className="w-4 h-4 text-[#8e97ab] shrink-0"
                          strokeWidth={1.5}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => void inspectPlace(node.id)}
                        className={`h-8 px-2.5 rounded-md transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#1a2030] text-[#fcd116] font-medium border border-[#f2f0ea]/[0.10]'
                            : 'text-[#9ea6b8] hover:text-[#f2f0ea] hover:bg-[#131824]'
                        }`}
                      >
                        {node.name}
                      </button>
                    </React.Fragment>
                  );
                })}
              </nav>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
              <label
                htmlFor="sort-indicator"
                className="text-xs text-[#8e97ab] shrink-0"
              >
                Sort by
              </label>
              <select
                id="sort-indicator"
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as PlaceSortKey)}
                className="h-9 w-full sm:w-auto max-w-full px-3 rounded-lg bg-[#131824] border border-[#f2f0ea]/[0.12] text-sm text-[#f2f0ea] focus:outline-none focus:border-[#fcd116] cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111520] border border-[#f2f0ea]/[0.08] overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-[#f2f0ea]/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#f2f0ea]">
                  {childPlaces.length > 0
                    ? `${childLevelLabel} inside ${currentPlace.name}`
                    : `${currentPlace.name} local summary`}
                </div>
                <div className="text-xs text-[#8e97ab] mt-0.5">
                  {childPlaces.length > 0
                    ? `${childPlaces.length} places sorted by ${activeSortOption.label.toLowerCase()}`
                    : 'Click Open Wrapped for the full 6-slide visual story'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenWrapped(currentPlace)}
                className="h-8 px-3 rounded-lg bg-[#1a2030] hover:bg-[#232b40] border border-[#f2f0ea]/[0.10] text-xs font-medium text-[#f2f0ea] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <span>Open {currentPlace.name} Wrapped</span>
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>

            {childPlaces.length > 0 ? (
              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-[#0d111a] border-b border-[#f2f0ea]/[0.08] text-xs text-[#8e97ab]">
                    <tr>
                      <th className="py-3 pl-5 pr-3 font-medium">
                        Place &amp; Summary
                      </th>
                      <th className="py-3 px-3 font-medium text-right">
                        {activeSortOption.short}
                      </th>
                      <th className="py-3 px-3 font-medium text-right hidden sm:table-cell">
                        Built
                      </th>
                      <th className="py-3 px-3 font-medium text-right hidden md:table-cell">
                        Stuck at 0%
                      </th>
                      <th className="py-3 px-3 font-medium text-right hidden lg:table-cell">
                        Questioned in Audit
                      </th>
                      <th className="py-3 pl-3 pr-5 font-medium text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2f0ea]/[0.06] text-sm">
                    {childPlaces.map((child) => {
                      const hasKids = child.childrenIds.length > 0;
                      const primary = getSortMetric(child, sortKey);
                      const childCoa = child.coa.flaggedPhp;
                      return (
                        <tr
                          key={child.id}
                          className="hover:bg-[#171d2c] transition-colors"
                        >
                          <td className="py-3 pl-5 pr-3">
                            <div className="font-medium text-[#f2f0ea]">
                              {child.name}
                            </div>
                            <div className="text-xs font-mono-num text-[#8e97ab] mt-0.5">
                              <span className="text-[#fcd116]">
                                {child.wrappedRecap.personaTitle}
                              </span>
                              <span>
                                {' '}
                                · {child.wrappedRecap.deliveryRatePct}% finished
                                · {child.wrappedRecap.familyWorkdaysLost}d/family
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num font-medium text-[#fcd116]">
                            {primary.text}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-[#4cc38a] hidden sm:table-cell">
                            {child.dpwh.completedCount.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-[#9ea6b8] hidden md:table-cell">
                            {formatPesoCompact(child.dpwh.stalledBudgetPhp)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-[#ff7a86] hidden lg:table-cell">
                            {formatPesoCompact(childCoa)}
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void inspectPlace(child.id, !hasKids)}
                                className="h-8 px-2.5 rounded-md bg-[#1a2030] hover:bg-[#232b40] text-xs text-[#f2f0ea] transition-colors cursor-pointer"
                              >
                                {hasKids ? 'Drill in' : 'Inspect'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenWrapped(child)}
                                className="h-8 px-2.5 rounded-md bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] text-xs font-medium transition-colors cursor-pointer"
                              >
                                Wrapped
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : loadingPlace && currentPlace.childrenIds.length > 0 ? (
              <div className="p-8 text-center text-xs font-mono-num text-[#9ea6b8]">
                Loading locality records for {currentPlace.name}…
              </div>
            ) : (
              <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.08] p-4 space-y-2">
                  <div className="text-xs text-[#8e97ab]">
                    LGU state audit record (CY {coa.latestYear})
                  </div>
                  <div className="font-mono-num text-base font-medium text-[#ff7a86]">
                    {formatPesoCompact(coa.directSpendingFlagsPhp)} direct · {formatPesoCompact(coa.bookkeepingNotesPhp)} asset/ledger
                  </div>
                  <p className="text-xs text-[#9ea6b8] leading-relaxed">
                    Unreconciled ledger balances:{' '}
                    {formatPesoCompact(coaSignals.unaccountedAssetsPhp)} · Unliquidated cash advances:{' '}
                    {formatPesoCompact(coaSignals.unliquidatedAdvancesPhp)} ·
                    Ending LGU cash balance:{' '}
                    {formatPesoCompact(coa.lguCashPhp)}.
                  </p>
                </div>

                <div className="md:col-span-4 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.08] p-4 space-y-2">
                  <div className="text-xs text-[#8e97ab]">
                    National DPWH works (FY 2022–2025)
                  </div>
                  <div className="font-mono-num text-base font-medium text-[#fcd116]">
                    {dpwh.completedCount.toLocaleString()} built ·{' '}
                    {dpwh.stalledCount.toLocaleString()} at 0%
                  </div>
                  <p className="text-xs text-[#9ea6b8] leading-relaxed">
                    {dpwh.zombieCount.toLocaleString()} earlier-year unfinished projects
                    (2022–2024) · {dpwh.missingGpsCount.toLocaleString()} without
                    GPS · {dpwh.citizenReportsTotal.toLocaleString()}{' '}
                    citizen portal reports.
                  </p>
                </div>

                <div className="md:col-span-4 rounded-xl bg-[#0c0f17] border border-[#f2f0ea]/[0.08] p-4 space-y-2">
                  <div className="text-xs text-[#8e97ab]">
                    Contract distribution (names hidden)
                  </div>
                  <div className="font-mono-num text-base font-medium text-[#f2f0ea]">
                    {dpwh.thresholdClusterCount.toLocaleString()} contracts in
                    ₱48M–₱50M / ₱95M–₱100M band
                  </div>
                  <p className="text-xs text-[#9ea6b8] leading-relaxed">
                    Top 1 anonymous contractor share is{' '}
                    {dpwh.top1ContractorSharePct}% (top 3 hold{' '}
                    {dpwh.top3ContractorSharePct}%) across{' '}
                    {dpwh.uniqueContractors.toLocaleString()} contractors.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>}

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="border-t border-[#f2f0ea]/[0.08] bg-[#090c13]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#8e97ab]">
          <div className="space-y-1.5">
            <div>
              Official public records: Commission on Audit reports (CY 2017–2025) ·
              DPWH public projects (
              {dataset.summary.dpwhContractsAnalyzed.toLocaleString()} contracts,
              2022–2025) · 2024 Philippine Census &amp; Regional Wage Boards · Snapshot {dataset.generatedAt.slice(0, 10)}
            </div>
            <CreatorCredit />
          </div>
          <div className="flex items-center gap-5 shrink-0">
            <a
              href="/method"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/method');
              }}
              className="hover:text-[#f2f0ea] transition-colors"
            >
              Methodology
            </a>
            <a
              href="/privacy#corrections"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
              className="hover:text-[#f2f0ea] transition-colors"
            >
              Submit a correction
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
              className="hover:text-[#f2f0ea] transition-colors"
            >
              Privacy &amp; transparency
            </a>
            <span className="font-mono-num text-[#f2f0ea]">{BRAND.domain}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
