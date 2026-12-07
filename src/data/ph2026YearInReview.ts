/**
 * Verified 2026 Philippines Year-in-Review data (Jan 1 – Dec 7, 2026).
 * Displayed ONLY on the nationwide Philippines Wrapped story (not on LGU/province places).
 *
 * Governance & cyber-libel safety standard:
 * - Zero personal names on all court, audit, and government accountability items.
 * - Strictly institutional acts, promulgated Supreme Court docket rulings, and procedural counts.
 * - Pending criminal cases are reported strictly as docket milestones, never as verdicts.
 */

export interface Ph2026CultureRow {
  id: string;
  title: string;
  sub: string;
  badge: string;
  badgeSub: string;
  tone: 'gold' | 'green' | 'blue' | 'white';
}

export const PH_2026_META = {
  coverageWindow: 'Jan 1 – Dec 7, 2026',
  verifiedAsOf: 'Dec 7, 2026',
  disclaimer:
    'Verified 2026 public rulings & official reports (Jan–Dec 7) · Pending cases are not verdicts',
};

export const PH_2026_CULTURE_ROWS: Ph2026CultureRow[] = [
  {
    id: 'asiad-2026',
    title: '20th Asian Games',
    sub: 'Yulo (2G) · Obiena 5.91m · Yape (G)',
    badge: '29 medals',
    badgeSub: '4G · 9S · 16B',
    tone: 'gold',
  },
  {
    id: 'alex-eala',
    title: 'Alex Eala',
    sub: 'WTA 500 DC · Wimbledon R16',
    badge: 'World #15',
    badgeSub: 'Career high',
    tone: 'green',
  },
  {
    id: 'ppop-global',
    title: 'BINI & SB19',
    sub: 'Coachella · Lollapalooza · Summer Sonic',
    badge: 'P-Pop 1sts',
    badgeSub: 'Global stages',
    tone: 'blue',
  },
  {
    id: 'filipinas',
    title: 'Filipinas Football',
    sub: '2–0 vs. Uzbekistan · 2027 Brazil',
    badge: 'World Cup',
    badgeSub: 'Back-to-back',
    tone: 'white',
  },
  {
    id: 'culture-pvl',
    title: 'UNESCO, MMFF & PVL',
    sub: 'ICH seat (106 votes) · ₱299 cap · Creamline',
    badge: '12th PVL',
    badgeSub: 'Jun – Dec',
    tone: 'gold',
  },
];

export const PH_2026_METHOD_SOURCES: Array<{
  category: string;
  items: string;
  publishers: string;
}> = [
  {
    category: 'Courts, Budget & Public Accountability',
    items:
      'FY 2026 GAA (RA 12314), SC En Banc G.R. No. 263934 (anti-political dynasty), SC En Banc G.R. No. 271059 (budget restraint), SC En Banc G.R. No. 254680 (Ombudsman independence), COA 50 flood-control fraud audit reports & 79–80 pending Ombudsman criminal filings.',
    publishers:
      'Supreme Court (judiciary.gov.ph), PIA, EDCOM 2, PNA, Philippine Daily Inquirer, ABS-CBN News, The Philippine Star',
  },
  {
    category: 'Economy, Wages & Disasters',
    items:
      'EO No. 110 Energy Emergency, Peso exchange rates, Mayon Alert Level 3 eruption, Jun 8 M7.8 Sarangani earthquake (106 verified fatalities), Typhoons Inday & Kiyapo, August Habagat floods, Wage Order No. NCR-28 (₱755/day), PSA inflation (7.8% Oct / 7.4% Nov), BSP 5.50% rate, Q3 GDP 2.1%.',
    publishers:
      'DOE, DOLE / RTWPB-NCR, PSA, BSP, DOST-PHIVOLCS, DOST-PAGASA, NDRRMC, ReliefWeb, BusinessWorld, GMA News',
  },
  {
    category: 'Sports, Culture & Heritage',
    items:
      'Filipinas 2027 World Cup qualification, BINI at Coachella, SB19 at Lollapalooza & Summer Sonic, Alex Eala WTA 125/500 titles & World No. 15, 20th Asian Games 29-medal haul, UNESCO ICH 2026–2030 seat, MMFF ₱299 cap, Creamline 12th PVL title.',
    publishers:
      'WTA (wtatennis.com), ABS-CBN News, Philippine Daily Inquirer, Manila Bulletin, The Philippine Star, GMA News, Daily Tribune, SunStar',
  },
];
