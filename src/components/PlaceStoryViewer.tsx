import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  GraduationCap,
  HeartPulse,
  Layers,
  Pause,
  Play,
  Route,
  School,
  Share2,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
  Waves,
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
import {
  PH_2026_CULTURE_ROWS,
  PH_2026_META,
  type Ph2026CultureRow,
} from '../data/ph2026YearInReview';
import type { HeatwaveShape } from './Heatwave';
import {
  HeatwaveStage,
  SlideOpeningStage,
  WeighingScaleLogo,
} from './ThermalVisuals';
import { blobToDataUrl, generatePlacePngBlob } from '../utils/exportPlacePng';
import {
  FOLK_TRACK_INFO,
  RegionalFolkPlayer,
  resolveFolkRegion,
} from '../utils/regionalFolkAudio';

interface PlaceStoryViewerProps {
  place: PlaceRecord;
  dataset: PlacesDataset;
  ensurePlaceLoaded: (id: string) => Promise<PlaceRecord | null>;
  onSelectPlace: (place: PlaceRecord) => void;
  onClose: () => void;
}

const LOCAL_TOTAL_SLIDES = 6;
const NATIONAL_TOTAL_SLIDES = 9;
const SLIDE_DURATION_MS = 9200;
const POSTER_WIDTH = 450;
const POSTER_HEIGHT = 800;

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand copy fallback for restricted in-app WebViews
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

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
  { shape: 'scale', source: 'top', opacity: 0.46 },
  { shape: 'question', source: 'bottom', opacity: 0.58 },
  { shape: 'radial', source: 'center', opacity: 0.62 },
  { shape: 'scale', source: 'top', opacity: 0.55 },
];

function cultureToneHex(tone: Ph2026CultureRow['tone']): string {
  switch (tone) {
    case 'green':
      return '#4cc38a';
    case 'blue':
      return '#7aa8ff';
    case 'white':
      return '#ffffff';
    default:
      return '#fcd116';
  }
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatIsoCutoff(iso?: string): { short: string; full: string } {
  const raw = (iso ?? '2026-01-14').slice(0, 10);
  const parts = raw.split('-').map(Number);
  if (parts.length === 3 && parts[0] && parts[1] >= 1 && parts[1] <= 12 && parts[2]) {
    const mon = SHORT_MONTHS[parts[1] - 1];
    return { short: `${mon} ${parts[0]}`, full: `${mon} ${parts[2]}, ${parts[0]}` };
  }
  return { short: 'Jan 2026', full: 'Jan 14, 2026' };
}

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

const AUDIT_YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];

function formatShortLocation(place: PlaceRecord): string {
  const parents = place.breadcrumb
    .slice(0, -1)
    .filter((seg) => !['Philippines', 'Luzon', 'Visayas', 'Mindanao'].includes(seg))
    .map((seg) => {
      const dashSplit = seg.split('—');
      if (dashSplit.length > 1) return dashSplit[1].trim();
      const hyphenSplit = seg.split(' - ');
      if (hyphenSplit.length > 1) return hyphenSplit[1].trim();
      return seg.trim();
    })
    .filter(Boolean);

  if (parents.length === 0) return 'Philippines';
  return parents.slice(-2).reverse().join(' · ');
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function opinionTileStyle(
  opinion: string | undefined,
  palette: HeatwavePalette
): { bg: string; ink: string; code: string } {
  if (!opinion) {
    return { bg: 'rgba(255,255,255,0.08)', ink: palette.inkMuted, code: '' };
  }
  const low = opinion.toLowerCase();
  if (low.includes('unmodified') || low.includes('unqualified')) {
    return { bg: palette.positive, ink: '#080b14', code: 'U' };
  }
  if (low.includes('adverse')) return { bg: palette.alert, ink: '#ffffff', code: 'A' };
  if (low.includes('disclaimer')) return { bg: palette.accentSoft, ink: '#080b14', code: 'D' };
  if (low.includes('qualified') || low.includes('modified')) {
    return { bg: palette.ochre, ink: '#080b14', code: 'Q' };
  }
  return { bg: 'rgba(255,255,255,0.08)', ink: palette.inkMuted, code: '·' };
}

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
  const [activePalette, setActivePalette] = useState<HeatwavePalette>(() =>
    pickRandom(HEATWAVE_PALETTES)
  );
  const [soundOn, setSoundOn] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [captureReferences, setCaptureReferences] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string | null>(null);
  const [screenshotCleanMode, setScreenshotCleanMode] = useState(false);
  const [cleanHintVisible, setCleanHintVisible] = useState(false);
  const [posterScale, setPosterScale] = useState(1);
  const [preparedPng, setPreparedPng] = useState<{
    key: string;
    blob: Blob;
    file: File;
    dataUrl: string;
  } | null>(null);
  const [preparingPng, setPreparingPng] = useState(false);
  const [pngPrepFailed, setPngPrepFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const grainFilterId = useId().replace(/:/g, '');
  const audioPlayerRef = useRef<RegionalFolkPlayer | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const lastTickRef = useRef<number>(performance.now());
  const progressRef = useRef<number>(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const storyFrameRef = useRef<HTMLDivElement>(null);
  const cleanHintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const folkRegion = resolveFolkRegion(place);

  useEffect(() => {
    setSlide(0);
    progressRef.current = 0;
    setProgress(0);
    setActivePalette(pickRandom(HEATWAVE_PALETTES));
    setPngPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (soundOn && audioPlayerRef.current) {
      const nextRegion = resolveFolkRegion(place);
      void audioPlayerRef.current.switchRegion(nextRegion);
    }
  }, [place.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (pngPreviewUrl) URL.revokeObjectURL(pngPreviewUrl);
    };
  }, [pngPreviewUrl]);

  useEffect(() => {
    return () => {
      if (cleanHintTimerRef.current !== null) {
        window.clearTimeout(cleanHintTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden && audioPlayerRef.current) {
        audioPlayerRef.current.stop();
        setSoundOn(false);
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      audioPlayerRef.current?.dispose();
      audioPlayerRef.current = null;
    };
  }, []);

  const handleToggleSound = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!audioPlayerRef.current) {
      audioPlayerRef.current = new RegionalFolkPlayer();
    }
    if (soundOn) {
      audioPlayerRef.current.stop();
      setSoundOn(false);
    } else {
      setSoundOn(true);
      const track = FOLK_TRACK_INFO[folkRegion];
      showToast(`♪ ${track.title} · ${track.regionLabel}`);
      const ok = await audioPlayerRef.current.start(folkRegion);
      if (!ok) {
        setSoundOn(false);
        showToast('Audio unavailable — tap again to retry');
      }
    }
  };

  const isNational = place.level === 'national';
  const totalSlides = isNational ? NATIONAL_TOTAL_SLIDES : LOCAL_TOTAL_SLIDES;
  const safeSlide = Math.min(slide, totalSlides - 1);
  const summarySlideIndex = totalSlides - 1;
  const isSummarySlide = safeSlide === summarySlideIndex;
  const isNationalYearReviewSlide = isNational && safeSlide >= 5 && safeSlide <= 7;

  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
    setSlide(0);
  }, [place.id]);

  const effectivelyPaused =
    paused || shareOpen || screenshotCleanMode || Boolean(pngPreviewUrl) || isSummarySlide;

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || typeof ResizeObserver === 'undefined') return undefined;

    const computeScale = () => {
      const vw = Math.max(1, overlay.clientWidth);
      const vh = Math.max(1, overlay.clientHeight);
      let availW = vw - 16;
      let availH = vh - 16;
      if (screenshotCleanMode) {
        availW = Math.max(200, vw - 12);
        availH = Math.max(260, vh - 12);
      } else if (vw >= 1024) {
        // Reserve horizontal space for desktop prev/next arrows + rail + gaps
        availW = Math.max(240, vw - 408);
        availH = Math.max(320, vh - 24);
      } else {
        const dockH = dockRef.current ? dockRef.current.offsetHeight : isSummarySlide ? 104 : 0;
        availW = Math.max(200, vw - 16);
        availH = Math.max(260, vh - dockH - 16);
      }
      const next = Math.max(
        0.32,
        Math.min(availW / POSTER_WIDTH, availH / POSTER_HEIGHT, 1.32)
      );
      setPosterScale((prev) => (Math.abs(prev - next) < 0.002 ? prev : next));
    };

    computeScale();
    const ro = new ResizeObserver(computeScale);
    ro.observe(overlay);
    if (dockRef.current) ro.observe(dockRef.current);
    return () => ro.disconnect();
  }, [isSummarySlide, screenshotCleanMode]);

  const goNext = useCallback(() => {
    setSlide((prev) => {
      if (prev < totalSlides - 1) {
        progressRef.current = 0;
        setProgress(0);
        return prev + 1;
      }
      return prev;
    });
  }, [totalSlides]);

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
        setSlide((prev) => (prev < totalSlides - 1 ? prev + 1 : prev));
        return;
      }
      setProgress(progressRef.current);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeSlide, effectivelyPaused, totalSlides]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (screenshotCleanMode) setScreenshotCleanMode(false);
        else if (pngPreviewUrl) setPngPreviewUrl(null);
        else if (shareOpen) setShareOpen(false);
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
  }, [goNext, goPrev, onClose, shareOpen, screenshotCleanMode, pngPreviewUrl]);

  const { infra, dpwh, coa, wrappedRecap } = place;
  const coaCombined = coa.flaggedPhp;
  const eq = computeCivicEquivalents(place.totalFlaggedAndStalledPhp);

  const topPerformingCities = useMemo(
    () =>
      [...(place.nationalHighlights?.topPerformingCities ?? [])]
        .sort((a, b) => b.finishRatePct - a.finishRatePct)
        .slice(0, 5),
    [place.nationalHighlights]
  );
  const topMoneyLeftCities = useMemo(
    () =>
      [...(place.nationalHighlights?.topMoneyLeftCities ?? [])]
        .sort((a, b) => b.moneyLeftHangingPhp - a.moneyLeftHangingPhp)
        .slice(0, 5),
    [place.nationalHighlights]
  );

  const roadsAndBridgesBuilt =
    infra.roadsBuilt + infra.bridgesBuilt + infra.farmRoadsBuilt;
  const healthAndWaterBuilt = infra.healthBuilt + infra.waterBuilt;

  // Animated count-ups triggered on every place or slide change
  const animKey = `${place.id}-${safeSlide}`;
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
            '2. Built vs. 0% (Jan 2026)',
            '3. Top performing cities',
            '4. Highest flags & 0%',
            '5. Everyday scale',
            '6. 2026 Courts & Budget',
            '7. 2026 Economy & Nature',
            '8. 2026 Sports & Culture',
            '9. Nationwide Wrapped poster',
          ]
        : [
            '1. Place overview',
            '2. Built vs. 0% (Jan 2026)',
            '3. The paper trail',
            '4. Everyday scale',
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

  const dpwhCutoff = formatIsoCutoff(dataset.timeframes?.dpwhSnapshotCutoff);
  const shareUrl = `${window.location.origin}${window.location.pathname}?place=${place.id}`;
  const shareCaption = isNational
    ? `Philippines — ${BRAND.name} ${BRAND.year}: ${dpwh.completedCount.toLocaleString()} DPWH works finished (FY 2022–2025, data ended ${dpwhCutoff.short}), ${formatPesoCompact(place.totalFlaggedAndStalledPhp)} in direct LGU COA flags + 0% DPWH budgets (excl. property notes). Public records snapshot, not live status — ${BRAND.domain}`
    : `${place.breadcrumb.join(' › ')} — ${BRAND.name} ${BRAND.year} (${wrappedRecap.personaTitle}): ${dpwh.completedCount.toLocaleString()} DPWH works finished, ${formatPesoCompact(place.totalFlaggedAndStalledPhp)} in direct COA flags + 0% DPWH budgets (COA CY ${coa.latestYear}; DPWH data ended ${dpwhCutoff.short}). Public records snapshot, not live status — ${BRAND.domain}`;

  const isInAppWebView =
    typeof navigator !== 'undefined' &&
    /FBAN|FBAV|FB_IAB|FB4A|FBIOS|Messenger|Instagram|Musical_ly|ByteLocale|Line\/|TikTok/i.test(
      navigator.userAgent
    );
  const isAndroid =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';
  const preparedKey = `${place.id}|${safeSlide}|${activePalette.id}`;
  const pngFilename = `iskorwrapped-${BRAND.year}-${place.slug}.png`;

  useEffect(() => {
    setPreparedPng(null);
    setPngPrepFailed(false);
    setPreparingPng(false);
  }, [preparedKey]);

  const captureCurrentSlide = useCallback(async () => {
    const frame = storyFrameRef.current;
    if (!frame) throw new Error('Story frame is not available');
    setCaptureReferences(true);
    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      return await generatePlacePngBlob(frame, {
        width: POSTER_WIDTH,
        height: POSTER_HEIGHT,
        pixelRatio: isInAppWebView ? 2 : 2.4,
        backgroundColor: activePalette.bg,
        timeoutMs: 12000,
        style: {
          transform: 'none',
          transformOrigin: 'top left',
          width: `${POSTER_WIDTH}px`,
          height: `${POSTER_HEIGHT}px`,
          maxWidth: 'none',
          maxHeight: 'none',
          borderRadius: '0px',
          border: 'none',
          margin: '0',
        },
      });
    } finally {
      setCaptureReferences(false);
    }
  }, [activePalette.bg, isInAppWebView]);

  // Pre-build the PNG in the background while the Share Modal is open so
  // sharing a file from inside the modal preserves a fresh synchronous gesture.
  useEffect(() => {
    if (!shareOpen || screenshotCleanMode) return undefined;
    if (preparedPng?.key === preparedKey || preparingPng || pngPrepFailed) return undefined;
    let cancelled = false;
    setPreparingPng(true);
    (async () => {
      try {
        const blob = await captureCurrentSlide();
        if (cancelled) return;
        const file = new File([blob], pngFilename, { type: 'image/png' });
        const dataUrl = await blobToDataUrl(blob);
        if (cancelled) return;
        setPreparedPng({ key: preparedKey, blob, file, dataUrl });
      } catch {
        if (!cancelled) setPngPrepFailed(true);
      } finally {
        if (!cancelled) setPreparingPng(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    shareOpen,
    screenshotCleanMode,
    isInAppWebView,
    preparedPng,
    preparedKey,
    preparingPng,
    pngPrepFailed,
    captureCurrentSlide,
    pngFilename,
  ]);

  const triggerBlobDownload = useCallback((blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const enterCleanScreenshotMode = useCallback(() => {
    setShareOpen(false);
    setPngPreviewUrl(null);
    setScreenshotCleanMode(true);
    setCleanHintVisible(true);
    if (cleanHintTimerRef.current !== null) {
      window.clearTimeout(cleanHintTimerRef.current);
    }
    cleanHintTimerRef.current = window.setTimeout(() => {
      setCleanHintVisible(false);
    }, 2200);
  }, []);

  const openInExternalBrowser = async () => {
    if (isAndroid && typeof window !== 'undefined') {
      const intentUrl = `intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=https;package=com.android.chrome;end`;
      window.location.href = intentUrl;
      return;
    }
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      showToast('Link copied — tap ··· then Open in Safari/Browser');
    } else {
      showToast('Tap ··· at the corner and choose Open in Browser');
    }
  };

  const handleCopyCaption = async () => {
    const ok = await copyTextSafe(`${shareCaption}\n${shareUrl}`);
    if (ok) {
      setCopiedCaption(true);
      showToast('Caption & link copied — paste in your post');
      setTimeout(() => setCopiedCaption(false), 2000);
    } else {
      showToast('Could not copy caption — try Clean Poster screenshot');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      setCopied(true);
      showToast('Direct place link copied');
      setTimeout(() => setCopied(false), 2000);
    } else {
      showToast('Copy failed — copy URL from address bar');
    }
  };

  const handleNativeShareLink = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${place.name} — ${BRAND.name} ${BRAND.year}`,
          text: shareCaption,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    await handleCopyCaption();
  };

  const handleDownloadPng = async () => {
    const ready = preparedPng?.key === preparedKey ? preparedPng : null;
    if (isInAppWebView) {
      if (ready && canShareFiles) {
        try {
          if (navigator.canShare({ files: [ready.file] })) {
            await navigator.share({
              title: `${place.name} — ${BRAND.name} ${BRAND.year}`,
              text: shareCaption,
              files: [ready.file],
            });
            return;
          }
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return;
        }
      }
      setShareOpen(true);
      return;
    }
    if (ready) {
      triggerBlobDownload(ready.blob, pngFilename);
      setShareOpen(false);
      showToast(`Saved ${BRAND.name} PNG poster`);
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await captureCurrentSlide();
      triggerBlobDownload(blob, pngFilename);
      setShareOpen(false);
      showToast(`Saved ${BRAND.name} PNG poster`);
    } catch (err) {
      console.error(err);
      showToast('Could not generate PNG — try Clean Poster Mode');
    } finally {
      setExporting(false);
    }
  };

  const handleSharePreparedImage = async () => {
    const ready = preparedPng?.key === preparedKey ? preparedPng : null;
    if (!ready) {
      if (isInAppWebView) {
        enterCleanScreenshotMode();
      } else {
        await handleDownloadPng();
      }
      return;
    }
    if (canShareFiles) {
      try {
        if (navigator.canShare({ files: [ready.file] })) {
          await navigator.share({
            title: `${place.name} — ${BRAND.name} ${BRAND.year}`,
            text: shareCaption,
            files: [ready.file],
          });
          setShareOpen(false);
          return;
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    if (!isInAppWebView) {
      triggerBlobDownload(ready.blob, pngFilename);
      setShareOpen(false);
      showToast(`Saved ${BRAND.name} PNG poster`);
      return;
    }
    setShareOpen(false);
    setPngPreviewUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return ready.dataUrl;
    });
  };

  // Never block Share behind html-to-image capture; open immediately so in-app
  // WebViews always respond with reliable 0ms screenshot / link / file share actions.
  const handleShare = () => {
    setShareOpen(true);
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

  const heatwaveCfg = isSummarySlide
    ? SLIDE_HEATWAVE_CONFIG[SLIDE_HEATWAVE_CONFIG.length - 1]
    : SLIDE_HEATWAVE_CONFIG[safeSlide] ?? SLIDE_HEATWAVE_CONFIG[0];

  const showPosterColophon = captureReferences || screenshotCleanMode;

  const coverTitleClass =
    place.name.length > 22
      ? 'text-[32px]'
      : place.name.length > 14
      ? 'text-[38px]'
      : 'text-[44px]';

  const twinTitleClass =
    (place.placeTwin?.name.length ?? 0) > 20
      ? 'text-[38px]'
      : (place.placeTwin?.name.length ?? 0) > 13
      ? 'text-[46px]'
      : 'text-[54px]';

  return (
    <div
      ref={overlayRef}
      onClick={screenshotCleanMode ? () => setScreenshotCleanMode(false) : undefined}
      className={`fixed inset-0 z-50 flex flex-col lg:flex-row items-center justify-center lg:gap-5 overflow-hidden overscroll-none touch-none ${
        screenshotCleanMode
          ? 'bg-black p-0 cursor-pointer'
          : 'bg-[#06080f]/95 backdrop-blur-sm p-0 lg:p-2.5'
      }`}
    >
      {/* Desktop Prev Arrow */}
      {!screenshotCleanMode && (
        <button
          type="button"
          onClick={goPrev}
          disabled={safeSlide === 0}
          aria-label="Previous slide"
          className="hidden lg:flex items-center justify-center w-10 h-10 rounded-lg bg-[#131824] hover:bg-[#1a2030] disabled:opacity-20 text-[#f2f0ea] border border-[#f2f0ea]/[0.12] z-20 transition-colors cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-5 h-5" strokeWidth={1.5} />
        </button>
      )}

      {/* FIXED CANONICAL 9:16 (450×800) POSTER STAGE — PROPORTIONALLY SCALED TO ANY SCREEN */}
      <div
        className={`flex items-center justify-center overflow-hidden ${
          screenshotCleanMode
            ? 'w-full h-full'
            : 'flex-1 min-h-0 w-full lg:flex-none lg:w-auto lg:h-full'
        }`}
      >
        <div
          className="relative shrink-0"
          style={{
            width: `${Math.round(POSTER_WIDTH * posterScale)}px`,
            height: `${Math.round(POSTER_HEIGHT * posterScale)}px`,
          }}
        >
          <div
            ref={storyFrameRef}
            onClick={screenshotCleanMode ? undefined : handleTapZone}
            onTouchStart={screenshotCleanMode ? undefined : handleTouchStart}
            onTouchEnd={screenshotCleanMode ? undefined : handleTouchEnd}
            className={`relative overflow-hidden overscroll-none touch-none shadow-[0_28px_90px_rgba(0,0,0,0.92)] flex flex-col select-none ${
              showPosterColophon
                ? 'rounded-none border-0'
                : 'rounded-[20px] border border-white/14'
            }`}
            style={{
              width: `${POSTER_WIDTH}px`,
              height: `${POSTER_HEIGHT}px`,
              transform: `scale(${posterScale})`,
              transformOrigin: 'top left',
              backgroundColor: activePalette.bg,
              color: activePalette.ink,
            }}
          >
        {/* BACKDROP: UNIFIED HEATWAVE SHADER ACROSS ALL SLIDES + POSTER GRAIN & CONTOUR ARCS ON FINAL SLIDE */}
        <HeatwaveStage
          palette={activePalette}
          variant="story"
          shape={heatwaveCfg.shape}
          source={heatwaveCfg.source}
          opacity={isSummarySlide ? 0.52 : heatwaveCfg.opacity}
        />
        {!isSummarySlide ? (
          <SlideOpeningStage
            slide={safeSlide % 5}
            palette={activePalette}
            triggerKey={animKey}
          />
        ) : (
          <>
            {/* Spotify-Wrapped diagonal stepped ribbon slash across the top masthead */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[38%] overflow-hidden"
            >
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={`s5-ribbon-${i}`}
                  className="absolute shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
                  style={{
                    width: '148%',
                    height: `${60 - i * 6}px`,
                    left: '-24%',
                    top: `${-8 + i * 36}px`,
                    transform: 'rotate(-11deg)',
                    background: `linear-gradient(95deg, ${activePalette.colors[0]}ee 0%, ${
                      i % 2 === 0 ? activePalette.colors[1] : activePalette.colors[2]
                    }e8 48%, ${activePalette.colors[3]}e6 96%)`,
                    borderBottom: '1px solid rgba(255,255,255,0.16)',
                    opacity: 0.92 - i * 0.1,
                  }}
                />
              ))}
            </div>

            {/* Calm dark velvet scrim: vibrant ribbons behind masthead, pure deep obsidian open stage below */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(7,9,15,0.16) 0%, rgba(7,9,15,0.40) 20%, rgba(7,9,15,0.92) 34%, rgba(7,9,15,0.96) 70%, rgba(7,9,15,0.99) 100%)',
              }}
            />

            {/* Subtle top-corner contour signal arcs leaving a calm dark center */}
            <svg
              aria-hidden="true"
              viewBox="0 0 400 720"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <g fill="none" stroke={activePalette.arcStroke} strokeWidth="1.1">
                <circle cx="336" cy="48" r="96" />
                <circle cx="336" cy="48" r="152" />
                <circle cx="336" cy="48" r="212" />
              </g>
            </svg>

            {/* Tactile film grain texture */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
              style={{ opacity: 0.055 }}
            >
              <filter id={grainFilterId}>
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.78"
                  numOctaves="3"
                  stitchTiles="stitch"
                />
                <feColorMatrix type="saturate" values="0" />
              </filter>
              <rect width="100%" height="100%" filter={`url(#${grainFilterId})`} />
            </svg>
          </>
        )}

        {/* TOP STORY PROGRESS BARS + HEADER (Hidden during Summary Poster export & Clean Screenshot Mode) */}
        <div
          className={`relative z-30 px-4 pt-3 pb-1 shrink-0 ${
            isSummarySlide && showPosterColophon ? 'hidden' : ''
          }`}
        >
          <div className="flex gap-1 mb-2">
            {Array.from({ length: totalSlides }).map((_, idx) => {
              const fill =
                idx < safeSlide
                  ? 100
                  : idx === safeSlide
                  ? isSummarySlide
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
                  className="h-[3px] flex-1 rounded-full overflow-hidden cursor-pointer bg-white/20"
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
                  <span className="font-heading font-semibold text-xs shrink-0 leading-none text-white">
                    {BRAND.name}
                  </span>
                  <span className="font-mono-num text-[10.5px] truncate min-w-0 leading-none text-white/75">
                    · {place.name}
                  </span>
                </div>
                <span className="mt-0.5 text-[9.5px] font-mono-num leading-none truncate text-white/65">
                  {BRAND.tagline}
                </span>
              </div>
            </div>

            <div className={`flex items-center gap-1 shrink-0 ${showPosterColophon ? 'invisible' : ''}`}>
              <button
                type="button"
                data-interactive="true"
                onClick={handleToggleSound}
                aria-label={soundOn ? 'Mute regional folk audio' : 'Play regional folk audio'}
                title={
                  soundOn
                    ? `Playing ${FOLK_TRACK_INFO[folkRegion].title}`
                    : `Play ${FOLK_TRACK_INFO[folkRegion].regionLabel}`
                }
                className="w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer"
                style={{
                  backgroundColor: soundOn ? activePalette.accent : 'rgba(8,11,20,0.65)',
                  borderColor: 'rgba(255,255,255,0.16)',
                  color: soundOn ? '#080b14' : '#ffffff',
                }}
              >
                {soundOn ? (
                  <Volume2 className="w-3 h-3" strokeWidth={1.75} />
                ) : (
                  <VolumeX className="w-3 h-3" strokeWidth={1.75} />
                )}
              </button>
              {!isSummarySlide && (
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

        {/* OPEN ZERO-SCROLL STORY STAGE */}
        <div className="relative z-20 flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Dedicated left/right edge navigation strips so edge taps never accidentally click interactive slide items */}
          {safeSlide > 0 && !showPosterColophon && (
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
          {!isSummarySlide && !showPosterColophon && (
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
          {safeSlide === 0 && (
            <div
              key={`s0-${place.id}`}
              className="flex-1 min-h-0 px-6 py-4 flex flex-col items-center justify-center text-center"
            >
              <div className="story-stagger-1 flex flex-col items-center max-w-full">
                {!isNational && place.breadcrumb.length > 1 && (
                  <p className="mt-3 text-[11px] font-mono-num text-white/70 line-clamp-1 max-w-full">
                    {place.breadcrumb.slice(0, -1).join(' · ')}
                  </p>
                )}
                <h2
                  className={`font-display ${coverTitleClass} leading-[0.96] text-white mt-2 text-balance max-w-full drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]`}
                >
                  {place.name}
                </h2>
                {isNational ? (
                  <p className="mt-1.5 text-xs text-white/80">
                    2026 Edition · LGU COA CY 2017–2025 &amp; National DPWH FY 2022–2025
                  </p>
                ) : (
                  <>
                    <div className="mt-2 inline-flex items-center px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-medium text-[#fcd116] max-w-full truncate">
                      {wrappedRecap.personaTitle}
                    </div>
                    <p className="mt-2 text-xs text-white/75 max-w-[290px] leading-snug">
                      National DPWH works (FY 2022–2025) &amp; LGU COA audit (CY {coa.latestYear} · {coa.opinion})
                    </p>
                  </>
                )}
              </div>

              <div className="story-stagger-2 w-full border-t border-dotted border-white/20 my-5" />

              {isNational ? (
                <div className="story-stagger-3 w-full grid grid-cols-2 gap-x-5 gap-y-5">
                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={Math.round(animCompleted).toLocaleString()}
                      variant="heavy"
                      fill={84}
                      minPx={22}
                      maxPx={54}
                      className="animate-num-pop text-white"
                    />
                    <span className="mt-1 text-xs text-white/75">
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
                    <span className="mt-1 text-xs text-white/75">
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
                    <span className="mt-1 text-xs text-white/75">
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
                    <span className="mt-1 text-xs text-white/75">
                      Towns Audited
                    </span>
                  </div>
                </div>
              ) : (
                <div className="story-stagger-3 w-full grid grid-cols-2 gap-x-5 gap-y-5">
                  <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                    <FitMetric
                      text={Math.round(animCompleted).toLocaleString()}
                      variant="heavy"
                      fill={82}
                      minPx={22}
                      maxPx={54}
                      className="animate-num-pop text-white"
                    />
                    <span className="mt-1 text-xs text-white/75">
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
                    <span className="mt-1 text-xs text-white/75">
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
                    <span className="mt-1 text-xs text-white/75">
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
                    <span className="mt-1 text-xs text-white/75">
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
          {safeSlide === 1 && (
            <div
              key={`s1-${place.id}`}
              className="flex-1 min-h-0 px-7 py-6 flex flex-col items-center justify-center text-center"
            >
              {isNational ? (
                <>
                  <div className="story-stagger-1 w-full min-w-0">
                    <p className="text-base font-medium text-white/85">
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
                    <p className="text-lg font-semibold text-white">
                      public works (2022–2025)
                    </p>
                    <p className="mt-1 text-xs font-mono-num text-[#4cc38a]">
                      {formatPesoCompact(dpwh.completedBudgetPhp)} worth ·{' '}
                      {dpwh.pastYearsFinishRatePct}% of 2022–2024 projects finished
                    </p>
                  </div>

                  <div className="story-stagger-2 w-4/5 border-t border-dotted border-white/25 my-4" />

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
                    <p className="text-base font-medium text-white leading-snug text-balance">
                      funded projects ({formatPesoCompact(dpwh.stalledBudgetPhp)}) showed 0% as of {dpwhCutoff.short}
                    </p>
                    <p className="mt-1 text-xs font-mono-num text-white/75">
                      Longest 0% wait (up to {dpwhCutoff.short}): {dpwh.maxFrozenDays.toLocaleString()} days · Peak{' '}
                      {dpwh.peakDpwhYear} ({formatPesoCompact(dpwh.peakDpwhBudgetPhp)})
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="story-stagger-1 w-full min-w-0">
                    <p className="text-base font-medium text-white/85 text-balance">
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
                    <p className="text-lg font-semibold text-white">
                      public projects ({dpwh.pastYearsFinishRatePct ?? wrappedRecap.deliveryRatePct}% of 2022–2024 finished)
                    </p>
                    <p className="mt-1 text-xs text-white/80 leading-relaxed">
                      {roadsAndBridgesBuilt.toLocaleString()} roads ·{' '}
                      {infra.floodBuilt.toLocaleString()} flood walls ·{' '}
                      {infra.schoolsBuilt.toLocaleString()} schools ·{' '}
                      {infra.healthBuilt.toLocaleString()} clinics
                    </p>
                  </div>

                  <div className="story-stagger-2 w-4/5 border-t border-dotted border-white/25 my-5" />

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
                        <p className="text-base font-medium text-white leading-snug text-balance">
                          {dpwh.stalledBudgetPhp > 0
                            ? `funded ${dpwh.stalledCount === 1 ? 'project' : 'projects'} (${formatPesoCompact(dpwh.stalledBudgetPhp)}) showed 0% as of ${dpwhCutoff.short}`
                            : `terminated ${dpwh.stalledCount === 1 ? 'project' : 'projects'} (no budget listed) as of ${dpwhCutoff.short}`}
                        </p>
                        <p className="mt-1 text-xs font-mono-num text-white/75">
                          {dpwh.maxFrozenDays > 0
                            ? `Oldest 0% wait (up to ${dpwhCutoff.short}): ${dpwh.maxFrozenDays.toLocaleString()} days · Avg ${formatPesoCompact(dpwh.avgProjectBudgetPhp)}`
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
                        <p className="text-lg font-semibold text-[#4cc38a]">
                          0 projects stuck at 0%
                        </p>
                        <p className="mt-1 text-xs text-white/80">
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
          {safeSlide === 2 && (
            <div
              key={`s2-${place.id}`}
              className="flex-1 min-h-0 px-7 py-4 flex flex-col justify-center"
            >
              {isNational ? (
                <div className="w-full flex flex-col min-w-0">
                  <div className="story-stagger-1 text-center mb-4">
                    <p className="text-[11px] font-mono-num text-[#fcd116]">
                      Top 5 performing cities
                    </p>
                    <h3 className="font-display text-[34px] leading-[0.98] text-white mt-1">
                      Cities finishing what they start
                    </h3>
                    <p className="text-[11px] text-white/70 mt-1">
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
                          className="w-full py-3 px-1 flex items-center justify-between gap-3 text-left group hover:bg-white/[0.04] transition-colors cursor-pointer"
                        >
                          <div className="flex items-baseline gap-3 min-w-0 flex-1">
                            <span className="font-display text-2xl leading-none text-[#fcd116] w-5 shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-heading font-bold text-base text-white leading-tight truncate group-hover:text-[#fcd116] transition-colors">
                                {city.name}
                              </div>
                              <div className="text-[11px] text-white/60 leading-tight mt-0.5 truncate">
                                {city.contextLabel} · {city.builtCount.toLocaleString()} built
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-right">
                            <div>
                              <div className="font-mono-num text-sm font-bold text-[#4cc38a]">
                                {city.finishRatePct}% finished
                              </div>
                              <div className="text-[10px] font-mono-num text-white/65">
                                {city.cleanStreakYears > 0
                                  ? `${city.cleanStreakYears}-yr clean audit`
                                  : 'Clean latest audit'}
                              </div>
                            </div>
                            <ArrowUpRight
                              className="w-4 h-4 text-white/45 group-hover:text-[#fcd116] transition-colors shrink-0"
                              strokeWidth={1.6}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center justify-center text-center gap-4 min-w-0">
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
                    <p className="mt-1 text-[13px] text-white/85 leading-snug max-w-[310px] mx-auto">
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
                    <p className="mt-1 text-[13px] text-white/85 leading-snug max-w-[310px] mx-auto">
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
                        <p className="mt-1 text-[13px] text-white/85 leading-snug max-w-[310px] mx-auto">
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
                        <p className="mt-1 text-[13px] text-white/85 leading-snug max-w-[300px] mx-auto">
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
          {safeSlide === 3 && (
            <div
              key={`s3-${place.id}`}
              className="flex-1 min-h-0 px-7 py-5 flex flex-col justify-center"
            >
              {isNational ? (
                <div className="w-full flex flex-col min-w-0">
                  <div className="story-stagger-1 text-center mb-4">
                    <p className="text-[11px] font-mono-num text-[#ff7a86]">
                      Direct COA flags + 0% DPWH budgets
                    </p>
                    <h3 className="font-display text-[34px] leading-[0.98] text-white mt-1">
                      Top 5 cities (excl. property book notes)
                    </h3>
                    <p className="text-[11px] text-white/70 mt-1">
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
                          className="w-full py-3 px-1 flex items-center justify-between gap-3 text-left group hover:bg-white/[0.04] transition-colors cursor-pointer"
                        >
                          <div className="flex items-baseline gap-3 min-w-0 flex-1">
                            <span className="font-display text-2xl leading-none text-[#ff7a86] w-5 shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-heading font-bold text-base text-white leading-tight truncate group-hover:text-[#fcd116] transition-colors">
                                {city.name}
                              </div>
                              <div className="text-[11px] text-white/60 leading-tight mt-0.5 truncate">
                                {city.stalledCount.toLocaleString()} at 0% ·{' '}
                                {city.builtCount.toLocaleString()} built
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-display text-2xl leading-none text-[#fcd116]">
                              {formatPesoCompact(city.moneyLeftHangingPhp)}
                            </span>
                            <ArrowUpRight
                              className="w-4 h-4 text-white/45 group-hover:text-[#fcd116] transition-colors shrink-0"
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
                    <h3 className="font-display text-3xl leading-[1.0] text-white">
                      What that could have been used for
                    </h3>
                    <p className="mt-1.5 text-xs text-white/75 leading-snug max-w-[310px] mx-auto">
                      Scale comparison for{' '}
                      <strong className="text-[#fcd116] font-mono-num">
                        {formatPesoCompact(place.totalFlaggedAndStalledPhp)}
                      </strong>{' '}
                      (direct COA flags + 0% DPWH budgets; excludes property book values &amp; is not cash to spend)
                    </p>
                  </div>

                  <div className="story-stagger-2 w-full border-t border-dotted border-white/20 my-4" />

                  <div className="story-stagger-2 w-full grid grid-cols-2 gap-x-5 gap-y-6">
                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animKidsFed))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="animate-num-pop text-[#fcd116]"
                      />
                      <span className="mt-1 text-xs text-white/80 leading-tight">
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
                      <span className="mt-1 text-xs text-white/80 leading-tight">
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
                      <span className="mt-1 text-xs text-white/80 leading-tight">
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
                      <span className="mt-1 text-xs text-white/80 leading-tight">
                        Min-wage days / family
                      </span>
                    </div>
                  </div>

                  <div className="story-stagger-3 w-full border-t border-dotted border-white/20 my-5" />

                  <p className="story-stagger-4 text-xs font-mono-num text-white/80 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 max-w-full">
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
          {safeSlide === 4 && (
            <div
              key={`s4-${place.id}`}
              className="flex-1 min-h-0 px-6 pt-[128px] pb-4 flex flex-col items-center justify-center text-center"
            >
              {isNational ? (
                <div className="w-full flex flex-col items-center min-w-0">
                  <div className="story-stagger-1 max-w-full">
                    <p className="text-[11px] font-mono-num text-[#fcd116]">
                      Everyday scale comparison
                    </p>
                    <h3 className="font-display text-3xl leading-tight text-white mt-1">
                      What that could have been used for
                    </h3>
                    <p className="text-[11px] text-white/75 mt-1 max-w-[310px] mx-auto leading-snug">
                      Scale comparison for {formatPesoCompact(place.totalFlaggedAndStalledPhp)} (direct LGU COA flags + 0% DPWH budgets; excludes PPE book values &amp; NGA totals)
                    </p>
                    {isNational && (
                      <p className="text-[11px] text-white/70 font-mono-num mt-1">
                        1 school / {infra.peoplePerSchool.toLocaleString()} people ·{' '}
                        1 clinic / {infra.peoplePerHealthFacility.toLocaleString()} people
                      </p>
                    )}
                  </div>

                  <div className="story-stagger-2 w-full border-t border-dotted border-white/20 my-4" />

                  <div className="story-stagger-3 w-full grid grid-cols-2 gap-x-5 gap-y-5">
                    <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                      <FitMetric
                        text={formatNumberCompact(Math.round(animKidsFed))}
                        variant="heavy"
                        fill={84}
                        minPx={22}
                        maxPx={54}
                        className="animate-num-pop text-[#fcd116]"
                      />
                      <span className="mt-1 text-xs text-white/80 leading-tight">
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
                      <span className="mt-1 text-xs text-white/80 leading-tight">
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
                      <span className="mt-1 text-xs text-white/80 leading-tight">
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
                      <span className="mt-1 text-xs text-white/80 leading-tight">
                        Min-wage days / family
                      </span>
                    </div>
                  </div>
                </div>
              ) : place.placeTwin ? (
                <div className="w-full flex flex-col items-center min-w-0">
                  <p className="story-stagger-1 text-base text-white/85">
                    {place.name}&apos;s closest twin is
                  </p>

                  <h3
                    className={`story-stagger-2 font-display ${twinTitleClass} leading-[0.95] text-[#fcd116] mt-2 text-balance max-w-full`}
                  >
                    {place.placeTwin.name}
                  </h3>

                  <p className="story-stagger-2 mt-2 text-xs font-mono-num text-white/75 truncate max-w-full">
                    {place.placeTwin.contextLabel} · {place.placeTwin.matchPct}% match
                  </p>

                  <div className="story-stagger-3 w-3/4 border-t border-dotted border-white/25 my-5" />

                  <p className="story-stagger-3 text-sm text-white/85 leading-relaxed max-w-[310px]">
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
                    className="story-stagger-4 mt-5 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] font-semibold text-xs shadow-lg transition-colors cursor-pointer max-w-[74%] mx-auto"
                  >
                    <span className="truncate">Open {place.placeTwin.name}&apos;s Wrapped</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                  </button>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center min-w-0">
                  <p className="story-stagger-1 text-sm text-white/80">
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
                  <p className="story-stagger-3 mt-2 text-sm text-white/85 max-w-[290px]">
                    of tracked public projects finished across {place.name}.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* NATIONAL-ONLY SLIDE 5: 2026 COURTS & ACCOUNTABILITY (OPEN WRAPPED)*/}
          {/* ================================================================= */}
          {isNational && safeSlide === 5 && (
            <div
              key="ph-2026-gov"
              className="flex-1 min-h-0 px-7 py-5 flex flex-col items-center justify-center text-center"
            >
              <div className="story-stagger-1 w-full min-w-0">
                <p className="text-[11px] font-mono-num text-[#fcd116]">
                  2026 · Courts &amp; public funds
                </p>
                <div className="bento-cqi min-w-0 w-full my-1">
                  <FitMetric
                    text="₱480B+"
                    variant="heavy"
                    fill={82}
                    minPx={30}
                    maxPx={72}
                    className="animate-num-pop text-[#ff7a86]"
                  />
                </div>
                <p className="text-base font-semibold text-white leading-snug text-balance">
                  in congressional budget hikes voided by the Supreme Court
                </p>
                <p className="mt-0.5 text-[11px] font-mono-num text-white/70">
                  SC En Banc G.R. No. 271059 · 2024–2026 GAAs (Oct 7)
                </p>
              </div>

              <div className="story-stagger-2 w-4/5 border-t border-dotted border-white/25 my-4" />

              <div className="story-stagger-2 w-full min-w-0">
                <div className="bento-cqi min-w-0 w-full mb-1">
                  <FitMetric
                    text="39 YRS"
                    variant="heavy"
                    fill={76}
                    minPx={28}
                    maxPx={64}
                    className="animate-num-pop text-[#fcd116]"
                  />
                </div>
                <p className="text-base font-semibold text-white leading-snug text-balance">
                  of anti-dynasty inaction ruled grave abuse of discretion
                </p>
                <p className="mt-0.5 text-[11px] font-mono-num text-white/70">
                  Unanimous SC En Banc G.R. No. 263934 (Aug 26)
                </p>
              </div>

              <div className="story-stagger-3 w-4/5 border-t border-dotted border-white/25 my-4" />

              <div className="story-stagger-3 w-full grid grid-cols-2 gap-4">
                <div className="flex flex-col items-center min-w-0">
                  <span className="font-display text-4xl leading-none text-white">
                    50
                  </span>
                  <span className="mt-1 text-xs text-white/80 leading-tight">
                    COA flood fraud audits
                  </span>
                </div>
                <div className="flex flex-col items-center min-w-0">
                  <span className="font-display text-4xl leading-none text-[#fcd116]">
                    79–80
                  </span>
                  <span className="mt-1 text-xs text-white/80 leading-tight">
                    pending court cases
                  </span>
                </div>
              </div>

              <p className="story-stagger-4 mt-2.5 text-[10.5px] font-mono-num text-white/60 text-balance">
                FY 2026 budget ₱6.793T (RA 12314) · SC G.R. No. 254680 (independent Ombudsman probes)
              </p>
            </div>
          )}

          {/* ================================================================= */}
          {/* NATIONAL-ONLY SLIDE 6: 2026 ECONOMY & NATURE (OPEN 2×2 WRAPPED)   */}
          {/* ================================================================= */}
          {isNational && safeSlide === 6 && (
            <div
              key="ph-2026-econ"
              className="flex-1 min-h-0 px-6 py-4 flex flex-col items-center justify-center text-center"
            >
              <div className="story-stagger-1 max-w-full">
                <p className="text-[11px] font-mono-num text-[#fcd116]">
                  2026 · What households felt
                </p>
                <h3 className="font-display text-[34px] leading-[0.98] text-white mt-1">
                  Prices, wages &amp; storms
                </h3>
                <p className="mt-1 text-xs text-white/75 max-w-[310px] mx-auto leading-snug">
                  EO 110 Energy Emergency (Mar 24) · Peso crossed ₱60 → ~₱64/$1
                </p>
              </div>

              <div className="story-stagger-2 w-full border-t border-dotted border-white/20 my-4" />

              <div className="story-stagger-2 w-full grid grid-cols-2 gap-x-5 gap-y-5">
                <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                  <FitMetric
                    text="7.4%"
                    variant="heavy"
                    fill={80}
                    minPx={24}
                    maxPx={56}
                    className="animate-num-pop text-[#ff7a86]"
                  />
                  <span className="mt-1 text-xs text-white/80 leading-tight">
                    Nov inflation (7.8% Oct)
                  </span>
                </div>

                <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                  <FitMetric
                    text="₱755"
                    variant="heavy"
                    fill={82}
                    minPx={24}
                    maxPx={56}
                    className="animate-num-pop text-[#4cc38a]"
                  />
                  <span className="mt-1 text-xs text-white/80 leading-tight">
                    NCR wage (+₱60 Sep)
                  </span>
                </div>

                <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                  <FitMetric
                    text="2.1%"
                    variant="heavy"
                    fill={78}
                    minPx={24}
                    maxPx={56}
                    className="text-[#7aa8ff]"
                  />
                  <span className="mt-1 text-xs text-white/80 leading-tight">
                    Q3 GDP · BSP at 5.50%
                  </span>
                </div>

                <div className="bento-cqi min-w-0 w-full flex flex-col items-center">
                  <FitMetric
                    text="M7.8"
                    variant="heavy"
                    fill={80}
                    minPx={24}
                    maxPx={56}
                    className="text-[#fcd116]"
                  />
                  <span className="mt-1 text-xs text-white/80 leading-tight">
                    Sarangani quake (106 lives)
                  </span>
                </div>
              </div>

              <div className="story-stagger-3 w-full border-t border-dotted border-white/20 my-4" />

              <p className="story-stagger-4 text-[11px] font-mono-num text-white/75 text-balance leading-snug max-w-[330px]">
                Mayon Alert Level 3 (May 2) · Super Typhoon Inday &amp; Typhoon Kiyapo (Jul) · Aug Habagat floods
              </p>
            </div>
          )}

          {/* ================================================================= */}
          {/* NATIONAL-ONLY SLIDE 7: 2026 SPORTS & CULTURE (OPEN TOP-5 WRAPPED) */}
          {/* ================================================================= */}
          {isNational && safeSlide === 7 && (
            <div
              key="ph-2026-culture"
              className="flex-1 min-h-0 px-7 py-4 flex flex-col justify-center"
            >
              <div className="w-full flex flex-col min-w-0">
                <div className="story-stagger-1 text-center mb-4">
                  <p className="text-[11px] font-mono-num text-[#4cc38a]">
                    2026 · Sports, culture &amp; Pinoy pride
                  </p>
                  <h3 className="font-display text-[34px] leading-[0.98] text-white mt-1">
                    Moments that united PH
                  </h3>
                  <p className="text-[11px] text-white/70 mt-1">
                    Verified global wins, stages &amp; milestones (Jan–Dec 2026)
                  </p>
                </div>

                <div className="story-stagger-2 w-full divide-y divide-dotted divide-white/20 border-y border-dotted border-white/20">
                  {PH_2026_CULTURE_ROWS.map((row, idx) => (
                    <div
                      key={row.id}
                      className="w-full py-3 px-0.5 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-baseline gap-3 min-w-0 flex-1">
                        <span
                          className="font-display text-2xl leading-none w-5 shrink-0"
                          style={{ color: cultureToneHex(row.tone) }}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-heading font-bold text-base text-white leading-tight truncate">
                            {row.title}
                          </div>
                          <div className="text-[11px] text-white/65 leading-tight mt-0.5 truncate">
                            {row.sub}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div
                          className="font-display text-xl leading-none"
                          style={{ color: cultureToneHex(row.tone) }}
                        >
                          {row.badge}
                        </div>
                        <div className="text-[10px] font-mono-num text-white/60 mt-0.5">
                          {row.badgeSub}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* FINAL SLIDE: SPOTIFY-WRAPPED OPEN DARK EDITORIAL POSTER           */}
          {/* ================================================================= */}
          {isSummarySlide && (
            <div
              key={`s5-${place.id}`}
              className={`relative flex-1 min-h-0 px-5 overflow-hidden ${
                showPosterColophon ? 'pt-5 pb-2' : 'pt-2 pb-2'
              } flex flex-col justify-between gap-2`}
              style={{ color: activePalette.ink }}
            >
              {(() => {
                const finishRate =
                  dpwh.pastYearsFinishRatePct ?? wrappedRecap.deliveryRatePct;
                const dpwhYearMap = new Map(dpwh.yearlyTrend.map((p) => [p.year, p]));
                const dpwhBars = [2022, 2023, 2024, 2025].map((yr) => {
                  const pt = dpwhYearMap.get(yr);
                  return {
                    year: yr,
                    val: pt?.completedCount ?? pt?.totalCount ?? pt?.budgetPhp ?? 0,
                  };
                });
                const maxBarVal = Math.max(1, ...dpwhBars.map((b) => b.val));
                const opinionByYear = new Map(
                  coa.opinionHistory.map((h) => [h.year, h.opinion])
                );
                const hasAuditHistory = !isNational && coa.opinionHistory.length > 0;
                const workdaysLabel =
                  wrappedRecap.familyWorkdaysLost >= 10
                    ? `${Math.round(wrappedRecap.familyWorkdaysLost)}`
                    : `${wrappedRecap.familyWorkdaysLost.toFixed(1)}`;
                const coaSplitPct = Math.round(
                  (coa.directSpendingFlagsPhp /
                    Math.max(1, coa.directSpendingFlagsPhp + dpwh.stalledBudgetPhp)) *
                    100
                );
                const posterTitleClass =
                  place.name.length > 20
                    ? 'text-[34px]'
                    : place.name.length > 14
                    ? 'text-[42px]'
                    : place.name.length > 8
                    ? 'text-[54px]'
                    : 'text-[66px]';

                return (
                  <>
                    {/* TIER 1: SOCIAL-STORY SAFE MASTHEAD OVER DIAGONAL WRAPPED RIBBONS */}
                    <div className="relative z-10 story-stagger-1 space-y-1.5 shrink-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[9.5px] font-mono-num uppercase tracking-[0.09em] text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                        <span>
                          {showPosterColophon
                            ? `${BRAND.name.toUpperCase()} ${BRAND.year}`
                            : `EDITION ${BRAND.year} · ${place.psgcCode ? `PSGC ${place.psgcCode.slice(0, 6)}` : 'PHILIPPINES'}`}
                        </span>
                        <span className="text-right font-semibold">
                          {isNational ? 'Republic of the Philippines' : formatShortLocation(place)}
                        </span>
                      </div>

                      <h3
                        className={`font-display ${posterTitleClass} leading-[0.88] text-white text-balance tracking-[-0.015em] drop-shadow-[0_6px_26px_rgba(0,0,0,0.85)]`}
                      >
                        {place.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                        <span
                          className="px-2 py-0.5 text-[9.5px] font-mono-num font-bold uppercase tracking-[0.05em] shadow-sm"
                          style={{
                            backgroundColor: activePalette.stampBg,
                            color: activePalette.stampInk,
                          }}
                        >
                          COA {coa.latestYear} · {coa.opinion}
                        </span>
                        <span className="text-[11.5px] font-semibold leading-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                          {isNational
                            ? `${dataset.summary.totalPlaces.toLocaleString()} places · DPWH 2022–2025`
                            : wrappedRecap.personaTitle}
                        </span>
                      </div>

                      <div
                        className="flex flex-wrap items-center justify-between gap-x-2 text-[9.5px] font-mono-num"
                        style={{ color: activePalette.inkMuted }}
                      >
                        <span>
                          {place.pop2024 > 0 ? `Population ${formatNumberCompact(place.pop2024)}` : 'Philippine Civic Ledger'}
                        </span>
                        <span>
                          {isNational
                            ? `${dpwh.totalProjects.toLocaleString()} public works contracts`
                            : `Rank ${peerRankText} · ${wrappedRecap.peerGroupLabel}`}
                        </span>
                      </div>
                    </div>

                    {/* TIER 2: OPEN MONUMENTAL DUAL SCOREBOARD (NO OPAQUE BOX CONTAINER) */}
                    <div
                      className="relative z-10 story-stagger-2 grid grid-cols-2 divide-x border-y py-2.5 shrink-0"
                      style={{ borderColor: activePalette.rule }}
                    >
                      {/* Left Hero: Projects Finished + 4-Yr Bars */}
                      <div className="pr-3 min-w-0 flex flex-col justify-between">
                        <div className="flex items-center gap-1.5 text-[9.5px] font-mono-num font-bold uppercase tracking-[0.07em] text-white/85">
                          <CheckCircle2
                            className="w-4 h-4 shrink-0"
                            style={{ color: activePalette.positive }}
                            strokeWidth={2}
                          />
                          <span>Projects Finished</span>
                        </div>
                        <div className="flex items-end justify-between gap-2 mt-1.5">
                          <div className="bento-cqi min-w-0 flex-1">
                            <FitMetric
                              text={Math.round(animCompleted).toLocaleString()}
                              variant="heavy"
                              fill={80}
                              minPx={34}
                              maxPx={54}
                              className="animate-num-pop text-white"
                            />
                          </div>
                          <div className="flex items-end gap-[3.5px] shrink-0 pb-0.5" aria-hidden="true">
                            {dpwhBars.map((b) => {
                              const hPct = Math.max(22, Math.round((b.val / maxBarVal) * 100));
                              const isPeak = b.val === maxBarVal && b.val > 0;
                              return (
                                <div key={b.year} className="flex flex-col items-center gap-0.5">
                                  <div className="h-8 flex items-end">
                                    <div
                                      className="w-2 rounded-[1px]"
                                      style={{
                                        height: `${hPct}%`,
                                        backgroundColor: isPeak
                                          ? activePalette.positive
                                          : activePalette.rule,
                                      }}
                                    />
                                  </div>
                                  <span
                                    className="text-[7px] font-mono-num leading-none"
                                    style={{ color: activePalette.inkMuted }}
                                  >
                                    {String(b.year).slice(2)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div className="mt-1.5 space-y-1">
                          <div
                            className="h-[3.5px] w-full overflow-hidden"
                            style={{ backgroundColor: activePalette.rule }}
                          >
                            <div
                              className="h-full"
                              style={{
                                width: `${Math.min(100, Math.max(4, finishRate))}%`,
                                backgroundColor: activePalette.positive,
                              }}
                            />
                          </div>
                          <div
                            className="text-[10px] font-mono-num font-semibold"
                            style={{ color: activePalette.positive }}
                          >
                            {finishRate}% of 2022–2024 done
                          </div>
                        </div>
                      </div>

                      {/* Right Hero: COA Flags + 0% Works (Focal Accent Color) */}
                      <div
                        className="pl-3 min-w-0 flex flex-col justify-between"
                        style={{ borderColor: activePalette.rule }}
                      >
                        <div className="flex items-center gap-1.5 text-[9.5px] font-mono-num font-bold uppercase tracking-[0.07em] text-white/85">
                          <AlertTriangle
                            className="w-4 h-4 shrink-0"
                            style={{ color: activePalette.accent }}
                            strokeWidth={2}
                          />
                          <span>COA Flags + 0%</span>
                        </div>
                        <div
                          className="bento-cqi min-w-0 w-full mt-1.5"
                          style={{ color: activePalette.accent }}
                        >
                          <FitMetric
                            text={formatPesoCompact(animTotalRisk)}
                            variant="heavy"
                            fill={86}
                            minPx={32}
                            maxPx={54}
                            className="animate-num-pop"
                          />
                        </div>
                        <div className="mt-1.5 space-y-1">
                          <div
                            className="h-[3.5px] w-full overflow-hidden flex gap-[1px]"
                            style={{ backgroundColor: activePalette.rule }}
                          >
                            {coa.directSpendingFlagsPhp > 0 && (
                              <div
                                className="h-full"
                                style={{
                                  width: `${Math.max(5, coaSplitPct)}%`,
                                  backgroundColor: activePalette.alert,
                                }}
                              />
                            )}
                            {dpwh.stalledBudgetPhp > 0 && (
                              <div
                                className="h-full flex-1"
                                style={{ backgroundColor: activePalette.ochre }}
                              />
                            )}
                          </div>
                          <div
                            className="text-[10px] font-mono-num leading-tight"
                            style={{ color: activePalette.inkMuted }}
                          >
                            {formatPesoCompact(coa.directSpendingFlagsPhp)} COA · {formatPesoCompact(dpwh.stalledBudgetPhp)} at 0%
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* TIER 3: LAYMAN-TERM 2-COLUMN WRAPPED BREAKDOWN WITH ICONS (ZERO TRUNCATION) */}
                    <div className="relative z-10 story-stagger-2 grid grid-cols-[0.88fr_1.12fr] text-left shrink-0">
                      {/* Left Column */}
                      <div className="pr-2.5 min-w-0">
                        <div
                          className="text-[9.5px] font-mono-num font-bold uppercase tracking-[0.08em] pb-1.5 mb-2 border-b text-white/80"
                          style={{ borderColor: activePalette.rule }}
                        >
                          {isNational ? 'Top Finishing Cities' : 'What Got Built'}
                        </div>
                        {isNational ? (
                          <ol className="space-y-2 text-[11.5px] leading-snug">
                            {topPerformingCities.slice(0, 4).map((city, idx) => (
                              <li key={city.id}>
                                <button
                                  type="button"
                                  data-interactive="true"
                                  onClick={() => void jumpToPlaceById(city.id)}
                                  className="w-full flex items-baseline justify-between gap-1 text-left cursor-pointer hover:opacity-75 transition-opacity"
                                >
                                  <span className="leading-tight">
                                    <span
                                      className="font-mono-num font-bold mr-1.5"
                                      style={{ color: activePalette.positive }}
                                    >
                                      {idx + 1}
                                    </span>
                                    {city.name}
                                  </span>
                                  <span
                                    className="font-mono-num font-bold shrink-0 tabular-nums"
                                    style={{ color: activePalette.positive }}
                                  >
                                    {city.finishRatePct.toFixed(1)}%
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <dl className="space-y-2 text-[11.5px] leading-snug">
                            <div className="flex items-center justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 text-white/85">
                                <Route className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.positive }} strokeWidth={2} />
                                <span>Roads &amp; bridges</span>
                              </dt>
                              <dd className="font-mono-num font-bold text-white shrink-0 tabular-nums">
                                {roadsAndBridgesBuilt.toLocaleString()}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 text-white/85">
                                <Waves className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.positive }} strokeWidth={2} />
                                <span>Flood control</span>
                              </dt>
                              <dd className="font-mono-num font-bold text-white shrink-0 tabular-nums">
                                {infra.floodBuilt.toLocaleString()}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 text-white/85">
                                <GraduationCap className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.positive }} strokeWidth={2} />
                                <span>Schools</span>
                              </dt>
                              <dd className="font-mono-num font-bold text-white shrink-0 tabular-nums">
                                {infra.schoolsBuilt.toLocaleString()}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 text-white/85">
                                <HeartPulse className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.positive }} strokeWidth={2} />
                                <span>Health &amp; water</span>
                              </dt>
                              <dd className="font-mono-num font-bold text-white shrink-0 tabular-nums">
                                {healthAndWaterBuilt.toLocaleString()}
                              </dd>
                            </div>
                          </dl>
                        )}
                      </div>

                      {/* Right Column */}
                      <div
                        className="pl-2.5 border-l min-w-0"
                        style={{ borderColor: activePalette.rule }}
                      >
                        <div
                          className="text-[9.5px] font-mono-num font-bold uppercase tracking-[0.08em] pb-1.5 mb-2 border-b text-white/80"
                          style={{ borderColor: activePalette.rule }}
                        >
                          {isNational ? 'Highest Flags & 0%' : 'What To Check'}
                        </div>
                        {isNational ? (
                          <ol className="space-y-2 text-[11.5px] leading-snug">
                            {topMoneyLeftCities.slice(0, 4).map((city, idx) => (
                              <li key={city.id}>
                                <button
                                  type="button"
                                  data-interactive="true"
                                  onClick={() => void jumpToPlaceById(city.id)}
                                  className="w-full flex items-baseline justify-between gap-1 text-left cursor-pointer hover:opacity-75 transition-opacity"
                                >
                                  <span className="leading-tight">
                                    <span
                                      className="font-mono-num font-bold mr-1.5"
                                      style={{ color: activePalette.alert }}
                                    >
                                      {idx + 1}
                                    </span>
                                    {city.name}
                                  </span>
                                  <span
                                    className="font-mono-num font-bold shrink-0 tabular-nums"
                                    style={{ color: activePalette.accent }}
                                  >
                                    {formatPesoCompact(city.moneyLeftHangingPhp)}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <dl className="space-y-2 text-[11.5px] leading-snug">
                            <div className="flex items-center justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 text-white/85">
                                <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.accent }} strokeWidth={2} />
                                <span>Projects at 0%</span>
                              </dt>
                              <dd
                                className="font-mono-num font-bold shrink-0 tabular-nums"
                                style={{ color: activePalette.accent }}
                              >
                                {dpwh.stalledCount.toLocaleString()}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 text-white/85">
                                <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.accent }} strokeWidth={2} />
                                <span>₱48M–100M tier</span>
                              </dt>
                              <dd className="font-mono-num font-bold text-white shrink-0 tabular-nums">
                                {dpwh.thresholdClusterCount.toLocaleString()}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 text-white/85">
                                <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.accent }} strokeWidth={2} />
                                <span>Top 1 builder</span>
                              </dt>
                              <dd className="font-mono-num font-bold text-white shrink-0 tabular-nums">
                                {dpwh.top1ContractorSharePct > 0 ? `${dpwh.top1ContractorSharePct}%` : '—'}
                              </dd>
                            </div>
                            <div className="flex items-start justify-between gap-1.5">
                              <dt className="flex items-center gap-1.5 shrink-0 text-white/85">
                                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" style={{ color: activePalette.accent }} strokeWidth={2} />
                                <span>Place Twin</span>
                              </dt>
                              <dd className="font-semibold text-[11px] text-white text-right leading-[1.15]">
                                {place.placeTwin ? place.placeTwin.name : peerRankText}
                              </dd>
                            </div>
                          </dl>
                        )}
                      </div>
                    </div>

                    {/* TIER 4A: FULL UNTRUNCATED COA AUDIT HISTORY (2017–2025) */}
                    {hasAuditHistory && (
                      <div
                        className="relative z-10 story-stagger-3 pt-2 border-t space-y-1.5 shrink-0"
                        style={{ borderColor: activePalette.rule }}
                      >
                        <div className="flex items-baseline justify-between gap-2 text-[9px] font-mono-num uppercase tracking-[0.07em]">
                          <span className="font-bold text-white">COA Audit Opinions</span>
                          <span style={{ color: activePalette.inkMuted }}>2017 to 2025</span>
                        </div>
                        <div className="grid grid-cols-9 gap-1.5">
                          {AUDIT_YEARS.map((yr) => {
                            const { bg, ink, code } = opinionTileStyle(
                              opinionByYear.get(yr),
                              activePalette
                            );
                            return (
                              <div
                                key={yr}
                                className="flex flex-col items-center gap-0.5"
                                title={`CY ${yr}: ${opinionByYear.get(yr) ?? 'No record'}`}
                              >
                                <div
                                  className="w-full h-5 rounded-[2px] flex items-center justify-center font-mono-num font-bold text-[9px]"
                                  style={{ backgroundColor: bg, color: ink }}
                                >
                                  {code}
                                </div>
                                <span
                                  className="text-[7.5px] font-mono-num leading-none"
                                  style={{ color: activePalette.inkMuted }}
                                >
                                  {yr}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        <div
                          className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[8.5px] leading-tight pt-0.5"
                          style={{ color: activePalette.inkMuted }}
                        >
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activePalette.positive }} />
                            <strong className="text-white">U</strong> Unmodified (Clean)
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activePalette.ochre }} />
                            <strong className="text-white">Q</strong> Qualified
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activePalette.alert }} />
                            <strong className="text-white">A</strong> Adverse
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activePalette.accentSoft }} />
                            <strong className="text-white">D</strong> Disclaimer
                          </span>
                        </div>
                      </div>
                    )}

                    {/* TIER 4B: OPEN SCALE EQUIVALENT STRIP WITH BIGGER ICONS (NO SOLID BOX) */}
                    <div className="relative z-10 story-stagger-3 shrink-0">
                      <div className="relative flex items-center mb-2">
                        <div
                          className="flex-1 border-t border-dashed"
                          style={{ borderColor: activePalette.rule }}
                        />
                      </div>

                      <div
                        className="flex items-baseline justify-between gap-2 mb-2 text-[9px] font-mono-num uppercase tracking-[0.07em]"
                        style={{ color: activePalette.inkMuted }}
                      >
                        <span className="font-bold text-white">
                          What That Amount Equals
                        </span>
                        <span>Scale only · Not cash</span>
                      </div>

                      <div
                        className="grid grid-cols-4 divide-x text-center"
                        style={{ borderColor: activePalette.rule }}
                      >
                        <div className="px-1 flex flex-col items-center">
                          <Utensils
                            className="w-4 h-4 mb-1"
                            style={{ color: activePalette.accent }}
                            strokeWidth={2}
                          />
                          <div
                            className="font-mono-num font-bold text-[14px] tabular-nums leading-tight"
                            style={{ color: activePalette.accent }}
                          >
                            {formatNumberCompact(eq.kidsFedYear)}
                          </div>
                          <div className="text-[8.5px] mt-0.5 leading-tight" style={{ color: activePalette.inkMuted }}>
                            School lunches
                          </div>
                        </div>
                        <div className="px-1 flex flex-col items-center" style={{ borderColor: activePalette.rule }}>
                          <HeartPulse
                            className="w-4 h-4 mb-1 text-white/90"
                            strokeWidth={2}
                          />
                          <div className="font-mono-num font-bold text-[14px] text-white tabular-nums leading-tight">
                            {formatNumberCompact(eq.dialysisSessions)}
                          </div>
                          <div className="text-[8.5px] mt-0.5 leading-tight" style={{ color: activePalette.inkMuted }}>
                            Free dialysis
                          </div>
                        </div>
                        <div className="px-1 flex flex-col items-center" style={{ borderColor: activePalette.rule }}>
                          <School
                            className="w-4 h-4 mb-1"
                            style={{ color: activePalette.positive }}
                            strokeWidth={2}
                          />
                          <div
                            className="font-mono-num font-bold text-[14px] tabular-nums leading-tight"
                            style={{ color: activePalette.positive }}
                          >
                            {formatNumberCompact(eq.classrooms)}
                          </div>
                          <div className="text-[8.5px] mt-0.5 leading-tight" style={{ color: activePalette.inkMuted }}>
                            Classrooms
                          </div>
                        </div>
                        <div className="px-1 flex flex-col items-center" style={{ borderColor: activePalette.rule }}>
                          <Wallet
                            className="w-4 h-4 mb-1"
                            style={{ color: activePalette.ochre }}
                            strokeWidth={2}
                          />
                          <div
                            className="font-mono-num font-bold text-[14px] tabular-nums leading-tight"
                            style={{ color: activePalette.ochre }}
                          >
                            {workdaysLabel}
                          </div>
                          <div className="text-[8.5px] mt-0.5 leading-tight" style={{ color: activePalette.inkMuted }}>
                            Min-wage days
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* TIER 5: SPOTIFY-WRAPPED OPEN BRAND FOOTER */}
                    <div
                      className="relative z-40 story-stagger-4 pt-2 border-t shrink-0"
                      style={{ borderColor: activePalette.rule }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <WeighingScaleLogo className="w-7 h-7 shrink-0" color={activePalette.accent} />
                          <div className="flex flex-col leading-none">
                            <span className="font-heading font-bold text-[14px] text-white tracking-tight">
                              {BRAND.name}
                            </span>
                            <span className="text-[8.5px] font-mono-num mt-0.5" style={{ color: activePalette.inkMuted }}>
                              COA to CY {coa.latestYear} · DPWH as of {dpwhCutoff.short}
                            </span>
                          </div>
                        </div>
                        <span
                          className="font-mono-num font-bold text-[12.5px] tracking-[0.06em] uppercase"
                          style={{ color: activePalette.accent }}
                        >
                          {BRAND.domain}
                        </span>
                      </div>
                      {!showPosterColophon && (
                        <p
                          className="mt-1.5 text-[8.5px] leading-[1.3] font-mono-num"
                          style={{ color: activePalette.inkMuted }}
                        >
                          Data ended {dpwhCutoff.full} (DPWH) &amp; CY {coa.latestYear} (COA) — not live status; projects may have progressed since. LGU COA &amp; national DPWH are separate offices · Not a verdict.
                        </p>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        {showPosterColophon ? (
          <div
            className="relative z-30 shrink-0 border-t px-4 py-1.5 text-[6.5px] leading-[1.32] text-left grid grid-cols-[1.15fr_0.85fr] gap-3"
            style={{
              borderColor: activePalette.rule,
              color: activePalette.inkMuted,
            }}
          >
            {/* Left column: Primary sources & document references (left-aligned) */}
            <div className="space-y-0.5 text-left">
              <div className="font-semibold" style={{ color: activePalette.ink }}>
                Public Records · COA CY {coa.latestYear} ({coa.opinion}) · DPWH 2022–2025 (data ended {dpwhCutoff.full})
              </div>
              <div>
                <strong style={{ color: activePalette.ink }}>Sources: </strong>
                BetterGovPH on Hugging Face (coa-audits, dpwh-transparency-data, critical-facilities) · PSA OpenSTAT (2024 Census, 2023 FIES) · DOLE-NWPC.
              </div>
              {((place.coa.topFindings && place.coa.topFindings.length > 0) ||
                (place.dpwh.topFlagged && place.dpwh.topFlagged.length > 0)) && (
                <div className="font-mono-num">
                  <strong className="font-sans" style={{ color: activePalette.ink }}>
                    Refs:{' '}
                  </strong>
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
            </div>

            {/* Right column: Methodology & non-accusation reading note (opposite side, left-aligned) */}
            <div className="space-y-0.5 text-left">
              <div>
                <strong style={{ color: activePalette.ink }}>How to read: </strong>
                Not live status—DPWH records ended {dpwhCutoff.short}, so projects may have moved since. LGU COA audits &amp; national DPWH works are separate offices; DPWH figures are contract budgets (not cash paid); {formatPesoCompact(coa.bookkeepingNotesPhp)} in property/ledger notes excluded. Not a verdict. Verify at {BRAND.domain}/method.
              </div>
            </div>
          </div>
        ) : isNationalYearReviewSlide ? (
          /* PLAIN-ENGLISH VERIFIED 2026 YEAR-IN-REVIEW FOOTER (National Slides 6–8) */
          <div className="relative z-20 px-4 pb-2.5 pt-0.5 text-center shrink-0 space-y-0.5">
            <p className="text-[9.5px] font-mono-num leading-[1.28] text-white/75 text-balance drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              {PH_2026_META.disclaimer}
            </p>
            <p className="text-[9px] font-mono-num leading-[1.25] text-white/55 text-balance drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              Zero individual accusations · Full citations at {BRAND.domain}/method
            </p>
          </div>
        ) : !isSummarySlide ? (
          /* QUIET PLAIN-ENGLISH SNAPSHOT CUTOFF & FAIRNESS NOTE (Slides 0–4) */
          <div className="relative z-20 px-4 pb-2.5 pt-0.5 text-center shrink-0 space-y-0.5">
            <p className="text-[9.5px] font-mono-num leading-[1.28] text-white/75 text-balance drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              Records ended: COA CY {coa.latestYear} · DPWH 2022–2025 (as of {dpwhCutoff.short} — not live status)
            </p>
            <p className="text-[9px] font-mono-num leading-[1.25] text-white/55 text-balance drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              LGU COA &amp; national DPWH are separate offices · Public records, not a verdict
            </p>
          </div>
        ) : null}
          </div>
        </div>
      </div>

      {/* PINNED NATIVE-SCALE MOBILE DOCK OUTSIDE SCALED POSTER (Never squishes poster or expires gestures) */}
      {isSummarySlide && !screenshotCleanMode && (
        <div
          ref={dockRef}
          data-interactive="true"
          className="relative z-30 lg:hidden shrink-0 w-full px-4 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] space-y-2 border-t"
          style={{
            borderColor: activePalette.rule,
            backgroundColor: activePalette.bg,
          }}
        >
          <div className="max-w-[460px] mx-auto space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {HEATWAVE_PALETTES.map((pal) => {
                  const sel = activePalette.id === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      title={pal.name}
                      aria-label={`Choose ${pal.name} palette`}
                      onClick={() => setActivePalette(pal)}
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer border ${
                        sel
                          ? 'scale-115 ring-2 ring-white/80 ring-offset-1 ring-offset-[#07090f]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${pal.colors[1]}, ${pal.colors[2]}, ${pal.colors[3]})`,
                        borderColor: activePalette.rule,
                      }}
                    />
                  );
                })}
              </div>
              <span
                className="text-[9.5px] font-mono-num"
                style={{ color: activePalette.inkMuted }}
              >
                {activePalette.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={exporting && !isInAppWebView}
                className="py-2 px-3 rounded-full font-semibold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: activePalette.stampBg,
                  color: activePalette.stampInk,
                }}
              >
                <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>
                  {exporting && !isInAppWebView
                    ? 'Saving PNG'
                    : isInAppWebView
                    ? 'Save / Screenshot'
                    : 'Download PNG'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="py-2 px-3 rounded-full border font-semibold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                style={{
                  borderColor: activePalette.rule,
                  color: activePalette.ink,
                }}
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Next Arrow */}
      {!screenshotCleanMode && (
        <button
          type="button"
          onClick={goNext}
          disabled={isSummarySlide}
          aria-label="Next slide"
          className="hidden lg:flex items-center justify-center w-10 h-10 rounded-lg bg-[#131824] hover:bg-[#1a2030] disabled:opacity-20 text-[#f2f0ea] border border-[#f2f0ea]/[0.12] z-20 transition-colors cursor-pointer shrink-0"
        >
          <ChevronRight className="w-5 h-5" strokeWidth={1.5} />
        </button>
      )}

      {/* DESKTOP STUDIO RAIL */}
      {!screenshotCleanMode && (
        <aside className="hidden lg:flex flex-col w-[248px] rounded-2xl bg-[#0e121d] border border-[#f2f0ea]/[0.10] p-4 gap-3.5 text-[#f2f0ea] shrink-0">
          <div className="space-y-1 pb-3 border-b border-[#f2f0ea]/[0.08]">
            <div className="text-xs font-mono-num text-[#fcd116]">
              {isNational ? 'Nationwide 2026 Recap' : wrappedRecap.personaTitle}
            </div>
            <div className="font-heading font-bold text-sm text-[#f2f0ea]">
              {place.name}
            </div>
            <div className="text-[11px] font-mono-num text-[#8e97ab]">
              Slide {safeSlide + 1} of {totalSlides} · {peerRankText}
            </div>
          </div>

          {/* Slide Quick-Jump List */}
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
                  safeSlide === idx
                    ? 'bg-[#1a2030] text-[#fcd116] font-medium'
                    : 'text-[#9ea6b8] hover:text-[#f2f0ea] hover:bg-[#131824]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Desktop Studio Dark-Thermal Palette Selector */}
          <div className="space-y-2 pt-2 border-t border-[#f2f0ea]/[0.08]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9ea6b8]">Thermal palette</span>
              <span className="font-mono-num text-[11px] text-[#fcd116]">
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
                      className="w-3 h-3 rounded-full shrink-0 border border-white/20"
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
              disabled={exporting && !isInAppWebView}
              className="w-full h-10 px-3 rounded-lg bg-[#fcd116] hover:bg-[#f0c50f] active:scale-[0.98] text-[#080b14] font-semibold text-xs flex items-center justify-center gap-2 transition-[background-color,transform] cursor-pointer disabled:opacity-60"
            >
              <Download className="w-4 h-4" strokeWidth={1.5} />
              <span>{exporting && !isInAppWebView ? 'Saving PNG poster' : 'Save PNG Poster'}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="w-full h-10 px-3 rounded-lg bg-[#1a2030] hover:bg-[#232b40] border border-[#f2f0ea]/[0.12] text-[#f2f0ea] font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" strokeWidth={1.5} />
              <span>Share poster</span>
            </button>
          </div>
        </aside>
      )}

      {/* Clean Screenshot Mode ephemeral hint */}
      {screenshotCleanMode && cleanHintVisible && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/80 border border-white/15 text-[11px] font-mono-num text-white/85 pointer-events-none whitespace-nowrap">
          Screenshot now · Tap anywhere to exit
        </div>
      )}

      {/* Toast (Native Viewport Scale) */}
      {toast && !screenshotCleanMode && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-3.5 py-1.5 rounded-full bg-[#fcd116] text-[#080b14] text-xs font-semibold shadow-xl max-w-[90vw] truncate pointer-events-none">
          {toast}
        </div>
      )}

      {/* Prepared PNG Image Preview Modal (if file share is unavailable) */}
      {pngPreviewUrl && !screenshotCleanMode && (
        <div
          data-interactive="true"
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md p-3.5 flex flex-col items-center justify-center gap-2.5 touch-auto"
          onClick={() => setPngPreviewUrl(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] flex flex-col items-center gap-2"
          >
            <p className="text-[11px] font-medium text-[#fcd116] text-center leading-snug">
              Use Clean Screenshot Mode or open in Chrome/Safari to save the PNG file
            </p>
            <img
              src={pngPreviewUrl}
              alt={`${place.name} ${BRAND.name} poster`}
              className="w-full max-h-[54dvh] object-contain rounded-xl border border-white/20 shadow-2xl select-auto"
              style={{ WebkitTouchCallout: 'default' }}
            />
            <button
              type="button"
              onClick={enterCleanScreenshotMode}
              className="w-full py-2.5 px-3 rounded-full bg-[#fcd116] text-[#080b14] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Full-Screen Clean Poster (Screenshot)</span>
            </button>
            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void openInExternalBrowser()}
                className="py-2 px-2.5 rounded-full bg-white/15 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>{isAndroid ? 'Open in Chrome' : 'Open in Safari'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="py-2 px-2.5 rounded-full bg-white/15 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
              >
                {copiedCaption ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#fcd116] shrink-0" strokeWidth={1.75} />
                    <span>Caption Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>Copy Caption</span>
                  </>
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPngPreviewUrl(null)}
              className="w-full py-2 rounded-full border border-white/15 hover:bg-white/10 text-[11px] font-medium text-white/80 cursor-pointer"
            >
              Close preview
            </button>
          </div>
        </div>
      )}

      {/* INSTANT 0ms SHARE MODAL (Mounted outside scaled poster at native viewport scale) */}
      {shareOpen && !screenshotCleanMode && (
        <div
          data-interactive="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end lg:items-center justify-center touch-auto"
          onClick={() => setShareOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-t-[20px] lg:rounded-[20px] bg-[#0e121d] border-t lg:border border-white/16 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:pb-4 space-y-2.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-heading font-bold text-[15px] text-white truncate">
                  Share {place.name} {BRAND.name}
                </h4>
                <p className="text-[11px] text-white/60 truncate">
                  {isNational ? 'Nationwide 2026 Recap' : wrappedRecap.personaTitle} · 9:16 Poster · {BRAND.domain}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share drawer"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Primary CTA */}
            {isInAppWebView ? (
              <button
                type="button"
                onClick={enterCleanScreenshotMode}
                className="w-full py-2.5 px-4 rounded-xl bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>Full-Screen Clean Poster (Screenshot)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleDownloadPng()}
                disabled={exporting}
                className="w-full py-2.5 px-4 rounded-xl bg-[#fcd116] hover:bg-[#f0c50f] text-[#080b14] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>
                  {exporting
                    ? 'Saving PNG Poster...'
                    : `Save ${BRAND.name} Poster PNG`}
                </span>
              </button>
            )}

            {/* Secondary CTA: Synchronous cached file share / Native Link Share / Clean Poster */}
            {isInAppWebView ? (
              preparedPng?.key === preparedKey && canShareFiles ? (
                <button
                  type="button"
                  onClick={() => void handleSharePreparedImage()}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/14 hover:bg-white/20 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>Share Poster Image (Stories / Apps)</span>
                </button>
              ) : typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                <button
                  type="button"
                  onClick={() => void handleNativeShareLink()}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/14 hover:bg-white/20 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>
                    {preparingPng
                      ? 'Share Link via Apps (preparing image…)'
                      : 'Share Link via Apps'}
                  </span>
                </button>
              ) : preparedPng?.key === preparedKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setShareOpen(false);
                    setPngPreviewUrl(preparedPng.dataUrl);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/14 hover:bg-white/20 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>Open Poster Image Preview</span>
                </button>
              ) : null
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={enterCleanScreenshotMode}
                  className="py-2.5 px-3 rounded-xl bg-white/12 hover:bg-white/18 text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                  <span>Clean Poster Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    preparedPng?.key === preparedKey && canShareFiles
                      ? void handleSharePreparedImage()
                      : void handleNativeShareLink()
                  }
                  className="py-2.5 px-3 rounded-xl bg-white/12 hover:bg-white/18 text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                  <span>
                    {preparedPng?.key === preparedKey && canShareFiles
                      ? 'Share Image'
                      : 'Native Share'}
                  </span>
                </button>
              </div>
            )}

            {/* 2×2 Fast Copy & Social Links */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedCaption ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#fcd116] shrink-0" strokeWidth={1.5} />
                    <span>Caption Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span>Copy Caption &amp; Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#fcd116] shrink-0" strokeWidth={1.5} />
                    <span>Copied Link</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span>Copy Place Link</span>
                  </>
                )}
              </button>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                  shareUrl
                )}`}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-center text-white transition-colors"
              >
                Facebook
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  shareCaption
                )}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-center text-white transition-colors"
              >
                Post on X
              </a>
            </div>

            {isInAppWebView && (
              <button
                type="button"
                onClick={() => void openInExternalBrowser()}
                className="w-full py-2 px-3 rounded-xl border border-white/15 hover:bg-white/10 text-[11px] font-medium text-white/85 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                <span>
                  {isAndroid
                    ? 'Open in Chrome for Direct PNG'
                    : 'Copy Link · Open in Safari (···)'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};



