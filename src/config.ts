import type { HeatwavePalette, PlaceLevel } from './types';

export const BRAND = {
  name: 'IskorWrapped?',
  domain: 'iskorwrapped.site',
  year: '2026',
  tagline: 'A place score, wrapped.',
  correctionsRepoUrl: 'https://github.com/kryptic08/iskorwrapped',
  creatorName: 'Kirby',
  creatorUrl: 'https://kirbycope.com',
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
    well: 'rgba(11,16,30,0.78)',
    ink: '#f7f4ea',
    inkMuted: '#aeb7c8',
    rule: 'rgba(247,244,234,0.16)',
    positive: '#4cc38a',
    alert: '#ff6b78',
    ochre: '#fcd116',
    arcStroke: 'rgba(252,209,22,0.16)',
    stampBg: '#fcd116',
    stampInk: '#080b14',
  },
  {
    id: 'sovereign-sun',
    name: 'Sovereign Sun',
    colors: ['#0d1e4a', '#1d4ea8', '#c78b18', '#fcd116', '#faf5e4'],
    accent: '#fcd116',
    accentSoft: '#8bb4ff',
    muted: '#ede8d8',
    bg: '#090c14',
    well: 'rgba(14,18,29,0.78)',
    ink: '#faf5e4',
    inkMuted: '#b5b0a2',
    rule: 'rgba(250,245,228,0.16)',
    positive: '#4cc38a',
    alert: '#ff7a86',
    ochre: '#fcd116',
    arcStroke: 'rgba(252,209,22,0.16)',
    stampBg: '#fcd116',
    stampInk: '#090c14',
  },
  {
    id: 'bayan-crimson',
    name: 'Bayan Crimson',
    colors: ['#161830', '#7e1222', '#ce1126', '#f0a830', '#f7f0e2'],
    accent: '#fcd116',
    accentSoft: '#f2727e',
    muted: '#eee6d8',
    bg: '#0c090e',
    well: 'rgba(22,14,20,0.80)',
    ink: '#f7f0e2',
    inkMuted: '#bcaeb2',
    rule: 'rgba(247,240,226,0.16)',
    positive: '#52c992',
    alert: '#ff7582',
    ochre: '#f0a830',
    arcStroke: 'rgba(240,168,48,0.17)',
    stampBg: '#fcd116',
    stampInk: '#0c090e',
  },
  {
    id: 'archipelago-blue',
    name: 'Archipelago Blue',
    colors: ['#061638', '#0038a8', '#2e72d2', '#b8d4fa', '#fcd116'],
    accent: '#fcd116',
    accentSoft: '#96c0ff',
    muted: '#e6edf7',
    bg: '#070a12',
    well: 'rgba(10,17,32,0.78)',
    ink: '#f4f7fc',
    inkMuted: '#9db1d0',
    rule: 'rgba(230,237,247,0.16)',
    positive: '#4cc38a',
    alert: '#ff6b78',
    ochre: '#fcd116',
    arcStroke: 'rgba(150,192,255,0.17)',
    stampBg: '#fcd116',
    stampInk: '#070a12',
  },
  {
    id: 'kundiman-indigo',
    name: 'Kundiman Nocturne',
    colors: ['#0d1520', '#1f4e8c', '#ff6b6b', '#d4e836', '#f5f3ec'],
    accent: '#d4e836',
    accentSoft: '#99a8bc',
    muted: '#f5f3ec',
    bg: '#0d1520',
    well: 'rgba(17,28,43,0.80)',
    ink: '#f5f3ec',
    inkMuted: '#a2b2c5',
    rule: 'rgba(245,243,236,0.16)',
    positive: '#45d09e',
    alert: '#ff6b6b',
    ochre: '#d4e836',
    arcStroke: 'rgba(212,232,54,0.16)',
    stampBg: '#d4e836',
    stampInk: '#0d1520',
  },
  {
    id: 'ifugao-terracotta',
    name: 'Ifugao Terracotta',
    colors: ['#18100d', '#7c2d12', '#c94a29', '#e8b931', '#f7f1e5'],
    accent: '#e8b931',
    accentSoft: '#f2b8a0',
    muted: '#f7f1e5',
    bg: '#120c0a',
    well: 'rgba(28,18,14,0.80)',
    ink: '#f7f1e5',
    inkMuted: '#c2b0a4',
    rule: 'rgba(247,241,229,0.16)',
    positive: '#52c992',
    alert: '#ff7b6b',
    ochre: '#e8b931',
    arcStroke: 'rgba(232,185,49,0.17)',
    stampBg: '#e8b931',
    stampInk: '#120c0a',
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
