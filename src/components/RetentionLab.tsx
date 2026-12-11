import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  CurrencyUnit,
  EmployeeRecord,
  InitiativeStatus,
  RetentionInitiative,
  RetentionSimulationConfig,
} from '../types/hr';
import { formatCurrency, runRetentionSimulation } from '../utils/analytics';

interface RetentionLabProps {
  records: EmployeeRecord[];
  departments: string[];
  currencyUnit: CurrencyUnit;
  initiatives: RetentionInitiative[];
  prefillDepartment?: string | null;
  onClearPrefill?: () => void;
  onAddInitiative: (item: Omit<RetentionInitiative, 'id' | 'createdAt'>) => void;
  onUpdateStatus: (id: string, status: InitiativeStatus) => void;
  onDeleteInitiative: (id: string) => void;
}

const DEFAULT_CONFIG: RetentionSimulationConfig = {
  payAdjustmentPct: 6,
  managerCoachingEnabled: true,
  careerMobilityEnabled: true,
  workloadGuardrailPct: 50,
};

export const RetentionLab: React.FC<RetentionLabProps> = ({
  records,
  departments,
  currencyUnit,
  initiatives,
  prefillDepartment,
  onClearPrefill,
  onAddInitiative,
  onUpdateStatus,
  onDeleteInitiative,
}) => {
  const [config, setConfig] = useState<RetentionSimulationConfig>(DEFAULT_CONFIG);
  const [showNewForm, setShowNewForm] = useState(false);

  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState(departments[0] || 'Sales');
  const [lever, setLever] = useState('Targeted Pay Adjustment');
  const [owner, setOwner] = useState('HR Business Partner & Dept VP');
  const [targetQuarter, setTargetQuarter] = useState('Q1 2027');
  const [estimatedCost, setEstimatedCost] = useState(
    currencyUnit === 'INR_LAKH' ? '45' : '120000'
  );
  const [expectedReductionPct, setExpectedReductionPct] = useState('2.5');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (prefillDepartment) {
      setDepartment(prefillDepartment);
      setTitle(`${prefillDepartment} Retention & Stay-Interview Plan`);
      setShowNewForm(true);
      onClearPrefill?.();
    }
  }, [prefillDepartment, onClearPrefill]);

  const sim = useMemo(() => runRetentionSimulation(records, config), [records, config]);

  const handleSaveSimulation = () => {
    const activeScope = departments.length === 1 ? departments[0] : 'Cross-Department';
    const reductionPts = Number(
      Math.max(0.5, sim.baselineAttritionRate - sim.projectedAttritionRate).toFixed(1)
    );
    onAddInitiative({
      title: `Modeled Retention Bundle (${config.payAdjustmentPct}% Pay + ${config.workloadGuardrailPct}% OT Guardrail)`,
      department: activeScope,
      lever: 'Multi-Lever Simulation',
      owner: 'VP People Operations',
      targetQuarter: 'Q1 2027',
      estimatedCost: sim.grossInvestment,
      expectedReductionPct: reductionPts,
      status: 'Proposed',
      notes: `Projected to retain ~${sim.employeesRetained} employees and save ${formatCurrency(
        sim.netSavings,
        currencyUnit,
        true
      )} net.`,
    });
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddInitiative({
      title: title.trim(),
      department,
      lever,
      owner: owner.trim() || 'HR Team',
      targetQuarter,
      estimatedCost: Math.max(0, Number(estimatedCost) || 0),
      expectedReductionPct: Math.max(0.1, Number(expectedReductionPct) || 1),
      status: 'Proposed',
      notes: notes.trim(),
    });
    setTitle('');
    setNotes('');
    setShowNewForm(false);
  };

  const cycleStatus = (current: InitiativeStatus): InitiativeStatus => {
    if (current === 'Proposed') return 'In Progress';
    if (current === 'In Progress') return 'Implemented';
    return 'Proposed';
  };

  const totalPlaybookBudget = initiatives.reduce((s, i) => s + i.estimatedCost, 0);
  const totalExpectedDrop = initiatives.reduce((s, i) => s + i.expectedReductionPct, 0);

  return (
    <div className="space-y-6">
      {/* Retention Impact Simulator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Retention Impact Simulator</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Test targeted HR investments against your current {records.length.toLocaleString()}-employee
              scope to estimate retained headcount and net ROI
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfig(DEFAULT_CONFIG)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Levers
            </button>
            <button
              type="button"
              onClick={handleSaveSimulation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Save to Playbook
            </button>
          </div>
        </div>

        <div className="pt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="pay-slider" className="font-semibold text-slate-800">
                  Targeted Market Pay Adjustment (Compa-Ratio &lt; 0.94)
                </label>
                <span className="font-mono tabular-nums font-semibold text-blue-700">
                  +{config.payAdjustmentPct}%
                </span>
              </div>
              <input
                id="pay-slider"
                type="range"
                min={0}
                max={15}
                step={1}
                value={config.payAdjustmentPct}
                onChange={(e) =>
                  setConfig({ ...config, payAdjustmentPct: Number(e.target.value) })
                }
                className="w-full accent-blue-700 cursor-pointer"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Applies selectively to Meets/Exceeds performers currently paid below level median.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="ot-slider" className="font-semibold text-slate-800">
                  Overtime &amp; Workload Reduction
                </label>
                <span className="font-mono tabular-nums font-semibold text-blue-700">
                  {config.workloadGuardrailPct}% target reduction
                </span>
              </div>
              <input
                id="ot-slider"
                type="range"
                min={0}
                max={100}
                step={10}
                value={config.workloadGuardrailPct}
                onChange={(e) =>
                  setConfig({ ...config, workloadGuardrailPct: Number(e.target.value) })
                }
                className="w-full accent-blue-700 cursor-pointer"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Models capacity backfill and sprint caps for teams logging sustained overtime.
              </p>
            </div>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    managerCoachingEnabled: !config.managerCoachingEnabled,
                  })
                }
                className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  config.managerCoachingEnabled
                    ? 'bg-blue-50/60 border-blue-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Manager Effectiveness &amp; Skip-Level Coaching
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Structured 1:1 cadence for teams with low manager ratings
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                    config.managerCoachingEnabled
                      ? 'bg-blue-700 text-white'
                      : 'bg-white border border-slate-300'
                  }`}
                >
                  {config.managerCoachingEnabled && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    careerMobilityEnabled: !config.careerMobilityEnabled,
                  })
                }
                className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  config.careerMobilityEnabled
                    ? 'bg-blue-50/60 border-blue-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Career Pathing &amp; Internal Mobility
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Targets employees with 1.5+ years without role progression
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                    config.careerMobilityEnabled
                      ? 'bg-blue-700 text-white'
                      : 'bg-white border border-slate-300'
                  }`}
                >
                  {config.careerMobilityEnabled && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
            <div>
              <div className="text-xs font-semibold text-slate-500 mb-3">
                Projected Turnover Impact
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600">Current Baseline Attrition</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {sim.baselineAttritionRate}% ({sim.baselineAnnualExits} exits)
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-500 rounded-full"
                      style={{ width: `${Math.min(100, sim.baselineAttritionRate * 2.6)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-800 font-medium">Projected Post-Action Rate</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-700">
                      {sim.projectedAttritionRate}% ({sim.projectedAnnualExits} exits)
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-200"
                      style={{ width: `${Math.min(100, sim.projectedAttritionRate * 2.6)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200">
              <div>
                <div className="text-xs text-slate-500">Employees Retained</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {sim.employeesRetained}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Avoided Replacement Cost</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                  {formatCurrency(sim.avoidedReplacementCost, currencyUnit, true)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Estimated Investment</div>
                <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
                  {formatCurrency(sim.grossInvestment, currencyUnit, true)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Net Savings &amp; ROI</div>
                <div
                  className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
                    sim.netSavings >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatCurrency(sim.netSavings, currencyUnit, true)} ({sim.roiMultiple}x)
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed pt-2 border-t border-slate-200/70">
              Scenario model estimate anchored to your filtered baseline ({sim.baselineAttritionRate}%
              attrition). Adjust sliders above to compare potential retention trade-offs.
            </p>
          </div>
        </div>
      </section>

      {/* Retention Decision Playbook */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Retention Decision Playbook
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {initiatives.length} initiatives ·{' '}
              {formatCurrency(totalPlaybookBudget, currencyUnit, true)} allocated · -
              {totalExpectedDrop.toFixed(1)} pts expected attrition impact
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm(!showNewForm)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {showNewForm ? 'Close Form' : 'New Retention Decision'}
          </button>
        </div>

        {showNewForm && (
          <form
            onSubmit={handleSubmitForm}
            className="my-5 p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2 lg:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initiative Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Q1 Sales Equity Band Reset"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  <option value="Cross-Department">Cross-Department</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Primary Lever
                </label>
                <select
                  value={lever}
                  onChange={(e) => setLever(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  <option value="Targeted Pay Adjustment">Targeted Pay Adjustment</option>
                  <option value="Workload Guardrails">Workload Guardrails</option>
                  <option value="Manager Coaching">Manager Coaching</option>
                  <option value="Career Pathing & Mobility">Career Pathing &amp; Mobility</option>
                  <option value="Stay Interviews">Stay Interviews</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Owner</label>
                <input
                  type="text"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Estimated Budget ({currencyUnit === 'INR_LAKH' ? 'INR Lakhs' : 'USD'})
                </label>
                <input
                  type="number"
                  min={0}
                  step={currencyUnit === 'INR_LAKH' ? 1 : 1000}
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Expected Attrition Drop (pts)
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={25}
                  step={0.1}
                  value={expectedReductionPct}
                  onChange={(e) => setExpectedReductionPct(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Quarter
                </label>
                <input
                  type="text"
                  value={targetQuarter}
                  onChange={(e) => setTargetQuarter(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Execution Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Success criteria, cohort scope, or manager checkpoint details"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                Add to Playbook
              </button>
            </div>
          </form>
        )}

        {initiatives.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              No retention initiatives logged yet
            </p>
            <p className="text-xs text-slate-500">
              Use the simulator above or create a new retention action to start tracking impact.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 mt-2">
            {initiatives.map((item) => {
              const statusColor =
                item.status === 'Implemented'
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                  : item.status === 'In Progress'
                  ? 'text-blue-700 bg-blue-50 border-blue-200'
                  : 'text-amber-800 bg-amber-50 border-amber-200';

              return (
                <div
                  key={item.id}
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">{item.department}</span>
                      <span>·</span>
                      <span>{item.lever}</span>
                      <span>·</span>
                      <span>{item.targetQuarter}</span>
                      <span>·</span>
                      <span>Owner: {item.owner}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
                    {item.notes && <p className="text-xs text-slate-600">{item.notes}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="text-right font-mono tabular-nums text-xs mr-2">
                      <div className="font-semibold text-slate-900">
                        {formatCurrency(item.estimatedCost, currencyUnit, true)}
                      </div>
                      <div className="text-emerald-700">-{item.expectedReductionPct} pts</div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onUpdateStatus(item.id, cycleStatus(item.status))}
                      title="Click to advance initiative status"
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${statusColor}`}
                    >
                      {item.status}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteInitiative(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
