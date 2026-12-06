import type {
  PlaceRecord,
  PlaceSearchItem,
  PlacesIndexDataset,
} from '../types';

const shardCache = new Map<string, Record<string, PlaceRecord>>();
const shardInFlight = new Map<string, Promise<Record<string, PlaceRecord>>>();

export async function fetchPlacesIndex(): Promise<PlacesIndexDataset> {
  const res = await fetch('/data/index.json');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading /data/index.json`);
  }
  return (await res.json()) as PlacesIndexDataset;
}

export async function fetchShard(
  shardKey: string
): Promise<Record<string, PlaceRecord>> {
  const cached = shardCache.get(shardKey);
  if (cached) return cached;

  const existing = shardInFlight.get(shardKey);
  if (existing) return existing;

  const req = fetch(`/data/shards/${encodeURIComponent(shardKey)}.json`)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading shard ${shardKey}`);
      }
      const data = (await res.json()) as Record<string, PlaceRecord>;
      shardCache.set(shardKey, data);
      return data;
    })
    .finally(() => {
      shardInFlight.delete(shardKey);
    });

  shardInFlight.set(shardKey, req);
  return req;
}

export function getShardKeyForPlaceId(
  placeId: string,
  searchIndex: PlaceSearchItem[]
): string | null {
  const hit = searchIndex.find((item) => item.id === placeId);
  return hit?.shardKey ?? null;
}

export function getChildShardKeysForPlace(
  place: Pick<PlaceRecord, 'level' | 'childrenIds'>,
  searchIndex: PlaceSearchItem[]
): string[] {
  if (!place.childrenIds.length) return [];
  if (place.level === 'national' || place.level === 'island' || place.level === 'region') {
    return ['top'];
  }
  const byId = new Map(searchIndex.map((item) => [item.id, item.shardKey]));
  const keys = new Set<string>();
  for (const cid of place.childrenIds) {
    const sk = byId.get(cid);
    if (sk) keys.add(sk);
  }
  return Array.from(keys);
}
