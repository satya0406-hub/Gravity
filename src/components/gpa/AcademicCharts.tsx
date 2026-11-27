import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import {
  SemesterRecord,
  SubjectCalculationResult,
  calculateOverallCgpa,
} from '../../lib/gpaCalculatorEngine';

interface SemesterTrendChartProps {
  semesters: SemesterRecord[];
  scaleMax: 10 | 4;
  compact?: boolean;
  onAction?: () => void;
  actionLabel?: string;
}

/**
 * Plots each recorded semester's SGPA alongside the running credit-weighted CGPA.
 * Uses only real user semester records and the existing calculateOverallCgpa engine.
 */
export function SemesterTrendChart({
  semesters,
  scaleMax,
  compact = false,
  onAction,
  actionLabel = 'Add Semesters',
}: SemesterTrendChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const points = useMemo(() => {
    return semesters.map((sem, idx) => {
      const running = calculateOverallCgpa(semesters.slice(0, idx + 1));
      return {
        id: sem.id,
        label: sem.semesterName,
        shortLabel:
          sem.semesterName.length > 10
            ? sem.semesterName.replace(/Semester\s*/i, 'Sem ').slice(0, 10)
            : sem.semesterName,
        sgpa: Math.max(0, Math.min(scaleMax, sem.sgpa)),
        rawSgpa: sem.sgpa,
        runningCgpa: Math.max(0, Math.min(scaleMax, running.cgpa)),
        credits: sem.totalCredits,
      };
    });
  }, [semesters, scaleMax]);

  if (points.length === 0) {
    return (
      <div className="p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl flex flex-col justify-between min-h-[260px]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-sans font-semibold text-white">
              Semester GPA Progression
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Term SGPA vs. cumulative CGPA trajectory
            </p>
          </div>
          <TrendingUp className="w-4 h-4 text-slate-500 shrink-0" />
        </div>

        <div className="my-6 py-6 px-4 text-center rounded-xl border border-dashed border-white/[0.08] bg-[#060913]/60 space-y-2">
          <p className="text-sm font-medium text-slate-200">
            No semester history recorded yet
          </p>
          <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
            Log completed semesters in CGPA Records to visualize your SGPA and cumulative CGPA trend.
          </p>
          {onAction && (
            <button
              type="button"
              onClick={onAction}
              className="mt-2 h-9 px-4 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-slate-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  // SVG chart geometry
  const width = 560;
  const height = compact ? 205 : 235;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yTicks =
    scaleMax === 10 ? [0, 2.5, 5, 7.5, 10] : [0, 1, 2, 3, 4];

  const getY = (val: number) =>
    padTop + plotH - (Math.max(0, Math.min(scaleMax, val)) / scaleMax) * plotH;

  const stepX = points.length > 1 ? plotW / points.length : plotW;
  const getX = (idx: number) => padLeft + stepX * idx + stepX / 2;
  const barW = Math.min(34, Math.max(14, stepX * 0.42));

  const cgpaPath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(pt.runningCgpa).toFixed(1)}`)
    .join(' ');

  const cgpaAreaPath =
    points.length > 1
      ? `${cgpaPath} L ${getX(points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const activePoint =
    hoveredIndex !== null && points[hoveredIndex]
      ? points[hoveredIndex]
      : points[points.length - 1];

  const latest = points[points.length - 1];
  const previous = points.length > 1 ? points[points.length - 2] : null;
  const delta = previous ? latest.rawSgpa - previous.rawSgpa : null;

  return (
    <div className="p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-sans font-semibold text-white">
            Semester GPA Progression
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {activePoint.label} · SGPA{' '}
            <span className="text-blue-300 font-mono font-semibold">
              {activePoint.rawSgpa.toFixed(2)}
            </span>{' '}
            · Running CGPA{' '}
            <span className="text-emerald-300 font-mono font-semibold">
              {activePoint.runningCgpa.toFixed(2)}
            </span>{' '}
            · {activePoint.credits} cr
          </p>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-brand-blue/70" aria-hidden="true" />
            Term SGPA
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-400 rounded-full" aria-hidden="true" />
            Cumulative CGPA
          </span>
          {delta !== null && (
            <span
              className={`font-mono font-semibold tabular-nums ${
                delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)}
            </span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[320px] select-none"
          role="img"
          aria-label="Semester SGPA and running CGPA progression chart"
        >
          <defs>
            <linearGradient id="cgpaAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map(tick => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {scaleMax === 10 ? tick.toFixed(tick % 1 === 0 ? 0 : 1) : tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Subtle CGPA Area Fill */}
          {cgpaAreaPath && <path d={cgpaAreaPath} fill="url(#cgpaAreaGrad)" />}

          {/* Term SGPA Bars */}
          {points.map((pt, idx) => {
            const cx = getX(idx);
            const barY = getY(pt.sgpa);
            const barH = Math.max(2, padTop + plotH - barY);
            const isHovered = hoveredIndex === idx;

            return (
              <g
                key={pt.id}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                {/* Invisible hit target column */}
                <rect
                  x={cx - stepX / 2}
                  y={padTop}
                  width={stepX}
                  height={plotH + padBottom}
                  fill="transparent"
                />
                <rect
                  x={cx - barW / 2}
                  y={barY}
                  width={barW}
                  height={barH}
                  rx={5}
                  fill={isHovered ? '#3b82f6' : 'rgba(37, 99, 235, 0.45)'}
                  stroke={isHovered ? '#60a5fa' : 'rgba(59, 130, 246, 0.55)'}
                  strokeWidth={1}
                />
                <text
                  x={cx}
                  y={Math.max(padTop + 10, barY - 6)}
                  textAnchor="middle"
                  className={`text-[10px] font-mono ${
                    isHovered ? 'fill-white font-bold' : 'fill-slate-400'
                  }`}
                >
                  {pt.rawSgpa.toFixed(2)}
                </text>
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-sans ${
                    isHovered ? 'fill-white font-semibold' : 'fill-slate-400'
                  }`}
                >
                  {pt.shortLabel}
                </text>
              </g>
            );
          })}

          {/* Running CGPA Line */}
          {points.length > 1 && (
            <path
              d={cgpaPath}
              fill="none"
              stroke="#34d399"
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Running CGPA Data Nodes */}
          {points.map((pt, idx) => {
            const cx = getX(idx);
            const cy = getY(pt.runningCgpa);
            const isHovered = hoveredIndex === idx;
            return (
              <circle
                key={`node-${pt.id}`}
                cx={cx}
                cy={cy}
                r={isHovered ? 5 : 3.5}
                fill="#0b101f"
                stroke="#34d399"
                strokeWidth={2.2}
                pointerEvents="none"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

interface SubjectPerformanceChartProps {
  subjectResults: SubjectCalculationResult[];
  subjectColors?: Record<string, string>;
  scaleMax: 10 | 4;
  onAction?: () => void;
  actionLabel?: string;
}

/**
 * Displays horizontal subject-wise grade point performance and credit weight share.
 * Computed strictly from real subject calculation results.
 */
export function SubjectPerformanceChart({
  subjectResults,
  subjectColors = {},
  scaleMax,
  onAction,
  actionLabel = 'Add Subject',
}: SubjectPerformanceChartProps) {
  const totalCredits = useMemo(
    () => subjectResults.reduce((acc, s) => acc + (s.credits || 0), 0),
    [subjectResults]
  );

  if (subjectResults.length === 0) {
    return (
      <div className="p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl flex flex-col justify-between min-h-[260px]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-sans font-semibold text-white">
              Subject Performance &amp; Credits
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Grade point breakdown per enrolled course
            </p>
          </div>
          <BarChart3 className="w-4 h-4 text-slate-500 shrink-0" />
        </div>

        <div className="my-6 py-6 px-4 text-center rounded-xl border border-dashed border-white/[0.08] bg-[#060913]/60 space-y-2">
          <p className="text-sm font-medium text-slate-200">
            No enrolled subjects yet
          </p>
          <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
            Add courses with marks or letter grades to view subject-wise grade points and credit distribution.
          </p>
          {onAction && (
            <button
              type="button"
              onClick={onAction}
              className="mt-2 h-9 px-4 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-slate-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-sans font-semibold text-white">
            Subject Performance &amp; Credits
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {subjectResults.length} {subjectResults.length === 1 ? 'course' : 'courses'} · {totalCredits} total credits
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
          / {scaleMax.toFixed(1)} GP
        </span>
      </div>

      {/* Horizontal Subject Grade Point Bars */}
      <div className="space-y-3">
        {subjectResults.map(sub => {
          const ratio = Math.min(100, Math.max(0, (sub.gradePoint / scaleMax) * 100));
          const barColor = subjectColors[sub.id] || '#3b82f6';
          return (
            <div key={sub.id} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="font-medium text-slate-100 truncate">
                    {sub.name || 'Untitled Course'}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                    {sub.credits} cr
                  </span>
                </div>
                <div className="flex items-baseline gap-2 font-mono tabular-nums shrink-0">
                  <span className="text-slate-400 text-[11px]">
                    {sub.evaluationMode === 'components' && sub.isValid
                      ? `${sub.percentage.toFixed(1)}%`
                      : ''}
                  </span>
                  <span className="font-semibold text-white">
                    {sub.isValid ? sub.grade : '—'}
                  </span>
                  <span className="text-emerald-400 font-semibold w-10 text-right">
                    {sub.isValid ? sub.gradePoint.toFixed(1) : '0.0'}
                  </span>
                </div>
              </div>

              <div className="w-full h-2 bg-[#060913] rounded-full overflow-hidden border border-white/[0.05]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${sub.isValid ? ratio : 0}%`,
                    backgroundColor: sub.isValid ? barColor : '#475569',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Credit Distribution Stacked Strip */}
      {totalCredits > 0 && (
        <div className="pt-3 border-t border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Credit Load Distribution</span>
            <span className="font-mono tabular-nums">{totalCredits} credits</span>
          </div>
          <div className="w-full h-2.5 rounded-full overflow-hidden flex gap-0.5 bg-[#060913]">
            {subjectResults.map(sub => {
              const share = (sub.credits / totalCredits) * 100;
              const color = subjectColors[sub.id] || '#3b82f6';
              return (
                <div
                  key={`cr-${sub.id}`}
                  style={{ width: `${share}%`, backgroundColor: color }}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                  title={`${sub.name}: ${sub.credits} credits (${share.toFixed(0)}%)`}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
