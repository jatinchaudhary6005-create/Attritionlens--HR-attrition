import React from 'react';
import { ArrowRight, FileText, Target } from 'lucide-react';
import {
  CurrencyUnit,
  DepartmentSummary,
  ExitDriverPoint,
  MonthlyAttritionPoint,
} from '../types/hr';
import {
  AttritionAssociations,
  CompanyOverviewMetrics,
  ExecutiveStory,
  formatCurrency,
} from '../utils/analytics';
import {
  AttritionAssociationsSection,
  DepartmentBarChart,
  ExitDriversChart,
  MonthlyExitLineChart,
  StayedVsLeftDonutChart,
} from './Charts';

interface ExecutiveStoryDeskProps {
  metrics: CompanyOverviewMetrics;
  story: ExecutiveStory;
  departments: DepartmentSummary[];
  monthlySeries: MonthlyAttritionPoint[];
  associations: AttritionAssociations;
  exitDrivers: ExitDriverPoint[];
  benchmarkRate: number;
  currencyUnit: CurrencyUnit;
  onInspectDepartment: (dept: string) => void;
  onOpenRiskExplorer: () => void;
  onOpenRetentionLab: () => void;
  onExportPdf: () => void;
}

export const ExecutiveStoryDesk: React.FC<ExecutiveStoryDeskProps> = ({
  metrics,
  story,
  departments,
  monthlySeries,
  associations,
  exitDrivers,
  benchmarkRate,
  currencyUnit,
  onInspectDepartment,
  onOpenRiskExplorer,
  onOpenRetentionLab,
  onExportPdf,
}) => {
  const deltaVsBenchmark = Number((metrics.attritionRate - benchmarkRate).toFixed(1));
  const rateSeverity =
    metrics.attritionRate >= 22
      ? { label: 'Critical', color: 'text-red-700' }
      : metrics.attritionRate >= benchmarkRate
      ? { label: 'Above Benchmark', color: 'text-amber-700' }
      : { label: 'Healthy', color: 'text-emerald-700' };

  return (
    <div className="space-y-6">
      {/* Four KPI Cards (Update Automatically With Filters & Uploads) */}
      <section
        aria-label="Key workforce attrition indicators"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>Total Headcount</span>
            <span className="font-mono tabular-nums text-slate-600">Filtered Scope</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.totalRecords.toLocaleString()}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.activeHeadcount.toLocaleString()} stayed · {metrics.highRiskActiveCount} high risk
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>Total Exits</span>
            <span className="font-mono tabular-nums text-slate-600">Attrition = Yes</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.totalExits.toLocaleString()}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.voluntaryExits.toLocaleString()} voluntary ({metrics.voluntaryShareOfExitsPct}%) ·{' '}
            {metrics.involuntaryExits.toLocaleString()} invol.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>Overall Attrition Rate</span>
            <span className={`font-semibold ${rateSeverity.color}`}>{rateSeverity.label}</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.attritionRate}%
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {deltaVsBenchmark >= 0 ? `+${deltaVsBenchmark}` : deltaVsBenchmark} pts vs ref
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            Voluntary rate: {metrics.voluntaryRate}% of workforce
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>Average Tenure of Leavers</span>
            <span className="text-slate-600 font-medium">Attrition = Yes</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.avgLeaverTenureYears !== null ? `${metrics.avgLeaverTenureYears} yrs` : '—'}
            </span>
            {metrics.avgLeaverTenureMonths !== null && (
              <span className="text-xs font-mono tabular-nums text-slate-500">
                ({metrics.avgLeaverTenureMonths} mo)
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            Est. replacement cost: {formatCurrency(metrics.replacementCostTotal, currencyUnit, true)}
          </p>
        </div>
      </section>

      {/* Three-Part Storytelling Section: Context, Insight, Recommended Action */}
      <section
        aria-label="HR attrition storytelling"
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        {/* Header & Primary Actions */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
              <span className="font-semibold text-blue-700">Attrition Story Desk</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700">{story.scopeLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {metrics.totalRecords.toLocaleString()} employees
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">
              {story.headline}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 sm:py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-blue-700" />
              Export Story PDF
            </button>
            <button
              type="button"
              onClick={onOpenRiskExplorer}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 sm:py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Inspect {metrics.highRiskActiveCount} High-Risk
            </button>
            <button
              type="button"
              onClick={onOpenRetentionLab}
              className="inline-flex items-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Model Retention Plan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Part 1 (Context) & Part 2 (Insight) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 01. Context */}
          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs font-semibold text-slate-500">01. Context</div>
            <p className="text-sm leading-relaxed text-slate-700">{story.contextSummary}</p>

            {/* What HR Managers Should Focus On First */}
            <div className="pt-3 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                <Target className="w-3.5 h-3.5 shrink-0" />
                <span>What HR Should Focus On First</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900">{story.focusFirstTitle}</h3>
              <p className="text-xs leading-relaxed text-slate-600">{story.focusFirstDetail}</p>
            </div>
          </div>

          {/* 02. Insight */}
          <div className="lg:col-span-7 lg:pl-6 lg:border-l lg:border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">02. Insight</span>
              <span className="text-[11px] text-slate-400">
                Observed patterns in the active filter slice
              </span>
            </div>

            {story.keyFindings.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                {story.keyFindings.map((finding) => (
                  <div key={finding.label} className="space-y-1">
                    <div className="text-xs font-semibold text-slate-900">{finding.label}</div>
                    <p className="text-xs leading-relaxed text-slate-600">{finding.detail}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Adjust filters above to inspect department, overtime, satisfaction, and pay findings.
              </p>
            )}
          </div>
        </div>

        {/* Part 3: 03. Recommended Action (Three Practical Recommendations + Success Metrics) */}
        {story.recommendations.length > 0 && (
          <div className="pt-5 border-t border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">
                03. Recommended Action · Three Practical Retention Steps &amp; Success Metrics
              </span>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                Prioritized for {story.scopeLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {story.recommendations.map((rec, idx) => (
                <div key={rec.title} className="space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-400">0{idx + 1}.</span>
                      <span
                        className={`font-semibold ${
                          rec.priority === 'First Focus'
                            ? 'text-amber-700'
                            : rec.priority === 'High Impact'
                            ? 'text-blue-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {rec.priority}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                      {rec.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">{rec.action}</p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-700">
                      How HR can measure success
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600 font-mono tabular-nums">
                      {rec.successMetric}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Row 1 Charts: Line Chart (Monthly Exits) + Donut Chart (Stayed vs Left) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <MonthlyExitLineChart monthly={monthlySeries} />
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <StayedVsLeftDonutChart
            totalRecords={metrics.totalRecords}
            activeHeadcount={metrics.activeHeadcount}
            totalExits={metrics.totalExits}
            voluntaryExits={metrics.voluntaryExits}
            involuntaryExits={metrics.involuntaryExits}
          />
        </div>
      </section>

      {/* Row 2 Charts: Bar Chart (Department Attrition) + Exit Interview Reasons */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Department Attrition Rate Comparison
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Interactive bar chart comparing exit rates across departments
              </p>
            </div>
            {departments[0] && (
              <button
                type="button"
                onClick={() => onInspectDepartment(departments[0].department)}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Deep-dive {departments[0].department} →
              </button>
            )}
          </div>

          <DepartmentBarChart
            departments={departments}
            benchmarkRate={benchmarkRate}
            onSelectDepartment={onInspectDepartment}
          />
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">Recorded Exit Reasons</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Share of exited employees by reported exit reason
            </p>
          </div>
          <ExitDriversChart drivers={exitDrivers} />
        </div>
      </section>

      {/* Row 3: Six Statistical Association Panels */}
      <AttritionAssociationsSection associations={associations} />
    </div>
  );
};
