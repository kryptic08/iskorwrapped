import type { HeatwavePalette, PlaceLevel, PosterColorway } from './types';

export const BRAND = {
  name: 'IskorWrapped?',
  domain: 'iskorwrapped.site',
  year: '2026',
  tagline: 'A place score, wrapped.',
  correctionsRepoUrl: 'https://github.com/kryptic08/iskorwrapped',
  slideDisclaimer:
    'LGU COA audits · National DPWH works · PSA & DOLE context · Not a verdict',
  disclaimer:
    'We organize public LGU audit reports (COA), national public works records (DPWH), and census/wage data by place. LGU audits and national DPWH projects belong to separate agencies, and numbers alone do not establish wrongdoing or cash lost.',
};

/**
 * Philippine Flag inspired organic Heatwave palettes:
 * Royal Blue (#0038A8), Crimson Red (#CE1126), Sun Gold (#FCD116), and Pearl White (#F7F4EA).
 */
export const HEATWAVE_PALETTES: HeatwavePalette[] = [
  {
    id: 'ph-flag',
    name: 'Philippine Flag',
    colors: ['#0b2154', '#0038a8', '#ce1126', '#fcd116', '#f7f4ea'],
    accent: '#fcd116',
    accentSoft: '#7aa8ff',
    muted: '#e8e4d8',
    bg: '#080b14',
  },
  {
    id: 'sovereign-sun',
    name: 'Sovereign Sun',
    colors: ['#0d1e4a', '#1d4ea8', '#c78b18', '#fcd116', '#faf5e4'],
    accent: '#fcd116',
    accentSoft: '#8bb4ff',
    muted: '#ede8d8',
    bg: '#090c14',
  },
  {
    id: 'bayan-crimson',
    name: 'Bayan Crimson',
    colors: ['#161830', '#7e1222', '#ce1126', '#f0a830', '#f7f0e2'],
    accent: '#fcd116',
    accentSoft: '#f2727e',
    muted: '#eee6d8',
    bg: '#0c090e',
  },
  {
    id: 'archipelago-blue',
    name: 'Archipelago Blue',
    colors: ['#061638', '#0038a8', '#2e72d2', '#b8d4fa', '#fcd116'],
    accent: '#fcd116',
    accentSoft: '#96c0ff',
    muted: '#e6edf7',
    bg: '#070a12',
  },
  {
    id: 'kundiman-indigo',
    name: 'Kundiman Nocturne',
    colors: ['#0d1520', '#1f4e8c', '#ff6b6b', '#d4e836', '#f5f3ec'],
    accent: '#d4e836',
    accentSoft: '#99a8bc',
    muted: '#f5f3ec',
    bg: '#0d1520',
  },
  {
    id: 'ifugao-terracotta',
    name: 'Ifugao Terracotta',
    colors: ['#18100d', '#7c2d12', '#c94a29', '#e8b931', '#f7f1e5'],
    accent: '#e8b931',
    accentSoft: '#f2b8a0',
    muted: '#f7f1e5',
    bg: '#120c0a',
  },
];

/**
 * Six Filipino editorial print stocks for Slide 5 (3 Warm Paper / Risograph + 3 Dark Ink).
 */
export const POSTER_COLORWAYS: PosterColorway[] = [
  {
    id: 'manila-archival',
    name: 'Manila Archival',
    mode: 'light',
    swatch: '#F2EBDC',
    ground: '#F2EBDC',
    well: '#E7DEC9',
    ink: '#141311',
    inkMuted: '#575146',
    rule: 'rgba(20,19,17,0.20)',
    accent: '#C42B1C',
    positive: '#176B45',
    alert: '#C42B1C',
    ochre: '#9E6200',
    arcStroke: 'rgba(196,43,28,0.16)',
    stampBg: '#141311',
    stampInk: '#F2EBDC',
  },
  {
    id: 'ifugao-terracotta',
    name: 'Ifugao Terracotta',
    mode: 'light',
    swatch: '#C94A29',
    ground: '#F7F1E5',
    well: '#EDE3D0',
    ink: '#1B1714',
    inkMuted: '#61554B',
    rule: 'rgba(27,23,20,0.19)',
    accent: '#C94A29',
    positive: '#1C6E58',
    alert: '#C94A29',
    ochre: '#2A4B7C',
    arcStroke: 'rgba(201,74,41,0.18)',
    stampBg: '#1B1714',
    stampInk: '#F7F1E5',
  },
  {
    id: 'katipunan-broadsheet',
    name: 'Katipunan Print',
    mode: 'light',
    swatch: '#EAE7DF',
    ground: '#EAE7DF',
    well: '#DFDBD0',
    ink: '#101010',
    inkMuted: '#55534D',
    rule: 'rgba(16,16,16,0.22)',
    accent: '#B81D24',
    positive: '#1B6B46',
    alert: '#B81D24',
    ochre: '#1C3D7A',
    arcStroke: 'rgba(28,61,122,0.16)',
    stampBg: '#101010',
    stampInk: '#EAE7DF',
  },
  {
    id: 'sovereign-basalt',
    name: 'Sovereign Basalt',
    mode: 'dark',
    swatch: '#E8B931',
    ground: '#11100E',
    well: '#191714',
    ink: '#F4EFE4',
    inkMuted: '#A69E8E',
    rule: 'rgba(244,239,228,0.18)',
    accent: '#E8B931',
    positive: '#4CC38A',
    alert: '#F06458',
    ochre: '#E8B931',
    arcStroke: 'rgba(232,185,49,0.18)',
    stampBg: '#E8B931',
    stampInk: '#11100E',
  },
  {
    id: 'kundiman-nocturne',
    name: 'Kundiman Nocturne',
    mode: 'dark',
    swatch: '#D4E836',
    ground: '#0D1520',
    well: '#141F2E',
    ink: '#F5F3EC',
    inkMuted: '#99A8BC',
    rule: 'rgba(245,243,236,0.18)',
    accent: '#D4E836',
    positive: '#45D09E',
    alert: '#FF6B6B',
    ochre: '#D4E836',
    arcStroke: 'rgba(212,232,54,0.18)',
    stampBg: '#D4E836',
    stampInk: '#0D1520',
  },
  {
    id: 'balete-oxblood',
    name: 'Balete Oxblood',
    mode: 'dark',
    swatch: '#6E1423',
    ground: '#180E11',
    well: '#231519',
    ink: '#F7F1E8',
    inkMuted: '#B8A3A8',
    rule: 'rgba(247,241,232,0.18)',
    accent: '#F5B731',
    positive: '#52C992',
    alert: '#FF7582',
    ochre: '#F5B731',
    arcStroke: 'rgba(245,183,49,0.18)',
    stampBg: '#F5B731',
    stampInk: '#180E11',
  },
];

export const PLACE_LEVEL_LABELS: Record<PlaceLevel, string> = {
  national: 'National',
  island: 'Island Group',
  region: 'Region',
  province: 'Province',
  city: 'City',
  municipality: 'Municipality',
};

export function formatPesoCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000_000) return `₱${(amount / 1_000_000_000_000).toFixed(2)}T`;
  if (abs >= 1_000_000_000) return `₱${(amount / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `₱${(amount / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `₱${(amount / 1_000).toFixed(0)}K`;
  return `₱${Math.round(amount).toLocaleString('en-PH')}`;
}

export function formatPesoExact(amount: number): string {
  return `₱${Math.round(amount).toLocaleString('en-PH')}`;
}

export function formatNumberCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.round(n).toLocaleString('en-US');
}

/**
 * Pure arithmetic 2025–2026 Philippine public-service unit cost benchmarks
 * ("What Was Lost to the People" civic opportunity-cost equivalents):
 * - DepEd School-Based Feeding Hot Meals (180-day school year @ ₱25/day): ₱4,500 / child
 * - PhilHealth Free Hemodialysis Session (Circular No. 2024-0023): ₱6,350 / session
 * - Public School Teacher I Full-Year Basic Pay (SG-11 Step 1, SSL VI 2026 EO 64): ₱380,460 / yr
 * - Public School Classroom (DepEd / DPWH standard unit): ₱2,500,000
 * - DOH HFEP Equipped Land Ambulance: ₱2,500,000
 * - Barangay Health Station: ₱5,000,000
 * - Flood Pumping / Drainage Unit: ₱25,000,000
 * - CHED Tulong Dunong 4-Year College Grant: ₱60,000
 * - 50kg Family Rice Sack (@ ₱45/kg benchmark): ₱2,250
 */
export function computeCivicEquivalents(totalPhp: number) {
  return {
    classrooms: Math.floor(totalPhp / 2_500_000),
    healthStations: Math.floor(totalPhp / 5_000_000),
    pumpingUnits: Math.floor(totalPhp / 25_000_000),
    kidsFedYear: Math.floor(totalPhp / 4_500),
    dialysisSessions: Math.floor(totalPhp / 6_350),
    teachersYear: Math.floor(totalPhp / 380_460),
    ambulances: Math.floor(totalPhp / 2_500_000),
    collegeGrants4Yr: Math.floor(totalPhp / 60_000),
    riceSacks50kg: Math.floor(totalPhp / 2_250),
  };
}

export function opinionBadgeTone(opinion: string): { bg: string; ink: string } {
  const low = (opinion || '').toLowerCase();
  if (low.includes('adverse') || low.includes('disclaimer')) {
    return { bg: '#ce1126', ink: '#ffffff' };
  }
  if (low.includes('qualified') || low.includes('modified')) {
    return { bg: '#fcd116', ink: '#0a0e1a' };
  }
  if (low.includes('unmodified') || low.includes('unqualified')) {
    return { bg: '#2c8a56', ink: '#ffffff' };
  }
  return { bg: '#0038a8', ink: '#ffffff' };
}
