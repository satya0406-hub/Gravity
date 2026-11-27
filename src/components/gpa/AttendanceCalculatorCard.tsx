import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Info,
  Plus,
  RotateCcw,
  BookOpen,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';
import {
  calculateAttendanceMetrics,
  AttendanceCalculationResult,
  SubjectCourse,
} from '../../lib/gpaCalculatorEngine';

interface AttendanceCalculatorCardProps {
  conducted: number;
  present: number;
  targetPercent: number;
  subjects?: SubjectCourse[];
  onChangeConducted: (val: number) => void;
  onChangePresent: (val: number) => void;
  onChangeTargetPercent: (val: number) => void;
  onUpdateSubjectAttendance?: (subjectId: string, conducted: number, present: number) => void;
  onNavigateToPrediction?: () => void;
  onReset: () => void;
}

export function AttendanceCalculatorCard({
  conducted,
  present,
  targetPercent,
  subjects = [],
  onChangeConducted,
  onChangePresent,
  onChangeTargetPercent,
  onUpdateSubjectAttendance,
  onNavigateToPrediction,
  onReset,
}: AttendanceCalculatorCardProps) {
  const [showFormula, setShowFormula] = useState(false);

  // Compute live metrics for overall attendance (engine untouched)
  const metrics: AttendanceCalculationResult = calculateAttendanceMetrics(
    conducted,
    present,
    targetPercent
  );
  const targetPresets = [75, 80, 85, 90];

  const handleQuickSubjectAction = (subject: SubjectCourse, type: 'present' | 'absent') => {
    if (!onUpdateSubjectAttendance) return;
    const currentConducted = subject.attendance?.conducted || 0;
    const currentPresent = subject.attendance?.present || 0;

    if (type === 'present') {
      onUpdateSubjectAttendance(subject.id, currentConducted + 1, currentPresent + 1);
    } else {
      onUpdateSubjectAttendance(subject.id, currentConducted + 1, currentPresent);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. OVERALL ATTENDANCE SUMMARY CARD */}
      <section className="p-5 sm:p-7 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-400 block">
              Overall Attendance
            </span>
            <div className="flex items-baseline gap-3 mt-1.5 flex-wrap tabular-nums">
              <span className="text-4xl sm:text-5xl font-mono font-bold text-white tracking-tight">
                {metrics.isValid ? `${metrics.percentage}%` : '—'}
              </span>
              <span
                className={`text-xs font-semibold ${
                  !metrics.isValid
                    ? 'text-slate-400'
                    : metrics.percentage >= targetPercent
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {metrics.isValid
                  ? metrics.percentage >= targetPercent
                    ? `On track (≥ ${targetPercent}%)`
                    : `Below ${targetPercent}% target`
                  : 'No classes recorded'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 max-w-xl leading-relaxed">
              {metrics.message}
            </p>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="h-9 px-3.5 bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 rounded-xl text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {/* Inline Validation Warning if invalid */}
        {!metrics.isValid && metrics.errorMessage && conducted > 0 && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{metrics.errorMessage}</span>
          </div>
        )}

        {/* Progress Bar with Target Threshold Marker */}
        <div className="space-y-2">
          <div className="relative w-full bg-[#060913] rounded-full h-3 overflow-hidden border border-white/[0.07]">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                metrics.percentage >= targetPercent ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, metrics.percentage))}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10"
              style={{ left: `${targetPercent}%` }}
              title={`Target: ${targetPercent}%`}
            />
          </div>
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>0%</span>
            <span className="text-amber-300 font-medium">Target {targetPercent}%</span>
            <span>100%</span>
          </div>
        </div>

        {/* Target Selector & Missable / Required Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-4 bg-[#060913] border border-white/[0.07] rounded-xl space-y-2.5">
            <span className="text-xs font-medium text-slate-400 block">
              Target Threshold
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {targetPresets.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeTargetPercent(preset)}
                  className={`h-9 rounded-lg text-xs font-mono font-semibold tabular-nums border transition-colors cursor-pointer ${
                    targetPercent === preset
                      ? 'bg-brand-blue text-white border-blue-400'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white hover:border-white/20'
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 bg-[#060913] border border-white/[0.07] rounded-xl">
            <span className="text-xs font-medium text-slate-400 block">
              Safe to Miss
            </span>
            <span className="text-2xl font-mono font-bold text-emerald-400 tabular-nums block mt-1">
              {metrics.canMissClasses}{' '}
              <span className="text-xs font-sans font-medium text-slate-400">
                {metrics.canMissClasses === 1 ? 'class' : 'classes'}
              </span>
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">
              While staying ≥ {targetPercent}%
            </span>
          </div>

          <div className="p-4 bg-[#060913] border border-white/[0.07] rounded-xl">
            <span className="text-xs font-medium text-slate-400 block">
              Required Next
            </span>
            <span className="text-2xl font-mono font-bold text-rose-400 tabular-nums block mt-1">
              {metrics.neededClasses}{' '}
              <span className="text-xs font-sans font-medium text-slate-400">
                {metrics.neededClasses === 1 ? 'class' : 'classes'}
              </span>
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Consecutive attendances needed
            </span>
          </div>
        </div>

        {/* Editable Counters & One-Tap Logging */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-5 border-t border-white/[0.06]">
          <div className="grid grid-cols-3 gap-3 sm:max-w-md w-full text-xs tabular-nums">
            <div>
              <label
                htmlFor="att-conducted-input"
                className="block text-[11px] font-medium text-slate-400 mb-1"
              >
                Conducted
              </label>
              <input
                id="att-conducted-input"
                type="number"
                min={0}
                value={conducted}
                onChange={e => onChangeConducted(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-10 px-3 bg-[#060913] border border-white/10 rounded-xl text-white font-mono font-semibold text-sm tabular-nums focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
              />
            </div>
            <div>
              <label
                htmlFor="att-present-input"
                className="block text-[11px] font-medium text-slate-400 mb-1"
              >
                Attended
              </label>
              <input
                id="att-present-input"
                type="number"
                min={0}
                max={conducted}
                value={present}
                onChange={e => onChangePresent(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-10 px-3 bg-[#060913] border border-white/10 rounded-xl text-emerald-400 font-mono font-semibold text-sm tabular-nums focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
              />
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-400 mb-1">
                Missed
              </span>
              <div className="h-10 px-3 bg-[#060913]/60 border border-white/[0.06] rounded-xl flex items-center font-mono font-semibold text-sm text-rose-400 tabular-nums">
                {Math.max(0, conducted - present)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                onChangeConducted(conducted + 1);
                onChangePresent(present + 1);
              }}
              className="h-10 px-4 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Attended Class</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeConducted(conducted + 1);
              }}
              className="h-10 px-4 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Missed Class</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. PER-SUBJECT ATTENDANCE BREAKDOWN */}
      <section className="p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-brand-accent" />
            <h3 className="text-base font-sans font-semibold text-white">
              Subject Attendance
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}
          </span>
        </div>

        {subjects.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-xl border border-dashed border-white/15 bg-white/[0.015] space-y-1.5">
            <p className="text-sm font-medium text-slate-200">No subjects added yet</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Add subjects in the Academics tab to track course-by-course attendance.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {subjects.map(sub => {
              const subConducted = sub.attendance?.conducted || 0;
              const subPresent = sub.attendance?.present || 0;
              const subMetrics = calculateAttendanceMetrics(
                subConducted,
                subPresent,
                targetPercent
              );
              const isSafe = subMetrics.isValid && subMetrics.percentage >= targetPercent;

              return (
                <div
                  key={sub.id}
                  className="p-4 bg-[#060913] border border-white/[0.07] rounded-xl hover:border-white/[0.14] transition-colors space-y-3 min-w-0"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0 self-center"
                        style={{ backgroundColor: sub.color || '#38bdf8' }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-white truncate">
                        {sub.name}
                      </span>
                      {sub.code && (
                        <span className="text-xs font-mono text-slate-500 shrink-0">
                          {sub.code}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span
                        className={`text-sm font-mono font-bold tabular-nums ${
                          !subMetrics.isValid
                            ? 'text-slate-400'
                            : isSafe
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {subMetrics.isValid ? `${subMetrics.percentage}%` : '0%'}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickSubjectAction(sub, 'present')}
                          className="h-9 px-3 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                          title="Log Present"
                        >
                          +1 Present
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickSubjectAction(sub, 'absent')}
                          className="h-9 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                          title="Log Missed"
                        >
                          +1 Missed
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Subject Progress Bar */}
                  <div className="relative w-full bg-[#0b101f] rounded-full h-2 overflow-hidden border border-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isSafe ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      style={{
                        width: `${
                          subMetrics.isValid
                            ? Math.min(100, Math.max(0, subMetrics.percentage))
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                    <span>
                      {subPresent} / {subConducted} attended
                    </span>
                    <span>
                      {subMetrics.canMissClasses > 0
                        ? `Can miss ${subMetrics.canMissClasses}`
                        : subMetrics.neededClasses > 0
                        ? `Need ${subMetrics.neededClasses} next`
                        : 'On track'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. SINGLE CLEAN LINK TO PREDICTION SIMULATOR */}
      {onNavigateToPrediction && (
        <button
          type="button"
          onClick={onNavigateToPrediction}
          className="w-full flex items-center justify-between gap-4 p-4 sm:p-5 bg-[#0b101f]/90 hover:bg-[#0e1529] border border-white/[0.08] hover:border-brand-blue/35 rounded-2xl transition-colors cursor-pointer group text-left"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brand-blue/15 text-blue-400 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white group-hover:text-blue-300 transition-colors">
                Simulate Bunks, Holidays & Exam Targets
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Open the Prediction Simulator to test missed classes and holiday adjustments in real time.
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-300 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      )}

      {/* 4. FORMULA EXPLANATION */}
      <div className="p-5 bg-[#0b101f]/75 border border-white/[0.08] rounded-2xl">
        <button
          type="button"
          onClick={() => setShowFormula(!showFormula)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-sky-400" />
            Attendance Calculation Breakdown
          </span>
          {showFormula ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        <AnimatePresence>
          {showFormula && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden pt-3"
            >
              <p className="font-mono text-xs text-sky-300 bg-[#060913] p-3.5 rounded-xl border border-white/[0.06] leading-relaxed tabular-nums">
                {metrics.detailedAnalysis}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
