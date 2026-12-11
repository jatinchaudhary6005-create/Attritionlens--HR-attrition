import React, { useMemo, useState } from 'react';
import { BookmarkCheck, BookmarkPlus, Download, Search, X, ArrowRight } from 'lucide-react';
import { CurrencyUnit, EmployeeRecord } from '../types/hr';
import { estimateReplacementCost, formatCurrency } from '../utils/analytics';

interface EmployeeRiskExplorerProps {
  records: EmployeeRecord[];
  currencyUnit: CurrencyUnit;
  flaggedIds: Set<string>;
  onToggleFlag: (id: string) => void;
  onCreateActionForDepartment: (dept: string) => void;
  onExportCsv: () => void;
  onExportExcel: () => void;
}

type StatusFilter =
  | 'All'
  | 'High Risk'
  | 'Watch'
  | 'Voluntary Exit'
  | 'Involuntary Exit'
  | 'Flagged';
type SortBy = 'risk' | 'compa' | 'tenure' | 'satisfaction';

export const EmployeeRiskExplorer: React.FC<EmployeeRiskExplorerProps> = ({
  records,
  currencyUnit,
  flaggedIds,
  onToggleFlag,
  onCreateActionForDepartment,
  onExportCsv,
  onExportExcel,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('High Risk');
  const [sortBy, setSortBy] = useState<SortBy>('risk');
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = records.filter((r) => {
      if (statusFilter === 'High Risk' && !(r.status === 'Active' && r.riskTier === 'High Risk')) {
        return false;
      }
      if (statusFilter === 'Watch' && !(r.status === 'Active' && r.riskTier === 'Watch')) {
        return false;
      }
      if (
        statusFilter === 'Voluntary Exit' &&
        !(r.status === 'Exited' && r.exitType === 'Voluntary')
      ) {
        return false;
      }
      if (
        statusFilter === 'Involuntary Exit' &&
        !(r.status === 'Exited' && r.exitType === 'Involuntary')
      ) {
        return false;
      }
      if (statusFilter === 'Flagged' && !flaggedIds.has(r.id)) {
        return false;
      }
      if (q) {
        const hay = `${r.id} ${r.name} ${r.role} ${r.level} ${r.department} ${r.location} ${r.workMode ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'risk') return b.riskScore - a.riskScore;
      if (sortBy === 'compa') return a.compaRatio - b.compaRatio;
      if (sortBy === 'satisfaction') return a.engagementScore - b.engagementScore;
      return a.tenureYears - b.tenureYears;
    });

    return list;
  }, [records, query, statusFilter, sortBy, flaggedIds]);

  const filterTabs: { id: StatusFilter; label: string }[] = [
    { id: 'High Risk', label: 'High Risk Active' },
    { id: 'Watch', label: 'Watchlist' },
    { id: 'Voluntary Exit', label: 'Voluntary Exits' },
    { id: 'Involuntary Exit', label: 'Involuntary Exits' },
    { id: 'Flagged', label: `Check-ins (${flaggedIds.size})` },
    { id: 'All', label: 'All Records' },
  ];

  const getStatusLabel = (emp: EmployeeRecord) => {
    if (emp.status === 'Exited') {
      return {
        text: `Exited · ${emp.exitType}`,
        cls: emp.exitType === 'Voluntary' ? 'text-red-700' : 'text-slate-600',
      };
    }
    if (emp.riskTier === 'High Risk') {
      return { text: 'High Risk', cls: 'text-red-700' };
    }
    if (emp.riskTier === 'Watch') {
      return { text: 'Watch', cls: 'text-amber-700' };
    }
    return { text: 'Nominal', cls: 'text-emerald-700' };
  };

  return (
    <div className="space-y-5">
      {/* Filter & Search Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search employee ID, level, department, or location..."
              aria-label="Search employees"
              className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="sort-explorer" className="text-xs text-slate-500 whitespace-nowrap">
              Sort by
            </label>
            <select
              id="sort-explorer"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="risk">Flight Risk Score (High → Low)</option>
              <option value="compa">Compa-Ratio (Lowest First)</option>
              <option value="satisfaction">Satisfaction (Lowest First)</option>
              <option value="tenure">Tenure Years (Shortest First)</option>
            </select>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Excel
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <span className="ml-auto text-xs font-mono tabular-nums text-slate-500">
            Showing {filtered.length} of {records.length}
          </span>
        </div>
      </section>

      {/* Roster Table / Empty State */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">
              No employees match this view
            </p>
            <p className="text-xs text-slate-500">
              Try switching to All Records or clearing your search keywords.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatusFilter('All');
              }}
              className="mt-2 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Reset Explorer Filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Status / Signal</th>
                    <th className="py-3 px-3 text-right">Tenure</th>
                    <th className="py-3 px-3 text-right">Compa-Ratio</th>
                    <th className="py-3 px-3 text-right">Overtime</th>
                    <th className="py-3 px-3 text-right">Risk Score</th>
                    <th className="py-3 px-4">Primary Driver / Exit Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filtered.slice(0, 80).map((emp) => {
                    const st = getStatusLabel(emp);
                    const isFlagged = flaggedIds.has(emp.id);
                    return (
                      <tr
                        key={emp.id}
                        onClick={() => setSelectedEmployee(emp)}
                        className="h-11 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">{emp.name}</span>
                            {isFlagged && (
                              <BookmarkCheck
                                className="w-3.5 h-3.5 text-blue-700 shrink-0"
                                aria-label="Flagged for stay check-in"
                              />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {emp.role} · {emp.location}
                            {emp.workMode ? ` · ${emp.workMode}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{emp.department}</td>
                        <td className="py-2.5 px-3">
                          <span className={`font-semibold ${st.cls}`}>{st.text}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {emp.tenureYears} yrs
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                            emp.compaRatio < 0.9 ? 'text-red-700 font-semibold' : 'text-slate-700'
                          }`}
                        >
                          {emp.compaRatio.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {emp.overtimeFlag ? 'Yes' : 'No'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {emp.riskScore}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 max-w-[230px] truncate">
                          {emp.status === 'Exited' ? emp.exitReason : emp.riskDrivers[0]}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.slice(0, 50).map((emp) => {
                const st = getStatusLabel(emp);
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setSelectedEmployee(emp)}
                    className="w-full text-left p-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{emp.name}</div>
                        <div className="text-xs text-slate-500">
                          {emp.role} · {emp.department}
                        </div>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${st.cls}`}>
                        {st.text}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
                      <span>Risk {emp.riskScore}</span>
                      <span>Compa {emp.compaRatio.toFixed(2)}</span>
                      <span>{emp.tenureYears} yrs tenure</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">
                      {emp.status === 'Exited' ? emp.exitReason : emp.riskDrivers[0]}
                    </p>
                  </button>
                );
              })}
            </div>

            {filtered.length > 80 && (
              <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-500 text-center">
                Showing top 80 sorted records. Refine search or filters to narrow further.
              </div>
            )}
          </>
        )}
      </section>

      {/* Slide-Over Employee Story Drawer */}
      {selectedEmployee && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
          onClick={() => setSelectedEmployee(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full border-l border-slate-200 overflow-y-auto p-6 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Employee story for ${selectedEmployee.name}`}
          >
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {selectedEmployee.id} · {selectedEmployee.level}
                    {selectedEmployee.workMode ? ` · ${selectedEmployee.workMode}` : ''}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                    {selectedEmployee.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {selectedEmployee.role} · {selectedEmployee.department} · {selectedEmployee.location}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmployee(null)}
                  aria-label="Close drawer"
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  {selectedEmployee.status === 'Exited' ? 'Exit Record' : 'Flight Risk Assessment'}
                </div>
                <div className="flex items-baseline justify-between">
                  <span className={`text-base font-bold ${getStatusLabel(selectedEmployee).cls}`}>
                    {getStatusLabel(selectedEmployee).text}
                  </span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    Risk Score: {selectedEmployee.riskScore}/100
                  </span>
                </div>
                {selectedEmployee.status === 'Exited' ? (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Departed {selectedEmployee.exitDate ? `on ${selectedEmployee.exitDate}` : `in ${selectedEmployee.exitMonthLabel}`} citing{' '}
                    <strong>{selectedEmployee.exitReason}</strong>.{' '}
                    {selectedEmployee.regrettable
                      ? 'Classified as a regrettable departure based on performance rating.'
                      : 'Classified as non-regrettable turnover.'}
                  </p>
                ) : (
                  <ul className="space-y-1.5 pt-1">
                    {selectedEmployee.riskDrivers.map((d) => (
                      <li key={d} className="text-xs text-slate-700 flex items-start gap-2">
                        <span className="text-blue-700 font-bold">·</span>
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Annual Compensation</div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {formatCurrency(selectedEmployee.annualSalary, currencyUnit)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Compa-Ratio vs Level</div>
                  <div
                    className={`mt-1 font-mono tabular-nums text-sm font-semibold ${
                      selectedEmployee.compaRatio < 0.9 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {selectedEmployee.compaRatio.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Tenure / Since Promo</div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {selectedEmployee.tenureYears} yrs / {(selectedEmployee.monthsSincePromotion / 12).toFixed(1)} yrs
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Satisfaction &amp; Overtime</div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {selectedEmployee.engagementScore}/5 · {selectedEmployee.overtimeFlag ? 'OT Yes' : 'OT No'}
                  </div>
                </div>
                {selectedEmployee.workLifeBalance !== undefined && (
                  <div>
                    <div className="text-slate-500">Work-Life Balance</div>
                    <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {selectedEmployee.workLifeBalance}/5
                    </div>
                  </div>
                )}
                {selectedEmployee.managerRating !== undefined && (
                  <div>
                    <div className="text-slate-500">Manager Rating</div>
                    <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {selectedEmployee.managerRating}/5
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-slate-500">Performance Rating</div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {selectedEmployee.performanceScore
                      ? `${selectedEmployee.performanceScore}/5 (${selectedEmployee.performanceRating})`
                      : selectedEmployee.performanceRating}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Est. Replacement Cost</div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {formatCurrency(estimateReplacementCost(selectedEmployee), currencyUnit)}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 space-y-2.5">
              {selectedEmployee.status === 'Active' && (
                <button
                  type="button"
                  onClick={() => onToggleFlag(selectedEmployee.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    flaggedIds.has(selectedEmployee.id)
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  {flaggedIds.has(selectedEmployee.id) ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      Flagged for Stay Check-in (Remove)
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4" />
                      Flag for Retention Stay Check-in
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const dept = selectedEmployee.department;
                  setSelectedEmployee(null);
                  onCreateActionForDepartment(dept);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Create Action for {selectedEmployee.department}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
