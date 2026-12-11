import React, { useState } from 'react';
import {
  DepartmentSummary,
  ExitDriverPoint,
  MonthlyAttritionPoint,
} from '../types/hr';
import { AssociationBucket, AttritionAssociations } from '../utils/analytics';

interface MonthlyExitLineChartProps {
  monthly: MonthlyAttritionPoint[];
}

export const MonthlyExitLineChart: React.FC<MonthlyExitLineChartProps> = ({ monthly }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 760;
  const height = 270;
  const padLeft = 40;
  const padRight = 24;
  const padTop = 28;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxExits = Math.max(5, ...monthly.map((m) => m.totalExits));
  const yCeiling = Math.ceil(maxExits * 1.18);
  const stepX = monthly.length > 1 ? plotW / (monthly.length - 1) : plotW / 2;

  const points = monthly.map((m, i) => {
    const x = monthly.length === 1 ? padLeft + plotW / 2 : padLeft + i * stepX;
    const y = padTop + plotH - (m.totalExits / yCeiling) * plotH;
    const volY = padTop + plotH - (m.voluntaryExits / yCeiling) * plotH;
    return { x, y, volY, ...m };
  });

  const totalLinePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const volLinePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.volY.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${totalLinePath} L ${points[points.length - 1].x.toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Monthly Employee Exits (by Exit_Date)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Month-by-month headcount departures plotted chronologically from exit dates
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-slate-900 inline-block" />
            Total Exits
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-blue-600 inline-block border-b border-dashed border-blue-600" />
            Voluntary Exits
          </span>
        </div>
      </div>

      {monthly.every((m) => m.totalExits === 0) ? (
        <div className="py-12 text-center text-xs text-slate-500">
          No exit dates available for the current filter selection.
        </div>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label="Line chart of monthly employee exits"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="exitAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + plotH - t * plotH;
              const val = Math.round(t * yCeiling);
              return (
                <g key={t}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono tabular-nums"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#exitAreaGrad)" />}

            <path
              d={volLinePath}
              fill="none"
              stroke="#2563EB"
              strokeWidth="1.75"
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />

            <path
              d={totalLinePath}
              fill="none"
              stroke="#0F172A"
              strokeWidth="2.25"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {points.map((pt, i) => {
              const isHover = hoveredIdx === i;
              return (
                <g
                  key={pt.sortKey}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onClick={() => setHoveredIdx((prev) => (prev === i ? null : i))}
                  className="cursor-pointer"
                >
                  {/* Vertical hover guide */}
                  {isHover && (
                    <line
                      x1={pt.x}
                      y1={padTop}
                      x2={pt.x}
                      y2={padTop + plotH}
                      stroke="#94A3B8"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  )}
                  {/* Wide invisible hit column */}
                  <rect
                    x={pt.x - (monthly.length > 1 ? stepX / 2 : 25)}
                    y={padTop}
                    width={monthly.length > 1 ? stepX : 50}
                    height={plotH}
                    fill="transparent"
                  />
                  {/* Voluntary dot */}
                  <circle
                    cx={pt.x}
                    cy={pt.volY}
                    r={isHover ? 4 : 2.5}
                    fill="#2563EB"
                    stroke="#FFFFFF"
                    strokeWidth="1"
                  />
                  {/* Total dot */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHover ? 5.5 : 3.5}
                    fill={isHover ? '#DC2626' : '#0F172A'}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  {/* Data label above point */}
                  <text
                    x={pt.x}
                    y={pt.y - 9}
                    textAnchor="middle"
                    className={`text-[10px] font-mono tabular-nums ${
                      isHover ? 'fill-slate-900 font-bold' : 'fill-slate-600 font-medium'
                    }`}
                  >
                    {pt.totalExits}
                  </text>
                  {/* Month x-axis label */}
                  <text
                    x={pt.x}
                    y={height - 10}
                    textAnchor="middle"
                    className={`text-[10px] ${
                      isHover ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                    }`}
                  >
                    {pt.month}
                  </text>
                </g>
              );
            })}
          </svg>

          {hovered && (
            <div
              className="mt-3 flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
              aria-live="polite"
            >
              <span className="font-semibold text-slate-900">{hovered.month} Exits</span>
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                <span>
                  Total: <strong className="text-slate-900">{hovered.totalExits}</strong>
                </span>
                <span>
                  Voluntary: <strong className="text-blue-700">{hovered.voluntaryExits}</strong>
                </span>
                <span>
                  Involuntary: <strong className="text-slate-700">{hovered.involuntaryExits}</strong>
                </span>
                <span>
                  Monthly Rate: <strong className="text-slate-900">{hovered.monthlyRate}%</strong>
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

interface StayedVsLeftDonutChartProps {
  totalRecords: number;
  activeHeadcount: number;
  totalExits: number;
  voluntaryExits: number;
  involuntaryExits: number;
}

export const StayedVsLeftDonutChart: React.FC<StayedVsLeftDonutChartProps> = ({
  totalRecords,
  activeHeadcount,
  totalExits,
  voluntaryExits,
  involuntaryExits,
}) => {
  const [hoveredSegment, setHoveredSegment] = useState<'stayed' | 'left' | null>(null);

  const stayedPct = totalRecords ? Number(((activeHeadcount / totalRecords) * 100).toFixed(1)) : 0;
  const leftPct = totalRecords ? Number(((totalExits / totalRecords) * 100).toFixed(1)) : 0;

  const size = 196;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 72;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  const stayedLen = totalRecords ? (activeHeadcount / totalRecords) * circumference : 0;
  const leftLen = circumference - stayedLen;

  return (
    <div className="flex flex-col h-full justify-between">
      <div>
        <h3 className="text-base font-semibold text-slate-900">
          Workforce Retention Split
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Proportion of employees who stayed vs. employees who left
        </p>
      </div>

      <div className="my-4 flex flex-col items-center justify-center">
        <div className="relative w-[196px] h-[196px]">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="Donut chart of stayed vs left employees"
          >
            {/* Base track */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
            />
            {/* Stayed segment */}
            {activeHeadcount > 0 && (
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={hoveredSegment === 'stayed' ? '#1D4ED8' : '#2563EB'}
                strokeWidth={hoveredSegment === 'stayed' ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${stayedLen} ${circumference}`}
                strokeDashoffset={0}
                onMouseEnter={() => setHoveredSegment('stayed')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() =>
                  setHoveredSegment((prev) => (prev === 'stayed' ? null : 'stayed'))
                }
                className="cursor-pointer transition-all duration-150"
              />
            )}
            {/* Left segment */}
            {totalExits > 0 && (
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={hoveredSegment === 'left' ? '#B91C1C' : '#DC2626'}
                strokeWidth={hoveredSegment === 'left' ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${leftLen} ${circumference}`}
                strokeDashoffset={-stayedLen}
                onMouseEnter={() => setHoveredSegment('left')}
                onMouseLeave={() => setHoveredSegment(null)}
                onClick={() =>
                  setHoveredSegment((prev) => (prev === 'left' ? null : 'left'))
                }
                className="cursor-pointer transition-all duration-150"
              />
            )}
          </svg>

          {/* Center label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
            <span className="text-[11px] font-medium text-slate-500">
              {hoveredSegment === 'stayed'
                ? 'Stayed'
                : hoveredSegment === 'left'
                ? 'Left'
                : 'Attrition'}
            </span>
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {hoveredSegment === 'stayed'
                ? `${stayedPct}%`
                : `${leftPct}%`}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              {hoveredSegment === 'stayed'
                ? `${activeHeadcount.toLocaleString()} staff`
                : hoveredSegment === 'left'
                ? `${totalExits.toLocaleString()} exits`
                : `${totalRecords.toLocaleString()} total`}
            </span>
          </div>
        </div>
      </div>

      {/* Explicit Legend & Data Labels */}
      <div className="space-y-2.5 pt-3 border-t border-slate-100 text-xs">
        <div
          onMouseEnter={() => setHoveredSegment('stayed')}
          onMouseLeave={() => setHoveredSegment(null)}
          className="flex items-center justify-between gap-2 p-1.5 rounded hover:bg-slate-50 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 shrink-0" />
            Stayed (Attrition = No)
          </span>
          <span className="font-mono tabular-nums text-slate-900 font-semibold">
            {activeHeadcount.toLocaleString()} ({stayedPct}%)
          </span>
        </div>

        <div
          onMouseEnter={() => setHoveredSegment('left')}
          onMouseLeave={() => setHoveredSegment(null)}
          className="flex items-center justify-between gap-2 p-1.5 rounded hover:bg-slate-50 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-600 shrink-0" />
            Left (Attrition = Yes)
          </span>
          <span className="font-mono tabular-nums text-slate-900 font-semibold">
            {totalExits.toLocaleString()} ({leftPct}%)
          </span>
        </div>

        <div className="px-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
          Breakdown of exits: {voluntaryExits.toLocaleString()} Voluntary ·{' '}
          {involuntaryExits.toLocaleString()} Involuntary
        </div>
      </div>
    </div>
  );
};

interface DepartmentBarChartProps {
  departments: DepartmentSummary[];
  benchmarkRate: number;
  selectedDepartment?: string;
  onSelectDepartment: (dept: string) => void;
}

export const DepartmentBarChart: React.FC<DepartmentBarChartProps> = ({
  departments,
  benchmarkRate,
  selectedDepartment,
  onSelectDepartment,
}) => {
  const [hoveredDept, setHoveredDept] = useState<DepartmentSummary | null>(null);

  if (departments.length === 0) {
    return (
      <p className="text-xs text-slate-500 py-6 text-center">
        No departments match the current filter selection.
      </p>
    );
  }

  const width = 760;
  const height = 270;
  const padLeft = 44;
  const padRight = 20;
  const padTop = 26;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxRate = Math.max(benchmarkRate + 6, ...departments.map((d) => d.attritionRate), 25);
  const yCeiling = Math.ceil(maxRate / 5) * 5;
  const slot = plotW / departments.length;
  const barW = Math.min(54, slot * 0.56);
  const benchY = padTop + plotH - (benchmarkRate / yCeiling) * plotH;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Bar chart comparing attrition rates across departments"
        onMouseLeave={() => setHoveredDept(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + plotH - t * plotH;
          const val = Math.round(t * yCeiling);
          return (
            <g key={t}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#E2E8F0" />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {val}%
              </text>
            </g>
          );
        })}

        {/* Benchmark line */}
        <line
          x1={padLeft}
          y1={benchY}
          x2={width - padRight}
          y2={benchY}
          stroke="#64748B"
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />
        <text
          x={width - padRight}
          y={benchY - 6}
          textAnchor="end"
          className="fill-slate-500 text-[10px] font-medium"
        >
          Reference {benchmarkRate}%
        </text>

        {departments.map((d, i) => {
          const xCenter = padLeft + i * slot + slot / 2;
          const barH = (d.attritionRate / yCeiling) * plotH;
          const barY = padTop + plotH - barH;
          const isSelected = selectedDepartment === d.department;
          const isHover = hoveredDept?.department === d.department;

          const fill =
            d.severity === 'Critical'
              ? '#DC2626'
              : d.severity === 'Watch'
              ? '#D97706'
              : '#16A34A';

          const shortDept =
            d.department.length > 14 ? `${d.department.slice(0, 12)}…` : d.department;

          return (
            <g
              key={d.department}
              onMouseEnter={() => setHoveredDept(d)}
              onClick={() => onSelectDepartment(d.department)}
              className="cursor-pointer"
            >
              <rect
                x={padLeft + i * slot}
                y={padTop}
                width={slot}
                height={plotH}
                fill={isSelected || isHover ? 'rgba(37, 99, 235, 0.05)' : 'transparent'}
              />
              <rect
                x={xCenter - barW / 2}
                y={barY}
                width={barW}
                height={Math.max(2, barH)}
                rx="4"
                fill={fill}
                opacity={isHover || isSelected ? 1 : 0.88}
              />
              {/* Data label above bar */}
              <text
                x={xCenter}
                y={barY - 7}
                textAnchor="middle"
                className="fill-slate-900 text-[11px] font-mono font-semibold tabular-nums"
              >
                {d.attritionRate}%
              </text>
              {/* Department name */}
              <text
                x={xCenter}
                y={height - 20}
                textAnchor="middle"
                className={`text-[10.5px] ${
                  isHover || isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-700 font-medium'
                }`}
              >
                {shortDept}
              </text>
              {/* Count label */}
              <text
                x={xCenter}
                y={height - 6}
                textAnchor="middle"
                className="fill-slate-400 text-[9.5px] font-mono tabular-nums"
              >
                {d.exitsTotal}/{d.totalHeadcount}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" /> Critical (&ge;22%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" /> Watch (14–21.9%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> Nominal (&lt;14%)
          </span>
        </div>

        <span className="font-mono tabular-nums text-slate-600">
          {hoveredDept
            ? `${hoveredDept.department}: ${hoveredDept.exitsTotal} exits / ${hoveredDept.totalHeadcount} staff (${hoveredDept.voluntaryExits} voluntary)`
            : 'Hover or click any department bar to inspect'}
        </span>
      </div>
    </div>
  );
};

interface ExitDriversChartProps {
  drivers: ExitDriverPoint[];
}

export const ExitDriversChart: React.FC<ExitDriversChartProps> = ({ drivers }) => {
  if (drivers.length === 0) {
    return (
      <p className="text-sm text-slate-500 py-6 text-center">
        No exit interview records available for the selected filter.
      </p>
    );
  }

  const maxShare = Math.max(20, ...drivers.map((d) => d.sharePct));

  return (
    <div className="space-y-3.5">
      {drivers.map((driver, idx) => {
        const barPct = Math.min(100, (driver.sharePct / maxShare) * 100);
        return (
          <div key={driver.reason}>
            <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
              <span className="font-medium text-slate-800 truncate">
                {idx + 1}. {driver.reason}
              </span>
              <span className="font-mono tabular-nums text-slate-600 shrink-0">
                <strong className="text-slate-900">{driver.sharePct}%</strong> ({driver.count})
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  idx === 0 ? 'bg-blue-700' : idx === 1 ? 'bg-blue-500' : 'bg-slate-400'
                }`}
                style={{ width: `${Math.max(4, barPct)}%` }}
              />
            </div>
            {driver.regrettableCount > 0 && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                {driver.regrettableCount} regrettable high-performer{' '}
                {driver.regrettableCount === 1 ? 'loss' : 'losses'}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};

interface AssociationCardProps {
  title: string;
  subtitle: string;
  buckets: AssociationBucket[];
  emptyMessage?: string;
}

const AssociationCard: React.FC<AssociationCardProps> = ({
  title,
  subtitle,
  buckets,
  emptyMessage = 'Column not present in current dataset.',
}) => {
  const maxRate = Math.max(25, ...buckets.map((b) => b.attritionRate));
  const rates = buckets.map((b) => b.attritionRate);
  const spread =
    rates.length >= 2 ? Number((Math.max(...rates) - Math.min(...rates)).toFixed(1)) : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
          </div>
          {buckets.length >= 2 && (
            <span className="text-[11px] font-mono tabular-nums text-slate-600 shrink-0">
              {spread} pt spread
            </span>
          )}
        </div>

        {buckets.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">{emptyMessage}</p>
        ) : (
          <div className="space-y-2.5">
            {buckets.map((b) => {
              const barPct = Math.min(100, (b.attritionRate / maxRate) * 100);
              const colorClass =
                b.attritionRate >= 28
                  ? 'bg-red-600'
                  : b.attritionRate >= 18
                  ? 'bg-amber-600'
                  : 'bg-blue-600';

              return (
                <div key={b.label}>
                  <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                    <span className="font-medium text-slate-800 truncate">
                      {b.label}
                      {b.sublabel ? (
                        <span className="text-slate-400 font-normal"> · {b.sublabel}</span>
                      ) : null}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      <strong className="text-slate-900">{b.attritionRate}%</strong>{' '}
                      <span className="text-[11px] text-slate-400">
                        ({b.exits}/{b.total})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${colorClass} transition-all duration-200`}
                      style={{ width: `${Math.max(2, barPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface AttritionAssociationsSectionProps {
  associations: AttritionAssociations;
}

export const AttritionAssociationsSection: React.FC<AttritionAssociationsSectionProps> = ({
  associations,
}) => {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Workforce Factor Associations with Attrition
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Actual attrition rates across overtime, satisfaction, manager ratings, salary, tenure,
            and promotion recency. Observed associations do not prove causation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-red-600 inline-block" /> &ge;28%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-amber-600 inline-block" /> 18–27.9%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-blue-600 inline-block" /> &lt;18%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <AssociationCard
          title="Overtime"
          subtitle="Attrition rate by overtime status (Yes vs. No)"
          buckets={associations.overtime}
        />
        <AssociationCard
          title="Job Satisfaction"
          subtitle="Attrition rate across 1–5 employee satisfaction ratings"
          buckets={associations.jobSatisfaction}
        />
        <AssociationCard
          title="Manager Rating"
          subtitle="Attrition rate across 1–5 manager rating tiers"
          buckets={associations.managerRating}
          emptyMessage="Manager_Rating column not included in this file."
        />
        <AssociationCard
          title="Annual Salary"
          subtitle="Attrition rate across actual compensation quartiles"
          buckets={associations.annualSalary}
        />
        <AssociationCard
          title="Employee Tenure"
          subtitle="Attrition rate across tenure duration bands"
          buckets={associations.tenure}
        />
        <AssociationCard
          title="Years Since Promotion"
          subtitle="Attrition rate by time elapsed since last promotion"
          buckets={associations.yearsSincePromotion}
        />
      </div>
    </section>
  );
};
