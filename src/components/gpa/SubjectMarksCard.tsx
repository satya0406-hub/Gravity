import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Scale,
  AlertCircle,
  Calendar,
  Clock,
} from 'lucide-react';
import {
  SubjectCourse,
  MarksComponent,
  GradeBand,
  calculateSubjectFromComponents,
} from '../../lib/gpaCalculatorEngine';

interface SubjectMarksCardProps {
  course: SubjectCourse;
  bands: GradeBand[];
  scaleMax: 10 | 4;
  index: number;
  onUpdateCourse: (updated: SubjectCourse) => void;
  onDeleteCourse: (id: string) => void;
  onOpenSchedule?: (course: SubjectCourse) => void;
  defaultExpanded?: boolean;
}

export function SubjectMarksCard({
  course,
  bands,
  scaleMax,
  index,
  onUpdateCourse,
  onDeleteCourse,
  onOpenSchedule,
  defaultExpanded = false,
}: SubjectMarksCardProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [showFormula, setShowFormula] = useState(false);

  React.useEffect(() => {
    if (defaultExpanded) {
      setIsExpanded(true);
    }
  }, [defaultExpanded]);

  // Compute live subject stats (engine untouched)
  const result = calculateSubjectFromComponents(course, bands);

  // Handlers for subject level fields
  const handleNameChange = (name: string) => {
    onUpdateCourse({ ...course, name });
  };

  const handleCodeChange = (code: string) => {
    onUpdateCourse({ ...course, code: code.toUpperCase() });
  };

  const handleCreditsChange = (credits: number) => {
    onUpdateCourse({ ...course, credits: Math.max(1, Math.min(30, credits || 1)) });
  };

  const handleModeChange = (mode: 'components' | 'direct_grade') => {
    onUpdateCourse({
      ...course,
      evaluationMode: mode,
      components:
        mode === 'components' && course.components.length === 0
          ? [{ id: 'comp-' + Date.now(), name: 'Internal Assessment', obtainedMarks: 40, maximumMarks: 50, isScaled: false }]
          : course.components,
    });
  };

  const handleAddComponent = () => {
    const newComp: MarksComponent = {
      id: 'comp-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
      name: '',
      obtainedMarks: 0,
      maximumMarks: 100,
      isScaled: false,
      scaledMaximum: 50,
    };
    onUpdateCourse({
      ...course,
      components: [...course.components, newComp],
    });
  };

  const handleUpdateComponent = (compId: string, updates: Partial<MarksComponent>) => {
    onUpdateCourse({
      ...course,
      components: course.components.map(c => (c.id === compId ? { ...c, ...updates } : c)),
    });
  };

  const handleRemoveComponent = (compId: string) => {
    onUpdateCourse({
      ...course,
      components: course.components.filter(c => c.id !== compId),
    });
  };

  const scheduledSlots = course.timetable || [];
  const accentColor = course.color || '#38bdf8';
  const hasValidationError = !result.isValid && Boolean(result.validationError);

  return (
    <div
      className={`rounded-2xl border bg-[#0b101f]/90 transition-colors duration-200 overflow-hidden ${
        hasValidationError
          ? 'border-rose-500/40'
          : isExpanded
          ? 'border-brand-blue/35'
          : 'border-white/[0.08] hover:border-white/[0.15]'
      }`}
    >
      {/* Compact Primary Card Header */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Left: Subject Identity & Metadata */}
          <div className="flex items-start gap-3.5 flex-1 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-mono font-bold tabular-nums shrink-0 border"
              style={{
                backgroundColor: `${accentColor}14`,
                borderColor: `${accentColor}38`,
                color: accentColor,
              }}
            >
              {String(index + 1).padStart(2, '0')}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h3 className="text-base font-sans font-semibold text-white truncate">
                  {course.name || 'Untitled Subject'}
                </h3>
                {course.code && (
                  <span className="text-xs font-mono text-slate-400 shrink-0">
                    {course.code}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400 mt-1 flex-wrap tabular-nums">
                <span>
                  {course.credits} {course.credits === 1 ? 'credit' : 'credits'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>
                  {course.evaluationMode === 'direct_grade'
                    ? 'Direct grade'
                    : `${course.components.length} ${course.components.length === 1 ? 'component' : 'components'}`}
                </span>
                {scheduledSlots.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-sky-400">
                      {scheduledSlots.length} {scheduledSlots.length === 1 ? 'class' : 'classes'}/wk
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Calculated Grade Summary & Actions */}
          <div className="flex items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-white/[0.06] shrink-0">
            <div className="md:text-right tabular-nums">
              <div className="flex items-baseline md:justify-end gap-2">
                <span className="text-xl font-mono font-bold text-white">
                  {result.grade || '—'}
                </span>
                <span className="text-xs font-mono font-semibold text-emerald-400">
                  {result.gradePoint.toFixed(1)} / {scaleMax.toFixed(1)}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {course.evaluationMode === 'direct_grade' ? (
                  <span>Weighted: {result.weightedPoints.toFixed(1)} pts</span>
                ) : (
                  <span>
                    {result.percentage.toFixed(1)}% · {result.weightedPoints.toFixed(1)} pts
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-1.5 md:pl-4 md:border-l border-white/[0.08]">
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isExpanded
                    ? 'bg-brand-blue/20 text-blue-200 border border-brand-blue/40'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200'
                }`}
              >
                <span>{isExpanded ? 'Done' : 'Edit Marks'}</span>
                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {onOpenSchedule && (
                <button
                  type="button"
                  onClick={() => onOpenSchedule(course)}
                  className="h-9 w-9 flex items-center justify-center text-slate-400 hover:text-sky-300 hover:bg-white/[0.07] rounded-xl transition-colors cursor-pointer shrink-0"
                  title="Manage Class Schedule"
                  aria-label="Manage Class Schedule"
                >
                  <Calendar className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onDeleteCourse(course.id)}
                className="h-9 w-9 flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer shrink-0"
                title="Delete Subject"
                aria-label="Delete Subject"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Inline Validation Alert (surfaces engine validationError cleanly) */}
        {hasValidationError && (
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{result.validationError}</span>
          </div>
        )}

        {/* Scheduled Slots Quick Summary */}
        {scheduledSlots.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-3 border-t border-white/[0.06] text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
              <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              Schedule
            </span>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-slate-300 tabular-nums">
              {scheduledSlots.map((s, idx) => (
                <span key={s.id || idx} className="inline-flex items-center gap-1.5">
                  {idx > 0 && <span aria-hidden="true" className="text-slate-600">·</span>}
                  <span>
                    {s.day.substring(0, 3)} {s.startTime}
                    {s.room ? ` (${s.room})` : ''}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Expandable Details & Component Marks Editor */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-white/[0.08] bg-[#060913]/85 p-5 sm:p-6 space-y-6 overflow-hidden"
          >
            {/* Subject Metadata Edit Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pb-5 border-b border-white/[0.06]">
              <div className="sm:col-span-6">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Subject Name
                </label>
                <input
                  type="text"
                  value={course.name}
                  onChange={e => handleNameChange(e.target.value)}
                  placeholder="e.g. Computer Networks"
                  className="w-full h-10 px-3.5 bg-[#0b101f] border border-white/10 rounded-xl text-white text-sm font-medium placeholder:text-slate-500 focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-colors"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Course Code
                </label>
                <input
                  type="text"
                  value={course.code || ''}
                  onChange={e => handleCodeChange(e.target.value)}
                  placeholder="21CSC302J"
                  className="w-full h-10 px-3.5 bg-[#0b101f] border border-white/10 rounded-xl text-white text-sm font-mono placeholder:text-slate-500 focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 uppercase transition-colors"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Credits
                </label>
                <select
                  value={course.credits}
                  onChange={e => handleCreditsChange(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-[#0b101f] border border-white/10 rounded-xl text-white text-sm font-mono tabular-nums focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-colors"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20].map(cr => (
                    <option key={cr} value={cr} className="bg-[#0b101f]">
                      {cr} {cr === 1 ? 'Credit' : 'Credits'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Evaluation Mode Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-medium text-slate-300">Grading Method</span>
                <div className="inline-flex bg-[#0b101f] p-1 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => handleModeChange('components')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      course.evaluationMode === 'components'
                        ? 'bg-brand-blue text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Marks & Components
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('direct_grade')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      course.evaluationMode === 'direct_grade'
                        ? 'bg-brand-blue text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Direct Grade
                  </button>
                </div>
              </div>

              {course.evaluationMode === 'components' && (
                <button
                  type="button"
                  onClick={handleAddComponent}
                  className="h-9 px-3.5 rounded-xl bg-brand-blue/15 hover:bg-brand-blue/25 border border-brand-blue/35 text-blue-300 hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Component</span>
                </button>
              )}
            </div>

            {/* Direct Grade Picker OR Marks Component Editor */}
            {course.evaluationMode === 'direct_grade' ? (
              <div className="p-4 sm:p-5 bg-[#0b101f] border border-white/[0.08] rounded-xl space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-200">
                    Select Letter Grade
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pick the grade earned for this subject on your active {scaleMax}.0 grading scale.
                  </p>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {bands.map(band => {
                    const isSelected =
                      course.directGradePoint === band.gradePoint &&
                      (!course.directGradeName || course.directGradeName === band.grade);
                    return (
                      <button
                        key={band.id}
                        type="button"
                        onClick={() =>
                          onUpdateCourse({
                            ...course,
                            directGradePoint: band.gradePoint,
                            directGradeName: band.grade,
                          })
                        }
                        className={`px-3 py-2.5 rounded-xl text-left border transition-colors cursor-pointer tabular-nums ${
                          isSelected
                            ? 'bg-brand-blue text-white border-blue-400'
                            : 'bg-[#060913] border-white/[0.08] text-slate-300 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        <span className="text-sm font-bold block">{band.grade}</span>
                        <span className={`text-[11px] font-mono ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                          {band.gradePoint.toFixed(1)} pts
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {course.components.length === 0 ? (
                  <div className="p-8 text-center bg-[#0b101f] border border-dashed border-white/15 rounded-xl space-y-3">
                    <p className="text-sm font-medium text-slate-200">No marks components yet</p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Add tests, labs, internals, or final exams to compute your weighted subject percentage.
                    </p>
                    <button
                      type="button"
                      onClick={handleAddComponent}
                      className="h-9 px-4 bg-brand-blue hover:bg-blue-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add First Component</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Desktop Column Labels */}
                    <div className="hidden sm:grid sm:grid-cols-12 gap-3 px-4 text-[11px] font-medium text-slate-400">
                      <span className="sm:col-span-5">Assessment / Component</span>
                      <span className="sm:col-span-3">Obtained / Max</span>
                      <span className="sm:col-span-3">Scale Weight</span>
                      <span className="sm:col-span-1 text-right">Remove</span>
                    </div>

                    {course.components.map((comp, cIdx) => {
                      const compRes = result.componentResults[cIdx];
                      const compInvalid = compRes && !compRes.isValid;

                      return (
                        <div
                          key={comp.id}
                          className={`p-3.5 sm:p-4 rounded-xl bg-[#0b101f] border space-y-2.5 ${
                            compInvalid ? 'border-rose-500/40' : 'border-white/[0.08]'
                          }`}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                            {/* Component Name */}
                            <div className="sm:col-span-5">
                              <label className="block sm:hidden text-[11px] font-medium text-slate-400 mb-1">
                                Assessment Name
                              </label>
                              <input
                                type="text"
                                value={comp.name}
                                onChange={e => handleUpdateComponent(comp.id, { name: e.target.value })}
                                placeholder={`e.g. Test ${cIdx + 1}, Lab, Final Exam`}
                                className="w-full h-10 px-3 bg-[#060913] border border-white/10 rounded-lg text-white text-xs font-medium placeholder:text-slate-500 focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
                              />
                            </div>

                            {/* Obtained / Maximum Marks */}
                            <div className="sm:col-span-3">
                              <label className="block sm:hidden text-[11px] font-medium text-slate-400 mb-1">
                                Obtained / Maximum Marks
                              </label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  max={comp.maximumMarks || 100}
                                  value={comp.obtainedMarks}
                                  onChange={e =>
                                    handleUpdateComponent(comp.id, { obtainedMarks: Number(e.target.value) })
                                  }
                                  aria-label="Obtained marks"
                                  className="w-full sm:w-[70px] h-10 px-2 bg-[#060913] border border-white/10 rounded-lg text-white font-mono text-xs tabular-nums text-center focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
                                />
                                <span className="text-slate-500 text-xs">/</span>
                                <input
                                  type="number"
                                  min={1}
                                  value={comp.maximumMarks}
                                  onChange={e =>
                                    handleUpdateComponent(comp.id, { maximumMarks: Number(e.target.value) })
                                  }
                                  aria-label="Maximum marks"
                                  className="w-full sm:w-[70px] h-10 px-2 bg-[#060913] border border-white/10 rounded-lg text-white font-mono text-xs tabular-nums text-center focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
                                />
                              </div>
                            </div>

                            {/* Scaling Toggle & Target */}
                            <div className="sm:col-span-3 flex items-center gap-2">
                              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300 text-xs select-none">
                                <input
                                  type="checkbox"
                                  checked={comp.isScaled}
                                  onChange={e => handleUpdateComponent(comp.id, { isScaled: e.target.checked })}
                                  className="w-4 h-4 rounded border-white/20 bg-[#060913] accent-brand-blue"
                                />
                                <span>Scale to</span>
                              </label>
                              {comp.isScaled && (
                                <input
                                  type="number"
                                  min={1}
                                  value={comp.scaledMaximum || 50}
                                  onChange={e =>
                                    handleUpdateComponent(comp.id, { scaledMaximum: Number(e.target.value) })
                                  }
                                  aria-label="Scaled maximum marks"
                                  className="w-16 h-10 px-2 bg-[#060913] border border-white/10 rounded-lg text-white font-mono text-xs tabular-nums text-center focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
                                />
                              )}
                            </div>

                            {/* Remove Component */}
                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleRemoveComponent(comp.id)}
                                className="h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Delete Component"
                                aria-label="Delete Component"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Per-Component Contribution / Error Line */}
                          {compRes && (
                            <div
                              className={`text-[11px] font-mono tabular-nums pt-2 border-t border-white/[0.05] flex items-center justify-between gap-2 ${
                                compInvalid ? 'text-rose-300' : 'text-slate-400'
                              }`}
                            >
                              <span className="truncate">
                                {compInvalid ? compRes.errorMessage : compRes.formulaText}
                              </span>
                              {!compInvalid && (
                                <span className="text-slate-300 shrink-0">
                                  +{Number(compRes.contributionObtained.toFixed(2))} / {compRes.contributionMax}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            )}

            {/* Formula Breakdown Accordion */}
            {course.evaluationMode === 'components' && (
              <div className="pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setShowFormula(!showFormula)}
                  className="text-xs text-slate-400 hover:text-blue-300 font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>{showFormula ? 'Hide calculation breakdown' : 'View calculation breakdown'}</span>
                </button>

                {showFormula && (
                  <div className="mt-3 p-4 rounded-xl bg-[#0b101f] border border-white/[0.08] text-xs space-y-2">
                    <p className="text-slate-400 font-medium">Component Contribution Formula</p>
                    <p className="text-sky-300 font-mono text-[11px] leading-relaxed break-words tabular-nums">
                      {result.breakdownFormula}
                    </p>
                    <p className="text-emerald-400 font-semibold font-mono text-xs tabular-nums">
                      Total: {result.totalContributionObtained.toFixed(2)} / {result.totalContributionMax.toFixed(2)} ({result.percentage.toFixed(1)}%)
                    </p>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
