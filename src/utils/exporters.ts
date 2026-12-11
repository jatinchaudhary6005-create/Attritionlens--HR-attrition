import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  CurrencyUnit,
  DepartmentSummary,
  EmployeeRecord,
  ExitDriverPoint,
} from '../types/hr';
import {
  AttritionAssociations,
  CompanyOverviewMetrics,
  ExecutiveStory,
  StoryFilters,
  formatCurrency,
} from './analytics';

function csvEscape(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function makeScopeSlug(filters: StoryFilters): string {
  const parts = [
    filters.department === 'All' ? 'all-depts' : filters.department,
    filters.level === 'All' ? 'all-levels' : filters.level,
    filters.location === 'All' ? 'all-locations' : filters.location,
  ];
  return parts
    .join('_')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '-')
    .replace(/-+/g, '-');
}

function sanitizePdfText(text: string): string {
  return text
    .replace(/₹\s*/g, 'INR ')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/→/g, '->')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[•·]/g, ' | ')
    .replace(/[^\x20-\x7E]/g, '');
}

export function triggerTextDownload(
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

function buildFilteredEmployeeRows(records: EmployeeRecord[], currencyUnit: CurrencyUnit) {
  const salaryKey = currencyUnit === 'INR_LAKH' ? 'Annual_CTC_Lakh' : 'Annual_Salary_USD';
  return records.map((r) => ({
    Employee_ID: r.id,
    Name: r.hasRealName ? r.name : r.id,
    Department: r.department,
    Job_Level: r.level,
    Location: r.location,
    Work_Mode: r.workMode ?? '',
    Gender: r.gender ?? '',
    Age: r.age ?? '',
    Tenure_Years: r.tenureYears,
    [salaryKey]: r.annualSalary,
    Compa_Ratio: r.compaRatio,
    Overtime: r.overtimeFlag ? 'Yes' : 'No',
    Overtime_Hours_Monthly: r.overtimeHoursMonthly,
    Job_Satisfaction: r.engagementScore,
    Work_Life_Balance: r.workLifeBalance ?? '',
    Manager_Rating: r.managerRating ?? '',
    Performance_Rating: r.performanceScore ?? r.performanceRating,
    Years_Since_Promotion: Number((r.monthsSincePromotion / 12).toFixed(2)),
    Attrition: r.status === 'Exited' ? 'Yes' : 'No',
    Exit_Date: r.exitDate ?? '',
    Exit_Type: r.exitType ?? '',
    Exit_Reason: r.exitReason ?? '',
    Flight_Risk_Score: r.riskScore,
    Risk_Tier: r.riskTier,
  }));
}

export function exportFilteredEmployeesCsv(
  records: EmployeeRecord[],
  currencyUnit: CurrencyUnit,
  filters: StoryFilters
) {
  const rows = buildFilteredEmployeeRows(records, currencyUnit);
  const salaryHeader = currencyUnit === 'INR_LAKH' ? 'Annual_CTC_Lakh' : 'Annual_Salary_USD';
  const headers = [
    'Employee_ID',
    'Name',
    'Department',
    'Job_Level',
    'Location',
    'Work_Mode',
    'Gender',
    'Age',
    'Tenure_Years',
    salaryHeader,
    'Compa_Ratio',
    'Overtime',
    'Overtime_Hours_Monthly',
    'Job_Satisfaction',
    'Work_Life_Balance',
    'Manager_Rating',
    'Performance_Rating',
    'Years_Since_Promotion',
    'Attrition',
    'Exit_Date',
    'Exit_Type',
    'Exit_Reason',
    'Flight_Risk_Score',
    'Risk_Tier',
  ];

  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers.map((h) => csvEscape((row as Record<string, unknown>)[h])).join(',')
    ),
  ];

  const slug = makeScopeSlug(filters);
  triggerTextDownload(`attritionlens-employees-${slug}.csv`, csvLines.join('\n'));
}

export function exportFilteredEmployeesExcel(
  records: EmployeeRecord[],
  departments: DepartmentSummary[],
  metrics: CompanyOverviewMetrics,
  currencyUnit: CurrencyUnit,
  filters: StoryFilters,
  datasetName: string
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Filtered Employee Records
  const empRows = buildFilteredEmployeeRows(records, currencyUnit);
  const empSheet = XLSX.utils.json_to_sheet(
    empRows.length > 0
      ? empRows
      : [{ Notice: 'No employee records match the selected filters.' }]
  );
  XLSX.utils.book_append_sheet(wb, empSheet, 'Filtered_Employees');

  // Sheet 2: KPI & Department Summary
  const kpiRows = [
    { Metric: 'Dataset', Value: datasetName },
    {
      Metric: 'Active Filters',
      Value: `${filters.department} | ${filters.level} | ${filters.location}`,
    },
    { Metric: 'Total Headcount', Value: metrics.totalRecords },
    { Metric: 'Stayed (Active)', Value: metrics.activeHeadcount },
    { Metric: 'Total Exits (Attrition = Yes)', Value: metrics.totalExits },
    { Metric: 'Voluntary Exits', Value: metrics.voluntaryExits },
    { Metric: 'Involuntary Exits', Value: metrics.involuntaryExits },
    { Metric: 'Overall Attrition Rate (%)', Value: metrics.attritionRate },
    {
      Metric: 'Average Tenure of Leavers (Years)',
      Value: metrics.avgLeaverTenureYears ?? 'N/A',
    },
  ];
  const summarySheet = XLSX.utils.json_to_sheet(kpiRows);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'KPI_Summary');

  const deptRows = departments.map((d) => ({
    Department: d.department,
    Exposure: d.severity,
    Total_Headcount: d.totalHeadcount,
    Active_Headcount: d.activeHeadcount,
    Total_Exits: d.exitsTotal,
    Voluntary_Exits: d.voluntaryExits,
    Involuntary_Exits: d.involuntaryExits,
    Attrition_Rate_Pct: d.attritionRate,
    Avg_Leaver_Tenure_Years: d.avgLeaverTenureYears ?? '',
    High_Risk_Active: d.highRiskActiveCount,
    Top_Exit_Reason: d.topExitReason,
  }));
  const deptSheet = XLSX.utils.json_to_sheet(
    deptRows.length > 0 ? deptRows : [{ Notice: 'No departments in filtered slice.' }]
  );
  XLSX.utils.book_append_sheet(wb, deptSheet, 'Department_Breakdown');

  const slug = makeScopeSlug(filters);
  XLSX.writeFile(wb, `attritionlens-filtered-data-${slug}.xlsx`);
}

export function exportDepartmentSummaryCsv(
  departments: DepartmentSummary[],
  currencyUnit: CurrencyUnit
) {
  const costLabel =
    currencyUnit === 'INR_LAKH' ? 'ReplacementCost_INR_Lakh' : 'ReplacementCost_USD';
  const header = `Department,Exposure,TotalEmployees,ActiveEmployees,TotalExits,VoluntaryExits,InvoluntaryExits,AttritionRatePct,VoluntaryRatePct,AvgLeaverTenureYears,HighRiskActive,${costLabel},TopExitReason`;
  const rows = departments.map((d) =>
    [
      csvEscape(d.department),
      d.severity,
      d.totalHeadcount,
      d.activeHeadcount,
      d.exitsTotal,
      d.voluntaryExits,
      d.involuntaryExits,
      d.attritionRate,
      d.voluntaryRate,
      d.avgLeaverTenureYears ?? '',
      d.highRiskActiveCount,
      d.replacementCost,
      csvEscape(d.topExitReason),
    ].join(',')
  );
  triggerTextDownload(`attritionlens-department-summary.csv`, [header, ...rows].join('\n'));
}

export interface PdfStoryPayload {
  datasetName: string;
  period: string;
  filters: StoryFilters;
  metrics: CompanyOverviewMetrics;
  story: ExecutiveStory;
  departments: DepartmentSummary[];
  exitDrivers: ExitDriverPoint[];
  associations: AttritionAssociations;
  benchmarkRate: number;
  currencyUnit: CurrencyUnit;
}

export function exportBusinessStoryPdf(payload: PdfStoryPayload) {
  const {
    datasetName,
    period,
    filters,
    metrics,
    story,
    departments,
    exitDrivers,
    associations,
    benchmarkRate,
    currencyUnit,
  } = payload;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 42;
  const contentWidth = pageWidth - marginX * 2;
  let y = 46;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 46;
    }
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxW: number,
    fontSize: number,
    color: [number, number, number] = [51, 65, 85],
    fontStyle: 'normal' | 'bold' = 'normal',
    lineHeight = 1.4
  ) => {
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const clean = sanitizePdfText(text);
    const lines = doc.splitTextToSize(clean, maxW) as string[];
    const step = fontSize * lineHeight;
    for (const line of lines) {
      ensureSpace(step + 4);
      doc.text(line, x, y);
      y += step;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(32);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 138);
    doc.text(sanitizePdfText(title), marginX, y);
    y += 16;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('AttritionLens - HR Attrition Business Story', marginX, y);
  y += 18;

  writeWrapped(
    `Dataset: ${datasetName} (${period})  |  Scope: ${story.scopeLabel}  |  Generated: ${new Date()
      .toISOString()
      .slice(0, 10)}`,
    marginX,
    contentWidth,
    8.5,
    [100, 116, 139]
  );
  y += 8;

  // Four KPI Boxes
  ensureSpace(68);
  const boxGap = 10;
  const boxW = (contentWidth - boxGap * 3) / 4;
  const boxH = 54;
  const kpiCards = [
    {
      label: 'Total Headcount',
      val: metrics.totalRecords.toLocaleString(),
      sub: `${metrics.activeHeadcount.toLocaleString()} stayed`,
    },
    {
      label: 'Total Exits',
      val: metrics.totalExits.toLocaleString(),
      sub: `${metrics.voluntaryExits} vol / ${metrics.involuntaryExits} invol`,
    },
    {
      label: 'Overall Attrition Rate',
      val: `${metrics.attritionRate}%`,
      sub: `Ref ${benchmarkRate}%`,
    },
    {
      label: 'Avg Leaver Tenure',
      val: metrics.avgLeaverTenureYears !== null ? `${metrics.avgLeaverTenureYears} yrs` : 'N/A',
      sub: formatCurrency(metrics.replacementCostTotal, currencyUnit, true),
    },
  ];

  kpiCards.forEach((card, i) => {
    const bx = marginX + i * (boxW + boxGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, y, boxW, boxH, 4, 4, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(card.label), bx + 8, y + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(card.val), bx + 8, y + 32);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(card.sub), bx + 8, y + 45);
  });
  y += boxH + 18;

  // Part 1: Context
  drawSectionHeading('01. Context');
  writeWrapped(story.headline, marginX, contentWidth, 11.5, [15, 23, 42], 'bold', 1.35);
  y += 4;
  writeWrapped(story.contextSummary, marginX, contentWidth, 9.5, [51, 65, 85], 'normal', 1.45);
  y += 6;

  // Focus First Callout
  ensureSpace(58);
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  const focusLines = doc.splitTextToSize(sanitizePdfText(story.focusFirstDetail), contentWidth - 20) as string[];
  const focusBoxH = 34 + focusLines.length * 12;
  doc.roundedRect(marginX, y, contentWidth, focusBoxH, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(29, 78, 216);
  doc.text('WHAT HR SHOULD FOCUS ON FIRST', marginX + 10, y + 14);
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(story.focusFirstTitle), marginX + 10, y + 27);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  let fy = y + 40;
  for (const line of focusLines) {
    doc.text(line, marginX + 10, fy);
    fy += 12;
  }
  y += focusBoxH + 14;

  // Part 2: Insight
  drawSectionHeading('02. Insight - Key Findings & Factor Associations');
  for (const finding of story.keyFindings) {
    writeWrapped(`${finding.label}: ${finding.detail}`, marginX, contentWidth, 9, [51, 65, 85], 'normal', 1.4);
    y += 3;
  }

  if (departments.length > 0) {
    y += 4;
    writeWrapped('Department Attrition Breakdown', marginX, contentWidth, 9.5, [15, 23, 42], 'bold');
    y += 2;
    for (const d of departments.slice(0, 8)) {
      writeWrapped(
        `${d.department}: ${d.attritionRate}% (${d.exitsTotal}/${d.totalHeadcount} exits, ${d.voluntaryExits} voluntary, ${d.highRiskActiveCount} high-risk active)`,
        marginX + 8,
        contentWidth - 8,
        8.5,
        [71, 85, 105],
        'normal',
        1.35
      );
    }
  }

  if (exitDrivers.length > 0) {
    y += 4;
    writeWrapped('Top Recorded Exit Reasons', marginX, contentWidth, 9.5, [15, 23, 42], 'bold');
    y += 2;
    const reasonLine = exitDrivers
      .slice(0, 5)
      .map((d) => `${d.reason} (${d.sharePct}%, n=${d.count})`)
      .join('  |  ');
    writeWrapped(reasonLine, marginX + 8, contentWidth - 8, 8.5, [71, 85, 105], 'normal', 1.4);
  }

  const formatAssoc = (label: string, list: { label: string; attritionRate: number; exits: number; total: number }[]) =>
    list.length
      ? `${label}: ` + list.map((b) => `${b.label} ${b.attritionRate}% (${b.exits}/${b.total})`).join(' | ')
      : '';

  const assocLines = [
    formatAssoc('Overtime', associations.overtime),
    formatAssoc('Job Satisfaction', associations.jobSatisfaction),
    formatAssoc('Manager Rating', associations.managerRating),
    formatAssoc('Annual Salary Quartiles', associations.annualSalary),
    formatAssoc('Employee Tenure', associations.tenure),
    formatAssoc('Years Since Promotion', associations.yearsSincePromotion),
  ].filter(Boolean);

  if (assocLines.length > 0) {
    y += 4;
    writeWrapped(
      'Workforce Factor Associations (observed patterns only; does not prove causation)',
      marginX,
      contentWidth,
      9.5,
      [15, 23, 42],
      'bold'
    );
    y += 2;
    for (const line of assocLines) {
      writeWrapped(line, marginX + 8, contentWidth - 8, 8.2, [71, 85, 105], 'normal', 1.35);
      y += 1;
    }
  }

  // Part 3: Recommended Action
  if (story.recommendations.length > 0) {
    drawSectionHeading('03. Recommended Action & Success Measurement');
    story.recommendations.forEach((rec, idx) => {
      ensureSpace(64);
      writeWrapped(
        `0${idx + 1}. [${rec.priority}] ${rec.title}`,
        marginX,
        contentWidth,
        10,
        [15, 23, 42],
        'bold',
        1.35
      );
      writeWrapped(rec.action, marginX + 12, contentWidth - 12, 8.8, [51, 65, 85], 'normal', 1.4);
      writeWrapped(
        `How HR can measure success: ${rec.successMetric}`,
        marginX + 12,
        contentWidth - 12,
        8.5,
        [29, 78, 216],
        'normal',
        1.35
      );
      y += 6;
    });
  }

  // Page footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'AttritionLens - HR Attrition Story Desk  |  Computed strictly from active dataset',
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 22, {
      align: 'right',
    });
  }

  const slug = makeScopeSlug(filters);
  doc.save(`attritionlens-business-story-${slug}.pdf`);
}
