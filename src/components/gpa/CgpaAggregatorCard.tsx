import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  GraduationCap,
  Plus,
  Trash2,
  RotateCcw,
  AlertCircle,
  Save,
  Loader2,
  Info,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';
import {
  SemesterRecord,
  calculateOverallCgpa,
  getEquivalentPercentageString,
} from '../../lib/gpaCalculatorEngine';
import { SemesterTrendChart } from './AcademicCharts';

interface CgpaAggregatorCardProps {
  semesters: SemesterRecord[];
  scaleMax: 10 | 4;
  onAddSemester: (sem: Omit<SemesterRecord, 'id'>) => void;
  onRemoveSemester: (id: string) => void;
  onClearSemesters: () => void;
  onSaveCgpa?: () => void;
  onNavigateToPrediction?: () => void;
  saving?: boolean;
}

export function CgpaAggregatorCard({
  semesters,
  scaleMax,
  onAddSemester,
  onRemoveSemester,
  onClearSemesters,
  onSaveCgpa,
  onNavigateToPrediction,
  saving = false,
}: CgpaAggregatorCardProps) {
  const [semNameInput, setSemNameInput] = useState('');
  const [semSgpaInput, setSemSgpaInput] = useState<string>(scaleMax === 10 ? '8.50' : '3.50');
  const [semCreditsInput, setSemCreditsInput] = useState<string>('22');
  const [formError, setFormError] = useState<string | null>(null);
  const [showFormula, setShowFormula] = useState(false);

  // Compute CGPA (engine untouched)
  const cgpaResult = calculateOverallCgpa(semesters);
  const equivalentPct = getEquivalentPercentageString(cgpaResult.cgpa, scaleMax);

  // Real derived semester comparison stats (no fabricated values)
  const semesterAnalytics = useMemo(() => {
    if (semesters.length === 0) {
      return null;
    }

    let best = semesters[0];
    let lowest = semesters[0];
    const runningCgpas: number[] = [];

    semesters.forEach((sem, idx) => {
      if (sem.sgpa > best.sgpa) best = sem;
      if (sem.sgpa < lowest.sgpa) lowest = sem;
      runningCgpas.push(calculateOverallCgpa(semesters.slice(0, idx + 1)).cgpa);
    });

    const latestDelta =
      semesters.length > 1
        ? semesters[semesters.length - 1].sgpa - semesters[semesters.length - 2].sgpa
        : null;

    return { best, lowest, runningCgpas, latestDelta };
  }, [semesters]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSgpa = Number(semSgpaInput);
    const parsedCredits = Number(semCreditsInput);

    if (!Number.isFinite(parsedSgpa) || parsedSgpa < 0 || parsedSgpa > scaleMax) {
      setFormError(`Term SGPA must be between 0.00 and ${scaleMax.toFixed(2)}.`);
      return;
    }
    if (!Number.isFinite(parsedCredits) || parsedCredits < 1 || parsedCredits > 60) {
      setFormError('Semester credits must be between 1 and 60.');
      return;
    }

    setFormError(null);
    const name = semNameInput.trim() || `Semester ${semesters.length + 1}`;

    onAddSemester({
      semesterName: name,
      sgpa: parsedSgpa,
      totalCredits: Math.round(parsedCredits),
    });

    setSemNameInput('');
  };

  return (
    <div className="space-y-6">
      {/* Top 3-Stat Semester Comparison Strip (when user has real semesters) */}
      {semesterAnalytics && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl">
            <span className="text-xs text-slate-400 block">Highest Term SGPA</span>
            <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
              <span className="text-2xl font-mono font-bold text-emerald-400">
                {semesterAnalytics.best.sgpa.toFixed(2)}
              </span>
              <span className="text-xs text-slate-400 truncate">
                {semesterAnalytics.best.semesterName}
              </span>
            </div>
          </div>

          <div className="p-4 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl">
            <span className="text-xs text-slate-400 block">Cumulative Credits</span>
            <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
              <span className="text-2xl font-mono font-bold text-white">
                {cgpaResult.totalCredits}
              </span>
              <span className="text-xs text-slate-400">
                across {semesters.length} {semesters.length === 1 ? 'term' : 'terms'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl">
            <span className="text-xs text-slate-400 block">Latest Term Change</span>
            <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
              <span
                className={`text-2xl font-mono font-bold ${
                  semesterAnalytics.latestDelta === null
                    ? 'text-slate-400'
                    : semesterAnalytics.latestDelta >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {semesterAnalytics.latestDelta === null
                  ? '—'
                  : semesterAnalytics.latestDelta >= 0
                  ? `+${semesterAnalytics.latestDelta.toFixed(2)}`
                  : semesterAnalytics.latestDelta.toFixed(2)}
              </span>
              <span className="text-xs text-slate-400">
                {semesterAnalytics.latestDelta === null ? 'Add 2+ terms' : 'vs. previous term'}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Chart, Add Semester Form & Academic Ledger */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Semester Progression Chart */}
          <SemesterTrendChart semesters={semesters} scaleMax={scaleMax} />

          {/* Add Semester Form */}
          <section className="p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-5 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-sans font-semibold text-white">
                    Add Completed Semester
                  </h3>
                  <p className="text-xs text-slate-400">
                    Record each semester&apos;s SGPA and total credits for credit-weighted CGPA.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                {scaleMax.toFixed(1)} Scale
              </span>
            </div>

            {formError && (
              <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
              <div className="sm:col-span-5">
                <label
                  htmlFor="cgpa-sem-name"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Semester Title
                </label>
                <input
                  id="cgpa-sem-name"
                  type="text"
                  value={semNameInput}
                  onChange={e => setSemNameInput(e.target.value)}
                  placeholder={`e.g. Semester ${semesters.length + 1}`}
                  className="w-full h-11 px-3.5 bg-[#060913] border border-white/10 rounded-xl text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-colors"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cgpa-sem-sgpa"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Term SGPA
                </label>
                <input
                  id="cgpa-sem-sgpa"
                  type="number"
                  step="0.01"
                  min="0"
                  max={scaleMax}
                  value={semSgpaInput}
                  onChange={e => {
                    setSemSgpaInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full h-11 px-3 bg-[#060913] border border-white/10 rounded-xl text-white font-mono font-semibold tabular-nums text-sm focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-colors"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cgpa-sem-credits"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Credits
                </label>
                <input
                  id="cgpa-sem-credits"
                  type="number"
                  min="1"
                  max="60"
                  value={semCreditsInput}
                  onChange={e => {
                    setSemCreditsInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full h-11 px-3 bg-[#060913] border border-white/10 rounded-xl text-white font-mono font-semibold tabular-nums text-sm focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-colors"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full h-11 px-4 bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm text-white rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Semester</span>
                </button>
              </div>
            </form>
          </section>

          {/* Recorded Semesters Academic Transcript Table / Mobile Cards */}
          <section className="p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div>
                <h3 className="text-base font-sans font-semibold text-white">
                  Semester Academic Record
                </h3>
                <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                  {semesters.length} {semesters.length === 1 ? 'term' : 'terms'} · {cgpaResult.totalCredits} cumulative credits
                </p>
              </div>
              {semesters.length > 0 && (
                <button
                  type="button"
                  onClick={onClearSemesters}
                  className="h-9 px-3 rounded-xl border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}
            </div>

            {semesters.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-xl border border-dashed border-white/15 bg-white/[0.015] space-y-2">
                <AlertCircle className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-200">No semesters recorded yet</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Add your completed semester SGPAs and credit totals above to calculate your cumulative CGPA automatically.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="block sm:hidden space-y-2.5">
                  {semesters.map((sem, idx) => {
                    const runningCgpa = semesterAnalytics?.runningCgpas[idx] ?? sem.sgpa;
                    return (
                      <div
                        key={sem.id}
                        className="p-4 bg-[#060913] border border-white/[0.07] rounded-xl flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <h4 className="font-sans font-semibold text-sm text-white truncate">
                            {sem.semesterName}
                          </h4>
                          <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums flex-wrap">
                            <span className="text-blue-300 font-semibold">
                              SGPA {sem.sgpa.toFixed(2)}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-emerald-400 font-semibold">
                              CGPA {runningCgpa.toFixed(2)}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-slate-300">{sem.totalCredits} cr</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveSemester(sem.id)}
                          className="h-9 w-9 inline-flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer shrink-0"
                          title="Remove Semester"
                          aria-label={`Remove ${sem.semesterName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Academic Ledger Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                        <th className="py-3 pl-2">Semester</th>
                        <th className="py-3 text-right">Credits</th>
                        <th className="py-3 text-right">Term SGPA</th>
                        <th className="py-3 text-right">Running CGPA</th>
                        <th className="py-3 text-right">Weighted Pts</th>
                        <th className="py-3 text-right pr-2 w-14">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {semesters.map((sem, idx) => {
                        const runningCgpa = semesterAnalytics?.runningCgpas[idx] ?? sem.sgpa;
                        return (
                          <tr key={sem.id} className="hover:bg-white/[0.025] transition-colors">
                            <td className="py-3.5 pl-2 font-medium text-white">
                              {sem.semesterName}
                            </td>
                            <td className="py-3.5 text-right font-mono text-slate-300 tabular-nums">
                              {sem.totalCredits}
                            </td>
                            <td className="py-3.5 text-right font-mono font-semibold text-blue-300 tabular-nums">
                              {sem.sgpa.toFixed(2)}
                            </td>
                            <td className="py-3.5 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                              {runningCgpa.toFixed(2)}
                            </td>
                            <td className="py-3.5 text-right font-mono text-slate-400 tabular-nums">
                              {(sem.totalCredits * sem.sgpa).toFixed(1)}
                            </td>
                            <td className="py-3.5 text-right pr-2">
                              <button
                                type="button"
                                onClick={() => onRemoveSemester(sem.id)}
                                className="h-8 w-8 inline-flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Remove Semester"
                                aria-label={`Remove ${sem.semesterName}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-white/10 bg-white/[0.02] text-xs font-mono tabular-nums">
                        <td className="py-3 pl-2 font-sans font-semibold text-slate-200">
                          Cumulative Summary
                        </td>
                        <td className="py-3 text-right font-semibold text-white">
                          {cgpaResult.totalCredits}
                        </td>
                        <td className="py-3 text-right text-slate-500">—</td>
                        <td className="py-3 text-right font-bold text-emerald-400">
                          {cgpaResult.cgpa.toFixed(2)}
                        </td>
                        <td className="py-3 text-right font-semibold text-slate-300">
                          {cgpaResult.totalWeightedPoints.toFixed(1)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right Column: Sticky CGPA Result Summary */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="p-6 bg-[#0b101f]/95 border border-white/10 rounded-2xl flex flex-col items-center text-center">
            <div className="w-full flex items-center justify-between mb-5">
              <h3 className="text-sm font-sans font-semibold text-slate-100">
                Cumulative CGPA
              </h3>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {scaleMax.toFixed(1)} Scale
              </span>
            </div>

            {/* SVG Progress Gauge */}
            <div className="relative w-44 h-44 mb-6 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  className="stroke-white/[0.07]"
                  strokeWidth="7.5"
                  fill="transparent"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  className="stroke-emerald-400 transition-all duration-500"
                  strokeWidth="7.5"
                  fill="transparent"
                  strokeDasharray={263.8}
                  strokeDashoffset={263.8 - 263.8 * Math.min(1, cgpaResult.cgpa / scaleMax)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute flex flex-col items-center tabular-nums">
                <span className="text-4xl font-mono font-bold text-white tracking-tight">
                  {cgpaResult.isValid ? cgpaResult.cgpa.toFixed(2) : '—'}
                </span>
                <span className="text-xs text-slate-400 font-medium mt-1">
                  out of {scaleMax.toFixed(1)}
                </span>
              </div>
            </div>

            {/* Key Summary Metrics */}
            <div className="grid grid-cols-2 gap-3 w-full mb-4">
              <div className="p-3.5 bg-[#060913] border border-white/[0.07] rounded-xl text-left">
                <span className="block text-xs text-slate-400 mb-1">Total Credits</span>
                <span className="text-lg font-mono font-bold text-white tabular-nums">
                  {cgpaResult.totalCredits}
                </span>
              </div>

              <div className="p-3.5 bg-[#060913] border border-white/[0.07] rounded-xl text-left">
                <span className="block text-xs text-slate-400 mb-1">Equivalent %</span>
                <span className="text-lg font-mono font-bold text-emerald-400 tabular-nums">
                  {cgpaResult.isValid ? equivalentPct : '—'}
                </span>
              </div>
            </div>

            <div className="w-full p-3.5 bg-white/[0.025] border border-white/[0.06] rounded-xl text-left flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-400">Weighted Points Sum</span>
              <span className="font-mono font-semibold text-white">
                {cgpaResult.totalWeightedPoints.toFixed(2)} pts
              </span>
            </div>

            {/* Save Button */}
            {onSaveCgpa && (
              <button
                type="button"
                onClick={onSaveCgpa}
                disabled={saving || cgpaResult.totalCredits === 0}
                className="w-full mt-4 h-11 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Cumulative CGPA</span>
                  </>
                )}
              </button>
            )}

            {/* Prediction Link */}
            {onNavigateToPrediction && (
              <button
                type="button"
                onClick={onNavigateToPrediction}
                className="w-full mt-3 px-4 py-3 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-colors group text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      Forecast Future CGPA
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      Simulate upcoming semesters &amp; targets
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            )}
          </div>

          {/* Formula Transparency Box */}
          <div className="p-5 bg-[#0b101f]/75 border border-white/[0.08] rounded-2xl space-y-3">
            <button
              type="button"
              onClick={() => setShowFormula(!showFormula)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-emerald-400" />
                How CGPA is Calculated
              </span>
              {showFormula ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            <p className="text-xs text-slate-300 leading-relaxed font-mono tabular-nums bg-[#060913] p-3 rounded-xl border border-white/[0.06] break-words">
              {cgpaResult.formulaSummary}
            </p>

            <AnimatePresence>
              {showFormula && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden text-xs text-slate-400 leading-relaxed pt-2 border-t border-white/[0.06]"
                >
                  CGPA weights each semester&apos;s SGPA by its credit volume: Σ(Semester Credits × Term SGPA) ÷ Σ(Total Credits).
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>
      </div>
    </div>
  );
}
