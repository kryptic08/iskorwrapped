export type PlaceLevel =
  | 'national'
  | 'island'
  | 'region'
  | 'province'
  | 'city'
  | 'municipality';

export interface HeatwavePalette {
  id: string;
  name: string;
  colors: string[];
  accent: string;
  accentSoft: string;
  muted: string;
  bg: string;
}

export interface PosterColorway {
  id: string;
  name: string;
  mode: 'light' | 'dark';
  swatch: string;
  ground: string;
  well: string;
  ink: string;
  inkMuted: string;
  rule: string;
  accent: string;
  positive: string;
  alert: string;
  ochre: string;
  arcStroke: string;
  stampBg: string;
  stampInk: string;
}

export interface CoaCategoryItem {
  category: string;
  count: number;
  amountPhp: number;
  pct: number;
}

export interface CoaFindingItem {
  year: number;
  category: string;
  amountPhp: number;
  reportedBalancePhp?: number | null;
  text: string;
  sourceFile: string;
  sourcePage: number | null;
}

export interface CoaOpinionYear {
  year: number;
  opinion: string;
}

export interface CoaYearPoint {
  year: number;
  flaggedPhp: number;
  findingsCount: number;
}

export interface CorruptionSignalItem {
  key: string;
  label: string;
  amountPhp: number;
  count: number;
  note: string;
}

export interface CorruptionProfile {
  dominantLabel: string;
  signals: CorruptionSignalItem[];
}

export interface CoaCorruptionSignals {
  unliquidatedAdvancesPhp: number;
  unliquidatedAdvancesCount: number;
  procurementPhp: number;
  procurementCount: number;
  calamityTrustPhp: number;
  calamityTrustCount: number;
  disallowancesPhp: number;
  disallowancesCount: number;
  unaccountedAssetsPhp: number;
  unaccountedAssetsCount: number;
  medicineWastePhp: number;
  medicineWasteCount: number;
  sefMisusePhp: number;
  sefMisuseCount: number;
  idleDevFundPhp: number;
  idleDevFundCount: number;
  confidentialPhp: number;
  confidentialCount: number;
  fuelTravelPhp: number;
  fuelTravelCount: number;
  nonSubmissionCount: number;
  chronicFlaggedYears: number;
  auditedYearsCount: number;
  streak9YrFlagged: number;
  streak9YrAudited: number;
  consecutiveFlaggedStreak: number;
  cleanStreak: number;
}

export interface CoaMetrics {
  latestYear: number;
  findingsYear?: number | null;
  financeYear?: number | null;
  opinion: string;
  opinionSummaryLabel?: string | null;
  flaggedPhp: number;
  findingsCount: number;
  directSpendingFlagsPhp: number;
  directSpendingFlagsCount: number;
  bookkeepingNotesPhp: number;
  bookkeepingNotesCount: number;
  perCapitaPhp: number;
  lguRevenuePhp: number;
  lguExpensesPhp: number;
  lguSurplusDeficitPhp: number;
  lguAssetsPhp: number;
  lguLiabilitiesPhp: number;
  lguCashPhp: number;
  deficitLgusCount: number;
  budgetSpendRatePct: number;
  debtPerResidentPhp: number;
  revenueGrowth5YrPct: number;
  coaToRevenuePct: number;
  peakCoaYear: number;
  peakCoaPhp: number;
  coaYoYPct: number;
  yearlyTrend: CoaYearPoint[];
  categories: CoaCategoryItem[];
  topFindings: CoaFindingItem[];
  opinionHistory: CoaOpinionYear[];
  opinionCounts: Record<string, number>;
  auditedLgus: number;
  nonUnmodifiedLgus: number;
  signals: CoaCorruptionSignals;
}

export interface DpwhFlaggedProject {
  contractId: string;
  description: string;
  category: string;
  budgetPhp: number;
  progress: number;
  status: string;
  infraYear: string;
  reportCount: number;
}

export interface DpwhYearPoint {
  year: number;
  totalCount: number;
  completedCount: number;
  stalledCount: number;
  budgetPhp: number;
}

export interface DpwhMetrics {
  totalProjects: number;
  matchedLguBudgetPct?: number;
  totalBudgetPhp: number;
  avgProjectBudgetPhp: number;
  floodProjects: number;
  floodBudgetPhp: number;
  floodSharePct: number;
  floodSplitCount: number;
  floodSplitBudgetPhp: number;
  floodNoGpsCount: number;
  floodNoGpsBudgetPhp: number;
  completedCount: number;
  completedBudgetPhp: number;
  ongoingCount: number;
  stalledCount: number;
  stalledBudgetPhp: number;
  stalledSharePct: number;
  zombieCount: number;
  zombieBudgetPhp: number;
  terminatedCount: number;
  terminatedBudgetPhp: number;
  citizenReportedCount: number;
  citizenReportedPhp: number;
  citizenReportsTotal: number;
  missingGpsCount: number;
  missingGpsBudgetPhp: number;
  noSatelliteCount: number;
  noSatelliteBudgetPhp: number;
  overdueCount: number;
  overdueBudgetPhp: number;
  thresholdClusterCount: number;
  thresholdClusterBudgetPhp: number;
  pastYearsTotal: number;
  pastYearsCompleted: number;
  pastYearsFinishRatePct: number;
  megaProjectsCount: number;
  megaProjectsBudgetPhp: number;
  peakDpwhYear: number;
  peakDpwhBudgetPhp: number;
  yearlyTrend: DpwhYearPoint[];
  top1ContractorSharePct: number;
  top1ContractorProjects: number;
  top3ContractorSharePct: number;
  uniqueContractors: number;
  maxFrozenDays: number;
  oldestFrozenId: string;
  oldestFrozenLabel: string;
  peakStartMonth: string;
  peakStartMonthShort: string;
  peakStartSharePct: number;
  peakStartCount: number;
  clonePriceLabel: string;
  clonePriceCount: number;
  topFlagged: DpwhFlaggedProject[];
}

export interface WrappedRecapMetrics {
  personaTitle: string;
  personaTag: string;
  peerGroupLabel: string;
  peerCount: number;
  exposureRank: number;
  exposureBeatPct: number;
  perCapitaRank: number;
  perCapitaBeatPct: number;
  splitRank: number;
  splitBeatPct: number;
  familyWorkdaysLost: number;
  deliveryRatePct: number;
  cleanAuditRatePct: number;
  biddingSpreadPct: number;
}

export interface PlaceHotspot {
  id: string;
  name: string;
  level: PlaceLevel;
  coaDirectPhp?: number;
  coaFlaggedPhp: number;
  dpwhStalledPhp: number;
  totalAtRiskPhp: number;
  opinion: string;
}

export interface PlaceFinance {
  year: number;
  revenuePhp: number;
  assetsPhp: number;
}

export interface NgaCoaSummary {
  totalFlaggedPhp: number;
  findingsCount: number;
  deficientInfraPhp: number;
  doubtfulDisbursementsPhp: number;
  unutilizedNcaPhp: number;
  topFindings: CoaFindingItem[];
}

export interface EverydayInfra {
  schoolsBuilt: number;
  schoolsStalled: number;
  schoolsBudgetPhp: number;
  healthBuilt: number;
  healthStalled: number;
  healthBudgetPhp: number;
  farmRoadsBuilt: number;
  farmRoadsStalled: number;
  farmRoadsBudgetPhp: number;
  bridgesBuilt: number;
  bridgesStalled: number;
  roadsBuilt: number;
  roadsStalled: number;
  waterBuilt: number;
  waterStalled: number;
  floodBuilt: number;
  floodStalled: number;
  mappedSchools: number;
  mappedHospitals: number;
  peoplePerSchool: number;
  peoplePerHealthFacility: number;
}

export interface EverydayLifeMetrics {
  monthlyIncomePhp: number;
  monthlyCostPhp: number;
  familiesCount: number;
  fiesScope: string;
  minWageNonAgriPhp: number;
  minWageAgriPhp: number;
  phAvgDailyPayPhp: number;
  phFarmDailyPayPhp: number;
  phEmployedCount: number;
  phJobsAddedYoY: number;
  phUnderemployedPct: number;
  palay2025Mt: number;
  palayYoYPct: number;
  corn2025Mt: number;
  farmCount: number;
  farmAreaHa: number;
  avgFarmHa: number;
  agriScope: string;
}

export interface PlaceTwin {
  id: string;
  name: string;
  contextLabel: string;
  matchPct: number;
  builtCount: number;
  deliveryRatePct: number;
  perCapitaPhp: number;
}

export interface TopPerformingCityItem {
  id: string;
  name: string;
  contextLabel: string;
  builtCount: number;
  builtBudgetPhp: number;
  finishRatePct: number;
  cleanStreakYears: number;
  coaOpinion: string;
}

export interface TopMoneyLeftCityItem {
  id: string;
  name: string;
  contextLabel: string;
  moneyLeftHangingPhp: number;
  coaQuestionedPhp: number;
  directSpendingFlagsPhp?: number;
  coaOpinion?: string;
  stalledProjectsPhp: number;
  stalledCount: number;
  builtCount: number;
}

export interface NationalHighlights {
  topPerformingCities: TopPerformingCityItem[];
  topMoneyLeftCities: TopMoneyLeftCityItem[];
  topStalledDpwhCities?: TopMoneyLeftCityItem[];
}

export interface PlaceRecord {
  id: string;
  slug: string;
  name: string;
  level: PlaceLevel;
  parentId: string | null;
  shardKey?: string;
  breadcrumb: string[];
  psgcCode?: string | null;
  incomeClass?: string | null;
  ownOpinion?: string;
  pop2024: number;
  finance?: PlaceFinance | null;
  coa: CoaMetrics;
  ngaCoa2025?: NgaCoaSummary;
  dpwh: DpwhMetrics;
  corruptionProfile: CorruptionProfile;
  wrappedRecap: WrappedRecapMetrics;
  placeTwin?: PlaceTwin;
  nationalHighlights?: NationalHighlights;
  infra: EverydayInfra;
  life: EverydayLifeMetrics;
  totalFlaggedAndStalledPhp: number;
  childrenIds: string[];
  hotspots: PlaceHotspot[];
}

export interface DatasetTimeframes {
  referenceDate: string;
  coaOpinions: string;
  coaFindings: string;
  coaFinancials: string;
  ngaCoa: string;
  dpwhActive: string;
  dpwhMatureFinishRate: string;
  psaCensus: string;
  psaFies: string;
  psaCrops: string;
  psaFarms: string;
  psaLabor: string;
  doleWages: string;
}

export interface DatasetMatchStats {
  dpwhTotalContracts: number;
  dpwhTotalBudgetPhp: number;
  dpwhMatchedProvinceCount: number;
  dpwhMatchedProvinceBudgetPhp: number;
  dpwhMatchedProvinceBudgetPct: number;
  dpwhMatchedLguCount: number;
  dpwhMatchedLguBudgetPhp: number;
  dpwhMatchedLguBudgetPct: number;
  leafLgusTotal: number;
  leafLgusAudited: number;
  leafLgusNotAudited: number;
  leafLgusWithDpwh: number;
  leafLgusWithFacilities: number;
}

export interface ReferenceBenchmark {
  name: string;
  timeframe: string;
  url: string;
  note: string;
}

export interface PlaceSearchItem {
  id: string;
  slug: string;
  name: string;
  level: PlaceLevel;
  parentId: string | null;
  breadcrumb: string[];
  psgcCode?: string | null;
  pop2024: number;
  shardKey: string;
  personaTitle: string;
  coaOpinion: string;
  coaLatestYear: number;
  coaFindingsYear?: number | null;
  coaFlaggedPhp: number;
  directSpendingFlagsPhp: number;
  bookkeepingNotesPhp: number;
  dpwhCompletedCount: number;
  dpwhStalledCount: number;
  dpwhStalledBudgetPhp: number;
  dpwhFinishRatePct: number;
  totalFlaggedAndStalledPhp: number;
  familyWorkdaysLost: number;
  childrenIds: string[];
}

export interface DatasetProvenance {
  manifestGeneratedAt?: string | null;
  files: Array<{
    file: string;
    url?: string;
    retrievedAt?: string | null;
    sha256?: string;
    bytes?: number;
    rows?: number | null;
    retrievalNote?: string;
  }>;
  referenceBenchmarks?: ReferenceBenchmark[];
  notes: string[];
}

export interface DatasetSummary {
  totalPlaces: number;
  islands: number;
  regions: number;
  provinces: number;
  cities: number;
  municipalities: number;
  dpwhContractsAnalyzed: number;
  coaFindingsAnalyzed: number;
  matchStats?: DatasetMatchStats;
  sources: string[];
}

export interface PlacesIndexDataset {
  generatedAt: string;
  timeframes?: DatasetTimeframes;
  provenance?: DatasetProvenance;
  summary: DatasetSummary;
  national: PlaceRecord;
  searchIndex: PlaceSearchItem[];
}

export interface PlacesDataset {
  generatedAt: string;
  timeframes?: DatasetTimeframes;
  provenance?: DatasetProvenance;
  summary: DatasetSummary;
  searchIndex: PlaceSearchItem[];
  places: Record<string, PlaceRecord>;
}
