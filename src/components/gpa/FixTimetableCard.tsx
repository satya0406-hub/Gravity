import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  MapPin,
  Plus,
  RotateCcw,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
  Flag,
  PartyPopper,
  ArrowRight,
} from 'lucide-react';
import {
  SubjectCourse,
  ScheduleException,
  HolidayRecord,
  DayOfWeek,
  TimetableSystem,
  DayOrderOverrides,
  DEFAULT_DAY_ORDER_COUNT,
  MAX_DAY_ORDERS,
  getDayOrderOptions,
  formatDateToISO,
  formatDisplayDate,
  getClassOccurrencesForDate,
} from '../../lib/gpaCalculatorEngine';

export interface FixTimetableCardProps {
  subjects: SubjectCourse[];
  exceptions: ScheduleException[];
  holidays: HolidayRecord[];
  teachingDays: DayOfWeek[];
  timetableSystem: TimetableSystem;
  dayOrderCount: number;
  dayOrderOverrides: DayOrderOverrides;
  semesterStartDate: string;
  onSetSemesterStartDate: (dateStr: string) => void;
  onAddDayOrder: () => void;
  onRemoveDayOrder: (dayOrderNum: number) => void;
  onSetDayOrderOverride: (dateStr: string, dayOrder: number | null) => void;
  onToggleHolidayDate: (dateStr: string, makeHoliday: boolean) => void;
  onClearAllOverrides: () => void;
  onSwitchToDayOrderSystem?: () => void;
  onOpenAddScheduleModal?: () => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function FixTimetableCard({
  subjects,
  exceptions,
  holidays,
  teachingDays,
  timetableSystem,
  dayOrderCount,
  dayOrderOverrides,
  semesterStartDate,
  onSetSemesterStartDate,
  onAddDayOrder,
  onRemoveDayOrder,
  onSetDayOrderOverride,
  onToggleHolidayDate,
  onClearAllOverrides,
  onSwitchToDayOrderSystem,
  onOpenAddScheduleModal,
}: FixTimetableCardProps) {
  const todayStr = formatDateToISO(new Date());
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(todayStr);

  const existingDayOrders = useMemo(
    () => getDayOrderOptions(dayOrderCount),
    [dayOrderCount]
  );

  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const mondayOffset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const handlePrevMonth = () => setCalendarMonth(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCalendarMonth(new Date(year, month + 1, 1));
  const handleJumpToday = () => {
    const now = new Date();
    setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateStr(todayStr);
  };

  // Evaluate selected date schedule (including Semester Start Date & Holiday carry-forward)
  const selectedDayResult = useMemo(() => {
    if (!selectedDateStr) return null;
    return getClassOccurrencesForDate(
      selectedDateStr,
      subjects,
      exceptions,
      holidays,
      new Date(),
      teachingDays,
      'day_order',
      dayOrderOverrides,
      semesterStartDate
    );
  }, [selectedDateStr, subjects, exceptions, holidays, teachingDays, dayOrderOverrides, semesterStartDate]);

  const hasSelectedOverride =
    selectedDateStr !== null &&
    Object.prototype.hasOwnProperty.call(dayOrderOverrides, selectedDateStr);
  const selectedOverrideValue = hasSelectedOverride && selectedDateStr
    ? dayOrderOverrides[selectedDateStr]
    : null;
  const isSelectedHoliday = Boolean(selectedDayResult?.isHoliday) || selectedOverrideValue === 0;

  // Sorted list of active date overrides
  const sortedOverrides = useMemo(() => {
    return Object.entries(dayOrderOverrides)
      .map(([dateStr, dayOrder]) => ({ dateStr, dayOrder }))
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [dayOrderOverrides]);

  const handleDropdownChange = (rawVal: string) => {
    if (!selectedDateStr) return;
    if (rawVal === 'auto') {
      if (selectedDayResult?.isHoliday) {
        onToggleHolidayDate(selectedDateStr, false);
      }
      onSetDayOrderOverride(selectedDateStr, null);
    } else if (rawVal === 'holiday' || rawVal === '0') {
      onToggleHolidayDate(selectedDateStr, true);
    } else {
      const parsed = Number(rawVal);
      if (parsed >= 1 && parsed <= dayOrderCount) {
        if (selectedDayResult?.isHoliday) {
          onToggleHolidayDate(selectedDateStr, false);
        }
        onSetDayOrderOverride(selectedDateStr, parsed);
      }
    }
  };

  // Count how many timetable slots exist per day order
  const slotCountByDay = useMemo(() => {
    const counts = new Map<DayOfWeek, number>();
    for (const sub of subjects) {
      for (const slot of sub.timetable || []) {
        counts.set(slot.day, (counts.get(slot.day) || 0) + 1);
      }
    }
    return counts;
  }, [subjects]);

  return (
    <div className="space-y-6">
      {/* Weekday Mode Notice */}
      {timetableSystem === 'weekday' && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-100">
                Your timetable is currently set to Weekday mode.
              </p>
              <p className="text-amber-200/80 mt-0.5">
                Switch to Day Order mode so fixed date Day Orders apply across your live schedule, timetable grid, and attendance predictor.
              </p>
            </div>
          </div>
          {onSwitchToDayOrderSystem && (
            <button
              type="button"
              onClick={onSwitchToDayOrderSystem}
              className="h-9 px-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Enable Day Order Mode</span>
            </button>
          )}
        </div>
      )}

      {/* 0. Semester Start Date Anchor Card (Day Order 1 starts from user-chosen date) */}
      <section className="bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2 flex-wrap">
                <span>Semester Start Date</span>
                {semesterStartDate ? (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono tabular-nums">
                    DO1 Starts {formatDisplayDate(semesterStartDate, { includeDay: true })}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-slate-400 text-[11px] font-medium">
                    Not Set
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Mark the exact date your semester starts. Day Order 1 (DO1) will begin on that date and automatically cycle DO1–DO{dayOrderCount} across working days (carrying forward automatically on any 1-day or multi-day holiday).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="date"
              aria-label="Semester Start Date"
              value={semesterStartDate}
              onChange={e => {
                const nextVal = e.target.value;
                onSetSemesterStartDate(nextVal);
                if (nextVal) {
                  setSelectedDateStr(nextVal);
                  const parts = nextVal.split('-').map(Number);
                  if (parts.length === 3) {
                    setCalendarMonth(new Date(parts[0], parts[1] - 1, 1));
                  }
                }
              }}
              className="h-10 px-3 bg-[#060913] border border-white/15 focus:border-emerald-400 rounded-xl text-xs sm:text-sm font-mono font-semibold text-white outline-none transition-colors"
            />

            {selectedDateStr && selectedDateStr !== semesterStartDate && (
              <button
                type="button"
                onClick={() => onSetSemesterStartDate(selectedDateStr)}
                className="h-10 px-3.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Use Selected Date</span>
              </button>
            )}

            {semesterStartDate && (
              <button
                type="button"
                onClick={() => onSetSemesterStartDate('')}
                className="h-10 px-3 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 hover:text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Clear Semester Start Date"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 1. Active Day Orders Manager (DO1–DO5 + Add Day Order button up to DO7) */}
      <section className="bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-blue/15 border border-brand-blue/30 flex items-center justify-center text-blue-300 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2 flex-wrap">
                <span>Active Day Orders</span>
                <span className="px-2 py-0.5 rounded-md bg-brand-blue/15 border border-brand-blue/30 text-blue-300 text-[11px] font-mono tabular-nums">
                  {dayOrderCount} / {MAX_DAY_ORDERS} Configured
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Default schedule uses Day Orders 1–5. Add Day Order 6 or Day Order 7 if you have Saturday or Sunday classes.
              </p>
            </div>
          </div>

          {onOpenAddScheduleModal && (
            <button
              type="button"
              onClick={onOpenAddScheduleModal}
              className="h-9 px-3.5 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
              <span>Edit Class Slots</span>
            </button>
          )}
        </div>

        {/* Day Order Tiles Row (DO1..DO5 + dynamic DO6/DO7 + "+ Add Day Order" in the next slot) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-7 gap-2.5">
          {existingDayOrders.map(opt => {
            const doNum = opt.dayOrder || 1;
            const isCustomAdded = doNum > DEFAULT_DAY_ORDER_COUNT;
            const isHighestCustom = isCustomAdded && doNum === dayOrderCount;
            const slotCount = slotCountByDay.get(opt.value) || 0;

            return (
              <div
                key={opt.label}
                className={`p-3 rounded-xl border transition-colors relative flex flex-col justify-between min-h-[82px] ${
                  isCustomAdded
                    ? 'bg-emerald-500/[0.08] border-emerald-500/30'
                    : 'bg-[#060913] border-white/[0.08]'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <div>
                    <span className="text-xs font-mono font-bold text-white block">
                      {opt.label}
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      {opt.description}
                    </span>
                  </div>
                  {isHighestCustom && (
                    <button
                      type="button"
                      onClick={() => onRemoveDayOrder(doNum)}
                      className="p-1 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
                      title={`Remove ${opt.description}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-2 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[10px]">
                  <span className="text-slate-500">{opt.value.slice(0, 3)}</span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {slotCount} {slotCount === 1 ? 'class' : 'classes'}
                  </span>
                </div>
              </div>
            );
          })}

          {/* "+ Add Day Order" Button in place of DO6 (and up to DO7) */}
          {dayOrderCount < MAX_DAY_ORDERS && (
            <button
              type="button"
              onClick={onAddDayOrder}
              className="p-3 rounded-xl border border-dashed border-brand-blue/50 bg-brand-blue/[0.07] hover:bg-brand-blue/[0.15] hover:border-brand-blue text-left flex flex-col items-center justify-center gap-1.5 min-h-[82px] transition-all cursor-pointer group"
              title={`Add Day Order ${dayOrderCount + 1} (up to ${MAX_DAY_ORDERS} Day Orders)`}
            >
              <span className="w-7 h-7 rounded-lg bg-brand-blue/20 border border-brand-blue/40 flex items-center justify-center text-blue-300 group-hover:scale-105 transition-transform">
                <Plus className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-blue-200 text-center leading-tight">
                Add Day Order
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                + DO{dayOrderCount + 1} {dayOrderCount + 1 === 6 ? '(Sat)' : '(Sun)'}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Interactive Calendar & Click-on-Date Day Order Dropdown Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Month Calendar */}
        <section className="lg:col-span-7 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
          {/* Calendar Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  {MONTH_NAMES[month]} {year}
                </h3>
                <p className="text-xs text-slate-400">
                  Click any date on the calendar to select its Day Order
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-2 rounded-xl bg-[#060913] border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-3 py-1.5 rounded-xl bg-[#060913] border border-white/[0.08] text-xs font-semibold text-sky-400 hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-2 rounded-xl bg-[#060913] border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Click-on-Date Dropdown Bar (Appears right above calendar when a date is clicked) */}
          {selectedDateStr && selectedDayResult && (
            <div className="p-3.5 sm:p-4 bg-[#060913] border border-brand-blue/35 rounded-xl space-y-3 shadow-lg shadow-brand-blue/5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="w-4 h-4 text-brand-blue shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-blue-300 uppercase tracking-wider block">
                      Selected Date
                    </span>
                    <span className="text-sm font-bold text-white truncate block">
                      {formatDisplayDate(selectedDateStr, { includeDay: true })}
                    </span>
                  </div>
                </div>

                {isSelectedHoliday ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold self-start sm:self-center shrink-0">
                    <PartyPopper className="w-3.5 h-3.5" />
                    <span>
                      Holiday
                      {selectedDayResult.carriedForwardTo
                        ? ` · DO${selectedDayResult.carriedForwardTo.dayOrder} → ${formatDisplayDate(
                            selectedDayResult.carriedForwardTo.dateStr
                          )}`
                        : ''}
                    </span>
                  </span>
                ) : hasSelectedOverride && selectedOverrideValue && selectedOverrideValue > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-semibold self-start sm:self-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{`Fixed: Day Order ${selectedOverrideValue}`}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-slate-300 text-[11px] font-medium self-start sm:self-center shrink-0">
                    <span>
                      Auto:{' '}
                      {selectedDayResult.dayOrder
                        ? `Day Order ${selectedDayResult.dayOrder}`
                        : semesterStartDate && selectedDateStr < semesterStartDate
                        ? 'Before Semester Start'
                        : 'No Classes'}
                    </span>
                  </span>
                )}
              </div>

              {/* Holiday transfer callout when selected date is a Holiday OR conducting a transferred Day Order */}
              {isSelectedHoliday && selectedDayResult.carriedForwardTo && (
                <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center gap-2">
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    <strong className="text-emerald-100">
                      Day Order {selectedDayResult.carriedForwardTo.dayOrder}
                    </strong>{' '}
                    classes automatically transfer to{' '}
                    <strong className="text-white">
                      {formatDisplayDate(selectedDayResult.carriedForwardTo.dateStr, { includeDay: true })}
                    </strong>
                    .
                  </span>
                </div>
              )}

              {!isSelectedHoliday && selectedDayResult.carriedForwardFrom && (
                <div className="px-3 py-2 rounded-lg bg-sky-500/10 border border-sky-500/25 text-xs text-sky-200 flex items-center gap-2">
                  <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>
                    Conducting{' '}
                    <strong className="text-white">
                      Day Order {selectedDayResult.carriedForwardFrom.dayOrder}
                    </strong>{' '}
                    transferred from holiday on{' '}
                    <strong className="text-sky-100">
                      {formatDisplayDate(selectedDayResult.carriedForwardFrom.dateStr, { includeDay: true })}
                    </strong>
                    .
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex-1">
                  <label
                    htmlFor="fix-timetable-day-order-dropdown"
                    className="sr-only"
                  >
                    Select Day Order for {selectedDateStr}
                  </label>
                  <select
                    id="fix-timetable-day-order-dropdown"
                    value={
                      isSelectedHoliday
                        ? 'holiday'
                        : hasSelectedOverride && selectedOverrideValue !== null && selectedOverrideValue > 0
                        ? String(selectedOverrideValue)
                        : 'auto'
                    }
                    onChange={e => handleDropdownChange(e.target.value)}
                    className="w-full h-10 px-3 bg-[#0b101f] border border-white/15 focus:border-brand-blue rounded-xl text-xs sm:text-sm font-semibold text-white outline-none transition-colors cursor-pointer"
                  >
                    <option value="auto">
                      Auto (Follow Semester Sequence)
                    </option>
                    <option value="holiday">
                      Holiday (Transfer Day Order to Next Working Day)
                    </option>
                    {existingDayOrders.map(opt => (
                      <option key={opt.label} value={String(opt.dayOrder)}>
                        {opt.description} ({opt.label}) — {slotCountByDay.get(opt.value) || 0} classes
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleHolidayDate(selectedDateStr, !isSelectedHoliday)}
                  className={`h-10 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap border ${
                    isSelectedHoliday
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/40 text-emerald-200'
                      : 'bg-white/[0.05] hover:bg-emerald-500/15 border-white/10 hover:border-emerald-500/35 text-slate-200 hover:text-emerald-200'
                  }`}
                >
                  <PartyPopper className="w-3.5 h-3.5" />
                  <span>{isSelectedHoliday ? 'Remove Holiday' : 'Mark Holiday'}</span>
                </button>

                {dayOrderCount < MAX_DAY_ORDERS && (
                  <button
                    type="button"
                    onClick={onAddDayOrder}
                    className="h-10 px-3 bg-brand-blue/15 hover:bg-brand-blue/25 border border-brand-blue/35 text-blue-200 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add DO{dayOrderCount + 1}</span>
                  </button>
                )}

                {(hasSelectedOverride || isSelectedHoliday) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isSelectedHoliday) {
                        onToggleHolidayDate(selectedDateStr, false);
                      }
                      onSetDayOrderOverride(selectedDateStr, null);
                    }}
                    className="h-10 px-3 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 hover:text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    title="Reset this date back to automatic Day Order"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span className="text-slate-500">Sat</span>
            <span className="text-slate-500">Sun</span>
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: mondayOffset }).map((_, i) => (
              <div
                key={`empty-${i}`}
                className="min-h-[66px] sm:min-h-[76px] rounded-xl bg-black/20"
              />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const cellDate = new Date(year, month, dayNum);
              const cellDateStr = formatDateToISO(cellDate);
              const isToday = cellDateStr === todayStr;
              const isSelected = cellDateStr === selectedDateStr;
              const isSemStart = Boolean(semesterStartDate && cellDateStr === semesterStartDate);
              const isBeforeSemStart = Boolean(semesterStartDate && cellDateStr < semesterStartDate);
              const isFixed =
                Object.prototype.hasOwnProperty.call(dayOrderOverrides, cellDateStr) &&
                dayOrderOverrides[cellDateStr] > 0;

              const dayRes = getClassOccurrencesForDate(
                cellDateStr,
                subjects,
                exceptions,
                holidays,
                new Date(),
                teachingDays,
                'day_order',
                dayOrderOverrides,
                semesterStartDate
              );

              const effectiveDO = dayRes.effectiveDayOrder || dayRes.dayOrder || 0;
              const activeCount = dayRes.activeOccurrences.length;
              const isTransferred = Boolean(dayRes.carriedForwardFrom);

              return (
                <button
                  key={cellDateStr}
                  type="button"
                  onClick={() => setSelectedDateStr(cellDateStr)}
                  className={`min-h-[66px] sm:min-h-[76px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer relative ${
                    isSelected
                      ? 'bg-brand-blue/20 border-brand-blue ring-1 ring-brand-blue/60 shadow-md shadow-brand-blue/15'
                      : isSemStart
                      ? 'bg-indigo-500/15 border-indigo-400/60 hover:border-indigo-300'
                      : dayRes.isHoliday
                      ? 'bg-emerald-500/[0.08] border-emerald-500/30 hover:border-emerald-400/60'
                      : isFixed
                      ? 'bg-amber-500/10 border-amber-500/45 hover:border-amber-400'
                      : isTransferred
                      ? 'bg-sky-500/15 border-sky-400/50 hover:border-sky-300'
                      : isToday
                      ? 'bg-sky-500/10 border-sky-500/45 hover:border-sky-400'
                      : isBeforeSemStart
                      ? 'bg-[#04060d] border-white/[0.04] opacity-55 hover:opacity-80'
                      : 'bg-[#060913] border-white/[0.07] hover:border-white/20 hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        isToday
                          ? 'w-5 h-5 rounded-full bg-brand-blue text-white flex items-center justify-center text-[10px]'
                          : isSelected
                          ? 'text-white'
                          : 'text-slate-200'
                      }`}
                    >
                      {dayNum}
                    </span>

                    {isSemStart ? (
                      <span
                        className="text-[8px] font-bold uppercase px-1 py-0.5 rounded bg-indigo-500/30 text-indigo-200 leading-none"
                        title="Semester Start Date"
                      >
                        Start
                      </span>
                    ) : isFixed ? (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-400 shrink-0"
                        title="Manually fixed Day Order"
                      />
                    ) : isTransferred ? (
                      <span
                        className="w-2 h-2 rounded-full bg-sky-400 shrink-0"
                        title={`Transferred Day Order ${effectiveDO}`}
                      />
                    ) : null}
                  </div>

                  <div className="space-y-0.5 mt-1">
                    {dayRes.isHoliday ? (
                      <div className="space-y-0.5">
                        <span className="inline-block text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 truncate max-w-full">
                          Holiday
                        </span>
                        {dayRes.carriedForwardTo && (
                          <span className="block text-[8px] font-mono text-emerald-300/80 truncate">
                            DO{dayRes.carriedForwardTo.dayOrder} →
                          </span>
                        )}
                      </div>
                    ) : effectiveDO > 0 ? (
                      <span
                        className={`inline-block text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          isFixed
                            ? 'bg-amber-500/20 text-amber-200'
                            : isTransferred
                            ? 'bg-sky-500/25 text-sky-200'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        DO{effectiveDO}
                      </span>
                    ) : (
                      <span className="inline-block text-[9px] font-medium text-slate-500">
                        {isBeforeSemStart ? 'Pre-Sem' : 'Off'}
                      </span>
                    )}

                    {activeCount > 0 && (
                      <span className="block text-[9px] font-mono text-slate-400 tabular-nums">
                        {activeCount} cls
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Calendar Legend */}
          <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500/40 border border-indigo-400" />
              <span>Semester Start (DO1)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/25 border border-emerald-400/50" />
              <span>Holiday (Transfers DO)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500/35 border border-sky-400" />
              <span>Transferred / Regular DO</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/40 border border-amber-400" />
              <span>Fixed Override</span>
            </span>
          </div>
        </section>

        {/* Right: Selected Date Class Preview & Active Fixes List */}
        <div className="lg:col-span-5 space-y-5">
          {/* Selected Date Classes Preview */}
          <section className="bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Classes on Selected Date
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedDateStr
                    ? formatDisplayDate(selectedDateStr, { includeDay: true })
                    : 'Pick a date from the calendar'}
                </p>
              </div>
              {selectedDayResult && (
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-xs font-mono text-slate-200 tabular-nums">
                  {selectedDayResult.activeOccurrences.length} classes
                </span>
              )}
            </div>

            {!selectedDayResult || selectedDayResult.activeOccurrences.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#060913] border border-white/[0.06] text-center space-y-1.5">
                <p className="text-xs font-semibold text-slate-300">
                  No classes scheduled on this date
                </p>
                <p className="text-[11px] text-slate-500">
                  Use the Day Order dropdown above to assign any active Day Order (DO1–DO{dayOrderCount}) to this date.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {selectedDayResult.activeOccurrences.map(occ => (
                  <div
                    key={occ.id}
                    className="p-3 rounded-xl bg-[#060913] border border-white/[0.07] space-y-1"
                    style={{
                      borderLeftColor: occ.subjectColor || '#38bdf8',
                      borderLeftWidth: '3px',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {occ.subjectName}
                      </span>
                      {occ.subjectCode && (
                        <span className="text-[10px] font-mono text-sky-300 bg-sky-500/10 px-1.5 py-0.5 rounded shrink-0">
                          {occ.subjectCode}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                        <Clock className="w-3 h-3 text-sky-400" />
                        {occ.formattedTimeRange}
                      </span>
                      {occ.room && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-slate-500" />
                          {occ.room}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Active Fixed Date Overrides */}
          <section className="bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-white">
                  Fixed Timetable Dates ({sortedOverrides.length})
                </h3>
              </div>

              {sortedOverrides.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllOverrides}
                  className="text-xs font-semibold text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {sortedOverrides.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No manual date fixes yet. Click any date in the calendar and pick a Day Order from the dropdown to override that date.
              </p>
            ) : (
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {sortedOverrides.map(item => (
                  <div
                    key={item.dateStr}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#060913] border border-amber-500/25"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDateStr(item.dateStr);
                        const parts = item.dateStr.split('-').map(Number);
                        if (parts.length === 3) {
                          setCalendarMonth(new Date(parts[0], parts[1] - 1, 1));
                        }
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-white block truncate">
                        {formatDisplayDate(item.dateStr, { includeDay: true })}
                      </span>
                      <span className="text-[11px] font-mono text-amber-300">
                        {item.dayOrder === 0
                          ? 'Holiday (Transfers Day Order)'
                          : `Day Order ${item.dayOrder} (DO${item.dayOrder})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSetDayOrderOverride(item.dateStr, null)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
                      title="Remove override"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
