import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { PlaceRecord, PlacesDataset } from './types';
import {
  fetchPlacesIndex,
  fetchShard,
  getChildShardKeysForPlace,
  getShardKeyForPlaceId,
} from './data/placeLoader';
import { PlaceExplorer } from './components/PlaceExplorer';
import type { AppRoute } from './components/SiteNav';
import { WeighingScaleLogo } from './components/ThermalVisuals';

const PlaceStoryViewer = lazy(() =>
  import('./components/PlaceStoryViewer').then((m) => ({ default: m.PlaceStoryViewer }))
);
const MethodPage = lazy(() =>
  import('./components/MethodPage').then((m) => ({ default: m.MethodPage }))
);
const PrivacyTransparencyPage = lazy(() =>
  import('./components/PrivacyTransparencyPage').then((m) => ({
    default: m.PrivacyTransparencyPage,
  }))
);

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/compare' || clean === '/comparison') return '/compare';
  if (clean === '/method' || clean === '/methodology') return '/method';
  if (clean === '/privacy' || clean === '/transparency') return '/privacy';
  return '/';
}

export function App() {
  const [dataset, setDataset] = useState<PlacesDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlaceRecord | null>(null);
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname)
  );
  const datasetRef = useRef<PlacesDataset | null>(null);

  useEffect(() => {
    datasetRef.current = dataset;
  }, [dataset]);

  const ensureShardLoaded = useCallback(
    async (shardKey: string): Promise<Record<string, PlaceRecord>> => {
      const shardData = await fetchShard(shardKey);
      setDataset((prev) => {
        if (!prev) return prev;
        let missing = false;
        for (const k of Object.keys(shardData)) {
          if (!prev.places[k]) {
            missing = true;
            break;
          }
        }
        if (!missing) return prev;
        return {
          ...prev,
          places: { ...prev.places, ...shardData },
        };
      });
      return shardData;
    },
    []
  );

  const ensurePlaceLoaded = useCallback(
    async (placeId: string): Promise<PlaceRecord | null> => {
      const cur = datasetRef.current;
      if (!cur) return null;
      if (cur.places[placeId]) return cur.places[placeId];

      const shardKey = getShardKeyForPlaceId(placeId, cur.searchIndex);
      if (!shardKey) return null;

      const [shardData] = await Promise.all([
        ensureShardLoaded(shardKey),
        shardKey !== 'top' && !cur.places['isl-luzon']
          ? ensureShardLoaded('top')
          : Promise.resolve({}),
      ]);
      return shardData[placeId] ?? datasetRef.current?.places[placeId] ?? null;
    },
    [ensureShardLoaded]
  );

  const ensurePlaceWithChildrenLoaded = useCallback(
    async (placeId: string): Promise<PlaceRecord | null> => {
      const place = await ensurePlaceLoaded(placeId);
      const cur = datasetRef.current;
      if (!place || !cur) return place;
      const childKeys = getChildShardKeysForPlace(place, cur.searchIndex);
      if (childKeys.length > 0) {
        await Promise.all(childKeys.map((sk) => ensureShardLoaded(sk)));
      }
      return place;
    },
    [ensurePlaceLoaded, ensureShardLoaded]
  );

  // Listen to browser Back / Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const nextRoute = normalizeRoute(window.location.pathname);
      setRoute(nextRoute);
      if (nextRoute !== '/') {
        setSelected(null);
      } else if (datasetRef.current) {
        const placeParam = new URLSearchParams(window.location.search).get(
          'place'
        );
        if (!placeParam) {
          setSelected(null);
        } else {
          void ensurePlaceLoaded(placeParam).then((loaded) => {
            if (loaded) setSelected(loaded);
          });
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [ensurePlaceLoaded]);

  useEffect(() => {
    let alive = true;
    fetchPlacesIndex()
      .then(async (indexData) => {
        if (!alive) return;
        const initialDataset: PlacesDataset = {
          generatedAt: indexData.generatedAt,
          timeframes: indexData.timeframes,
          provenance: indexData.provenance,
          summary: indexData.summary,
          searchIndex: indexData.searchIndex,
          places: {
            [indexData.national.id]: indexData.national,
          },
        };
        datasetRef.current = initialDataset;
        setDataset(initialDataset);

        // Preload top-level hierarchy (islands/regions/provinces) in background
        const topPromise = ensureShardLoaded('top').catch(() => ({}));

        if (normalizeRoute(window.location.pathname) === '/') {
          const params = new URLSearchParams(window.location.search);
          const placeParam = params.get('place');
          if (placeParam) {
            if (placeParam === indexData.national.id) {
              setSelected(indexData.national);
            } else {
              const sk = getShardKeyForPlaceId(
                placeParam,
                indexData.searchIndex
              );
              if (sk) {
                const [shardData] = await Promise.all([
                  ensureShardLoaded(sk),
                  topPromise,
                ]);
                if (alive && shardData[placeParam]) {
                  setSelected(shardData[placeParam]);
                }
              }
            }
          }
        }
      })
      .catch((err) => {
        if (alive)
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load public audit data'
          );
      });

    return () => {
      alive = false;
    };
  }, [ensureShardLoaded]);

  // Ensure top hierarchy is loaded when visiting /compare
  useEffect(() => {
    if (route === '/compare' && dataset) {
      void ensureShardLoaded('top');
    }
  }, [route, dataset, ensureShardLoaded]);

  // Dynamic document title per route / open place
  useEffect(() => {
    if (selected) {
      document.title = `IskorWrapped? | ${selected.name}`;
      return;
    }
    if (route === '/compare') {
      document.title = 'IskorWrapped? | Compare';
    } else if (route === '/method') {
      document.title = 'IskorWrapped? | Method';
    } else if (route === '/privacy') {
      document.title = 'IskorWrapped? | Transparency';
    } else {
      document.title = 'IskorWrapped? | Place score, wrapped.';
    }
  }, [route, selected]);

  const navigate = useCallback((next: AppRoute) => {
    setSelected(null);
    setRoute(next);
    const url = new URL(window.location.href);
    url.pathname = next;
    url.searchParams.delete('place');
    window.history.pushState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleOpenWrapped = useCallback(
    async (placeOrId: PlaceRecord | string) => {
      const targetId = typeof placeOrId === 'string' ? placeOrId : placeOrId.id;
      const resolved =
        typeof placeOrId === 'string'
          ? await ensurePlaceLoaded(placeOrId)
          : placeOrId;
      if (!resolved) return;

      setRoute('/');
      setSelected(resolved);
      const url = new URL(window.location.href);
      url.pathname = '/';
      url.searchParams.set('place', targetId);
      window.history.replaceState({}, '', url.toString());

      // Preload twin's shard in background if available
      if (resolved.placeTwin?.id) {
        void ensurePlaceLoaded(resolved.placeTwin.id);
      }
    },
    [ensurePlaceLoaded]
  );

  const handleCloseWrapped = useCallback(() => {
    setSelected(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('place');
    window.history.replaceState({}, '', url.toString());
  }, []);

  if (route === '/method') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0c0f17]" />}>
        <MethodPage
          dataset={dataset}
          onNavigate={navigate}
          onOpenNational={
            dataset
              ? () => void handleOpenWrapped(dataset.places['ph-national'])
              : undefined
          }
        />
      </Suspense>
    );
  }

  if (route === '/privacy') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0c0f17]" />}>
        <PrivacyTransparencyPage
          dataset={dataset}
          onNavigate={navigate}
          onOpenNational={
            dataset
              ? () => void handleOpenWrapped(dataset.places['ph-national'])
              : undefined
          }
        />
      </Suspense>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0c0f17] text-[#f2f0ea] flex flex-col items-center justify-center p-6 text-center">
        <WeighingScaleLogo className="w-10 h-10 mb-4" color="#fcd116" />
        <h1 className="font-heading font-semibold text-xl">
          Could not load IskorWrapped? public ledger
        </h1>
        <p className="mt-2 text-xs text-[#9ea6b8] font-mono-num">{error}</p>
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="min-h-screen bg-[#0c0f17] text-[#f2f0ea] flex flex-col items-center justify-center gap-3">
        <WeighingScaleLogo className="w-10 h-10" color="#fcd116" />
        <div className="flex items-center gap-2 text-xs font-mono-num text-[#9ea6b8]">
          <Loader2
            className="w-4 h-4 animate-spin text-[#fcd116]"
            strokeWidth={1.5}
          />
          <span>
            Loading Philippine public audit ledger (COA CY 2017–2025 + DPWH)...
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      <PlaceExplorer
        dataset={dataset}
        onOpenWrapped={(place) => void handleOpenWrapped(place)}
        onOpenPlaceById={(id) => void handleOpenWrapped(id)}
        ensurePlaceLoaded={ensurePlaceWithChildrenLoaded}
        onNavigate={navigate}
        isComparisonPage={route === '/compare'}
      />
      {selected && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-[#06080f]/95 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#fcd116]" strokeWidth={1.5} />
            </div>
          }
        >
          <PlaceStoryViewer
            place={selected}
            dataset={dataset}
            ensurePlaceLoaded={ensurePlaceLoaded}
            onSelectPlace={(place) => void handleOpenWrapped(place)}
            onClose={handleCloseWrapped}
          />
        </Suspense>
      )}
    </>
  );
}

export default App;
