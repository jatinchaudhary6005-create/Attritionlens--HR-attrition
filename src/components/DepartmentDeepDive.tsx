import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowRight, Users, AlertCircle } from 'lucide-react';
import { CurrencyUnit, DepartmentSummary, EmployeeRecord } from '../types/hr';
import { computeExitDrivers, formatCurrency } from '../utils/analytics';
import { ExitDriversChart } from './Charts';

interface DepartmentDeepDiveProps {
  records: EmployeeRecord[];
  departments: DepartmentSummary[];
  selectedDepartment: string;
  onSelectDepartment: (dept: string) => void;
  benchmarkRate: number;
  currencyUnit: CurrencyUnit;
  onOpenEmployeeExplorer: (dept: string) => void;
  onCreateActionForDepartment: (dept: string) => void;
}

type SortField =
  | 'attritionRate'
  | 'exitsTotal'
  | 'totalHeadcount'
  | 'replacementCost'
  | 'highRiskActiveCount';

const TIER_ORDER: Record<string, number> = {
  Entry: 1,
  Mid: 2,
  Manager: 3,
  'Senior Manager': 4,
};

export const DepartmentDeepDive: React.FC<DepartmentDeepDiveProps> = ({
  records,
  departments,
  selectedDepartment,
  onSelectDepartment,
  benchmarkRate,
  currencyUnit,
  onOpenEmployeeExplorer,
  onCreateActionForDepartment,
}) => {
  const [sortField, setSortField] = useState<SortField>('attritionRate');
  const [sortAsc, setSortAsc] = useState(false);

  const sortedDepts = useMemo(() => {
    const copy = [...departments];
    copy.sort((a, b) => {
      const diff = a[sortField] - b[sortField];
      return sortAsc ? diff : -diff;
    });
    return copy;
  }, [departments, sortField, sortAsc]);

  const activeDept =
    departments.find((d) => d.department === selectedDepartment) ?? departments[0];

  const deptRecords = useMemo(
    () => (activeDept ? records.filter((r) => r.department === activeDept.department) : []),
    [records, activeDept]
  );

  const deptExitDrivers = useMemo(() => computeExitDrivers(deptRecords), [deptRecords]);

  const levelBreakdown = useMemo(() => {
    const levelsMap = new Map<string, { tierOrder: number; rows: EmployeeRecord[] }>();
    for (const r of deptRecords) {
      const existing = levelsMap.get(r.level) ?? {
        tierOrder: TIER_ORDER[r.levelTier] ?? 9,
        rows: [],
      };
      existing.rows.push(r);
      levelsMap.set(r.level, existing);
    }

    return Array.from(levelsMap.entries())
      .sort((a, b) => a[1].tierOrder - b[1].tierOrder || a[0].localeCompare(b[0]))
      .map(([level, info]) => {
        const group = info.rows;
        const exits = group.filter((r) => r.status === 'Exited').length;
        const highRisk = group.filter(
          (r) => r.status === 'Active' && r.riskTier === 'High Risk'
        ).length;
        return {
          level,
          total: group.length,
          exits,
          rate: group.length ? Number(((exits / group.length) * 100).toFixed(1)) : 0,
          highRisk,
        };
      });
  }, [deptRecords]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  if (!activeDept) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="text-sm font-medium text-slate-700">
          No department records match your current filter criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Department Selector Tabs */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Department Turnover Comparison
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a department to diagnose level-specific attrition, overtime pressure, and exit reasons
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Company norm: {benchmarkRate}%
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {departments.map((d) => {
            const isActive = d.department === activeDept.department;
            return (
              <button
                key={d.department}
                type="button"
                onClick={() => onSelectDepartment(d.department)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{d.department}</span>
                <span
                  className={`font-mono tabular-nums ${
                    isActive
                      ? 'text-slate-300'
                      : d.severity === 'Critical'
                      ? 'text-red-700'
                      : d.severity === 'Watch'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {d.attritionRate}%
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Focused Department Diagnostic Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span>Department Diagnostic</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  activeDept.severity === 'Critical'
                    ? 'text-red-700'
                    : activeDept.severity === 'Watch'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {activeDept.severity} Exposure
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {activeDept.totalHeadcount} total staff ({activeDept.exitsTotal} exits)
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-900">{activeDept.department}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenEmployeeExplorer(activeDept.department)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              View {activeDept.department} Roster
            </button>
            <button
              type="button"
              onClick={() => onCreateActionForDepartment(activeDept.department)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Draft Retention Action
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 5 key metrics strip inside focused view */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5 py-5 border-b border-slate-100">
          <div>
            <div className="text-xs text-slate-500">Attrition Rate</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {activeDept.attritionRate}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Voluntary {activeDept.voluntaryRate}% ({activeDept.voluntaryExits})
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Avg Leaver Tenure</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {activeDept.avgLeaverTenureYears !== null
                ? `${activeDept.avgLeaverTenureYears}y`
                : '—'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Dept avg: {activeDept.avgTenureYears}y
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Avg Compa-Ratio</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {activeDept.avgCompaRatio.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {activeDept.avgCompaRatio < 0.95 ? 'Below level median' : 'Market aligned'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Overtime Rate</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {activeDept.overtimeRate}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Active staff logging OT</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Replacement Cost</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatCurrency(activeDept.replacementCost, currencyUnit, true)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {activeDept.highRiskActiveCount} active high-risk
            </div>
          </div>
        </div>

        {/* Two-column diagnostic breakdown */}
        <div className="pt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6">
            <h4 className="text-sm font-semibold text-slate-900 mb-1">
              Turnover by Role Level
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Pinpoints whether departures concentrate in entry tiers or leadership ranks
            </p>
            <div className="space-y-3">
              {levelBreakdown.map((item) => (
                <div
                  key={item.level}
                  className="flex items-center justify-between gap-4 py-2.5 border-b border-slate-100 last:border-b-0"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">{item.level}</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {item.exits} exits of {item.total} · {item.highRisk} active high-risk
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                      <div
                        className={`h-full rounded-full ${
                          item.rate >= 22
                            ? 'bg-red-600'
                            : item.rate >= 14
                            ? 'bg-amber-600'
                            : 'bg-blue-600'
                        }`}
                        style={{ width: `${Math.min(100, item.rate * 2.5)}%` }}
                      />
                    </div>
                    <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 w-12 text-right">
                      {item.rate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {activeDept.highRiskActiveCount > 0 && (
              <div className="mt-5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed text-slate-700">
                  <strong className="text-slate-900">
                    {activeDept.highRiskActiveCount} active employees
                  </strong>{' '}
                  in {activeDept.department} score High Risk for departure based on pay compression,
                  overtime load, and job satisfaction scores.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <h4 className="text-sm font-semibold text-slate-900 mb-1">
              {activeDept.department} Exit Drivers
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Primary themes cited in exit interviews within this department
            </p>
            <ExitDriversChart drivers={deptExitDrivers} />
          </div>
        </div>
      </section>

      {/* Full Sortable Department Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            All Departments Scorecard
          </h3>
          <span className="text-xs text-slate-500">Click column headers to sort</span>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-3">Exposure</th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('totalHeadcount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Employees <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('exitsTotal')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Exits <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('attritionRate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Attrition % <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">Voluntary %</th>
                <th className="py-3 px-3 text-right">Leaver Tenure</th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('highRiskActiveCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    High Risk <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('replacementCost')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Cost Impact <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sortedDepts.map((d) => {
                const isSelected = d.department === activeDept.department;
                return (
                  <tr
                    key={d.department}
                    onClick={() => onSelectDepartment(d.department)}
                    className={`h-11 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {d.department}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-semibold ${
                          d.severity === 'Critical'
                            ? 'text-red-700'
                            : d.severity === 'Watch'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {d.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {d.totalHeadcount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {d.exitsTotal}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {d.attritionRate}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {d.voluntaryRate}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {d.avgLeaverTenureYears !== null ? `${d.avgLeaverTenureYears}y` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {d.highRiskActiveCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(d.replacementCost, currencyUnit, true)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {sortedDepts.map((d) => (
            <button
              key={d.department}
              type="button"
              onClick={() => onSelectDepartment(d.department)}
              className="w-full text-left p-4 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{d.department}</span>
                <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                  {d.attritionRate}%
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span
                  className={`font-semibold ${
                    d.severity === 'Critical'
                      ? 'text-red-700'
                      : d.severity === 'Watch'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {d.severity}
                </span>
                <span>·</span>
                <span className="font-mono tabular-nums">
                  {d.exitsTotal}/{d.totalHeadcount} exits
                </span>
                <span>·</span>
                <span className="font-mono tabular-nums">
                  Leaver tenure {d.avgLeaverTenureYears ?? '—'}y
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
