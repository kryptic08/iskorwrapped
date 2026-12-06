export type FolkRegionKey =
  | 'ph-heritage'
  | 'ncr'
  | 'central-luzon'
  | 'calabarzon'
  | 'ilocos'
  | 'central-visayas'
  | 'davao'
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
  'ph-heritage': {
    title: 'Malayan (1920 Banda Victor)',
    regionLabel: 'Philippine Heritage · Francisco Santiago',
    artist: 'Composed by Francisco Santiago · Performed by Banda Victor (1920)',
    license: 'Public Domain',
    src: '/audio/ph-heritage.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:1920_recording_of_Malayan_(Foxtrot)_by_Banda_Victor.ogg',
  },
  ncr: {
    title: 'Awit ng Maynila',
    regionLabel: 'Metro Manila · NCR',
    artist: 'Composed by Felipe Padilla de León · City of Manila',
    license: 'Public Domain (PD-PhilippinesGov)',
    src: '/audio/ncr.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Awit_ng_Maynila_-_Hymn_of_the_City_of_Manila.mp3',
  },
  'central-luzon': {
    title: 'Himno ning Kapampangan',
    regionLabel: 'Central Luzon · Region III',
    artist: 'Keem Pamintuan · Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    src: '/audio/central-luzon.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Himno-ning-Kapampangan.ogg',
  },
  calabarzon: {
    title: 'Parini Na! (Quezon Acoustic)',
    regionLabel: 'CALABARZON · Region IV-A',
    artist: 'Clark Aranilla, Andrew Sogocio & Kim De Los Santos',
    license: 'CC BY-SA 4.0',
    src: '/audio/calabarzon.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Parini_Na!_by_Clark_Aranilla.ogg',
  },
  ilocos: {
    title: 'Vigan City Hymn',
    regionLabel: 'Ilocos Region · Region I',
    artist: 'Wikimedia Commons contributor (Daddydonatello111483)',
    license: 'CC BY 4.0',
    src: '/audio/ilocos.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Vigan_Hymn.ogg',
  },
  'central-visayas': {
    title: 'Sugbo (Cebu Capitol Choir)',
    regionLabel: 'Central Visayas · Cebu',
    artist: 'Angel Cabilao · Cebu Capitol Choir',
    license: 'Public Domain (PD-PhilippinesGov)',
    src: '/audio/central-visayas.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:%22Sugbo%22,_Hymn_of_Cebu_Province.ogg',
  },
  davao: {
    title: 'Pinanggang Yuta',
    regionLabel: 'Davao Region · Region XI',
    artist: 'Dioscoro B. Vicentino · Davao Regional Anthem',
    license: 'Public Domain (PD-PhilippinesGov)',
    src: '/audio/davao.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pinanggang_Yuta,_Regional_Anthem_of_Davao.ogg',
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

/**
 * Matches places ONLY to an authentic recording from their own region;
 * regions without a dedicated open-licensed local recording (such as Bicol,
 * Cordillera, MIMAROPA, Cagayan Valley, and Western/Eastern Visayas) receive
 * the nationwide Philippine heritage classic rather than another province's hymn.
 */
export function resolveFolkRegion(place: {
  id: string;
  shardKey?: string;
  breadcrumb: string[];
}): FolkRegionKey {
  const joined = `${place.id} ${place.shardKey ?? ''} ${place.breadcrumb.join(' ')}`.toLowerCase();
  if (joined.includes('reg-r11') || joined.includes('davao region')) {
    return 'davao';
  }
  if (joined.includes('mindanao') || /reg-(r09|r10|r12|r13|barmm)\b/.test(joined)) {
    return 'mindanao';
  }
  if (joined.includes('reg-r07') || joined.includes('central visayas') || joined.includes('cebu')) {
    return 'central-visayas';
  }
  if (joined.includes('reg-ncr') || joined.includes('national capital region')) {
    return 'ncr';
  }
  if (joined.includes('reg-r03') || joined.includes('central luzon')) {
    return 'central-luzon';
  }
  if (joined.includes('reg-r04a') || joined.includes('calabarzon')) {
    return 'calabarzon';
  }
  if (joined.includes('reg-r01') || joined.includes('ilocos region')) {
    return 'ilocos';
  }
  return 'ph-heritage';
}

const TARGET_VOLUME = 0.42;

export class RegionalFolkPlayer {
  private audio: HTMLAudioElement | null = null;
  private region: FolkRegionKey = 'ph-heritage';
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
