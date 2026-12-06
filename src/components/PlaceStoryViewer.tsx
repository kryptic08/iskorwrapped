import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Pause,
  Play,
  Share2,
  X,
} from 'lucide-react';
import type { HeatwavePalette, PlaceRecord, PlacesDataset } from '../types';
import {
  BRAND,
  HEATWAVE_PALETTES,
  computeCivicEquivalents,
  formatNumberCompact,
  formatPesoCompact,
} from '../config';
import type { HeatwaveShape } from './Heatwave';
import {
  HeatwaveStage,
  SlideOpeningStage,
  WeighingScaleLogo,
} from './ThermalVisuals';
import { generatePlacePngBlob } from '../utils/exportPlacePng';

interface PlaceStoryViewerProps {
  place: PlaceRecord;
  dataset: PlacesDataset;
  ensurePlaceLoaded: (id: string) => Promise<PlaceRecord | null>;
  onSelectPlace: (place: PlaceRecord) => void;
  onClose: () => void;
}

const TOTAL_SLIDES = 6;
const SLIDE_DURATION_MS = 9200;

const SLIDE_HEATWAVE_CONFIG: Array<{
  shape: HeatwaveShape;
  source: 'bottom' | 'top' | 'left' | 'right' | 'center';
  opacity: number;
}> = [
  { shape: 'radial', source: 'top', opacity: 0.78 },
  { shape: 'question', source: 'center', opacity: 0.32 },
  { shape: 'radial', source: 'center', opacity: 0.7 },
  { shape: 'radial', source: 'bottom', opacity: 0.28 },
  { shape: 'radial', source: 'top', opacity: 0.62 },
  { shape: 'scale', source: 'top', opacity: 0.55 },
];

const QUIET_FAIRNESS_NOTE =
  'LGU COA · National DPWH · Public records, not a verdict';

function useCountUp(target: number, triggerKey: string, durationMs = 660): number {
  const [val, setVal] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || target === 0) {
      setVal(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else setVal(target);
    };
    setVal(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, triggerKey, durationMs]);

  return val;
}

function measureVisualUnits(text: string, variant: 'heavy' | 'slim'): number {
  let u = 0;
  const base = variant === 'slim' ? 0.37 : 0.48;
  for (const ch of text) {
    if (".,:/|'ilI1! ".includes(ch)) u += base * 0.56;
    else if ('₱MW%+@&#'.includes(ch)) u += base * 1.24;
    else u += base;
  }
  return Math.max(1.5, u);
}

interface FitMetricProps {
  text: string;
  variant?: 'heavy' | 'slim';
  fill?: number;
  minPx?: number;
  maxPx?: number;
  className?: string;
}

const FitMetric: React.FC<FitMetricProps> = ({
  text,
  variant = 'heavy',
  fill = 88,
  minPx = 20,
  maxPx = 82,
  className = '',
}) => {
  const units = measureVisualUnits(text, variant);
  const cqi = Math.min(78, Math.max(10.5, fill / units));
  return (
    <div
      className={`${
        variant === 'slim' ? 'font-slim' : 'font-display'
      } leading-[1.06] pb-[0.06em] whitespace-nowrap max-w-full overflow-x-clip select-none ${className}`}
      style={{
        fontSize: `clamp(${minPx}px, ${cqi.toFixed(1)}cqi, ${maxPx}px)`,
      }}
    >
      {text}
    </div>
  );
};

function formatWorkdays(days: number): string {
  if (days >= 10) return `${Math.round(days).toLocaleString()} days`;
  if (days > 0) return `${days.toFixed(1)} days`;
  return '0 days';
}

type PosterStyle = 'bento' | 'headline' | 'poster';

const POSTER_STYLES: Array<{ id: PosterStyle; label: string }> = [
  { id: 'bento', label: 'Bento' },
  { id: 'headline', label: 'Headline' },
  { id: 'poster', label: 'Poster' },
];

export const PlaceStoryViewer: React.FC<PlaceStoryViewerProps> = ({
  place,
  dataset,
  ensurePlaceLoaded,
  onSelectPlace,
  onClose,
}) => {
  const [slide, setSlide] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [activePalette, setActivePalette] = useState<HeatwavePalette>(
    HEATWAVE_PALETTES[0]
  );
  const [posterStyle, setPosterStyle] = useState<PosterStyle>('bento');
  const [exporting, setExporting] = useState(false);
  const [captureReferences, setCaptureReferences] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const lastTickRef = useRef<number>(performance.now());
  const progressRef = useRef<number>(0);
  const storyFrameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scrollY = window.scrollY;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const prevHtmlOverflow = htmlEl.style.overflow;
    const prevBodyOverflow = bodyEl.style.overflow;
    const prevBodyPosition = bodyEl.style.position;
    const prevBodyTop = bodyEl.style.top;
    const prevBodyLeft = bodyEl.style.left;
    const prevBodyRight = bodyEl.style.right;
    const prevBodyWidth = bodyEl.style.width;
    const prevBodyOverscroll = bodyEl.style.overscrollBehavior;

    htmlEl.style.overflow = 'hidden';
    bodyEl.style.overflow = 'hidden';
    bodyEl.style.position = 'fixed';
    bodyEl.style.top = `-${scrollY}px`;
    bodyEl.style.left = '0';
    bodyEl.style.right = '0';
    bodyEl.style.width = '100%';
    bodyEl.style.overscrollBehavior = 'none';

    return () => {
      htmlEl.style.overflow = prevHtmlOverflow;
      bodyEl.style.overflow = prevBodyOverflow;
      bodyEl.style.position = prevBodyPosition;
      bodyEl.style.top = prevBodyTop;
      bodyEl.style.left = prevBodyLeft;
      bodyEl.style.right = prevBodyRight;
      bodyEl.style.width = prevBodyWidth;
      bodyEl.style.overscrollBehavior = prevBodyOverscroll;
      window.scrollTo(0, scrollY);
    };
  }, []);

  useEffect(() => {
    setSlide(0);
    progressRef.current = 0;
    setProgress(0);
    setPngPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [place.id]);

  useEffect(() => {
    return () => {
      if (pngPreviewUrl) URL.revokeObjectURL(pngPreviewUrl);
    };
  }, [pngPreviewUrl]);

  const effectivelyPaused =
    paused || shareOpen || Boolean(pngPreviewUrl) || slide === TOTAL_SLIDES - 1;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const goNext = useCallback(() => {
    setSlide((prev) => {
      if (prev < TOTAL_SLIDES - 1) {
        progressRef.current = 0;
        setProgress(0);
        return prev + 1;
      }
      return prev;
    });
  }, []);

  const goPrev = useCallback(() => {
    setSlide((prev) => {
      if (prev > 0) {
        progressRef.current = 0;
        setProgress(0);
        return prev - 1;
      }
      progressRef.current = 0;
      setProgress(0);
      return 0;
    });
  }, []);

  useEffect(() => {
    lastTickRef.current = performance.now();
    if (effectivelyPaused) return;
    let rafId = 0;
    const tick = (now: number) => {
      const dt = now - lastTickRef.current;
      lastTickRef.current = now;
      progressRef.current += dt / SLIDE_DURATION_MS;
      if (progressRef.current >= 1) {
        progressRef.current = 0;
        setProgress(0);
        setSlide((prev) => (prev < TOTAL_SLIDES - 1 ? prev + 1 : prev));
        return;
      }
      setProgress(progressRef.current);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [slide, effectivelyPaused]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (shareOpen) setShareOpen(false);
        else onClose();
      } else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onClose, shareOpen]);

  const isNational = place.level === 'national';
  const { infra, dpwh, coa, wrappedRecap } = place;
  const coaCombined = coa.flaggedPhp;
  const eq = computeCivicEquivalents(place.totalFlaggedAndStalledPhp);

  const topPerformingCities = useMemo(
    () => (place.nationalHighlights?.topPerformingCities ?? []).slice(0, 5),
    [place.nationalHighlights]
  );
  const topMoneyLeftCities = useMemo(
    () => (place.nationalHighlights?.topMoneyLeftCities ?? []).slice(0, 5),
    [place.nationalHighlights]
  );

  const roadsAndBridgesBuilt =
    infra.roadsBuilt + infra.bridgesBuilt + infra.farmRoadsBuilt;
  const healthAndWaterBuilt = infra.healthBuilt + infra.waterBuilt;

  // Animated count-ups triggered on every place or slide change
  const animKey = `${place.id}-${slide}`;
  const animTotalRisk = useCountUp(place.totalFlaggedAndStalledPhp, animKey, 700);
  const animCompleted = useCountUp(dpwh.completedCount, animKey, 660);
  const animStalledCount = useCountUp(dpwh.stalledCount, animKey, 660);
  const animCoa = useCountUp(coaCombined, animKey, 680);
  const animSplit = useCountUp(dpwh.thresholdClusterBudgetPhp, animKey, 680);
  const animWorkdays = useCountUp(wrappedRecap.familyWorkdaysLost, animKey, 680);
  const animKidsFed = useCountUp(eq.kidsFedYear, animKey, 660);
  const animDialysis = useCountUp(eq.dialysisSessions, animKey, 660);
  const animClassrooms = useCountUp(eq.classrooms, animKey, 660);

  const peerRankText =
    wrappedRecap.peerCount > 1
      ? `#${wrappedRecap.perCapitaRank} of ${wrappedRecap.peerCount}`
      : `${dataset.summary.totalPlaces.toLocaleString()} places`;

  const railLabels = useMemo(
    () =>
      isNational
        ? [
            '1. Philippines overview',
            '2. Built vs. stuck at 0%',
            '3. Top performing cities',
            '4. Biggest unresolved totals',
            '5. What that could have been used for',
            '6. Nationwide Wrapped poster',
          ]
        : [
            '1. Place overview',
            '2. Built vs. stuck at 0%',
            '3. The paper trail',
            '4. What that could have been used for',
            '5. Meet your place twin',
            '6. Shareable Wrapped poster',
          ],
    [isNational]
  );

  const jumpToPlaceById = useCallback(
    async (id: string) => {
      const target = dataset.places[id] ?? (await ensurePlaceLoaded(id));
      if (target) {
        onSelectPlace(target);
      }
    },
    [dataset.places, ensurePlaceLoaded, onSelectPlace]
  );

  const shareUrl = `${window.location.origin}${window.location.pathname}?place=${place.id}`;
  const shareCaption = isNational
    ? `Philippines — ${BRAND.name} ${BRAND.year}: ${dpwh.completedCount.toLocaleString()} DPWH works finished (FY 2022–2025), ${formatPesoCompact(place.totalFlaggedAndStalledPhp)} in direct LGU COA flags + 0% DPWH budgets (excl. property notes). Public records summary — ${BRAND.domain}`
    : `${place.breadcrumb.join(' › ')} — ${BRAND.name} ${BRAND.year} (${wrappedRecap.personaTitle}): ${dpwh.completedCount.toLocaleString()} DPWH works finished, ${formatPesoCompact(place.totalFlaggedAndStalledPhp)} in direct COA flags + 0% DPWH budgets (COA CY ${coa.latestYear}). Public records summary — ${BRAND.domain}`;

  const captureCurrentSlide = async () => {
    const frame = storyFrameRef.current;
    if (!frame) throw new Error('Story frame is not available');
    setCaptureReferences(true);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return await generatePlacePngBlob(frame);
    } finally {
      setCaptureReferences(false);
    }
  };

  const isInAppWebView =
    typeof navigator !== 'undefined' &&
    /FBAN|FBAV|Instagram|Musical_ly|ByteLocale|Line\/|TikTok/i.test(
      navigator.userAgent
    );

  const handleDownloadPng = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await captureCurrentSlide();
      const url = URL.createObjectURL(blob);
      if (isInAppWebView) {
        setPngPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        showToast('Long-press the image to save in your browser');
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = `iskorwrapped-${BRAND.year}-${place.slug}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Saved 1080×1920 ${BRAND.name} PNG`);
    } catch (err) {
      console.error(err);
      showToast('Could not generate PNG — please try again');
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (exporting) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        setExporting(true);
        const blob = await captureCurrentSlide();
        const file = new File([blob], `iskorwrapped-${BRAND.year}-${place.slug}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${place.name} — ${BRAND.name} ${BRAND.year}`,
            text: shareCaption,
            files: [file],
          });
          setExporting(false);
          return;
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          setExporting(false);
          return;
        }
      } finally {
        setExporting(false);
      }
    }
    setShareOpen(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast('Direct place link copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed — copy URL from address bar');
    }
  };

  const handleTapZone = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, [data-interactive="true"]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.28) goPrev();
    else goNext();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const heatwaveCfg = SLIDE_HEATWAVE_CONFIG[slide] ?? SLIDE_HEATWAVE_CONFIG[0];

  const coverTitleClass =
    place.name.length > 22
      ? 'text-[24px] sm:text-[32px]'
      : place.name.length > 14
      ? 'text-[28px] sm:text-[38px]'
      : 'text-[34px] sm:text-[44px]';

  const twinTitleClass =
    (place.placeTwin?.name.length ?? 0) > 20
      ? 'text-[26px] sm:text-[38px]'
      : (place.placeTwin?.name.length ?? 0) > 13
      ? 'text-[32px] sm:text-[46px]'
      : 'text-[38px] sm:text-[54px]';

  return (
    <div className="fixed inset-0 z-50 bg-[#06080f]/95 backdrop-blur-sm flex items-center justify-center md:gap-5 p-0 md:p-2.5 overflow-hidden overscroll-none touch-none">
      {/* Desktop Prev Arrow */}
      <button
        type="button"
        onClick={goPrev}
        disabled={slide === 0}
        aria-label="Previous slide"
        className="hidden md:flex items-center justify-center w-10 h-10 rounded-lg bg-[#131824] hover:bg-[#1a2030] disabled:opacity-20 text-[#f2f0ea] border border-[#f2f0ea]/[0.12] z-20 transition-colors cursor-pointer shrink-0"
      >
        <ChevronLeft className="w-5 h-5" strokeWidth={1.5} />
      </button>

      {/* TRUE 9:16 (1080×1920) ZERO-SCROLL OPEN WRAPPED STORY FRAME */}
      <div
        ref={storyFrameRef}
        onClick={handleTapZone}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full h-[100dvh] md:w-auto md:h-[calc(100dvh-20px)] md:max-h-[1040px] md:aspect-[9/16] max-w-[100vw] md:rounded-[22px] overflow-hidden overscroll-none touch-none bg-[#07090f] shadow-[0_28px_90px_rgba(0,0,0,0.92)] md:border md:border-white/14 flex flex-col select-none shrink-0"
      >
        {/* LIVE THERMAL HEATWAVE SHADER BACKDROP */}
        <HeatwaveStage
          palette={activePalette}
          variant="story"
          shape={heatwaveCfg.shape}
          source={heatwaveCfg.source}
          opacity={heatwaveCfg.opacity}
        />

        {/* OPENING SHAPES FLARE CHOREOGRAPHY ON EVERY SLIDE */}
        <SlideOpeningStage
          slide={slide}
          palette={activePalette}
          triggerKey={animKey}
        />

        {/* TOP STORY PROGRESS BARS + QUIET BRAND HEADER */}
        <div className="relative z-30 px-3.5 sm:px-4 pt-[max(0.625rem,env(safe-area-inset-top))] sm:pt-3 pb-1 shrink-0">
          <div className="flex gap-1 mb-2">
            {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => {
              const fill =
                idx < slide
                  ? 100
                  : idx === slide
                  ? slide === TOTAL_SLIDES - 1
                    ? 100
                    : Math.min(100, progress * 100)
                  : 0;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Jump to slide ${idx + 1}`}
                  onClick={() => {
                    progressRef.current = 0;
                    setProgress(0);
                    setSlide(idx);
                  }}
                  className="h-[3px] flex-1 rounded-full bg-white/20 overflow-hidden cursor-pointer"
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${fill}%`,
                      backgroundColor: activePalette.accent,
                    }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <WeighingScaleLogo
                className="w-4 h-4 shrink-0"
                color={activePalette.accent}
              />
              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="font-heading font-semibold text-xs text-white shrink-0 leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                    {BRAND.name}
                  </span>
                  <span className="font-mono-num text-[10.5px] text-white/75 truncate min-w-0 leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                    · {place.name}
                  </span>
                </div>
                <span className="hidden sm:block mt-0.5 text-[9.5px] font-mono-num text-white/65 leading-none truncate">
                  {BRAND.tagline}
                </span>
              </div>
            </div>

            <div className={`flex items-center gap-1 shrink-0 ${captureReferences ? 'invisible' : ''}`}>
              {slide < TOTAL_SLIDES - 1 && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? 'Resume story' : 'Pause story'}
                  className="w-7 h-7 rounded-full bg-[#080b14]/65 hover:bg-[#131824] border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  {paused ? (
                    <Play className="w-3 h-3 fill-white" />
                  ) : (
                    <Pause className="w-3 h-3" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share story"
                className="w-7 h-7 rounded-full bg-[#080b14]/65 hover:bg-[#131824] border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <Share2 className="w-3 h-3" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close wrapped"
                className="w-7 h-7 rounded-full bg-[#080b14]/65 hover:bg-[#131824] border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="absolute top-[74px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-[#fcd116] text-[#080b14] text-xs font-semibold shadow-xl whitespace-nowrap">
            {toast}
          </div>
        )}

        {/* OPEN ZERO-SCROLL STORY STAGE */}
        <div className="relative z-20 flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Dedicated left/right edge navigation strips so edge taps never accidentally click interactive slide items */}
          {slide > 0 && !captureReferences && (
            <button
              type="button"
              data-interactive="true"
              aria-label="Previous slide"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              className="absolute inset-y-0 left-0 w-[14%] z-30 bg-transparent cursor-pointer focus:outline-none"
            />
          )}
          {slide < TOTAL_SLIDES - 1 && !captureReferences && (
            <button
              type="button"
              data-interactive="true"
              aria-label="Next slide"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              className="absolute inset-y-0 right-0 w-[14%] z-30 bg-transparent cursor-pointer focus:outline-none"
            />
          )}
          {/* ================================================================= */}
          {/* SLIDE 0: COVER — CIRCULAR EMBLEM + OPEN 2×2 BIG STATS (IMAGE 1.2) */}
          {/* ================================================================= */}
          {slide === 0 && (
            <div
              key={`s0-${place.id}`}
              className="flex-1 min-h-0 px-4 sm:px-6 py-2 sm:py-4 flex flex-col items-center justify-center text-center"
            >
              <div className="story-stagger-1 flex flex-col items-center max-w-full">
                {!isNational && place.breadcrumb.length > 1 && (
                  <p className="mt-1 sm:mt-3 text-[10.5px] sm:text-[11px] font-mono-num text-white/70 line-clamp-1 max-w-full">
                    {place.breadcrumb.slice(0, -1).join(' · ')}
                  </p>
                )}
                <h2
                  className={`font-display ${coverTitleClass} leading-[0.96] text-white mt-1.5 sm:mt-2 text-balance max-w-full drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]`}
                >
                  {place.name}
                </h2>
                {isNational ? (
                  <p className="mt-1.5 text-[11px] sm:text-xs text-white/80">
                    2026 Edition · LGU COA CY 2017–2025 &amp; National DPWH FY 2022–2025
                  </p>
                ) : (
                  <>
                    <div className="mt-2 inline-flex items-center px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10.5px] sm:text-[11px] font-medium text-[#fcd116] max-w-full truncate">
                      {wrappedRecap.personaTitle}
                    </div>
                    <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-white/75 max-w-[290px] leading-snug">
                      National DPWH works (FY 2022–2025) &amp; LGU COA audit (CY {coa.latestYear} · {coa.opinion})
                    </p>
                  </>
                )}
              </div>

              <div className="story-stagger-2 w-full border-t border-dotted border-white/20 my-3 sm:my-5" />

              {isNational ? (
                <div className="story-stagger-3 w-full grid grid-cols-2 gap-x-3 sm:gap-x-5 gap-y-3 sm:gap-y-5">
                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={Math.round(animCompleted).toLocaleString()}
                      variant="heavy"
                      fill={84}
                      minPx={22}
                      maxPx={54}
                      className="animate-num-pop text-white"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      Projects Built
                    </span>
                  </div>

                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={formatPesoCompact(animTotalRisk)}
                      variant="heavy"
                      fill={86}
                      minPx={22}
                      maxPx={54}
                      className="animate-num-pop text-[#fcd116]"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      Direct COA + 0% DPWH
                    </span>
                  </div>

                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={dataset.summary.cities.toLocaleString()}
                      variant="heavy"
                      fill={76}
                      minPx={22}
                      maxPx={54}
                      className="text-white"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      Cities Audited
                    </span>
                  </div>

                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={dataset.summary.municipalities.toLocaleString()}
                      variant="heavy"
                      fill={82}
                      minPx={22}
                      maxPx={54}
                      className="text-white"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      Towns Audited
                    </span>
                  </div>
                </div>
              ) : (
                <div className="story-stagger-3 w-full grid grid-cols-2 gap-x-3 sm:gap-x-5 gap-y-3 sm:gap-y-5">
                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={Math.round(animCompleted).toLocaleString()}
                      variant="heavy"
                      fill={82}
                      minPx={22}
                      maxPx={54}
                      className="animate-num-pop text-white"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      Projects Built
                    </span>
                  </div>

                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={`${dpwh.pastYearsFinishRatePct ?? wrappedRecap.deliveryRatePct}%`}
                      variant="heavy"
                      fill={80}
                      minPx={22}
                      maxPx={54}
                      className="text-[#4cc38a]"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      {dpwh.pastYearsFinishRatePct !== undefined
                        ? '2022–2024 Finish Rate'
                        : 'Finish Rate'}
                    </span>
                  </div>

                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={formatPesoCompact(animTotalRisk)}
                      variant="heavy"
                      fill={86}
                      minPx={22}
                      maxPx={54}
                      className="animate-num-pop text-[#fcd116]"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      Direct COA + 0% DPWH
                    </span>
                  </div>

                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={
                        wrappedRecap.peerCount > 1
                          ? `#${wrappedRecap.perCapitaRank}`
                          : 'PH'
                      }
                      variant="heavy"
                      fill={80}
                      minPx={22}
                      maxPx={54}
                      className="text-white"
                    />
                    <span className="mt-1 text-[11px] sm:text-xs text-white/75">
                      {wrappedRecap.peerCount > 1
                        ? `Rank of ${wrappedRecap.peerCount.toLocaleString()} Peers`
                        : 'Rank Among Peers'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* SLIDE 1: STEPPED OPENING SHAPES + 2 STACKED STATEMENTS (IMG 3+2.1)*/}
          {/* ================================================================= */}
          {slide === 1 && (
            <div
              key={`s1-${place.id}`}
              className="flex-1 min-h-0 px-4 sm:px-7 py-3 sm:py-8 flex flex-col items-center justify-center text-center"
            >
              {isNational ? (
                <>
                  <div className="story-stagger-1 w-full min-w-0">
                    <p className="text-xs sm:text-base font-medium text-white/85">
                      Across the Philippines, builders finished
                    </p>
                    <div className="bento-cqi min-w-0 w-full my-1">
                      <FitMetric
                        text={Math.round(animCompleted).toLocaleString()}
                        variant="heavy"
                        fill={82}
                        minPx={30}
                        maxPx={76}
                        className="animate-num-pop text-white"
                      />
                    </div>
                    <p className="text-sm sm:text-lg font-semibold text-white">
                      public works (2022–2025)
                    </p>
                    <p className="mt-1 text-[11px] sm:text-xs font-mono-num text-[#4cc38a]">
                      {formatPesoCompact(dpwh.completedBudgetPhp)} worth ·{' '}
                      {dpwh.pastYearsFinishRatePct}% of 2022–2024 projects finished
                    </p>
                  </div>

                  <div className="story-stagger-2 w-4/5 border-t border-dotted border-white/25 my-3 sm:my-4" />

                  <div className="story-stagger-3 w-full min-w-0">
                    <div className="bento-cqi min-w-0 w-full mb-1">
                      <FitMetric
                        text={Math.round(animStalledCount).toLocaleString()}
                        variant="heavy"
                        fill={76}
                        minPx={30}
                        maxPx={70}
                        className="animate-num-pop text-[#fcd116]"
                      />
                    </div>
                    <p className="text-xs sm:text-base font-medium text-white leading-snug text-balance">
                      funded projects ({formatPesoCompact(dpwh.stalledBudgetPhp)}) are still stuck at 0%
                    </p>
                    <p className="mt-1 text-[11px] sm:text-xs font-mono-num text-white/75">
                      Longest wait: {dpwh.maxFrozenDays.toLocaleString()} days · Peak{' '}
                      {dpwh.peakDpwhYear} ({formatPesoCompact(dpwh.peakDpwhBudgetPhp)})
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="story-stagger-1 w-full min-w-0">
                    <p className="text-xs sm:text-base font-medium text-white/85 text-balance">
                      Here in {place.name}, builders finished
                    </p>
                    <div className="bento-cqi min-w-0 w-full my-1">
                      <FitMetric
                        text={Math.round(animCompleted).toLocaleString()}
                        variant="heavy"
                        fill={78}
                        minPx={30}
                        maxPx={76}
                        className="animate-num-pop text-white"
                      />
                    </div>
                    <p className="text-sm sm:text-lg font-semibold text-white">
                      public projects ({dpwh.pastYearsFinishRatePct ?? wrappedRecap.deliveryRatePct}% of 2022–2024 finished)
                    </p>
                    <p className="mt-1 text-[11px] sm:text-xs text-white/80 leading-relaxed">
                      {roadsAndBridgesBuilt.toLocaleString()} roads ·{' '}
                      {infra.floodBuilt.toLocaleString()} flood walls ·{' '}
                      {infra.schoolsBuilt.toLocaleString()} schools ·{' '}
                      {infra.healthBuilt.toLocaleString()} clinics
                    </p>
                  </div>

                  <div className="story-stagger-2 w-4/5 border-t border-dotted border-white/25 my-3 sm:my-5" />

                  <div className="story-stagger-3 w-full min-w-0">
                    {dpwh.stalledCount > 0 ? (
                      <>
                        <div className="bento-cqi min-w-0 w-full mb-1">
                          <FitMetric
                            text={Math.round(animStalledCount).toLocaleString()}
                            variant="heavy"
                            fill={72}
                            minPx={28}
                            maxPx={68}
                            className="animate-num-pop text-[#fcd116]"
                          />
                        </div>
                        <p className="text-xs sm:text-base font-medium text-white leading-snug text-balance">
                          projects ({formatPesoCompact(dpwh.stalledBudgetPhp)}) haven&apos;t moved past 0%
                        </p>
                        <p className="mt-1 text-[11px] sm:text-xs font-mono-num text-white/75">
                          {dpwh.maxFrozenDays > 0
                            ? `Oldest wait: ${dpwh.maxFrozenDays.toLocaleString()} days · Avg ${formatPesoCompact(dpwh.avgProjectBudgetPhp)}`
                            : `Avg project cost: ${formatPesoCompact(dpwh.avgProjectBudgetPhp)}`}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="bento-cqi min-w-0 w-full mb-1">
                          <FitMetric
                            text="0"
                            variant="heavy"
                            fill={60}
                            minPx={32}
                            maxPx={74}
                            className="animate-num-pop text-[#4cc38a]"
                          />
                        </div>
                        <p className="text-sm sm:text-lg font-semibold text-[#4cc38a]">
                          0 projects stuck at 0%
                        </p>
                        <p className="mt-1 text-[11px] sm:text-xs text-white/80">
                          Every funded public project here has broken ground or finished
                        </p>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* SLIDE 2: NATIONWIDE TOP 5 CITIES / BY-PLACE 3 GIANT NUMBERS       */}
          {/* ================================================================= */}
          {slide === 2 && (
            <div
              key={`s2-${place.id}`}
              className="flex-1 min-h-0 px-7 sm:px-8 py-2 sm:py-4 flex flex-col justify-center"
            >
              {isNational ? (
                <div className="w-full flex flex-col min-w-0">
                  <div className="story-stagger-1 text-center mb-2.5 sm:mb-4">
                    <p className="text-[10.5px] sm:text-[11px] font-mono-num text-[#fcd116]">
                      Top 5 performing cities
                    </p>
                    <h3 className="font-display text-2xl sm:text-[34px] leading-[0.98] text-white mt-0.5 sm:mt-1">
                      Cities finishing what they start
                    </h3>
                    <p className="text-[10.5px] sm:text-[11px] text-white/70 mt-0.5 sm:mt-1">
                      Clean state audits + highest 2022–2024 finish rates · Tap any city
                    </p>
                  </div>

                  <div className="story-stagger-2 w-full divide-y divide-dotted divide-white/20 border-y border-dotted border-white/20">
                    {topPerformingCities.map((city, idx) => {
                      return (
                        <button
                          key={city.id}
                          type="button"
                          data-interactive="true"
                          onClick={() => void jumpToPlaceById(city.id)}
                          className="w-full py-2 sm:py-3 px-1 flex items-center justify-between gap-2.5 sm:gap-3 text-left group hover:bg-white/[0.04] transition-colors cursor-pointer"
                        >
                          <div className="flex items-baseline gap-2.5 sm:gap-3 min-w-0 flex-1">
                            <span className="font-display text-xl sm:text-2xl leading-none text-[#fcd116] w-4 sm:w-5 shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-heading font-bold text-xs sm:text-base text-white leading-tight truncate group-hover:text-[#fcd116] transition-colors">
                                {city.name}
                              </div>
                              <div className="text-[10.5px] sm:text-[11px] text-white/60 leading-tight mt-0.5 truncate">
                                {city.contextLabel} · {city.builtCount.toLocaleString()} built
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 text-right">
                            <div>
                              <div className="font-mono-num text-[11px] sm:text-sm font-bold text-[#4cc38a]">
                                {city.finishRatePct}% finished
                              </div>
                              <div className="text-[9.5px] sm:text-[10px] font-mono-num text-white/65">
                                {city.cleanStreakYears > 0
                                  ? `${city.cleanStreakYears}-yr clean audit`
                                  : 'Clean latest audit'}
                              </div>
                            </div>
                            <ArrowUpRight
                              className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/45 group-hover:text-[#fcd116] transition-colors shrink-0"
                              strokeWidth={1.6}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center justify-center text-center gap-2.5 sm:gap-4 min-w-0">
                  <div className="story-stagger-1 w-full min-w-0">
                    <div className="bento-cqi min-w-0 w-full">
                      <FitMetric
                        text={formatPesoCompact(animCoa)}
                        variant="heavy"
                        fill={82}
                        minPx={28}
                        maxPx={72}
                        className="animate-num-pop text-[#fcd116]"
                      />
                    </div>
                    <p className="mt-1 text-[11px] sm:text-[13px] text-white/85 leading-snug max-w-[300px] mx-auto">
                      {coa.findingsYear
                        ? `in CY ${coa.findingsYear} LGU COA notes (${formatPesoCompact(coa.directSpendingFlagsPhp)} direct spending · ${formatPesoCompact(coa.bookkeepingNotesPhp)} asset/ledger)`
                        : `in CY ${coa.latestYear} LGU COA audit (${coa.opinion} · 0 findings on file)`}
                    </p>
                  </div>

                  <div className="story-stagger-2 w-2/3 border-t border-dotted border-white/20" />

                  <div className="story-stagger-2 w-full min-w-0">
                    <div className="bento-cqi min-w-0 w-full">
                      <FitMetric
                        text={formatPesoCompact(animSplit)}
                        variant="heavy"
                        fill={80}
                        minPx={26}
                        maxPx={68}
                        className="text-white"
                      />
                    </div>
                    <p className="mt-1 text-[11px] sm:text-[13px] text-white/85 leading-snug max-w-[300px] mx-auto">
                      across {dpwh.thresholdClusterCount.toLocaleString()} DPWH contracts in ₱48M–₱50M / ₱95M–₱100M band
                    </p>
                  </div>

                  <div className="story-stagger-3 w-2/3 border-t border-dotted border-white/20" />

                  <div className="story-stagger-3 w-full min-w-0">
                    {dpwh.top1ContractorSharePct > 0 ? (
                      <>
                        <div className="bento-cqi min-w-0 w-full">
                          <FitMetric
                            text={`${dpwh.top1ContractorSharePct}%`}
                            variant="heavy"
                            fill={76}
                            minPx={28}
                            maxPx={72}
                            className="text-[#ff7a86]"
                          />
                        </div>
                        <p className="mt-1 text-[11px] sm:text-[13px] text-white/85 leading-snug max-w-[300px] mx-auto">
                          of DPWH budget went to top 1 anonymous contractor ({dpwh.top1ContractorProjects.toLocaleString()} contracts)
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="bento-cqi min-w-0 w-full">
                          <FitMetric
                            text={formatPesoCompact(coa.lguCashPhp)}
                            variant="heavy"
                            fill={80}
                            minPx={26}
                            maxPx={68}
                            className="text-[#7aa8ff]"
                          />
                        </div>
                        <p className="mt-1 text-[11px] sm:text-[13px] text-white/85 leading-snug max-w-[290px] mx-auto">
                          reported ending LGU bank balance (CY {coa.financeYear ?? coa.latestYear})
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* SLIDE 3: THERMAL BORDER FRAME (IMG 2.1)                           */}
          {/* NATIONWIDE: MOST MONEY LEFT HANGING / BY-PLACE: WHAT IT COULD BUY */}
          {/* ================================================================= */}
          {slide === 3 && (
            <div
              key={`s3-${place.id}`}
              className="flex-1 min-h-0 px-7 sm:px-8 py-2 sm:py-5 flex flex-col justify-center"
            >
              {isNational ? (
                <div className="w-full flex flex-col min-w-0">
                  <div className="story-stagger-1 text-center mb-2.5 sm:mb-4">
                    <p className="text-[10.5px] sm:text-[11px] font-mono-num text-[#ff7a86]">
                      Direct COA flags + 0% DPWH budgets
                    </p>
                    <h3 className="font-display text-2xl sm:text-[34px] leading-[0.98] text-white mt-0.5 sm:mt-1">
                      Top 5 cities (excl. property book notes)
                    </h3>
                    <p className="text-[10.5px] sm:text-[11px] text-white/70 mt-0.5 sm:mt-1">
                      Direct COA spending flags or 0% DPWH works · Tap any city
                    </p>
                  </div>

                  <div className="story-stagger-2 w-full divide-y divide-dotted divide-white/20 border-y border-dotted border-white/20">
                    {topMoneyLeftCities.map((city, idx) => {
                      return (
                        <button
                          key={city.id}
                          type="button"
                          data-interactive="true"
                          onClick={() => void jumpToPlaceById(city.id)}
                          className="w-full py-2 sm:py-3 px-1 flex items-center justify-between gap-2.5 sm:gap-3 text-left group hover:bg-white/[0.04] transition-colors cursor-pointer"
                        >
                          <div className="flex items-baseline gap-2.5 sm:gap-3 min-w-0 flex-1">
                            <span className="font-display text-xl sm:text-2xl leading-none text-[#ff7a86] w-4 sm:w-5 shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-heading font-bold text-xs sm:text-base text-white leading-tight truncate group-hover:text-[#fcd116] transition-colors">
                                {city.name}
                              </div>
                              <div className="text-[10.5px] sm:text-[11px] text-white/60 leading-tight mt-0.5 truncate">
                                {city.stalledCount.toLocaleString()} at 0% ·{' '}
                                {city.builtCount.toLocaleString()} built
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                            <span className="font-display text-lg sm:text-2xl leading-none text-[#fcd116]">
                              {formatPesoCompact(city.moneyLeftHangingPhp)}
                            </span>
                            <ArrowUpRight
                              className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/45 group-hover:text-[#fcd116] transition-colors shrink-0"
                              strokeWidth={1.6}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center text-center min-w-0">
                  <div className="story-stagger-1 max-w-full">
                    <h3 className="font-display text-xl sm:text-3xl leading-[1.0] text-white">
                      What that could have been used for
                    </h3>
                    <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs text-white/75 leading-snug max-w-[300px] mx-auto">
                      Scale comparison for{' '}
                      <strong className="text-[#fcd116] font-mono-num">
                        {formatPesoCompact(place.totalFlaggedAndStalledPhp)}
                      </strong>{' '}
                      (direct COA flags + 0% DPWH budgets; excludes property book values &amp; is not cash to spend)
                    </p>
                  </div>

                  <div className="story-stagger-2 w-full border-t border-dotted border-white/20 my-2.5 sm:my-4" />

                  <div className="story-stagger-2 w-full grid grid-cols-2 gap-x-3 sm:gap-x-5 gap-y-3 sm:gap-y-6">
                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animKidsFed))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="animate-num-pop text-[#fcd116]"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        Kids fed lunch (1 yr)
                      </span>
                    </div>

                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animDialysis))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="text-white"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        Free dialysis sessions
                      </span>
                    </div>

                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animClassrooms))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="text-[#4cc38a]"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        New classrooms
                      </span>
                    </div>

                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatWorkdays(animWorkdays)}
                        variant="heavy"
                        fill={84}
                        minPx={20}
                        maxPx={48}
                        className="text-[#7aa8ff]"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        Min-wage days / family
                      </span>
                    </div>
                  </div>

                  <div className="story-stagger-3 w-full border-t border-dotted border-white/20 my-2.5 sm:my-5" />

                  <p className="story-stagger-4 text-[10.5px] sm:text-xs font-mono-num text-white/80 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 max-w-full">
                    <span>
                      Bank cash:{' '}
                      <strong className="text-white">
                        {formatPesoCompact(coa.lguCashPhp)}
                      </strong>
                    </span>
                    {coa.lguSurplusDeficitPhp !== 0 && (
                      <span>
                        · Budget:{' '}
                        <strong className="text-white">
                          {coa.lguSurplusDeficitPhp >= 0 ? '+' : ''}
                          {formatPesoCompact(coa.lguSurplusDeficitPhp)}
                        </strong>
                      </span>
                    )}
                    {coa.debtPerResidentPhp > 0 && (
                      <span>
                        · Debt:{' '}
                        <strong className="text-white">
                          ₱{Math.round(coa.debtPerResidentPhp).toLocaleString()}/person
                        </strong>
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* SLIDE 4: TOP HORIZON GLOBE ARC (IMG 2.4)                          */}
          {/* NATIONWIDE: SCALE BENCHMARK / BY-PLACE: PLACE TWIN REVEAL         */}
          {/* ================================================================= */}
          {slide === 4 && (
            <div
              key={`s4-${place.id}`}
              className="flex-1 min-h-0 px-4 sm:px-6 pt-[76px] sm:pt-[138px] pb-2 sm:pb-4 flex flex-col items-center justify-center text-center"
            >
              {isNational ? (
                <div className="w-full flex flex-col items-center min-w-0">
                  <div className="story-stagger-1 max-w-full">
                    <p className="text-[10.5px] sm:text-[11px] font-mono-num text-[#fcd116]">
                      Everyday scale comparison
                    </p>
                    <h3 className="font-display text-xl sm:text-3xl leading-tight text-white mt-0.5 sm:mt-1">
                      What that could have been used for
                    </h3>
                    <p className="text-[10.5px] sm:text-[11px] text-white/75 mt-1 max-w-[300px] mx-auto leading-snug">
                      Scale comparison for {formatPesoCompact(place.totalFlaggedAndStalledPhp)} (direct LGU COA flags + 0% DPWH budgets; excludes PPE book values &amp; NGA totals)
                    </p>
                    {isNational && (
                      <p className="text-[10px] sm:text-[11px] text-white/70 font-mono-num mt-1">
                        1 school / {infra.peoplePerSchool.toLocaleString()} people ·{' '}
                        1 clinic / {infra.peoplePerHealthFacility.toLocaleString()} people
                      </p>
                    )}
                  </div>

                  <div className="story-stagger-2 w-full border-t border-dotted border-white/20 my-2.5 sm:my-4" />

                  <div className="story-stagger-3 w-full grid grid-cols-2 gap-x-3 sm:gap-x-5 gap-y-3 sm:gap-y-5">
                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animKidsFed))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="animate-num-pop text-[#fcd116]"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        Kids fed lunch (1 yr)
                      </span>
                    </div>

                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animDialysis))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="text-white"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        Free dialysis sessions
                      </span>
                    </div>

                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animClassrooms))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="text-[#4cc38a]"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        New public classrooms
                      </span>
                    </div>

                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatWorkdays(animWorkdays)}
                        variant="heavy"
                        fill={84}
                        minPx={20}
                        maxPx={48}
                        className="text-[#7aa8ff]"
                      />
                      <span className="mt-1 text-[11px] sm:text-xs text-white/80 leading-tight">
                        Min-wage days / family
                      </span>
                    </div>
                  </div>
                </div>
              ) : place.placeTwin ? (
                <div className="w-full flex flex-col items-center min-w-0">
                  <p className="story-stagger-1 text-xs sm:text-base text-white/85">
                    {place.name}&apos;s closest twin is
                  </p>

                  <h3
                    className={`story-stagger-2 font-display ${twinTitleClass} leading-[0.95] text-[#fcd116] mt-1.5 sm:mt-2 text-balance max-w-full`}
                  >
                    {place.placeTwin.name}
                  </h3>

                  <p className="story-stagger-2 mt-1.5 sm:mt-2 text-[11px] sm:text-xs font-mono-num text-white/75 truncate max-w-full">
                    {place.placeTwin.contextLabel} · {place.placeTwin.matchPct}% match
                  </p>

                  <div className="story-stagger-3 w-3/4 border-t border-dotted border-white/25 my-3 sm:my-5" />

                  <p className="story-stagger-3 text-xs sm:text-sm text-white/85 leading-relaxed max-w-[290px]">
                    Similar finish rate ({' '}
                    <strong className="text-white">
                      {wrappedRecap.deliveryRatePct}%
                    </strong>{' '}
                    vs{' '}
                    <strong className="text-white">
                      {place.placeTwin.deliveryRatePct}%
                    </strong>{' '}
                    ) and similar per-person direct audit flags and 0% DPWH works
                  </p>

                  <button
                    type="button"
                    data-interactive="true"
                    onClick={() => void jumpToPlaceById(place.placeTwin!.id)}
                    className="story-stagger-4 mt-3.5 sm:mt-5 inline-flex items-center gap-1.5 px-4 py-2 sm:py-2.5 rounded-full bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] font-semibold text-xs shadow-lg transition-colors cursor-pointer max-w-[74%] mx-auto"
                  >
                    <span className="truncate">Open {place.placeTwin.name}&apos;s Wrapped</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                  </button>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center min-w-0">
                  <p className="story-stagger-1 text-xs sm:text-sm text-white/80">
                    How {place.name} compares nationwide
                  </p>
                  <div className="story-stagger-2 bento-cqi min-w-0 w-full mt-2">
                    <FitMetric
                      text={`${wrappedRecap.deliveryRatePct}%`}
                      variant="heavy"
                      fill={72}
                      minPx={32}
                      maxPx={76}
                      className="text-[#fcd116]"
                    />
                  </div>
                  <p className="story-stagger-3 mt-2 text-xs sm:text-sm text-white/85 max-w-[280px]">
                    of tracked public projects finished across {place.name}.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* SLIDE 5: SHAREABLE WRAPPED POSTER — BENTO / HEADLINE / POSTER     */}
          {/* ================================================================= */}
          {slide === 5 && (
            <div
              key={`s5-${place.id}-${posterStyle}`}
              className="flex-1 min-h-0 px-3.5 sm:px-4 pt-1 pb-1.5 flex flex-col justify-between gap-2"
            >
              {(() => {
                const finishRate =
                  dpwh.pastYearsFinishRatePct ?? wrappedRecap.deliveryRatePct;
                const otherBuilt = Math.max(
                  0,
                  dpwh.completedCount -
                    (roadsAndBridgesBuilt +
                      infra.floodBuilt +
                      infra.schoolsBuilt +
                      healthAndWaterBuilt)
                );
                const infraTotal = Math.max(
                  1,
                  roadsAndBridgesBuilt +
                    infra.floodBuilt +
                    infra.schoolsBuilt +
                    healthAndWaterBuilt +
                    otherBuilt
                );
                const infraSegments = [
                  { label: 'Roads', count: roadsAndBridgesBuilt, color: '#4cc38a' },
                  { label: 'Flood', count: infra.floodBuilt, color: '#7aa8ff' },
                  { label: 'Schools', count: infra.schoolsBuilt, color: '#fcd116' },
                  { label: 'Health', count: healthAndWaterBuilt, color: '#ff7a86' },
                ];
                const rankBadge = isNational
                  ? `${BRAND.year} PH`
                  : wrappedRecap.peerCount > 1
                  ? `#${wrappedRecap.perCapitaRank} of ${wrappedRecap.peerCount}`
                  : `COA ${coa.latestYear}`;
                const workdaysShort =
                  wrappedRecap.familyWorkdaysLost >= 10
                    ? `${Math.round(wrappedRecap.familyWorkdaysLost)}d`
                    : `${wrappedRecap.familyWorkdaysLost.toFixed(1)}d`;
                const opinionToneClass =
                  coa.opinion === 'Unmodified'
                    ? 'text-[#4cc38a]'
                    : coa.opinion === 'Adverse' || coa.opinion === 'Disclaimer'
                    ? 'text-[#ff7a86]'
                    : 'text-[#fcd116]';
                const locationSubtitle = isNational
                  ? `${dataset.summary.totalPlaces.toLocaleString()} places · COA CY 2017–2025`
                  : place.breadcrumb.slice(0, -1).join(' · ') || 'Philippines';

                /* --------------------------------------------------------- */
                /* STYLE 1: BENTO — Tactile high-contrast colored bento grid */
                /* --------------------------------------------------------- */
                if (posterStyle === 'bento') {
                  return (
                    <div className="flex-1 min-h-0 rounded-[20px] bg-[#0a0d16]/94 border border-white/14 p-2.5 sm:p-3 flex flex-col justify-between gap-2 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
                      {/* Header */}
                      <div className="story-stagger-1 flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-xl bg-[#fcd116] flex items-center justify-center shrink-0">
                            <WeighingScaleLogo className="w-5 h-5" color="#080b14" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display text-[20px] sm:text-[24px] leading-[1.0] text-white truncate">
                              {place.name}
                            </h3>
                            <p className="text-[9.5px] font-mono-num text-white/65 truncate mt-0.5">
                              {locationSubtitle}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#f2f0ea] text-[#080b14] font-mono-num font-bold text-[9.5px] shrink-0">
                          {rankBadge}
                        </span>
                      </div>

                      {/* Row 1: 2 Bold High-Contrast Hero Bento Tiles */}
                      <div className="story-stagger-2 grid grid-cols-2 gap-2">
                        <div className="rounded-2xl bg-[#fcd116] text-[#080b14] p-2.5 sm:p-3 flex flex-col justify-between min-w-0">
                          <div className="text-[8.5px] sm:text-[9px] font-mono-num font-bold tracking-[0.06em] uppercase text-[#080b14]/70">
                            DPWH Finished
                          </div>
                          <div className="bento-cqi min-w-0 w-full my-0.5">
                            <FitMetric
                              text={Math.round(animCompleted).toLocaleString()}
                              variant="heavy"
                              fill={80}
                              minPx={24}
                              maxPx={42}
                              className="animate-num-pop text-[#080b14]"
                            />
                          </div>
                          <div className="text-[9.5px] font-semibold text-[#080b14]/85 truncate">
                            {finishRate}% of 2022–24 done
                          </div>
                        </div>

                        <div
                          className={`rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between min-w-0 text-[#080b14] ${
                            place.totalFlaggedAndStalledPhp > 0
                              ? 'bg-[#ff7a86]'
                              : 'bg-[#4cc38a]'
                          }`}
                        >
                          <div className="text-[8.5px] sm:text-[9px] font-mono-num font-bold tracking-[0.06em] uppercase text-[#080b14]/70">
                            Direct COA + 0%
                          </div>
                          <div className="bento-cqi min-w-0 w-full my-0.5">
                            <FitMetric
                              text={formatPesoCompact(animTotalRisk)}
                              variant="heavy"
                              fill={84}
                              minPx={22}
                              maxPx={40}
                              className="animate-num-pop text-[#080b14]"
                            />
                          </div>
                          <div className="text-[9px] sm:text-[9.5px] font-mono-num font-semibold text-[#080b14]/85 truncate">
                            {formatPesoCompact(coa.directSpendingFlagsPhp)} COA · {formatPesoCompact(dpwh.stalledBudgetPhp)} 0%
                          </div>
                        </div>
                      </div>

                      {/* Row 2: 3 Compact Tinted Bento Tiles */}
                      <div className="story-stagger-2 grid grid-cols-3 gap-1.5 sm:gap-2">
                        <div className="rounded-xl bg-[#151d32] border border-[#7aa8ff]/25 p-2 min-w-0">
                          <div className="text-[8px] font-mono-num uppercase tracking-[0.05em] text-white/60 truncate">
                            COA CY {coa.latestYear}
                          </div>
                          <div className={`font-heading font-bold text-xs sm:text-[13px] mt-0.5 truncate ${opinionToneClass}`}>
                            {coa.opinion}
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#f2f0ea] text-[#080b14] p-2 min-w-0">
                          <div className="text-[8px] font-mono-num uppercase tracking-[0.05em] text-[#080b14]/65 truncate">
                            0% Works
                          </div>
                          <div className="font-heading font-bold text-xs sm:text-[13px] mt-0.5 truncate font-mono-num">
                            {dpwh.stalledCount.toLocaleString()}
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#131927] border border-white/12 p-2 min-w-0">
                          <div className="text-[8px] font-mono-num uppercase tracking-[0.05em] text-white/60 truncate">
                            {isNational ? 'Cities' : 'Place Twin'}
                          </div>
                          <div className="font-heading font-bold text-xs sm:text-[13px] text-white mt-0.5 truncate">
                            {isNational
                              ? dataset.summary.cities.toLocaleString()
                              : place.placeTwin?.name ?? peerRankText}
                          </div>
                        </div>
                      </div>

                      {/* Row 3: Proportional Infrastructure Mix Bar */}
                      <div className="story-stagger-3 rounded-xl bg-white/[0.035] border border-white/10 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[8.5px] font-mono-num">
                          <span className="uppercase tracking-[0.06em] text-white/65">
                            Built infrastructure mix
                          </span>
                          <span className="text-white/80">
                            {formatPesoCompact(dpwh.completedBudgetPhp)} budget
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex gap-[2px]">
                          {infraSegments.map((seg) =>
                            seg.count > 0 ? (
                              <div
                                key={seg.label}
                                style={{
                                  width: `${Math.max(3, (seg.count / infraTotal) * 100)}%`,
                                  backgroundColor: seg.color,
                                }}
                              />
                            ) : null
                          )}
                          {otherBuilt > 0 && (
                            <div
                              className="bg-white/25"
                              style={{
                                width: `${Math.max(3, (otherBuilt / infraTotal) * 100)}%`,
                              }}
                            />
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-[9px] font-mono-num">
                          {infraSegments.map((seg) => (
                            <div key={seg.label} className="flex items-center gap-1 min-w-0">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: seg.color }}
                              />
                              <span className="text-white/65 truncate">{seg.label}</span>
                              <span className="text-white font-semibold shrink-0">
                                {formatNumberCompact(seg.count)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Row 4: Full-Width Civic Profile & Scale Bar */}
                      <div className="story-stagger-3 rounded-xl bg-[#0f1422] border border-white/14 px-2.5 py-2 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 min-w-0">
                          <span className="text-[8.5px] font-mono-num uppercase tracking-[0.06em] text-white/55 shrink-0">
                            Civic profile
                          </span>
                          <span className="font-heading font-bold text-xs text-[#fcd116] truncate">
                            {isNational ? '2026 National Ledger' : wrappedRecap.personaTitle}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 divide-x divide-white/10 pt-1 border-t border-white/10 text-center">
                          <div className="px-0.5 min-w-0">
                            <div className="font-mono-num font-bold text-[10.5px] text-[#fcd116] truncate">
                              {formatNumberCompact(eq.kidsFedYear)}
                            </div>
                            <div className="text-[8px] text-white/55 truncate">Lunches</div>
                          </div>
                          <div className="px-0.5 min-w-0">
                            <div className="font-mono-num font-bold text-[10.5px] text-white truncate">
                              {formatNumberCompact(eq.dialysisSessions)}
                            </div>
                            <div className="text-[8px] text-white/55 truncate">Dialysis</div>
                          </div>
                          <div className="px-0.5 min-w-0">
                            <div className="font-mono-num font-bold text-[10.5px] text-[#4cc38a] truncate">
                              {formatNumberCompact(eq.classrooms)}
                            </div>
                            <div className="text-[8px] text-white/55 truncate">Rooms</div>
                          </div>
                          <div className="px-0.5 min-w-0">
                            <div className="font-mono-num font-bold text-[10.5px] text-[#7aa8ff] truncate">
                              {workdaysShort}
                            </div>
                            <div className="text-[8px] text-white/55 truncate">Wage/fam</div>
                          </div>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono-num text-white/70 pt-0.5">
                        <span className="font-semibold text-white">{BRAND.domain}</span>
                        <span>WRAPPED {BRAND.year}</span>
                      </div>
                    </div>
                  );
                }

                /* --------------------------------------------------------- */
                /* STYLE 2: HEADLINE — Bold statement + 2x3 accent pill grid */
                /* --------------------------------------------------------- */
                if (posterStyle === 'headline') {
                  return (
                    <div className="flex-1 min-h-0 rounded-[20px] bg-[#080b14]/94 border border-[#fcd116]/30 p-3 sm:p-4 flex flex-col justify-between gap-2 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
                      {/* Header */}
                      <div className="story-stagger-1 flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <WeighingScaleLogo className="w-4 h-4 shrink-0" color="#fcd116" />
                          <span className="font-heading font-bold text-xs text-white truncate">
                            {place.name}
                          </span>
                        </div>
                        <span className="font-mono-num text-[10px] font-semibold text-[#fcd116] shrink-0">
                          {BRAND.year} · COA CY {coa.latestYear}
                        </span>
                      </div>

                      {/* Hero Statement */}
                      <div className="story-stagger-2 text-left space-y-0.5 my-auto">
                        <p className="text-xs sm:text-sm text-white/75">
                          {isNational
                            ? 'Across the Philippines, DPWH finished'
                            : `In ${place.name}, DPWH finished`}
                        </p>
                        <div className="bento-cqi min-w-0 w-full">
                          <FitMetric
                            text={Math.round(animCompleted).toLocaleString()}
                            variant="heavy"
                            fill={82}
                            minPx={34}
                            maxPx={62}
                            className="animate-num-pop text-white"
                          />
                        </div>
                        <p className="font-heading font-bold text-sm sm:text-base leading-snug text-white">
                          public works.{' '}
                          <span className="text-[#4cc38a]">
                            {finishRate}% of 2022–24 done.
                          </span>
                        </p>
                      </div>

                      {/* 2x3 Accent Grid (2 solid inverted + 4 crisp outlined) */}
                      <div className="story-stagger-3 grid grid-cols-2 gap-1.5 sm:gap-2">
                        <div className="rounded-xl bg-[#fcd116] text-[#080b14] px-2.5 py-2 min-w-0">
                          <div className="text-[8px] font-mono-num font-bold uppercase tracking-[0.06em] text-[#080b14]/70">
                            Direct COA + 0%
                          </div>
                          <div className="font-display text-lg sm:text-xl leading-tight truncate mt-0.5">
                            {formatPesoCompact(animTotalRisk)}
                          </div>
                        </div>

                        <div
                          className={`rounded-xl px-2.5 py-2 min-w-0 text-[#080b14] ${
                            coa.opinion === 'Unmodified' ? 'bg-[#4cc38a]' : 'bg-[#f2f0ea]'
                          }`}
                        >
                          <div className="text-[8px] font-mono-num font-bold uppercase tracking-[0.06em] text-[#080b14]/70">
                            COA Opinion
                          </div>
                          <div className="font-display text-lg sm:text-xl leading-tight truncate mt-0.5">
                            {coa.opinion}
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#fcd116]/30 bg-white/[0.02] px-2.5 py-1.5 min-w-0">
                          <div className="text-[8px] font-mono-num uppercase tracking-[0.05em] text-white/60">
                            0% Progress
                          </div>
                          <div className="font-mono-num font-bold text-xs sm:text-sm text-white truncate mt-0.5">
                            {dpwh.stalledCount.toLocaleString()} works
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#fcd116]/30 bg-white/[0.02] px-2.5 py-1.5 min-w-0">
                          <div className="text-[8px] font-mono-num uppercase tracking-[0.05em] text-white/60">
                            Roads &amp; Flood
                          </div>
                          <div className="font-mono-num font-bold text-xs sm:text-sm text-white truncate mt-0.5">
                            {roadsAndBridgesBuilt.toLocaleString()} · {infra.floodBuilt.toLocaleString()}
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#fcd116]/30 bg-white/[0.02] px-2.5 py-1.5 min-w-0">
                          <div className="text-[8px] font-mono-num uppercase tracking-[0.05em] text-white/60">
                            Wage Days / Fam
                          </div>
                          <div className="font-mono-num font-bold text-xs sm:text-sm text-[#7aa8ff] truncate mt-0.5">
                            {formatWorkdays(wrappedRecap.familyWorkdaysLost)}
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#fcd116]/30 bg-white/[0.02] px-2.5 py-1.5 min-w-0">
                          <div className="text-[8px] font-mono-num uppercase tracking-[0.05em] text-white/60">
                            {isNational ? 'Places Indexed' : 'Place Twin'}
                          </div>
                          <div className="font-heading font-bold text-xs sm:text-sm text-white truncate mt-0.5">
                            {isNational
                              ? dataset.summary.totalPlaces.toLocaleString()
                              : place.placeTwin?.name ?? peerRankText}
                          </div>
                        </div>
                      </div>

                      {/* Scale Metadata + Footer */}
                      <div className="space-y-1.5 pt-1 border-t border-white/12">
                        <div className="text-[8.5px] font-mono-num text-white/65 truncate">
                          SCALE: {formatNumberCompact(eq.kidsFedYear)} LUNCHES · {formatNumberCompact(eq.dialysisSessions)} DIALYSIS · {formatNumberCompact(eq.classrooms)} ROOMS
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono-num text-white/75">
                          <span className="font-semibold text-white">{BRAND.domain}</span>
                          <span>WRAPPED {BRAND.year}</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                /* --------------------------------------------------------- */
                /* STYLE 3: POSTER — Swiss archival broadsheet ledger poster */
                /* --------------------------------------------------------- */
                return (
                  <div className="flex-1 min-h-0 rounded-[20px] bg-[#f3efe4] text-[#080b14] p-3 sm:p-3.5 flex flex-col justify-between gap-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
                    {/* Poster Header */}
                    <div className="story-stagger-1 flex items-center justify-between gap-2 pb-2 border-b border-[#080b14]/20 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-[#080b14] flex items-center justify-center shrink-0">
                          <WeighingScaleLogo className="w-5 h-5" color="#fcd116" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-[20px] sm:text-[25px] leading-[0.98] text-[#080b14] truncate">
                            {place.name}
                          </h3>
                          <p className="text-[9px] font-mono-num text-[#080b14]/65 truncate mt-0.5">
                            {locationSubtitle}
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded-full bg-[#080b14] text-[#fcd116] font-mono-num font-bold text-[9px] shrink-0">
                        COA {coa.latestYear} · {coa.opinion}
                      </span>
                    </div>

                    {/* 2-Column Broadsheet Index */}
                    <div className="story-stagger-2 grid grid-cols-2 gap-x-3 text-left py-1">
                      <div className="min-w-0">
                        <div className="text-[8.5px] font-mono-num font-bold uppercase tracking-[0.07em] text-[#080b14]/60 mb-1">
                          {isNational ? 'Top finishing' : 'What got built'}
                        </div>
                        {isNational ? (
                          <ol className="space-y-0.5 text-[10px] leading-tight">
                            {topPerformingCities.slice(0, 4).map((city, idx) => (
                              <li key={city.id} className="flex items-baseline justify-between gap-1">
                                <span className="truncate font-medium">
                                  {idx + 1}. {city.name}
                                </span>
                                <span className="font-mono-num font-bold shrink-0">
                                  {city.finishRatePct}%
                                </span>
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <ol className="space-y-0.5 text-[10px] leading-tight">
                            <li className="flex justify-between gap-1">
                              <span className="truncate">1. Roads &amp; bridges</span>
                              <strong className="font-mono-num">{roadsAndBridgesBuilt.toLocaleString()}</strong>
                            </li>
                            <li className="flex justify-between gap-1">
                              <span className="truncate">2. Flood control</span>
                              <strong className="font-mono-num">{infra.floodBuilt.toLocaleString()}</strong>
                            </li>
                            <li className="flex justify-between gap-1">
                              <span className="truncate">3. Schools</span>
                              <strong className="font-mono-num">{infra.schoolsBuilt.toLocaleString()}</strong>
                            </li>
                            <li className="flex justify-between gap-1">
                              <span className="truncate">4. Health &amp; water</span>
                              <strong className="font-mono-num">{healthAndWaterBuilt.toLocaleString()}</strong>
                            </li>
                          </ol>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="text-[8.5px] font-mono-num font-bold uppercase tracking-[0.07em] text-[#080b14]/60 mb-1">
                          {isNational ? 'Highest direct + 0%' : 'Audit & context'}
                        </div>
                        {isNational ? (
                          <ol className="space-y-0.5 text-[10px] leading-tight">
                            {topMoneyLeftCities.slice(0, 4).map((city, idx) => (
                              <li key={city.id} className="flex items-baseline justify-between gap-1">
                                <span className="truncate font-medium">
                                  {idx + 1}. {city.name}
                                </span>
                                <span className="font-mono-num font-bold shrink-0">
                                  {formatPesoCompact(city.moneyLeftHangingPhp)}
                                </span>
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <dl className="space-y-0.5 text-[10px] leading-tight">
                            <div className="flex justify-between gap-1">
                              <dt className="truncate">Direct COA</dt>
                              <dd className="font-mono-num font-bold shrink-0">
                                {formatPesoCompact(coa.directSpendingFlagsPhp)}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-1">
                              <dt className="truncate">0% DPWH</dt>
                              <dd className="font-mono-num font-bold shrink-0">
                                {formatPesoCompact(dpwh.stalledBudgetPhp)}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-1">
                              <dt className="truncate">₱48M–100M</dt>
                              <dd className="font-mono-num font-bold shrink-0">
                                {dpwh.thresholdClusterCount.toLocaleString()} works
                              </dd>
                            </div>
                            <div className="flex justify-between gap-1">
                              <dt className="truncate">Twin</dt>
                              <dd className="font-semibold truncate max-w-[82px] text-right">
                                {place.placeTwin?.name ?? peerRankText}
                              </dd>
                            </div>
                          </dl>
                        )}
                      </div>
                    </div>

                    {/* 3 Stacked Ruled Ledger Rows (Swiss Typographic Poster) */}
                    <div className="story-stagger-3 divide-y divide-[#080b14]/20 border-y border-[#080b14]/25">
                      <div className="py-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-[9px] font-mono-num font-bold uppercase tracking-[0.07em] text-[#080b14]/70">
                          DPWH Finished
                        </span>
                        <span className="font-display text-[28px] sm:text-[34px] leading-[0.95] text-[#080b14]">
                          {Math.round(animCompleted).toLocaleString()}
                        </span>
                      </div>

                      <div className="py-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-[9px] font-mono-num font-bold uppercase tracking-[0.07em] text-[#080b14]/70">
                          Direct COA + 0%
                        </span>
                        <span className="font-display text-[28px] sm:text-[34px] leading-[0.95] text-[#b41826]">
                          {formatPesoCompact(animTotalRisk)}
                        </span>
                      </div>

                      <div className="py-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-[9px] font-mono-num font-bold uppercase tracking-[0.07em] text-[#080b14]/70">
                          2022–24 Finish Rate
                        </span>
                        <span className="font-display text-[28px] sm:text-[34px] leading-[0.95] text-[#0b5d3b]">
                          {finishRate}%
                        </span>
                      </div>
                    </div>

                    {/* Scale Line + Poster Colophon */}
                    <div className="space-y-1 pt-0.5">
                      <div className="text-[8.5px] font-mono-num text-[#080b14]/70 truncate">
                        Scale: {formatNumberCompact(eq.kidsFedYear)} lunches · {formatNumberCompact(eq.dialysisSessions)} dialysis · {formatNumberCompact(eq.classrooms)} rooms · {workdaysShort}/fam
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono-num font-bold text-[#080b14]">
                        <span>{BRAND.domain}</span>
                        <span>WRAPPED {BRAND.year}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Slide 5 Interactive Controls (Hidden when capturing PNG; z-40 above edge strips) */}
              {!captureReferences && (
                <div
                  data-interactive="true"
                  className="relative z-40 shrink-0 space-y-1.5"
                >
                  {/* Style Switcher (Bento · Headline · Poster) */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-full bg-white/[0.08] border border-white/14 p-0.5">
                      {POSTER_STYLES.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setPosterStyle(st.id)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                            posterStyle === st.id
                              ? 'bg-[#fcd116] text-[#080b14]'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    <div className="lg:hidden flex items-center gap-1 pr-0.5 shrink-0">
                      {HEATWAVE_PALETTES.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          title={p.name}
                          onClick={() => setActivePalette(p)}
                          className={`w-4 h-4 rounded-full cursor-pointer ${
                            activePalette.id === p.id
                              ? 'ring-2 ring-white'
                              : 'opacity-70'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${p.colors[1]}, ${p.colors[2]}, ${p.colors[3]})`,
                          }}
                          aria-label={`Switch theme to ${p.name}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Mobile-Only Download & Share Row */}
                  <div className="lg:hidden flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDownloadPng}
                      disabled={exporting}
                      className="flex-1 py-2 px-3 rounded-full bg-[#fcd116] text-[#080b14] font-semibold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                      <span>{exporting ? 'Saving PNG' : 'Save image'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      disabled={exporting}
                      className="py-2 px-4 rounded-full bg-white/15 text-white font-semibold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {captureReferences ? (
          <div className="relative z-30 shrink-0 bg-[#080b12] border-t border-white/15 px-3.5 py-2 text-[8.5px] leading-[1.4] text-white/80 text-left space-y-1">
            <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-1">
              <span className="font-semibold text-white">
                Public Records · COA CY {coa.latestYear} ({coa.opinion}) &amp; DPWH FY 2022–2025
              </span>
              <span className="font-mono-num text-[8px] text-white/60 shrink-0">
                {dataset.generatedAt.slice(0, 10)}
              </span>
            </div>
            <div>
              <span className="font-semibold text-white/95">Data sources: </span>
              BetterGovPH on Hugging Face (coa-audits, dpwh-transparency-data, critical-facilities) · PSA OpenSTAT (2024 Census, 2023 FIES) · DOLE-NWPC.
            </div>
            {((place.coa.topFindings && place.coa.topFindings.length > 0) ||
              (place.dpwh.topFlagged && place.dpwh.topFlagged.length > 0)) && (
              <div className="text-white/70 font-mono-num text-[8px]">
                <span className="font-sans font-semibold text-white/90">Refs: </span>
                {(place.coa.topFindings ?? [])
                  .slice(0, 2)
                  .map((f) => `${f.sourceFile}${f.sourcePage ? ` p.${f.sourcePage}` : ''}`)
                  .join(', ')}
                {place.coa.topFindings?.length && place.dpwh.topFlagged?.length ? ' · ' : ''}
                {place.dpwh.topFlagged?.length
                  ? `DPWH ${place.dpwh.topFlagged
                      .slice(0, 3)
                      .map((item) => item.contractId)
                      .join(', ')}`
                  : ''}
              </div>
            )}
            <div className="text-white/65">
              <span className="font-semibold text-white/85">How to read: </span>
              LGU audits &amp; national DPWH works are separate offices; DPWH amounts are contract budgets (not cash paid); {formatPesoCompact(coa.bookkeepingNotesPhp)} in property/ledger notes excluded from scale. Not a finding of wrongdoing. Verify at {BRAND.domain}/method.
            </div>
          </div>
        ) : (
          /* QUIET PLAIN-ENGLISH SOURCE & FAIRNESS NOTE */
          <div className="relative z-20 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-0.5 text-center shrink-0">
            <p className="text-[9px] sm:text-[10px] font-mono-num leading-[1.3] text-white/65 text-balance drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              {QUIET_FAIRNESS_NOTE}
            </p>
          </div>
        )}

        {/* In-App Browser Long-Press PNG Save Modal */}
        {pngPreviewUrl && (
          <div
            data-interactive="true"
            className="absolute inset-0 z-50 bg-black/90 backdrop-blur-md p-4 flex flex-col items-center justify-center gap-3 touch-auto"
            onClick={() => setPngPreviewUrl(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[320px] flex flex-col items-center gap-2.5"
            >
              <p className="text-xs font-medium text-[#fcd116] text-center">
                Long-press the image below to save to your device
              </p>
              <img
                src={pngPreviewUrl}
                alt={`${place.name} ${BRAND.name} poster`}
                className="w-full max-h-[72dvh] object-contain rounded-xl border border-white/20 shadow-2xl"
              />
              <button
                type="button"
                onClick={() => setPngPreviewUrl(null)}
                className="w-full py-2.5 rounded-full bg-white/15 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                Close preview
              </button>
            </div>
          </div>
        )}

        {/* Share Drawer Modal */}
        {shareOpen && (
          <div
            data-interactive="true"
            className="absolute inset-0 z-40 bg-black/75 backdrop-blur-md flex items-end touch-auto"
            onClick={() => setShareOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-[20px] bg-[#0e121d] border-t border-white/16 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-heading font-bold text-base text-white">
                    Share {place.name} {BRAND.name}
                  </h4>
                  <p className="text-[11px] text-white/60">
                    {isNational ? 'Nationwide 2026 Recap' : wrappedRecap.personaTitle} · 1080×1920 Poster PNG · {BRAND.domain}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShareOpen(false)}
                  aria-label="Close share drawer"
                  className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await handleDownloadPng();
                  setShareOpen(false);
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#fcd116] text-[#080b14] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                Save 1080×1920 {BRAND.name} PNG
              </button>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                    shareCaption
                  )}&url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-center text-white transition-colors"
                >
                  Post on X
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                    shareUrl
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-center text-white transition-colors"
                >
                  Facebook
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#fcd116]" strokeWidth={1.5} />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Desktop Next Arrow */}
      <button
        type="button"
        onClick={goNext}
        disabled={slide === TOTAL_SLIDES - 1}
        aria-label="Next slide"
        className="hidden md:flex items-center justify-center w-10 h-10 rounded-lg bg-[#131824] hover:bg-[#1a2030] disabled:opacity-20 text-[#f2f0ea] border border-[#f2f0ea]/[0.12] z-20 transition-colors cursor-pointer shrink-0"
      >
        <ChevronRight className="w-5 h-5" strokeWidth={1.5} />
      </button>

      {/* DESKTOP STUDIO RAIL */}
      <aside className="hidden lg:flex flex-col w-[248px] rounded-2xl bg-[#0e121d] border border-[#f2f0ea]/[0.10] p-4 gap-3.5 text-[#f2f0ea] shrink-0">
        <div className="space-y-1 pb-3 border-b border-[#f2f0ea]/[0.08]">
          <div className="text-xs font-mono-num text-[#fcd116]">
            {isNational ? 'Nationwide 2026 Recap' : wrappedRecap.personaTitle}
          </div>
          <div className="font-heading font-bold text-sm text-[#f2f0ea]">
            {place.name}
          </div>
          <div className="text-[11px] font-mono-num text-[#8e97ab]">
            Slide {slide + 1} of {TOTAL_SLIDES} · {peerRankText}
          </div>
        </div>

        {/* 6-Slide Quick-Jump List */}
        <div className="space-y-1">
          {railLabels.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                progressRef.current = 0;
                setProgress(0);
                setSlide(idx);
              }}
              className={`w-full h-8 px-2.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                slide === idx
                  ? 'bg-[#1a2030] text-[#fcd116] font-medium'
                  : 'text-[#9ea6b8] hover:text-[#f2f0ea] hover:bg-[#131824]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Poster Style Selector (Slide 5) */}
        {slide === TOTAL_SLIDES - 1 && (
          <div className="space-y-2 pt-2 border-t border-[#f2f0ea]/[0.08]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9ea6b8]">Poster style</span>
              <span className="font-mono-num text-[11px] text-[#fcd116] capitalize">
                {posterStyle}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {POSTER_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPosterStyle(st.id)}
                  className={`h-8 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                    posterStyle === st.id
                      ? 'bg-[#fcd116] border-[#fcd116] text-[#080b14] font-semibold'
                      : 'bg-[#131824] border-[#f2f0ea]/[0.08] text-[#9ea6b8] hover:text-[#f2f0ea]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PH Flag Palette Selector */}
        <div className="space-y-2 pt-2 border-t border-[#f2f0ea]/[0.08]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#9ea6b8]">PH Flag palette</span>
            <span className="font-mono-num text-[11px] text-[#8e97ab]">
              {activePalette.name}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {HEATWAVE_PALETTES.map((p) => {
              const sel = activePalette.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePalette(p)}
                  className={`h-9 px-2 rounded-lg border flex items-center gap-1.5 text-[11px] transition-colors cursor-pointer ${
                    sel
                      ? 'bg-[#1a2030] border-[#fcd116] text-[#f2f0ea] font-medium'
                      : 'bg-[#131824] border-[#f2f0ea]/[0.08] text-[#9ea6b8] hover:text-[#f2f0ea]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${p.colors[1]}, ${p.colors[2]}, ${p.colors[3]})`,
                    }}
                  />
                  <span>{p.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Direct Export Actions */}
        <div className="pt-2 border-t border-[#f2f0ea]/[0.08] space-y-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="w-full h-10 px-3 rounded-lg bg-[#fcd116] hover:bg-[#f0c50f] active:scale-[0.98] text-[#080b14] font-semibold text-xs flex items-center justify-center gap-2 transition-[background-color,transform] cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" strokeWidth={1.5} />
            <span>{exporting ? 'Saving 1080×1920 PNG' : 'Download 1080×1920 PNG'}</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            disabled={exporting}
            className="w-full h-10 px-3 rounded-lg bg-[#1a2030] hover:bg-[#232b40] border border-[#f2f0ea]/[0.12] text-[#f2f0ea] font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Share2 className="w-4 h-4" strokeWidth={1.5} />
            <span>Share poster</span>
          </button>
        </div>
      </aside>
    </div>
  );
};



