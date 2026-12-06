export type FolkRegionKey = 'luzon' | 'bicol' | 'cordillera' | 'visayas' | 'mindanao';

export const FOLK_TRACK_INFO: Record<FolkRegionKey, { title: string; regionLabel: string }> = {
  luzon: { title: 'Leron Leron Sinta', regionLabel: 'Luzon folk' },
  bicol: { title: 'Sarung Banggi', regionLabel: 'Bicol folk' },
  cordillera: { title: 'Salidummay Motif', regionLabel: 'Cordillera folk' },
  visayas: { title: 'Ili-Ili Tulog Anay', regionLabel: 'Visayas folk' },
  mindanao: { title: 'Kulintang Mode', regionLabel: 'Mindanao folk' },
};

export function resolveFolkRegion(place: {
  id: string;
  shardKey?: string;
  breadcrumb: string[];
}): FolkRegionKey {
  const joined = `${place.id} ${place.shardKey ?? ''} ${place.breadcrumb.join(' ')}`.toLowerCase();
  if (joined.includes('reg-r05') || joined.includes('bicol')) return 'bicol';
  if (joined.includes('reg-car') || joined.includes('cordillera')) return 'cordillera';
  if (joined.includes('visayas') || /reg-(r06|r07|r08|nir)\b/.test(joined)) return 'visayas';
  if (joined.includes('mindanao') || /reg-(r09|r10|r11|r12|r13|barmm)\b/.test(joined)) return 'mindanao';
  return 'luzon';
}

type NoteStep = readonly [hz: number, beats: number];

interface TrackSpec {
  bpm: number;
  timbre: 'marimba' | 'felt' | 'flute' | 'harp' | 'kulintang';
  notes: readonly NoteStep[];
}

const TRACKS: Record<FolkRegionKey, TrackSpec> = {
  luzon: {
    bpm: 82,
    timbre: 'marimba',
    notes: [
      [392.0, 0.5], [392.0, 0.5], [349.23, 0.5], [329.63, 0.5], [349.23, 0.5], [392.0, 1.5],
      [392.0, 0.5], [440.0, 0.5], [392.0, 0.5], [329.63, 0.5], [392.0, 0.5], [349.23, 1.5],
      [349.23, 0.5], [349.23, 0.5], [329.63, 0.5], [293.66, 0.5], [329.63, 0.5], [349.23, 1.5],
      [392.0, 0.5], [392.0, 0.5], [440.0, 0.5], [392.0, 0.5], [349.23, 0.5], [329.63, 1.5],
      [0, 1.0],
    ],
  },
  bicol: {
    bpm: 72,
    timbre: 'felt',
    notes: [
      [392.0, 1.0], [523.25, 1.0], [587.33, 0.5], [622.25, 0.5], [698.46, 2.0],
      [392.0, 1.0], [523.25, 1.0], [466.16, 1.0], [415.3, 2.0],
      [392.0, 1.0], [622.25, 1.5], [523.25, 0.5], [392.0, 2.0],
      [392.0, 1.0], [587.33, 1.0], [523.25, 1.0], [493.88, 1.0], [587.33, 1.0], [392.0, 2.5],
      [0, 1.5],
    ],
  },
  cordillera: {
    bpm: 76,
    timbre: 'flute',
    notes: [
      [261.63, 1.0], [293.66, 1.0], [329.63, 1.0], [392.0, 1.0],
      [440.0, 1.5], [392.0, 0.5], [329.63, 1.0], [293.66, 1.0],
      [329.63, 1.0], [392.0, 1.0], [440.0, 1.5], [392.0, 0.5],
      [329.63, 1.0], [293.66, 1.0], [261.63, 2.0],
      [0, 1.5],
    ],
  },
  visayas: {
    bpm: 68,
    timbre: 'harp',
    notes: [
      [329.63, 1.0], [440.0, 1.5], [523.25, 0.5], [659.25, 2.0],
      [880.0, 1.0], [659.25, 1.0], [587.33, 0.5], [523.25, 1.5],
      [659.25, 1.0], [587.33, 1.0], [523.25, 1.0], [493.88, 1.5],
      [587.33, 0.5], [698.46, 1.0], [659.25, 1.5], [440.0, 2.5],
      [0, 1.5],
    ],
  },
  mindanao: {
    bpm: 80,
    timbre: 'kulintang',
    notes: [
      [293.66, 1.0], [392.0, 0.5], [440.0, 0.5], [493.88, 1.0], [440.0, 1.0],
      [392.0, 0.5], [440.0, 0.5], [493.88, 1.0], [587.33, 1.5], [493.88, 0.5],
      [440.0, 1.0], [392.0, 0.5], [329.63, 0.5], [392.0, 1.0], [440.0, 1.0],
      [493.88, 0.5], [440.0, 0.5], [392.0, 1.0], [329.63, 1.0], [293.66, 2.0],
      [0, 1.0],
    ],
  },
};

export class RegionalFolkPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private timer: number | null = null;
  private region: FolkRegionKey = 'luzon';
  private stepIdx = 0;
  private nextTime = 0;
  private playing = false;

  start(region: FolkRegionKey) {
    this.region = region;
    this.stepIdx = 0;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 1400;
      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.master!.gain.cancelScheduledValues(now);
    this.master!.gain.setValueAtTime(Math.max(0.0001, this.master!.gain.value), now);
    this.master!.gain.linearRampToValueAtTime(0.065, now + 0.25);

    this.nextTime = now + 0.05;
    this.playing = true;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.scheduler(), 90);
  }

  switchRegion(region: FolkRegionKey) {
    if (this.region === region) return;
    this.region = region;
    this.stepIdx = 0;
  }

  private scheduler() {
    if (!this.playing || !this.ctx || !this.filter) return;
    const track = TRACKS[this.region];
    const secPerBeat = 60 / track.bpm;
    while (this.nextTime < this.ctx.currentTime + 0.24) {
      const [hz, beats] = track.notes[this.stepIdx % track.notes.length];
      const dur = beats * secPerBeat;
      if (hz > 0) this.triggerNote(hz, this.nextTime, dur, track.timbre);
      this.nextTime += dur;
      this.stepIdx += 1;
    }
  }

  private triggerNote(hz: number, when: number, dur: number, timbre: TrackSpec['timbre']) {
    if (!this.ctx || !this.filter) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = timbre === 'flute' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(hz, when);

    const attack = timbre === 'flute' ? 0.06 : 0.018;
    const release = timbre === 'harp' || timbre === 'felt' ? Math.max(0.9, dur) : Math.max(0.45, dur * 0.9);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(0.75, when + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, when + release);

    osc.connect(env);
    env.connect(this.filter);
    osc.start(when);
    osc.stop(when + release + 0.04);

    if (timbre === 'kulintang' || timbre === 'marimba') {
      const over = this.ctx.createOscillator();
      const overGain = this.ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(timbre === 'kulintang' ? hz * 2.76 : hz * 2, when);
      overGain.gain.setValueAtTime(0.0001, when);
      overGain.gain.linearRampToValueAtTime(timbre === 'kulintang' ? 0.08 : 0.16, when + 0.01);
      overGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
      over.connect(overGain);
      overGain.connect(this.filter);
      over.start(when);
      over.stop(when + 0.25);
    }
  }

  stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(0.0001, now + 0.2);
    }
  }

  dispose() {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
    this.master = null;
    this.filter = null;
  }
}
