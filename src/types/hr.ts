export type LevelTier = 'Entry' | 'Mid' | 'Manager' | 'Senior Manager';

export type CurrencyUnit = 'USD' | 'INR_LAKH';

export type ExitType = 'Voluntary' | 'Involuntary';

export type PerformanceRating = 'Exceeds' | 'Meets' | 'Developing';

export type RiskTier = 'High Risk' | 'Watch' | 'Nominal';

export interface EmployeeRecord {
  id: string;
  name: string;
  hasRealName: boolean;
  role: string;
  level: string; // Display level e.g. 'L1 Entry' or 'IC3–IC4'
  levelTier: LevelTier;
  department: string;
  location: string;
  gender?: string;
  age?: number;
  workMode?: string;
  commuteMinutes?: number;
  status: 'Active' | 'Exited';
  exitType: ExitType | null;
  exitDate: string | null; // YYYY-MM-DD if provided
  exitYearMonth: string | null; // YYYY-MM if provided
  exitMonthIndex: number | null; // 0 = Jan, 11 = Dec
  exitMonthLabel: string | null;
  exitReason: string | null;
  regrettable: boolean;
  tenureYears: number;
  tenureMonths: number;
  annualSalary: number; // In dataset's currencyUnit (USD or INR Lakhs)
  compaRatio: number;
  engagementScore: number; // 1.0 - 5.0
  workLifeBalance?: number; // 1.0 - 5.0
  managerRating?: number; // 1.0 - 5.0
  trainingHours?: number;
  overtimeFlag: boolean;
  overtimeHoursMonthly: number;
  monthsSincePromotion: number;
  managerChangesLastYear: number;
  performanceScore?: number; // 1 - 5
  performanceRating: PerformanceRating;
  riskScore: number; // 0 - 100
  riskTier: RiskTier;
  riskDrivers: string[];
  flaggedForCheckin?: boolean;
}

export interface DepartmentSummary {
  department: string;
  totalHeadcount: number;
  activeHeadcount: number;
  exitsTotal: number;
  voluntaryExits: number;
  involuntaryExits: number;
  regrettableExits: number;
  attritionRate: number; // %
  voluntaryRate: number; // % of department headcount
  voluntaryShareOfExits: number; // % of department exits
  regrettableRate: number; // %
  avgTenureYears: number;
  avgLeaverTenureYears: number | null;
  avgEngagement: number;
  avgCompaRatio: number;
  overtimeRate: number; // % working overtime
  highRiskActiveCount: number;
  replacementCost: number;
  topExitReason: string;
  severity: 'Critical' | 'Watch' | 'Nominal';
}

export interface MonthlyAttritionPoint {
  sortKey: string;
  month: string;
  headcount: number;
  voluntaryExits: number;
  involuntaryExits: number;
  totalExits: number;
  monthlyRate: number;
  annualizedRate: number;
}

export interface TenureBandPoint {
  band: string;
  headcount: number;
  exits: number;
  attritionRate: number;
}

export interface ExitDriverPoint {
  reason: string;
  count: number;
  sharePct: number;
  regrettableCount: number;
}

export interface RetentionSimulationConfig {
  payAdjustmentPct: number;
  managerCoachingEnabled: boolean;
  careerMobilityEnabled: boolean;
  workloadGuardrailPct: number;
}

export interface RetentionSimulationResult {
  baselineAttritionRate: number;
  projectedAttritionRate: number;
  baselineAnnualExits: number;
  projectedAnnualExits: number;
  employeesRetained: number;
  grossInvestment: number;
  avoidedReplacementCost: number;
  netSavings: number;
  roiMultiple: number;
}

export type InitiativeStatus = 'Proposed' | 'In Progress' | 'Implemented';

export interface RetentionInitiative {
  id: string;
  title: string;
  department: string;
  lever: string;
  owner: string;
  targetQuarter: string;
  estimatedCost: number;
  expectedReductionPct: number;
  status: InitiativeStatus;
  notes: string;
  createdAt: string;
}

export interface DatasetOption {
  id: string;
  name: string;
  period: string;
  description: string;
  benchmarkRate: number;
  currencyUnit: CurrencyUnit;
  isUploaded?: boolean;
  records: EmployeeRecord[];
}
