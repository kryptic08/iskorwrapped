export type FolkRegionKey =
  | 'luzon'
  | 'south-luzon'
  | 'north-luzon'
  | 'visayas'
  | 'mindanao';

export interface FolkTrackMeta {
  title: string;
  regionLabel: string;
  artist: string;
  license: string;
  src: string;
  sourceUrl: string;
}

export const FOLK_TRACK_INFO: Record<FolkRegionKey, FolkTrackMeta> = {
  luzon: {
    title: 'Awit ng San Mateo (Brass Band)',
    regionLabel: 'Metro Manila & Central Luzon',
    artist: 'Municipal Government of San Mateo, Rizal',
    license: 'CC BY 4.0',
    src: '/audio/luzon.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Awit_ng_San_Mateo_(Instrumental).wav',
  },
  'south-luzon': {
    title: 'Parini Na! (Acoustic)',
    regionLabel: 'Southern Luzon & Bicol',
    artist: 'Clark Aranilla, Andrew Sogocio & Kim De Los Santos',
    license: 'CC BY-SA 4.0',
    src: '/audio/south-luzon.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Parini_Na!_by_Clark_Aranilla.ogg',
  },
  'north-luzon': {
    title: 'Vigan City Hymn',
    regionLabel: 'Cordillera & Northern Luzon',
    artist: 'Wikimedia Commons contributor (Daddydonatello111483)',
    license: 'CC BY 4.0',
    src: '/audio/north-luzon.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Vigan_Hymn.ogg',
  },
  visayas: {
    title: 'Sugbo (Cebu Capitol Choir)',
    regionLabel: 'Visayas',
    artist: 'Angel Cabilao · Cebu Capitol Choir',
    license: 'Public Domain (PD-PhilippinesGov)',
    src: '/audio/visayas.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:%22Sugbo%22,_Hymn_of_Cebu_Province.ogg',
  },
  mindanao: {
    title: 'Sinulog a Kamamatuan (Kulintang)',
    regionLabel: 'Mindanao & BARMM',
    artist: 'Philip Dominguez Mercurio (PhilipDM)',
    license: 'CC BY-SA 2.5',
    src: '/audio/mindanao.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sinulog_a_Kamamatuan_Ver._1.ogg',
  },
};

export function resolveFolkRegion(place: {
  id: string;
  shardKey?: string;
  breadcrumb: string[];
}): FolkRegionKey {
  const joined = `${place.id} ${place.shardKey ?? ''} ${place.breadcrumb.join(' ')}`.toLowerCase();
  if (joined.includes('mindanao') || /reg-(r09|r10|r11|r12|r13|barmm)\b/.test(joined)) {
    return 'mindanao';
  }
  if (joined.includes('visayas') || /reg-(r06|r07|r08|nir)\b/.test(joined)) {
    return 'visayas';
  }
  if (
    joined.includes('cordillera') ||
    joined.includes('ilocos') ||
    joined.includes('cagayan') ||
    /reg-(car|r01|r02)\b/.test(joined)
  ) {
    return 'north-luzon';
  }
  if (
    joined.includes('bicol') ||
    joined.includes('calabarzon') ||
    joined.includes('mimaropa') ||
    /reg-(r04a|r04b|r05)\b/.test(joined)
  ) {
    return 'south-luzon';
  }
  return 'luzon';
}

const TARGET_VOLUME = 0.42;

export class RegionalFolkPlayer {
  private audio: HTMLAudioElement | null = null;
  private region: FolkRegionKey = 'luzon';
  private playing = false;
  private fadeRaf: number | null = null;

  private ensureAudio(): HTMLAudioElement {
    if (!this.audio) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'none';
      el.volume = 0;
      this.audio = el;
    }
    return this.audio;
  }

  private cancelFade() {
    if (this.fadeRaf !== null) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }
  }

  private fadeVolume(to: number, durationMs: number, onDone?: () => void) {
    this.cancelFade();
    const audio = this.audio;
    if (!audio) {
      onDone?.();
      return;
    }
    const from = audio.volume;
    if (Math.abs(to - from) < 0.005 || durationMs <= 0) {
      audio.volume = Math.max(0, Math.min(1, to));
      onDone?.();
      return;
    }
    const startAt = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - startAt) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 2);
      if (this.audio) {
        this.audio.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
      }
      if (progress < 1) {
        this.fadeRaf = requestAnimationFrame(step);
      } else {
        this.fadeRaf = null;
        onDone?.();
      }
    };
    this.fadeRaf = requestAnimationFrame(step);
  }

  async start(region: FolkRegionKey): Promise<boolean> {
    this.region = region;
    this.playing = true;
    const audio = this.ensureAudio();
    const nextPath = FOLK_TRACK_INFO[region].src;
    try {
      const currentPath = audio.src ? new URL(audio.src, window.location.href).pathname : '';
      if (currentPath !== nextPath) {
        audio.src = nextPath;
        audio.currentTime = 0;
      }
      audio.volume = 0;
      await audio.play();
      if (!this.playing) {
        audio.pause();
        return false;
      }
      this.fadeVolume(TARGET_VOLUME, 450);
      return true;
    } catch {
      this.playing = false;
      return false;
    }
  }

  async switchRegion(region: FolkRegionKey): Promise<void> {
    if (this.region === region) return;
    this.region = region;
    if (!this.playing || !this.audio) return;
    const nextPath = FOLK_TRACK_INFO[region].src;
    try {
      this.audio.pause();
      this.audio.src = nextPath;
      this.audio.currentTime = 0;
      this.audio.volume = 0;
      await this.audio.play();
      if (this.playing) {
        this.fadeVolume(TARGET_VOLUME, 450);
      }
    } catch {
      this.playing = false;
    }
  }

  stop() {
    this.playing = false;
    const audio = this.audio;
    if (!audio) return;
    this.fadeVolume(0, 260, () => {
      if (!this.playing && this.audio) {
        this.audio.pause();
      }
    });
  }

  dispose() {
    this.playing = false;
    this.cancelFade();
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio = null;
    }
  }
}
