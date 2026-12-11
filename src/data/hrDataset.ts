import {
  DatasetOption,
  EmployeeRecord,
  ExitType,
  LevelTier,
  PerformanceRating,
  RetentionInitiative,
  RiskTier,
} from '../types/hr';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const FIRST_NAMES = [
  'Maya', 'Daniel', 'Priya', 'Lucas', 'Hannah', 'Marcus', 'Sofia', 'Ethan',
  'Nadia', 'Liam', 'Chloe', 'Arjun', 'Elena', 'Noah', 'Zara', 'Caleb',
  'Amara', 'Owen', 'Tessa', 'Victor', 'Keiko', 'Jordan', 'Claire', 'Samir',
  'Rachel', 'Darius', 'Linnea', 'Mateo', 'Olivia', 'Gabriel', 'Sana', 'Nathan',
  'Iris', 'Julian', 'Leila', 'Trevor', 'Anya', 'Miles', 'Farah', 'Devon',
];

const LAST_NAMES = [
  'Patel', 'Chen', 'Rodriguez', 'Bennett', 'Okafor', 'Kowalski', 'Kim', 'Nguyen',
  'Brooks', 'Alvarez', 'Sato', 'Morrison', 'Ibrahim', 'Foster', 'Lindqvist', 'Rao',
  'Gallagher', 'Mehta', 'Hayes', 'Vargas', 'Sullivan', 'Tanaka', 'Campbell', 'Malik',
  'Henderson', 'Silva', 'Park', 'Wallace', 'Cruz', 'Goldman', 'Bhatt', 'Keller',
];

const LOCATIONS = ['San Francisco', 'New York', 'Austin', 'London', 'Remote'];

interface DeptBlueprint {
  name: string;
  count: number;
  baseAttritionProb: number;
  involuntaryShare: number;
  roles: { title: string; level: string; levelTier: LevelTier; baseSalary: number }[];
  reasonWeights: [string, number][];
  baseOvertimeMean: number;
  baseCompaMean: number;
}

const ENTERPRISE_BLUEPRINTS: DeptBlueprint[] = [
  {
    name: 'Sales',
    count: 72,
    baseAttritionProb: 0.236,
    involuntaryShare: 0.2,
    roles: [
      { title: 'Account Executive', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 118000 },
      { title: 'Sales Development Rep', level: 'IC1–IC2', levelTier: 'Entry', baseSalary: 74000 },
      { title: 'Enterprise Account Exec', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 148000 },
      { title: 'Regional Sales Manager', level: 'Manager', levelTier: 'Manager', baseSalary: 165000 },
      { title: 'VP Commercial Sales', level: 'Director+', levelTier: 'Senior Manager', baseSalary: 215000 },
    ],
    reasonWeights: [
      ['Better pay', 0.36],
      ['Work-life balance', 0.27],
      ['Manager relationship', 0.16],
      ['Career growth', 0.12],
      ['Performance / restructuring', 0.09],
    ],
    baseOvertimeMean: 15,
    baseCompaMean: 0.92,
  },
  {
    name: 'Customer Support',
    count: 58,
    baseAttritionProb: 0.207,
    involuntaryShare: 0.12,
    roles: [
      { title: 'Customer Success Manager', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 98000 },
      { title: 'Onboarding Specialist', level: 'IC1–IC2', levelTier: 'Entry', baseSalary: 76000 },
      { title: 'Technical Support Lead', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 116000 },
      { title: 'Support Team Manager', level: 'Manager', levelTier: 'Manager', baseSalary: 132000 },
    ],
    reasonWeights: [
      ['Work-life balance', 0.34],
      ['Career growth', 0.26],
      ['Better pay', 0.2],
      ['Manager relationship', 0.12],
      ['Relocation', 0.08],
    ],
    baseOvertimeMean: 16,
    baseCompaMean: 0.93,
  },
  {
    name: 'Operations',
    count: 52,
    baseAttritionProb: 0.154,
    involuntaryShare: 0.22,
    roles: [
      { title: 'Operations Coordinator', level: 'IC1–IC2', levelTier: 'Entry', baseSalary: 68000 },
      { title: 'Logistics Analyst', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 92000 },
      { title: 'Workforce Ops Manager', level: 'Manager', levelTier: 'Manager', baseSalary: 124000 },
    ],
    reasonWeights: [
      ['Relocation', 0.22],
      ['Better pay', 0.28],
      ['Work-life balance', 0.28],
      ['Manager relationship', 0.22],
    ],
    baseOvertimeMean: 13,
    baseCompaMean: 0.95,
  },
  {
    name: 'Technology',
    count: 108,
    baseAttritionProb: 0.12,
    involuntaryShare: 0.14,
    roles: [
      { title: 'Software Engineer I', level: 'IC1–IC2', levelTier: 'Entry', baseSalary: 118000 },
      { title: 'Senior Software Engineer', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 164000 },
      { title: 'Staff Platform Engineer', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 192000 },
      { title: 'Engineering Manager', level: 'Manager', levelTier: 'Manager', baseSalary: 198000 },
      { title: 'Director of Engineering', level: 'Director+', levelTier: 'Senior Manager', baseSalary: 238000 },
    ],
    reasonWeights: [
      ['Better pay', 0.33],
      ['Career growth', 0.28],
      ['Manager relationship', 0.18],
      ['Higher studies', 0.12],
      ['Work-life balance', 0.09],
    ],
    baseOvertimeMean: 9,
    baseCompaMean: 0.96,
  },
  {
    name: 'Marketing',
    count: 34,
    baseAttritionProb: 0.088,
    involuntaryShare: 0.1,
    roles: [
      { title: 'Product Marketing Lead', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 136000 },
      { title: 'Growth Manager', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 152000 },
      { title: 'Content Strategist', level: 'IC1–IC2', levelTier: 'Entry', baseSalary: 108000 },
      { title: 'Head of Marketing', level: 'Director+', levelTier: 'Senior Manager', baseSalary: 212000 },
    ],
    reasonWeights: [
      ['Career growth', 0.35],
      ['Manager relationship', 0.25],
      ['Better pay', 0.22],
      ['Relocation', 0.18],
    ],
    baseOvertimeMean: 7,
    baseCompaMean: 0.99,
  },
  {
    name: 'Finance',
    count: 26,
    baseAttritionProb: 0.077,
    involuntaryShare: 0.15,
    roles: [
      { title: 'FP&A Analyst', level: 'IC1–IC2', levelTier: 'Entry', baseSalary: 94000 },
      { title: 'Senior Accountant', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 118000 },
      { title: 'Finance Manager', level: 'Manager', levelTier: 'Manager', baseSalary: 174000 },
    ],
    reasonWeights: [
      ['Better pay', 0.38],
      ['Work-life balance', 0.27],
      ['Relocation', 0.2],
      ['Career growth', 0.15],
    ],
    baseOvertimeMean: 8,
    baseCompaMean: 1.0,
  },
  {
    name: 'HR',
    count: 20,
    baseAttritionProb: 0.05,
    involuntaryShare: 0.0,
    roles: [
      { title: 'People Partner', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 108000 },
      { title: 'Talent Acquisition Lead', level: 'IC3–IC4', levelTier: 'Mid', baseSalary: 102000 },
      { title: 'Compensation Specialist', level: 'IC1–IC2', levelTier: 'Entry', baseSalary: 88000 },
    ],
    reasonWeights: [
      ['Career growth', 0.5],
      ['Work-life balance', 0.5],
    ],
    baseOvertimeMean: 6,
    baseCompaMean: 1.01,
  },
];

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeightedReason(weights: [string, number][], r: number): string {
  let acc = 0;
  for (const [reason, weight] of weights) {
    acc += weight;
    if (r <= acc) return reason;
  }
  return weights[0][0];
}

export function computeEmployeeRisk(params: {
  compaRatio: number;
  engagementScore: number;
  overtimeFlag: boolean;
  overtimeHoursMonthly: number;
  monthsSincePromotion: number;
  managerRating?: number;
  workLifeBalance?: number;
  managerChangesLastYear: number;
  tenureMonths: number;
}): { riskScore: number; riskTier: RiskTier; riskDrivers: string[] } {
  let score = 14;
  const drivers: string[] = [];

  if (params.compaRatio < 0.9) {
    score += 22;
    drivers.push(`Pay ${Math.round((1 - params.compaRatio) * 100)}% below level median`);
  } else if (params.compaRatio < 0.95) {
    score += 10;
    drivers.push('Below-median compensation');
  }

  if (params.overtimeFlag || params.overtimeHoursMonthly >= 14) {
    score += 18;
    drivers.push(
      params.overtimeHoursMonthly > 0
        ? `Frequent overtime (${params.overtimeHoursMonthly}h/mo)`
        : 'Frequent overtime logged'
    );
  }

  if (params.engagementScore <= 2.5) {
    score += 24;
    drivers.push(`Low job satisfaction (${params.engagementScore.toFixed(1)}/5)`);
  } else if (params.engagementScore <= 3.3) {
    score += 12;
    drivers.push(`Moderate satisfaction (${params.engagementScore.toFixed(1)}/5)`);
  }

  if (params.workLifeBalance !== undefined && params.workLifeBalance <= 2) {
    score += 14;
    drivers.push(`Low work-life balance (${params.workLifeBalance}/5)`);
  }

  if (params.managerRating !== undefined && params.managerRating <= 2) {
    score += 14;
    drivers.push(`Low manager rating (${params.managerRating}/5)`);
  }

  if (params.monthsSincePromotion >= 28) {
    score += 14;
    drivers.push(`${(params.monthsSincePromotion / 12).toFixed(1)} yrs since promotion`);
  } else if (params.monthsSincePromotion >= 18) {
    score += 7;
  }

  if (params.managerChangesLastYear >= 2) {
    score += 12;
    drivers.push(`${params.managerChangesLastYear} manager transitions in 12m`);
  }

  if (params.tenureMonths >= 6 && params.tenureMonths <= 20) {
    score += 8;
    drivers.push('Early-tenure retention window (6–20m)');
  }

  const clamped = Math.min(96, Math.max(8, Math.round(score)));
  const riskTier: RiskTier =
    clamped >= 60 ? 'High Risk' : clamped >= 38 ? 'Watch' : 'Nominal';

  if (drivers.length === 0) {
    drivers.push('Balanced workload & market-aligned pay');
  }

  return {
    riskScore: clamped,
    riskTier,
    riskDrivers: drivers.slice(0, 3),
  };
}

function generateSampleEmployees(
  seed: number,
  blueprints: DeptBlueprint[],
  attritionMultiplier = 1
): EmployeeRecord[] {
  const rand = mulberry32(seed);
  const records: EmployeeRecord[] = [];
  let seq = 1001;

  for (const dept of blueprints) {
    for (let i = 0; i < dept.count; i++) {
      const id = `EMP-${seq++}`;
      const first = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
      const last = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
      const name = `${first} ${last}`;

      const rolePick = dept.roles[Math.floor(rand() * dept.roles.length)];
      const location = LOCATIONS[Math.floor(rand() * LOCATIONS.length)];

      const effectiveProb = Math.min(0.45, dept.baseAttritionProb * attritionMultiplier);
      const exited = rand() < effectiveProb;

      const exitType: ExitType | null = exited
        ? rand() < dept.involuntaryShare
          ? 'Involuntary'
          : 'Voluntary'
        : null;

      let exitMonthIndex: number | null = null;
      if (exited) {
        const monthRoll = rand();
        if (monthRoll < 0.24) exitMonthIndex = rand() < 0.55 ? 2 : 3;
        else if (monthRoll < 0.56) exitMonthIndex = 7 + Math.floor(rand() * 3);
        else exitMonthIndex = Math.floor(rand() * 12);
      }

      const exitYearMonth =
        exitMonthIndex !== null
          ? `2026-${String(exitMonthIndex + 1).padStart(2, '0')}`
          : null;

      const exitReason = exited
        ? exitType === 'Involuntary'
          ? 'Performance / restructuring'
          : pickWeightedReason(dept.reasonWeights, rand())
        : null;

      const riskBiased = exited ? 0.72 : rand() < 0.22 ? 0.65 : 0.18;
      const tenureMonths = exited
        ? Math.max(3, Math.round(5 + rand() * 34))
        : Math.max(2, Math.round(4 + rand() * 64));
      const tenureYears = Number((tenureMonths / 12).toFixed(1));

      const compaRatio = Number(
        Math.min(
          1.18,
          Math.max(0.78, dept.baseCompaMean + (rand() - 0.5) * 0.2 - (riskBiased > 0.5 ? 0.06 : 0))
        ).toFixed(2)
      );

      const annualSalary = Math.round((rolePick.baseSalary * compaRatio) / 500) * 500;

      const overtimeHoursMonthly = Math.max(
        0,
        Math.round(dept.baseOvertimeMean + (rand() - 0.35) * 14 + (riskBiased > 0.5 ? 5 : 0))
      );
      const overtimeFlag = overtimeHoursMonthly >= 12;

      const engagementScore = Math.min(
        5,
        Math.max(1, Math.round(3.8 - (riskBiased > 0.5 ? 1.1 : 0.1) + (rand() - 0.5) * 2.2))
      );

      const managerRating = Math.min(
        5,
        Math.max(1, Math.round(3.7 - (riskBiased > 0.5 ? 0.9 : 0.05) + (rand() - 0.5) * 2.1))
      );

      const workLifeBalance = Math.min(
        5,
        Math.max(1, Math.round(3.6 - (overtimeFlag ? 0.8 : 0.0) + (rand() - 0.5) * 2.0))
      );

      const monthsSincePromotion = Math.min(
        tenureMonths,
        Math.max(2, Math.round(tenureMonths * (0.45 + rand() * 0.55)))
      );

      const managerChangesLastYear =
        rand() < (riskBiased > 0.5 ? 0.36 : 0.14) ? (rand() < 0.35 ? 2 : 1) : 0;

      const perfRoll = rand();
      const performanceRating: PerformanceRating =
        exitType === 'Involuntary'
          ? 'Developing'
          : perfRoll < 0.32
          ? 'Exceeds'
          : perfRoll < 0.88
          ? 'Meets'
          : 'Developing';

      const regrettable =
        exited && exitType === 'Voluntary' && performanceRating !== 'Developing';

      const risk = computeEmployeeRisk({
        compaRatio,
        engagementScore,
        overtimeFlag,
        overtimeHoursMonthly,
        monthsSincePromotion,
        managerRating,
        workLifeBalance,
        managerChangesLastYear,
        tenureMonths,
      });

      records.push({
        id,
        name,
        hasRealName: true,
        role: rolePick.title,
        level: rolePick.level,
        levelTier: rolePick.levelTier,
        department: dept.name,
        location,
        status: exited ? 'Exited' : 'Active',
        exitType,
        exitDate: exitYearMonth ? `${exitYearMonth}-15` : null,
        exitYearMonth,
        exitMonthIndex,
        exitMonthLabel: exitMonthIndex !== null ? MONTHS[exitMonthIndex] : null,
        exitReason,
        regrettable,
        tenureYears,
        tenureMonths,
        annualSalary,
        compaRatio,
        engagementScore,
        workLifeBalance,
        managerRating,
        overtimeFlag,
        overtimeHoursMonthly,
        monthsSincePromotion,
        managerChangesLastYear,
        performanceRating,
        riskScore: risk.riskScore,
        riskTier: risk.riskTier,
        riskDrivers: risk.riskDrivers,
        flaggedForCheckin: false,
      });
    }
  }

  return records;
}

export const BUILTIN_DATASETS: DatasetOption[] = [
  {
    id: 'fy2026-sample',
    name: 'Sample Built-In Workforce (370 Staff)',
    period: 'Jan – Dec 2026',
    description: 'Pre-loaded built-in HR sample dataset so the dashboard works immediately on arrival.',
    benchmarkRate: 12.5,
    currencyUnit: 'USD',
    records: generateSampleEmployees(202604, ENTERPRISE_BLUEPRINTS, 1),
  },
];

export const INITIAL_INITIATIVES: RetentionInitiative[] = [
  {
    id: 'init-1',
    title: 'Sales & Support Mid-Year Market Pay Re-Band',
    department: 'Sales',
    lever: 'Targeted Pay Adjustment',
    owner: 'Compensation & Total Rewards',
    targetQuarter: 'Q1 2027',
    estimatedCost: 245000,
    expectedReductionPct: 3.4,
    status: 'In Progress',
    notes: 'Focus on below-median performers with Meets/Exceeds ratings.',
    createdAt: '2026-11-18',
  },
  {
    id: 'init-2',
    title: 'Customer Support Workload Balancing & Overtime Cap',
    department: 'Customer Support',
    lever: 'Workload Guardrails',
    owner: 'VP Customer Operations',
    targetQuarter: 'Q1 2027',
    estimatedCost: 118000,
    expectedReductionPct: 2.8,
    status: 'Proposed',
    notes: 'Redistribute enterprise onboarding queues to reduce sustained overtime.',
    createdAt: '2026-11-29',
  },
  {
    id: 'init-3',
    title: 'Technology Career Pathing & Manager Coaching Cadence',
    department: 'Technology',
    lever: 'Career Pathing & Mobility',
    owner: 'Engineering Leadership & HRBP',
    targetQuarter: 'Q4 2026',
    estimatedCost: 72000,
    expectedReductionPct: 1.9,
    status: 'Implemented',
    notes: 'Structured growth reviews for staff at 18+ months since last promotion.',
    createdAt: '2026-10-12',
  },
];

export const SAMPLE_CSV_TEMPLATE = `Employee_ID,Department,Job_Level,Location,Gender,Age,Tenure_Years,Annual_CTC_Lakh,Work_Mode,Commute_Minutes,Overtime,Job_Satisfaction,Work_Life_Balance,Manager_Rating,Performance_Rating,Years_Since_Promotion,Training_Hours,Attrition,Exit_Date,Exit_Type,Exit_Reason
EMP0001,Operations,L1 Entry,Gurugram,Female,29,3.5,4.53,Hybrid,53,Yes,4,4,3,4,1.3,18,No,,,
EMP0002,HR,L2 Executive,Bengaluru,Male,34,2.2,8.65,Office,12,No,3,3,3,3,0.1,58,Yes,2025-08-05,Voluntary,Higher studies
EMP0003,Technology,L3 Manager,Pune,Male,32,1.7,17.85,Office,33,No,5,5,3,3,1.6,40,No,,,
EMP0004,Customer Support,L2 Executive,Pune,Male,32,1.0,6.28,Office,53,No,4,2,3,3,0.1,15,Yes,2025-10-23,Voluntary,Career growth
EMP0005,Finance,L1 Entry,Gurugram,Male,21,1.0,5.01,Hybrid,30,No,2,4,3,4,0.4,40,Yes,2026-03-23,Voluntary,Better pay`;
