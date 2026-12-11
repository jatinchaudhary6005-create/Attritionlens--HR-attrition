import * as XLSX from 'xlsx';
import { computeEmployeeRisk } from '../data/hrDataset';
import {
  CurrencyUnit,
  DepartmentSummary,
  EmployeeRecord,
  ExitDriverPoint,
  ExitType,
  LevelTier,
  MonthlyAttritionPoint,
  PerformanceRating,
  RetentionSimulationConfig,
  RetentionSimulationResult,
  TenureBandPoint,
} from '../types/hr';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getReplacementMultiplier(levelTier: LevelTier): number {
  switch (levelTier) {
    case 'Entry':
      return 0.75;
    case 'Mid':
      return 1.15;
    case 'Manager':
      return 1.5;
    case 'Senior Manager':
      return 1.85;
  }
}

export function estimateReplacementCost(emp: EmployeeRecord): number {
  return Number((emp.annualSalary * getReplacementMultiplier(emp.levelTier)).toFixed(2));
}

export function formatCurrency(
  amount: number,
  currencyUnit: CurrencyUnit = 'USD',
  compact = false
): string {
  if (currencyUnit === 'INR_LAKH') {
    if (Math.abs(amount) >= 100) {
      return `₹${(amount / 100).toFixed(2)} Cr`;
    }
    return `₹${amount.toFixed(compact ? 1 : 2)} L`;
  }

  if (compact) {
    if (Math.abs(amount) >= 1_000_000) {
      return `$${(amount / 1_000_000).toFixed(2)}M`;
    }
    if (Math.abs(amount) >= 1_000) {
      return `$${Math.round(amount / 1_000)}K`;
    }
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export interface CompanyOverviewMetrics {
  totalRecords: number;
  activeHeadcount: number;
  totalExits: number;
  voluntaryExits: number;
  involuntaryExits: number;
  regrettableExits: number;
  attritionRate: number;
  voluntaryRate: number;
  voluntaryShareOfExitsPct: number;
  regrettableSharePct: number;
  highRiskActiveCount: number;
  watchActiveCount: number;
  replacementCostTotal: number;
  avgTenureYears: number;
  avgLeaverTenureYears: number | null;
  avgLeaverTenureMonths: number | null;
  avgEngagement: number;
}

export function computeCompanyMetrics(records: EmployeeRecord[]): CompanyOverviewMetrics {
  const totalRecords = records.length;
  const active = records.filter((r) => r.status === 'Active');
  const exited = records.filter((r) => r.status === 'Exited');
  const voluntary = exited.filter((r) => r.exitType === 'Voluntary');
  const involuntary = exited.filter((r) => r.exitType === 'Involuntary');
  const regrettable = exited.filter((r) => r.regrettable);

  const replacementCostTotal = exited.reduce((sum, emp) => sum + estimateReplacementCost(emp), 0);
  const avgTenureYears = totalRecords
    ? Number((records.reduce((s, r) => s + r.tenureYears, 0) / totalRecords).toFixed(2))
    : 0;

  const avgLeaverTenureYears = exited.length
    ? Number((exited.reduce((s, r) => s + r.tenureYears, 0) / exited.length).toFixed(2))
    : null;

  const avgLeaverTenureMonths =
    avgLeaverTenureYears !== null ? Number((avgLeaverTenureYears * 12).toFixed(1)) : null;

  const avgEngagement = active.length
    ? Number((active.reduce((s, r) => s + r.engagementScore, 0) / active.length).toFixed(2))
    : 0;

  return {
    totalRecords,
    activeHeadcount: active.length,
    totalExits: exited.length,
    voluntaryExits: voluntary.length,
    involuntaryExits: involuntary.length,
    regrettableExits: regrettable.length,
    attritionRate: totalRecords ? Number(((exited.length / totalRecords) * 100).toFixed(1)) : 0,
    voluntaryRate: totalRecords ? Number(((voluntary.length / totalRecords) * 100).toFixed(1)) : 0,
    voluntaryShareOfExitsPct: exited.length
      ? Number(((voluntary.length / exited.length) * 100).toFixed(1))
      : 0,
    regrettableSharePct: exited.length
      ? Math.round((regrettable.length / exited.length) * 100)
      : 0,
    highRiskActiveCount: active.filter((r) => r.riskTier === 'High Risk').length,
    watchActiveCount: active.filter((r) => r.riskTier === 'Watch').length,
    replacementCostTotal,
    avgTenureYears,
    avgLeaverTenureYears,
    avgLeaverTenureMonths,
    avgEngagement,
  };
}

export function computeDepartmentSummaries(records: EmployeeRecord[]): DepartmentSummary[] {
  const byDept = new Map<string, EmployeeRecord[]>();
  for (const r of records) {
    const list = byDept.get(r.department) ?? [];
    list.push(r);
    byDept.set(r.department, list);
  }

  const summaries: DepartmentSummary[] = [];
  for (const [department, list] of byDept.entries()) {
    const total = list.length;
    const active = list.filter((r) => r.status === 'Active');
    const exited = list.filter((r) => r.status === 'Exited');
    const voluntary = exited.filter((r) => r.exitType === 'Voluntary');
    const involuntary = exited.filter((r) => r.exitType === 'Involuntary');
    const regrettable = exited.filter((r) => r.regrettable);

    const attritionRate = total ? Number(((exited.length / total) * 100).toFixed(1)) : 0;
    const voluntaryRate = total ? Number(((voluntary.length / total) * 100).toFixed(1)) : 0;
    const voluntaryShareOfExits = exited.length
      ? Number(((voluntary.length / exited.length) * 100).toFixed(1))
      : 0;
    const regrettableRate = total ? Number(((regrettable.length / total) * 100).toFixed(1)) : 0;

    const reasonCounts = new Map<string, number>();
    for (const e of exited) {
      if (e.exitReason) {
        reasonCounts.set(e.exitReason, (reasonCounts.get(e.exitReason) ?? 0) + 1);
      }
    }
    let topExitReason = 'No exits recorded';
    let maxReason = 0;
    for (const [reason, count] of reasonCounts.entries()) {
      if (count > maxReason) {
        maxReason = count;
        topExitReason = reason;
      }
    }

    const severity: 'Critical' | 'Watch' | 'Nominal' =
      attritionRate >= 22 ? 'Critical' : attritionRate >= 14 ? 'Watch' : 'Nominal';

    const avgTenureYears = total
      ? Number((list.reduce((s, r) => s + r.tenureYears, 0) / total).toFixed(2))
      : 0;
    const avgLeaverTenureYears = exited.length
      ? Number((exited.reduce((s, r) => s + r.tenureYears, 0) / exited.length).toFixed(2))
      : null;

    summaries.push({
      department,
      totalHeadcount: total,
      activeHeadcount: active.length,
      exitsTotal: exited.length,
      voluntaryExits: voluntary.length,
      involuntaryExits: involuntary.length,
      regrettableExits: regrettable.length,
      attritionRate,
      voluntaryRate,
      voluntaryShareOfExits,
      regrettableRate,
      avgTenureYears,
      avgLeaverTenureYears,
      avgEngagement: active.length
        ? Number((active.reduce((s, r) => s + r.engagementScore, 0) / active.length).toFixed(2))
        : 0,
      avgCompaRatio: total
        ? Number((list.reduce((s, r) => s + r.compaRatio, 0) / total).toFixed(2))
        : 1,
      overtimeRate: active.length
        ? Math.round((active.filter((r) => r.overtimeFlag).length / active.length) * 100)
        : 0,
      highRiskActiveCount: active.filter((r) => r.riskTier === 'High Risk').length,
      replacementCost: exited.reduce((s, r) => s + estimateReplacementCost(r), 0),
      topExitReason,
      severity,
    });
  }

  return summaries.sort((a, b) => b.attritionRate - a.attritionRate);
}

function formatYearMonthShort(ym: string): string {
  const [yr, mo] = ym.split('-');
  const mIdx = Number(mo) - 1;
  if (mIdx >= 0 && mIdx < 12 && yr) {
    return `${MONTHS[mIdx]} '${yr.slice(2)}`;
  }
  return ym;
}

export function computeMonthlySeries(records: EmployeeRecord[]): MonthlyAttritionPoint[] {
  const totalBase = Math.max(1, records.length);
  const exitedWithYm = records.filter((r) => r.status === 'Exited' && r.exitYearMonth);

  if (exitedWithYm.length > 0) {
    const distinctYms = Array.from(
      new Set(exitedWithYm.map((r) => r.exitYearMonth as string))
    ).sort();

    let cumulativeExits = 0;
    return distinctYms.map((ym) => {
      const monthExits = exitedWithYm.filter((r) => r.exitYearMonth === ym);
      const voluntaryExits = monthExits.filter((r) => r.exitType === 'Voluntary').length;
      const involuntaryExits = monthExits.filter((r) => r.exitType === 'Involuntary').length;
      const totalExits = monthExits.length;
      const headcount = Math.max(1, totalBase - cumulativeExits);
      cumulativeExits += totalExits;

      const monthlyRate = Number(((totalExits / headcount) * 100).toFixed(2));
      const annualizedRate = Number((monthlyRate * 12).toFixed(1));

      return {
        sortKey: ym,
        month: formatYearMonthShort(ym),
        headcount,
        voluntaryExits,
        involuntaryExits,
        totalExits,
        monthlyRate,
        annualizedRate,
      };
    });
  }

  let cumulativeExits = 0;
  return MONTHS.map((month, idx) => {
    const monthExits = records.filter((r) => r.status === 'Exited' && r.exitMonthIndex === idx);
    const voluntaryExits = monthExits.filter((r) => r.exitType === 'Voluntary').length;
    const involuntaryExits = monthExits.filter((r) => r.exitType === 'Involuntary').length;
    const totalExits = monthExits.length;
    const headcount = Math.max(1, totalBase - cumulativeExits);
    cumulativeExits += totalExits;

    const monthlyRate = Number(((totalExits / headcount) * 100).toFixed(2));
    const annualizedRate = Number((monthlyRate * 12).toFixed(1));

    return {
      sortKey: String(idx),
      month,
      headcount,
      voluntaryExits,
      involuntaryExits,
      totalExits,
      monthlyRate,
      annualizedRate,
    };
  });
}

export function computeTenureBands(records: EmployeeRecord[]): TenureBandPoint[] {
  const defs: { band: string; minYears: number; maxYears: number }[] = [
    { band: '< 1 yr', minYears: 0, maxYears: 0.99 },
    { band: '1–2 yrs', minYears: 1.0, maxYears: 2.0 },
    { band: '2–4 yrs', minYears: 2.01, maxYears: 4.0 },
    { band: '4–6 yrs', minYears: 4.01, maxYears: 6.0 },
    { band: '6+ yrs', minYears: 6.01, maxYears: 99 },
  ];

  return defs.map((def) => {
    const cohort = records.filter(
      (r) => r.tenureYears >= def.minYears && r.tenureYears <= def.maxYears
    );
    const exits = cohort.filter((r) => r.status === 'Exited').length;
    return {
      band: def.band,
      headcount: cohort.length,
      exits,
      attritionRate: cohort.length ? Number(((exits / cohort.length) * 100).toFixed(1)) : 0,
    };
  });
}

export function computeExitDrivers(records: EmployeeRecord[]): ExitDriverPoint[] {
  const exited = records.filter((r) => r.status === 'Exited' && r.exitReason);
  const total = exited.length;
  const counts = new Map<string, { count: number; regrettableCount: number }>();

  for (const r of exited) {
    const key = r.exitReason as string;
    const cur = counts.get(key) ?? { count: 0, regrettableCount: 0 };
    cur.count += 1;
    if (r.regrettable) cur.regrettableCount += 1;
    counts.set(key, cur);
  }

  return Array.from(counts.entries())
    .map(([reason, data]) => ({
      reason,
      count: data.count,
      sharePct: total ? Number(((data.count / total) * 100).toFixed(1)) : 0,
      regrettableCount: data.regrettableCount,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface AssociationBucket {
  label: string;
  sublabel?: string;
  total: number;
  exits: number;
  stayed: number;
  attritionRate: number;
}

export interface AttritionAssociations {
  overtime: AssociationBucket[];
  jobSatisfaction: AssociationBucket[];
  managerRating: AssociationBucket[];
  annualSalary: AssociationBucket[];
  tenure: AssociationBucket[];
  yearsSincePromotion: AssociationBucket[];
}

function toBucket(label: string, subset: EmployeeRecord[], sublabel?: string): AssociationBucket {
  const total = subset.length;
  const exits = subset.filter((r) => r.status === 'Exited').length;
  const stayed = total - exits;
  return {
    label,
    sublabel,
    total,
    exits,
    stayed,
    attritionRate: total > 0 ? Number(((exits / total) * 100).toFixed(1)) : 0,
  };
}

function formatCompactSalaryRange(minVal: number, maxVal: number, unit: CurrencyUnit): string {
  if (unit === 'INR_LAKH') {
    return `₹${minVal.toFixed(1)}–${maxVal.toFixed(1)}L`;
  }
  return `$${Math.round(minVal / 1000)}K–$${Math.round(maxVal / 1000)}K`;
}

export function computeAttritionAssociations(
  records: EmployeeRecord[],
  currencyUnit: CurrencyUnit
): AttritionAssociations {
  // 1. Overtime (Yes vs No)
  const overtime = [
    toBucket('Overtime: Yes', records.filter((r) => r.overtimeFlag)),
    toBucket('Overtime: No', records.filter((r) => !r.overtimeFlag)),
  ].filter((b) => b.total > 0);

  // 2. Job Satisfaction (1 to 5)
  const jobSatisfaction = [1, 2, 3, 4, 5]
    .map((score) =>
      toBucket(
        `${score} / 5`,
        records.filter((r) => Math.round(r.engagementScore) === score),
        score === 1 ? 'Lowest' : score === 5 ? 'Highest' : undefined
      )
    )
    .filter((b) => b.total > 0);

  // 3. Manager Rating (1 to 5) — only from records that have managerRating
  const withMgrRating = records.filter((r) => r.managerRating !== undefined);
  const managerRating = [1, 2, 3, 4, 5]
    .map((score) =>
      toBucket(
        `${score} / 5`,
        withMgrRating.filter((r) => Math.round(r.managerRating as number) === score),
        score === 1 ? 'Lowest' : score === 5 ? 'Highest' : undefined
      )
    )
    .filter((b) => b.total > 0);

  // 4. Annual Salary (dynamic dataset quartiles using actual salary distribution)
  const sortedBySalary = [...records]
    .filter((r) => r.annualSalary > 0)
    .sort((a, b) => a.annualSalary - b.annualSalary);

  const annualSalary: AssociationBucket[] = [];
  if (sortedBySalary.length >= 4) {
    const qSize = Math.ceil(sortedBySalary.length / 4);
    const tierNames = ['Q1 (Lower)', 'Q2 (Lower-Mid)', 'Q3 (Upper-Mid)', 'Q4 (Top)'];
    for (let i = 0; i < 4; i++) {
      const slice = sortedBySalary.slice(i * qSize, (i + 1) * qSize);
      if (slice.length > 0) {
        const minS = slice[0].annualSalary;
        const maxS = slice[slice.length - 1].annualSalary;
        annualSalary.push(
          toBucket(
            formatCompactSalaryRange(minS, maxS, currencyUnit),
            slice,
            tierNames[i]
          )
        );
      }
    }
  } else if (sortedBySalary.length > 0) {
    annualSalary.push(
      toBucket(
        formatCompactSalaryRange(
          sortedBySalary[0].annualSalary,
          sortedBySalary[sortedBySalary.length - 1].annualSalary,
          currencyUnit
        ),
        sortedBySalary,
        'All'
      )
    );
  }

  // 5. Tenure bands
  const tenureDefs = [
    { label: '< 1 yr', min: 0, max: 0.99 },
    { label: '1–2 yrs', min: 1.0, max: 2.0 },
    { label: '2–4 yrs', min: 2.01, max: 4.0 },
    { label: '4–6 yrs', min: 4.01, max: 6.0 },
    { label: '6+ yrs', min: 6.01, max: 99 },
  ];
  const tenure = tenureDefs
    .map((d) =>
      toBucket(
        d.label,
        records.filter((r) => r.tenureYears >= d.min && r.tenureYears <= d.max)
      )
    )
    .filter((b) => b.total > 0);

  // 6. Years Since Promotion
  const promoDefs = [
    { label: '< 1 yr', min: 0, max: 11.99 },
    { label: '1–2 yrs', min: 12, max: 24 },
    { label: '2–4 yrs', min: 24.01, max: 48 },
    { label: '4+ yrs', min: 48.01, max: 999 },
  ];
  const yearsSincePromotion = promoDefs
    .map((d) =>
      toBucket(
        d.label,
        records.filter(
          (r) => r.monthsSincePromotion >= d.min && r.monthsSincePromotion <= d.max
        )
      )
    )
    .filter((b) => b.total > 0);

  return {
    overtime,
    jobSatisfaction,
    managerRating,
    annualSalary,
    tenure,
    yearsSincePromotion,
  };
}

export interface StoryFilters {
  department: string;
  level: string;
  location: string;
}

export interface StoryRecommendation {
  title: string;
  action: string;
  successMetric: string;
  priority: 'First Focus' | 'High Impact' | 'Sustained Retention';
}

export interface ExecutiveStory {
  scopeLabel: string;
  headline: string;
  contextSummary: string;
  focusFirstTitle: string;
  focusFirstDetail: string;
  keyFindings: { label: string; detail: string }[];
  recommendations: StoryRecommendation[];
}

export function buildExecutiveNarrative(
  metrics: CompanyOverviewMetrics,
  depts: DepartmentSummary[],
  drivers: ExitDriverPoint[],
  associations: AttritionAssociations,
  benchmarkRate: number,
  filters: StoryFilters,
  currencyUnit: CurrencyUnit
): ExecutiveStory {
  const scopeParts = [
    filters.department === 'All' ? 'All Departments' : filters.department,
    filters.level === 'All' ? 'All Job Levels' : filters.level,
    filters.location === 'All' ? 'All Locations' : filters.location,
  ];
  const scopeLabel = scopeParts.join(' · ');

  if (metrics.totalRecords === 0) {
    return {
      scopeLabel,
      headline: 'No employee records match the selected Department, Job Level, and Location filters.',
      contextSummary:
        'Your current filter combination returned zero matching records. Reset one or more filters above to inspect headcount, exits, and retention signals.',
      focusFirstTitle: 'Broaden filter scope',
      focusFirstDetail:
        'Clear at least one filter (Department, Job Level, or Location) so HR can evaluate a populated workforce segment.',
      keyFindings: [],
      recommendations: [],
    };
  }

  const topDept = depts[0];
  const secondDept = depts[1];
  const topDriver = drivers[0];
  const deltaVsBenchmark = Number((metrics.attritionRate - benchmarkRate).toFixed(1));
  const deltaStr = `${deltaVsBenchmark >= 0 ? '+' : ''}${deltaVsBenchmark} pts vs. ${benchmarkRate}% reference`;

  // Extract strongest actual association signals from filtered data
  const otYes = associations.overtime.find((b) => b.label.includes('Yes'));
  const otNo = associations.overtime.find((b) => b.label.includes('No'));
  const otGap =
    otYes && otNo && otYes.total > 0 && otNo.total > 0
      ? Number((otYes.attritionRate - otNo.attritionRate).toFixed(1))
      : 0;

  const lowSatPool = associations.jobSatisfaction.filter(
    (b) => b.label.startsWith('1') || b.label.startsWith('2')
  );
  const highSatPool = associations.jobSatisfaction.filter(
    (b) => b.label.startsWith('3') || b.label.startsWith('4') || b.label.startsWith('5')
  );
  const lowSatTotal = lowSatPool.reduce((s, b) => s + b.total, 0);
  const lowSatExits = lowSatPool.reduce((s, b) => s + b.exits, 0);
  const highSatTotal = highSatPool.reduce((s, b) => s + b.total, 0);
  const highSatExits = highSatPool.reduce((s, b) => s + b.exits, 0);
  const lowSatRate = lowSatTotal > 0 ? Number(((lowSatExits / lowSatTotal) * 100).toFixed(1)) : 0;
  const highSatRate =
    highSatTotal > 0 ? Number(((highSatExits / highSatTotal) * 100).toFixed(1)) : 0;
  const satGap = lowSatTotal > 0 && highSatTotal > 0 ? Number((lowSatRate - highSatRate).toFixed(1)) : 0;

  const lowMgrPool = associations.managerRating.filter(
    (b) => b.label.startsWith('1') || b.label.startsWith('2')
  );
  const highMgrPool = associations.managerRating.filter(
    (b) => b.label.startsWith('4') || b.label.startsWith('5')
  );
  const lowMgrTotal = lowMgrPool.reduce((s, b) => s + b.total, 0);
  const lowMgrExits = lowMgrPool.reduce((s, b) => s + b.exits, 0);
  const highMgrTotal = highMgrPool.reduce((s, b) => s + b.total, 0);
  const highMgrExits = highMgrPool.reduce((s, b) => s + b.exits, 0);
  const lowMgrRate = lowMgrTotal > 0 ? Number(((lowMgrExits / lowMgrTotal) * 100).toFixed(1)) : 0;
  const highMgrRate =
    highMgrTotal > 0 ? Number(((highMgrExits / highMgrTotal) * 100).toFixed(1)) : 0;
  const mgrGap = lowMgrTotal > 0 && highMgrTotal > 0 ? Number((lowMgrRate - highMgrRate).toFixed(1)) : 0;

  const q1Salary = associations.annualSalary[0];
  const q4Salary =
    associations.annualSalary.length >= 2
      ? associations.annualSalary[associations.annualSalary.length - 1]
      : undefined;
  const salaryGap =
    q1Salary && q4Salary ? Number((q1Salary.attritionRate - q4Salary.attritionRate).toFixed(1)) : 0;

  const peakTenure = [...associations.tenure]
    .filter((b) => b.total >= 3 || associations.tenure.length === 1)
    .sort((a, b) => b.attritionRate - a.attritionRate)[0] ?? associations.tenure[0];

  const peakPromo = [...associations.yearsSincePromotion]
    .filter((b) => b.total >= 3 || associations.yearsSincePromotion.length === 1)
    .sort((a, b) => b.attritionRate - a.attritionRate)[0] ?? associations.yearsSincePromotion[0];

  // 1. CONTEXT
  let headline = '';
  if (filters.department === 'All' && topDept && secondDept && metrics.totalExits > 0) {
    const combinedExits = topDept.exitsTotal + secondDept.exitsTotal;
    const combinedShare = Math.round((combinedExits / metrics.totalExits) * 100);
    headline = `${topDept.department} (${topDept.attritionRate}%) and ${secondDept.department} (${secondDept.attritionRate}%) account for ${combinedShare}% of exits in this selection.`;
  } else if (metrics.totalExits === 0) {
    headline = `Zero exits observed across ${metrics.totalRecords.toLocaleString()} employees in ${scopeLabel}.`;
  } else {
    headline = `Observed attrition is ${metrics.attritionRate}% (${deltaStr}) across ${metrics.totalRecords.toLocaleString()} employees in scope.`;
  }

  const leaverTenureClause =
    metrics.avgLeaverTenureYears !== null
      ? ` Leavers exited after an average tenure of ${metrics.avgLeaverTenureYears} years (${metrics.avgLeaverTenureMonths} months), representing ${formatCurrency(
          metrics.replacementCostTotal,
          currencyUnit,
          true
        )} in estimated replacement cost.`
      : ' No employee departures are recorded in this slice, keeping estimated replacement loss at zero.';

  const contextSummary = `This selection covers ${metrics.totalRecords.toLocaleString()} employees (${metrics.activeHeadcount.toLocaleString()} active, ${metrics.totalExits.toLocaleString()} exited — ${metrics.voluntaryExits.toLocaleString()} voluntary and ${metrics.involuntaryExits.toLocaleString()} involuntary) at an overall attrition rate of ${metrics.attritionRate}% (${deltaStr}).${leaverTenureClause}`;

  // 2. INSIGHT & FOCUS FIRST
  const keyFindings: { label: string; detail: string }[] = [];

  if (topDept) {
    if (depts.length > 1) {
      keyFindings.push({
        label: 'Department Concentration',
        detail: `${topDept.department} leads attrition at ${topDept.attritionRate}% (${topDept.exitsTotal} exits of ${topDept.totalHeadcount} staff), with ${topDept.highRiskActiveCount} current employees flagged high risk.`,
      });
    } else {
      keyFindings.push({
        label: 'Segment Exposure',
        detail: `${topDept.department} shows ${topDept.attritionRate}% attrition (${topDept.exitsTotal} exits of ${topDept.totalHeadcount} staff) and ${topDept.highRiskActiveCount} high-risk active employees.`,
      });
    }
  }

  if (otYes && otNo && Math.abs(otGap) >= 1) {
    keyFindings.push({
      label: 'Overtime Association',
      detail: `Employees working overtime show a ${otYes.attritionRate}% attrition rate (${otYes.exits}/${otYes.total}) compared with ${otNo.attritionRate}% (${otNo.exits}/${otNo.total}) for non-overtime staff (${otGap > 0 ? `+${otGap}` : otGap} pts difference).`,
    });
  } else if (peakTenure) {
    keyFindings.push({
      label: 'Tenure Pattern',
      detail: `Turnover peaks in the ${peakTenure.label} tenure cohort at ${peakTenure.attritionRate}% (${peakTenure.exits} of ${peakTenure.total} employees).`,
    });
  }

  if (satGap > 0 && mgrGap > 0) {
    keyFindings.push({
      label: 'Satisfaction & Manager Ratings',
      detail: `Low job satisfaction (1–2/5) corresponds to ${lowSatRate}% attrition vs. ${highSatRate}% for 3–5/5; low manager ratings (1–2/5) align with ${lowMgrRate}% attrition vs. ${highMgrRate}% for 4–5/5.`,
    });
  } else if (satGap !== 0 && lowSatTotal > 0) {
    keyFindings.push({
      label: 'Job Satisfaction Association',
      detail: `Employees reporting 1–2/5 job satisfaction show ${lowSatRate}% attrition (${lowSatExits}/${lowSatTotal}) vs. ${highSatRate}% (${highSatExits}/${highSatTotal}) among 3–5/5 ratings.`,
    });
  } else if (mgrGap !== 0 && lowMgrTotal > 0) {
    keyFindings.push({
      label: 'Manager Rating Association',
      detail: `Employees with 1–2/5 manager ratings show ${lowMgrRate}% attrition (${lowMgrExits}/${lowMgrTotal}) vs. ${highMgrRate}% (${highMgrExits}/${highMgrTotal}) for 4–5/5 ratings.`,
    });
  }

  if (q1Salary && q4Salary && salaryGap !== 0) {
    keyFindings.push({
      label: 'Compensation & Promotion Lag',
      detail: `Lower-quartile pay (${q1Salary.label}) sees ${q1Salary.attritionRate}% attrition vs. ${q4Salary.attritionRate}% in the upper quartile (${q4Salary.label})${
        peakPromo ? `; promotion spacing peaks at ${peakPromo.attritionRate}% in the ${peakPromo.label} window` : ''
      }.`,
    });
  } else if (topDriver) {
    keyFindings.push({
      label: 'Primary Cited Exit Reason',
      detail: `${topDriver.reason} is the most frequently recorded departure reason (${topDriver.count} exits, ${topDriver.sharePct}% of departures).`,
    });
  }

  // Determine what HR managers should focus on first
  let focusFirstTitle = '';
  let focusFirstDetail = '';

  const candidates = [
    topDept && topDept.attritionRate >= benchmarkRate
      ? {
          score: topDept.attritionRate + topDept.highRiskActiveCount * 0.4,
          title: `Focus first on ${topDept.department} (${topDept.attritionRate}% attrition)`,
          detail: `${topDept.department} combines the highest exit rate (${topDept.exitsTotal} departures) with ${topDept.highRiskActiveCount} active employees currently showing elevated turnover risk signals${
            topDriver ? `, led overall by ${topDriver.reason}` : ''
          }. Stabilizing this group prevents immediate replacement losses.`,
        }
      : null,
    otYes && otGap >= 6
      ? {
          score: otYes.attritionRate + otGap * 0.6,
          title: `Focus first on overtime-heavy staff (${otYes.attritionRate}% attrition)`,
          detail: `Overtime employees leave at ${otYes.attritionRate}% vs. ${otNo?.attritionRate ?? 0}% without overtime (+${otGap} pts). Auditing shift schedules and capacity in overtime-heavy teams addresses the sharpest observable gap in this slice.`,
        }
      : null,
    lowSatTotal > 0 && satGap >= 6
      ? {
          score: lowSatRate + satGap * 0.5,
          title: `Focus first on low-satisfaction cohorts (${lowSatRate}% attrition)`,
          detail: `Staff rating job satisfaction 1–2/5 exited at ${lowSatRate}% (${lowSatExits}/${lowSatTotal}) compared with ${highSatRate}% for higher ratings. Immediate stay interviews with active low-engagement staff can uncover fixable friction early.`,
        }
      : null,
    lowMgrTotal > 0 && mgrGap >= 5
      ? {
          score: lowMgrRate + mgrGap * 0.5,
          title: `Focus first on teams with 1–2/5 manager ratings (${lowMgrRate}% attrition)`,
          detail: `Employees under lower-rated managers leave at ${lowMgrRate}% vs. ${highMgrRate}% for 4–5/5 managers. Manager coaching and skip-level reviews offer direct near-term leverage.`,
        }
      : null,
  ].filter((c): c is NonNullable<typeof c> => Boolean(c));

  candidates.sort((a, b) => b.score - a.score);

  if (candidates[0]) {
    focusFirstTitle = candidates[0].title;
    focusFirstDetail = candidates[0].detail;
  } else if (metrics.totalExits === 0) {
    focusFirstTitle = `Maintain proactive watch on ${metrics.highRiskActiveCount} active risk-flagged staff`;
    focusFirstDetail = `Attrition is 0% in this slice, so HR should prioritize preventive quarterly check-ins with any active employees logging overtime or waiting over 24 months for progression.`;
  } else {
    focusFirstTitle = `Focus first on ${peakTenure ? `${peakTenure.label} tenure` : 'active high-risk'} retention`;
    focusFirstDetail = `With overall attrition at ${metrics.attritionRate}%, concentrating HRBP check-ins on the ${metrics.highRiskActiveCount} active risk-flagged employees and the ${peakTenure?.label ?? 'early-tenure'} window provides the clearest stabilization path.`;
  }

  // 3. THREE PRACTICAL RECOMMENDATIONS WITH SUCCESS MEASUREMENT
  const recommendations: StoryRecommendation[] = [];
  const usedKeys = new Set<string>();

  const targetDeptName = topDept ? topDept.department : 'priority teams';
  const targetDeptRate = topDept ? topDept.attritionRate : metrics.attritionRate;
  const targetGoalRate = Number(Math.max(5, targetDeptRate * 0.75).toFixed(1));

  // Rec 1: Targeted retention & overtime / workload relief (or department sprint)
  if (otYes && otGap >= 4) {
    usedKeys.add('overtime');
    const otCountActive = Math.max(0, otYes.total - otYes.exits);
    const targetOtRate = Number(Math.max(8, otYes.attritionRate * 0.7).toFixed(1));
    recommendations.push({
      priority: 'First Focus',
      title: `Rebalance workload and cap overtime in ${targetDeptName}`,
      action: `Review staffing ratios, on-call rotations, and recurring overtime triggers for the ${otCountActive} active employees logging overtime in ${targetDeptName} and peer groups, introducing comp-time recovery or redistributed sprint capacity.`,
      successMetric: `Reduce overtime-cohort attrition from ${otYes.attritionRate}% toward ≤ ${targetOtRate}% over 2 quarters, while cutting monthly overtime headcount share below ${Math.max(10, Math.round((otYes.total / metrics.totalRecords) * 65))}% and tracking work-life balance score lift.`,
    });
  } else if (topDept) {
    usedKeys.add('dept');
    recommendations.push({
      priority: 'First Focus',
      title: `Run targeted stay interviews in ${topDept.department}`,
      action: `Schedule structured 30-minute HRBP stay interviews within 30 days for the ${topDept.highRiskActiveCount} high-risk active staff in ${topDept.department}, documenting role friction, manager support, and workload concerns into 60-day action plans.`,
      successMetric: `Complete stay interviews for ≥ 90% of high-risk staff within 30 days and lower ${topDept.department} annualized attrition from ${topDept.attritionRate}% to ≤ ${targetGoalRate}% within two quarters.`,
    });
  }

  // Rec 2: Compensation equity OR Manager enablement
  if (
    !usedKeys.has('pay') &&
    ((q1Salary && q4Salary && salaryGap >= 4) ||
      (topDriver && topDriver.reason.toLowerCase().includes('pay')))
  ) {
    usedKeys.add('pay');
    const q1Label = q1Salary ? q1Salary.label : 'lower pay quartile';
    const q1Rate = q1Salary ? q1Salary.attritionRate : metrics.attritionRate;
    const payTarget = Number(Math.max(8, q1Rate * 0.75).toFixed(1));
    recommendations.push({
      priority: recommendations.length === 0 ? 'First Focus' : 'High Impact',
      title: 'Conduct targeted pay-band calibration for lower-quartile performers',
      action: `Audit compensation positioning inside the ${q1Label} band—prioritizing Meets and Exceeds performers below level median—and allocate targeted off-cycle equity adjustments rather than across-the-board increases.`,
      successMetric: `Narrow the ${q1Label} attrition rate from ${q1Rate}% to ≤ ${payTarget}% over 2 quarters and track offer-acceptance / pay-related exit citations declining from ${topDriver?.sharePct ?? 20}% of exits.`,
    });
  } else if (lowMgrTotal > 0 && mgrGap >= 3) {
    usedKeys.add('manager');
    const mgrTarget = Number(Math.max(8, lowMgrRate * 0.72).toFixed(1));
    recommendations.push({
      priority: recommendations.length === 0 ? 'First Focus' : 'High Impact',
      title: 'Deploy manager coaching and skip-level check-ins',
      action: `Pair managers scoring 1–2/5 on feedback surveys with practical 1:1 coaching on weekly goal clarity, recognition, and workload check-ins, backed by bi-monthly skip-level pulse conversations.`,
      successMetric: `Improve 1–2/5 manager-rated team retention (lowering attrition from ${lowMgrRate}% toward ≤ ${mgrTarget}%) and raise average manager rating scores by +0.5 pts on the next semi-annual pulse survey.`,
    });
  }

  // Rec 3: Manager coaching (if unused), Career mobility / promotion velocity, or early-tenure milestone check-ins
  if (recommendations.length < 3 && !usedKeys.has('manager') && lowMgrTotal > 0) {
    usedKeys.add('manager');
    const mgrTarget = Number(Math.max(8, lowMgrRate * 0.75).toFixed(1));
    recommendations.push({
      priority: 'High Impact',
      title: 'Strengthen frontline manager capability and feedback cadence',
      action: `Introduce structured 1:1 check-in templates and coaching cohorts for managers with 1–2/5 ratings (${lowMgrTotal} employees in scope) to catch disengagement before resignation notices occur.`,
      successMetric: `Lower attrition in 1–2/5 manager-rated teams from ${lowMgrRate}% to ≤ ${mgrTarget}% over 2 quarters and track ≥ 85% monthly 1:1 completion rates.`,
    });
  }

  if (recommendations.length < 3) {
    const promoWindow = peakPromo ? peakPromo.label : '2–4 yrs';
    const promoRate = peakPromo ? peakPromo.attritionRate : metrics.attritionRate;
    const promoTarget = Number(Math.max(8, promoRate * 0.75).toFixed(1));
    recommendations.push({
      priority: 'Sustained Retention',
      title: `Establish transparent promotion & internal mobility milestones`,
      action: `Require clear 6-month growth-path reviews and internal job-posting priority for employees reaching the ${promoWindow} promotion window or ${peakTenure?.label ?? '1–2 yrs'} tenure mark, paired with skills-bridging stipends.`,
      successMetric: `Track internal transfer/promotion rate (target ≥ 12% annually for stagnant-tenure staff) and bring ${promoWindow} cohort attrition down from ${promoRate}% toward ≤ ${promoTarget}% within 6 months.`,
    });
  }

  if (recommendations.length < 3) {
    const satTarget = Number(Math.max(8, (lowSatRate || metrics.attritionRate) * 0.75).toFixed(1));
    recommendations.push({
      priority: 'Sustained Retention',
      title: 'Institutionalize quarterly engagement pulses and 90-day onboarding check-ins',
      action: `Run short 3-question quarterly pulse checks across ${scopeLabel} to catch satisfaction dips early, alongside structured 30/60/90-day manager and HRBP onboarding milestones for newer hires.`,
      successMetric: `Maintain ≥ 80% pulse participation, lift 1–2/5 job satisfaction cohorts by +0.4 pts next cycle, and move cohort attrition from ${lowSatRate || metrics.attritionRate}% toward ≤ ${satTarget}%.`,
    });
  }

  return {
    scopeLabel,
    headline,
    contextSummary,
    focusFirstTitle,
    focusFirstDetail,
    keyFindings: keyFindings.slice(0, 4),
    recommendations: recommendations.slice(0, 3),
  };
}

export function runRetentionSimulation(
  records: EmployeeRecord[],
  config: RetentionSimulationConfig
): RetentionSimulationResult {
  const total = Math.max(1, records.length);
  const exited = records.filter((r) => r.status === 'Exited');
  const active = records.filter((r) => r.status === 'Active');
  const voluntaryExits = exited.filter((r) => r.exitType === 'Voluntary');

  const baselineAttritionRate = Number(((exited.length / total) * 100).toFixed(1));
  const avgReplacementCost = exited.length
    ? exited.reduce((s, r) => s + estimateReplacementCost(r), 0) / exited.length
    : 10;

  const underpaidShare = records.filter((r) => r.compaRatio < 0.94).length / total;
  const highOvertimeShare = records.filter((r) => r.overtimeFlag).length / total;
  const lowMgrShare =
    records.filter((r) =>
      r.managerRating !== undefined ? r.managerRating <= 2 : r.managerChangesLastYear >= 1
    ).length / total;
  const stagnantPromoShare = records.filter((r) => r.monthsSincePromotion >= 18).length / total;

  const payReductionPts = (config.payAdjustmentPct / 10) * 3.8 * (0.6 + underpaidShare);
  const managerReductionPts = config.managerCoachingEnabled ? 2.1 * (0.7 + lowMgrShare) : 0;
  const careerReductionPts = config.careerMobilityEnabled ? 2.2 * (0.6 + stagnantPromoShare) : 0;
  const workloadReductionPts =
    (config.workloadGuardrailPct / 100) * 2.8 * (0.65 + highOvertimeShare);

  const maxPreventablePts = (voluntaryExits.length / total) * 100 * 0.7;
  const totalReductionPts = Math.min(
    maxPreventablePts,
    payReductionPts + managerReductionPts + careerReductionPts + workloadReductionPts
  );

  const projectedAttritionRate = Number(
    Math.max(2.0, baselineAttritionRate - totalReductionPts).toFixed(1)
  );
  const projectedAnnualExits = Math.max(1, Math.round((projectedAttritionRate / 100) * total));
  const employeesRetained = Math.max(0, exited.length - projectedAnnualExits);

  const eligibleForPayBoost = active.filter(
    (r) => r.compaRatio < 0.94 && r.performanceRating !== 'Developing'
  );
  const payCost = eligibleForPayBoost.reduce(
    (sum, r) => sum + r.annualSalary * (config.payAdjustmentPct / 100),
    0
  );

  const avgComp = records.reduce((s, r) => s + r.annualSalary, 0) / total;
  const unitFactor = avgComp < 1000 ? 0.08 : 1;

  const managerCost = config.managerCoachingEnabled
    ? Math.max(
        24000 * unitFactor,
        active.filter((r) => r.levelTier === 'Manager').length * 2200 * unitFactor
      )
    : 0;
  const careerCost = config.careerMobilityEnabled
    ? Math.max(20000 * unitFactor, active.length * 250 * unitFactor)
    : 0;
  const workloadCost =
    (config.workloadGuardrailPct / 100) *
    Math.max(1, active.filter((r) => r.overtimeFlag).length) *
    3500 *
    unitFactor;

  const grossInvestment = Number((payCost + managerCost + careerCost + workloadCost).toFixed(2));
  const avoidedReplacementCost = Number((employeesRetained * avgReplacementCost).toFixed(2));
  const netSavings = Number((avoidedReplacementCost - grossInvestment).toFixed(2));
  const roiMultiple =
    grossInvestment > 0 ? Number((avoidedReplacementCost / grossInvestment).toFixed(1)) : 0;

  return {
    baselineAttritionRate,
    projectedAttritionRate,
    baselineAnnualExits: exited.length,
    projectedAnnualExits,
    employeesRetained,
    grossInvestment,
    avoidedReplacementCost,
    netSavings,
    roiMultiple,
  };
}

function classifyLevelTier(rawLevel: string): LevelTier {
  const low = rawLevel.toLowerCase();
  if (
    low.includes('l4') ||
    low.includes('senior manager') ||
    low.includes('director') ||
    low.includes('vp')
  ) {
    return 'Senior Manager';
  }
  if (low.includes('l3') || low.includes('manager')) {
    return 'Manager';
  }
  if (low.includes('l1') || low.includes('entry') || low.includes('ic1') || low.includes('ic2')) {
    return 'Entry';
  }
  return 'Mid';
}

function median(values: number[]): number {
  if (values.length === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface ParsedCsvResult {
  records: EmployeeRecord[];
  currencyUnit: CurrencyUnit;
  period: string;
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedCsvResult> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The uploaded Excel workbook contains no sheets.');
    }
    const worksheet = workbook.Sheets[firstSheetName];
    const csvText = XLSX.utils.sheet_to_csv(worksheet, { dateNF: 'yyyy-mm-dd' });
    return parseCsvToEmployees(csvText);
  }
  const text = await file.text();
  return parseCsvToEmployees(text);
}

export function parseCsvToEmployees(csvText: string): ParsedCsvResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('File must include a header row and at least one employee row.');
  }

  const splitLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const rawHeaders = splitLine(lines[0]);
  const normHeaders = rawHeaders.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (exactNames: string[], partialNames: string[]): number => {
    const exactIdx = normHeaders.findIndex((h) => exactNames.includes(h));
    if (exactIdx !== -1) return exactIdx;
    return normHeaders.findIndex((h) => partialNames.some((p) => h.includes(p)));
  };

  const idxId = findCol(['employeeid', 'empid', 'id'], ['employeeid', 'empid']);
  const idxName = findCol(['name', 'fullname', 'employeename'], ['fullname', 'employeename']);
  const idxRole = findCol(['role', 'jobtitle', 'title', 'designation'], ['jobtitle', 'designation']);
  const idxLevel = findCol(['joblevel', 'level', 'band', 'grade'], ['joblevel', 'level']);
  const idxDept = findCol(['department', 'dept', 'team'], ['department', 'dept']);
  const idxLoc = findCol(['location', 'city', 'office'], ['location', 'city']);
  const idxGender = findCol(['gender', 'sex'], ['gender']);
  const idxAge = findCol(['age'], ['age']);
  const idxWorkMode = findCol(['workmode', 'remotestatus'], ['workmode']);
  const idxCommute = findCol(['commuteminutes', 'commute'], ['commute']);
  const idxStatus = findCol(['attrition', 'status', 'exited'], ['attrition', 'status']);
  const idxExitType = findCol(['exittype', 'voluntary'], ['exittype']);
  const idxExitDate = findCol(['exitdate', 'terminationdate', 'leavingdate'], ['exitdate']);
  const idxExitMonth = findCol(['exitmonth', 'month'], ['exitmonth']);
  const idxExitReason = findCol(['exitreason', 'reason'], ['exitreason', 'reason']);
  const idxTenureYears = findCol(['tenureyears', 'yearsatcompany'], ['tenureyear']);
  const idxTenureMonths = findCol(['tenuremonths', 'tenure'], ['tenuremonth', 'tenure']);
  const idxCtcLakh = findCol(['annualctclakh', 'ctclakh', 'salarylakh'], ['lakh']);
  const idxSalary = findCol(['annualsalary', 'salary', 'ctc', 'compensation'], ['salary', 'ctc']);
  const idxCompa = findCol(['comparatio'], ['compa']);
  const idxSatisfaction = findCol(
    ['jobsatisfaction', 'engagementscore', 'satisfaction'],
    ['satisfaction', 'engagement']
  );
  const idxWlb = findCol(['worklifebalance'], ['worklife']);
  const idxMgrRating = findCol(['managerrating'], ['managerrating']);
  const idxOvertime = findCol(['overtime', 'overtimehoursmonthly'], ['overtime']);
  const idxPromoYears = findCol(['yearssincepromotion'], ['yearssincepromotion', 'yearssincelast']);
  const idxPromoMonths = findCol(['monthssincepromotion'], ['monthssincepromotion']);
  const idxMgrChanges = findCol(['managerchangeslastyear'], ['managerchange']);
  const idxPerf = findCol(['performancerating', 'performance'], ['performance']);
  const idxTraining = findCol(['traininghours'], ['training']);

  if (idxDept === -1 && idxId === -1 && idxName === -1) {
    throw new Error('Could not recognize employee columns in this file.');
  }

  const currencyUnit: CurrencyUnit = idxCtcLakh !== -1 ? 'INR_LAKH' : 'USD';
  const salaryCol = idxCtcLakh !== -1 ? idxCtcLakh : idxSalary;

  interface TempRow {
    id: string;
    name: string;
    hasRealName: boolean;
    role: string;
    level: string;
    levelTier: LevelTier;
    department: string;
    location: string;
    gender?: string;
    age?: number;
    workMode?: string;
    commuteMinutes?: number;
    isExited: boolean;
    exitType: ExitType | null;
    exitDate: string | null;
    exitYearMonth: string | null;
    exitMonthIndex: number | null;
    exitMonthLabel: string | null;
    exitReason: string | null;
    tenureYears: number;
    tenureMonths: number;
    annualSalary: number;
    explicitCompa: number | null;
    engagementScore: number;
    workLifeBalance?: number;
    managerRating?: number;
    trainingHours?: number;
    overtimeFlag: boolean;
    overtimeHoursMonthly: number;
    monthsSincePromotion: number;
    managerChangesLastYear: number;
    performanceScore?: number;
    performanceRating: PerformanceRating;
  }

  const tempRows: TempRow[] = [];
  const salariesByLevel = new Map<string, number[]>();

  for (let i = 1; i < lines.length; i++) {
    const cells = splitLine(lines[i]);
    if (cells.length < 2) continue;

    const id = idxId !== -1 && cells[idxId] ? cells[idxId] : `EMP-${1000 + i}`;
    const rawName = idxName !== -1 ? cells[idxName] : '';
    const hasRealName = Boolean(rawName);

    const level = idxLevel !== -1 && cells[idxLevel] ? cells[idxLevel] : 'Standard';
    const levelTier = classifyLevelTier(level);
    const department = idxDept !== -1 && cells[idxDept] ? cells[idxDept] : 'General';
    const role = idxRole !== -1 && cells[idxRole] ? cells[idxRole] : level;
    const name = hasRealName ? rawName : id;

    const rawStatus = (idxStatus !== -1 ? cells[idxStatus] : 'No').toLowerCase();
    const isExited =
      rawStatus === 'yes' ||
      rawStatus === 'exited' ||
      rawStatus === 'left' ||
      rawStatus === 'terminated' ||
      rawStatus === '1' ||
      rawStatus === 'true';

    let exitType: ExitType | null = null;
    if (isExited) {
      const rawType = (idxExitType !== -1 ? cells[idxExitType] : '').toLowerCase();
      exitType = rawType.includes('invol') ? 'Involuntary' : 'Voluntary';
    }

    let exitDate: string | null = null;
    let exitYearMonth: string | null = null;
    let exitMonthIndex: number | null = null;
    let exitMonthLabel: string | null = null;

    if (isExited) {
      const rawDate = idxExitDate !== -1 ? cells[idxExitDate] : '';
      if (rawDate && /^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
        exitDate = rawDate.slice(0, 10);
        exitYearMonth = rawDate.slice(0, 7);
        const mo = Number(rawDate.slice(5, 7)) - 1;
        if (mo >= 0 && mo < 12) {
          exitMonthIndex = mo;
          exitMonthLabel = formatYearMonthShort(exitYearMonth);
        }
      } else if (idxExitMonth !== -1 && cells[idxExitMonth]) {
        const rawMonth = cells[idxExitMonth].slice(0, 3).toLowerCase();
        const found = MONTHS.findIndex((m) => m.toLowerCase() === rawMonth);
        if (found >= 0) {
          exitMonthIndex = found;
          exitMonthLabel = MONTHS[found];
        }
      }
    }

    const rawReason = idxExitReason !== -1 ? cells[idxExitReason] : '';
    const exitReason = isExited ? rawReason || 'Unspecified' : null;

    let tenureYears = 1.5;
    let tenureMonths = 18;
    if (idxTenureYears !== -1 && cells[idxTenureYears] !== undefined && cells[idxTenureYears] !== '') {
      tenureYears = Math.max(0, Number(cells[idxTenureYears]) || 0);
      tenureMonths = Math.round(tenureYears * 12);
    } else if (idxTenureMonths !== -1 && cells[idxTenureMonths] !== undefined && cells[idxTenureMonths] !== '') {
      tenureMonths = Math.max(0, Number(cells[idxTenureMonths]) || 0);
      tenureYears = Number((tenureMonths / 12).toFixed(2));
    }

    const rawSalary =
      salaryCol !== -1 && cells[salaryCol]
        ? Number(cells[salaryCol])
        : currencyUnit === 'INR_LAKH'
        ? 7.5
        : 100000;
    const annualSalary = Number.isFinite(rawSalary) && rawSalary > 0 ? rawSalary : 0;

    const arr = salariesByLevel.get(level) ?? [];
    arr.push(annualSalary);
    salariesByLevel.set(level, arr);

    const explicitCompa =
      idxCompa !== -1 && cells[idxCompa] && Number.isFinite(Number(cells[idxCompa]))
        ? Number(cells[idxCompa])
        : null;

    const engagementScore =
      idxSatisfaction !== -1 && cells[idxSatisfaction]
        ? Math.min(5, Math.max(1, Number(cells[idxSatisfaction]) || 3))
        : 3;

    const workLifeBalance =
      idxWlb !== -1 && cells[idxWlb] ? Number(cells[idxWlb]) : undefined;
    const managerRating =
      idxMgrRating !== -1 && cells[idxMgrRating] ? Number(cells[idxMgrRating]) : undefined;
    const trainingHours =
      idxTraining !== -1 && cells[idxTraining] !== '' ? Number(cells[idxTraining]) : undefined;

    const rawOt = idxOvertime !== -1 ? cells[idxOvertime] : 'No';
    const otNumeric = Number(rawOt);
    const overtimeFlag = Number.isFinite(otNumeric)
      ? otNumeric >= 12
      : rawOt.toLowerCase() === 'yes' || rawOt.toLowerCase() === 'true';
    const overtimeHoursMonthly = Number.isFinite(otNumeric)
      ? otNumeric
      : overtimeFlag
      ? 16
      : 0;

    let monthsSincePromotion = 12;
    if (idxPromoYears !== -1 && cells[idxPromoYears] !== '') {
      monthsSincePromotion = Math.round((Number(cells[idxPromoYears]) || 0) * 12);
    } else if (idxPromoMonths !== -1 && cells[idxPromoMonths] !== '') {
      monthsSincePromotion = Math.round(Number(cells[idxPromoMonths]) || 0);
    }

    const managerChangesLastYear =
      idxMgrChanges !== -1 && cells[idxMgrChanges] ? Number(cells[idxMgrChanges]) || 0 : 0;

    const rawPerf = idxPerf !== -1 ? cells[idxPerf] : '3';
    const perfNum = Number(rawPerf);
    let performanceRating: PerformanceRating = 'Meets';
    let performanceScore: number | undefined = undefined;
    if (Number.isFinite(perfNum) && perfNum > 0) {
      performanceScore = perfNum;
      performanceRating = perfNum >= 4 ? 'Exceeds' : perfNum <= 2 ? 'Developing' : 'Meets';
    } else {
      const lowP = rawPerf.toLowerCase();
      performanceRating = lowP.includes('exc')
        ? 'Exceeds'
        : lowP.includes('dev')
        ? 'Developing'
        : 'Meets';
    }

    tempRows.push({
      id,
      name,
      hasRealName,
      role,
      level,
      levelTier,
      department,
      location: idxLoc !== -1 && cells[idxLoc] ? cells[idxLoc] : 'Remote',
      gender: idxGender !== -1 ? cells[idxGender] : undefined,
      age: idxAge !== -1 && cells[idxAge] ? Number(cells[idxAge]) : undefined,
      workMode: idxWorkMode !== -1 ? cells[idxWorkMode] : undefined,
      commuteMinutes:
        idxCommute !== -1 && cells[idxCommute] !== '' ? Number(cells[idxCommute]) : undefined,
      isExited,
      exitType,
      exitDate,
      exitYearMonth,
      exitMonthIndex,
      exitMonthLabel,
      exitReason,
      tenureYears,
      tenureMonths,
      annualSalary,
      explicitCompa,
      engagementScore,
      workLifeBalance,
      managerRating,
      trainingHours,
      overtimeFlag,
      overtimeHoursMonthly,
      monthsSincePromotion,
      managerChangesLastYear,
      performanceScore,
      performanceRating,
    });
  }

  if (tempRows.length === 0) {
    throw new Error('No valid employee rows found in the uploaded file.');
  }

  const levelMedians = new Map<string, number>();
  for (const [lvl, vals] of salariesByLevel.entries()) {
    levelMedians.set(lvl, Math.max(0.01, median(vals)));
  }

  const records: EmployeeRecord[] = tempRows.map((row) => {
    const levelMed = levelMedians.get(row.level) ?? 1;
    const compaRatio =
      row.explicitCompa !== null
        ? row.explicitCompa
        : Number((row.annualSalary / levelMed).toFixed(2));

    const risk = computeEmployeeRisk({
      compaRatio,
      engagementScore: row.engagementScore,
      overtimeFlag: row.overtimeFlag,
      overtimeHoursMonthly: row.overtimeHoursMonthly,
      monthsSincePromotion: row.monthsSincePromotion,
      managerRating: row.managerRating,
      workLifeBalance: row.workLifeBalance,
      managerChangesLastYear: row.managerChangesLastYear,
      tenureMonths: row.tenureMonths,
    });

    return {
      id: row.id,
      name: row.name,
      hasRealName: row.hasRealName,
      role: row.role,
      level: row.level,
      levelTier: row.levelTier,
      department: row.department,
      location: row.location,
      gender: row.gender,
      age: row.age,
      workMode: row.workMode,
      commuteMinutes: row.commuteMinutes,
      status: row.isExited ? 'Exited' : 'Active',
      exitType: row.exitType,
      exitDate: row.exitDate,
      exitYearMonth: row.exitYearMonth,
      exitMonthIndex: row.exitMonthIndex,
      exitMonthLabel: row.exitMonthLabel,
      exitReason: row.exitReason,
      regrettable:
        row.isExited && row.exitType === 'Voluntary' && row.performanceRating !== 'Developing',
      tenureYears: row.tenureYears,
      tenureMonths: row.tenureMonths,
      annualSalary: row.annualSalary,
      compaRatio,
      engagementScore: row.engagementScore,
      workLifeBalance: row.workLifeBalance,
      managerRating: row.managerRating,
      trainingHours: row.trainingHours,
      overtimeFlag: row.overtimeFlag,
      overtimeHoursMonthly: row.overtimeHoursMonthly,
      monthsSincePromotion: row.monthsSincePromotion,
      managerChangesLastYear: row.managerChangesLastYear,
      performanceScore: row.performanceScore,
      performanceRating: row.performanceRating,
      riskScore: risk.riskScore,
      riskTier: risk.riskTier,
      riskDrivers: risk.riskDrivers,
    };
  });

  const yms = records
    .map((r) => r.exitYearMonth)
    .filter((d): d is string => Boolean(d))
    .sort();
  const period =
    yms.length >= 2
      ? `${formatYearMonthShort(yms[0])} – ${formatYearMonthShort(yms[yms.length - 1])}`
      : 'Uploaded Dataset';

  return { records, currencyUnit, period };
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/csv;charset=utf-8;'
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
