import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calculator,
  Plus,
  Trash2,
  RotateCcw,
  AlertCircle,
  BookOpen,
  GraduationCap,
  Percent,
  Star,
  ExternalLink,
  Save,
  CheckCircle2,
  History,
  LogIn,
  Loader2,
  Settings,
  Scale,
  CalendarCheck,
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp,
  Calendar,
  Clock,
  Bell,
  Check,
  X,
  Lock,
  Shield,
  ArrowRight,
  LayoutDashboard,
  Layers,
  CalendarClock,
  MoreHorizontal,
  CalendarX2,
  TrendingUp,
  Table2,
  LayoutGrid,
  Pencil,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import { trackCustomEvent, trackGpa } from '../lib/analytics';
import { useAuth } from '../lib/AuthContext';
import { db, OperationType, handleFirestoreError } from '../lib/firebase';
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  setDoc,
  query,
  orderBy,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { Link, useNavigate, useLocation } from 'react-router-dom';

import {
  SubjectCourse,
  MarksComponent,
  GradeBand,
  GradingScalePreset,
  SemesterRecord,
  TimetableSlot,
  ScheduleException,
  HolidayRecord,
  DayOfWeek,
  TimetableSystem,
  DayOrderOverrides,
  DEFAULT_DAY_ORDER_COUNT,
  MAX_DAY_ORDERS,
  getTeachingDaysForDayOrderCount,
  formatTimetableDayHeader,
  DEFAULT_TEACHING_DAYS,
  getDefaultGradingScales,
  calculateOverallSgpa,
  calculateOverallCgpa,
  getEquivalentPercentageString,
  getEffectiveSemesterRecords,
  getLiveCurrentAndUpcomingClasses,
  getTodaysClassSchedule,
  getClassOccurrencesForDate,
  formatDateToISO,
  formatDisplayDate,
  getAcademicDayOrderInfo,
  parseTimeToMinutes,
  getCurrentDayOfWeek,
} from '../lib/gpaCalculatorEngine';

import { SubjectMarksCard } from '../components/gpa/SubjectMarksCard';
import { GradingScaleModal } from '../components/gpa/GradingScaleModal';
import { AttendanceCalculatorCard } from '../components/gpa/AttendanceCalculatorCard';
import { CgpaAggregatorCard } from '../components/gpa/CgpaAggregatorCard';
import { TimetableScheduleCard } from '../components/gpa/TimetableScheduleCard';
import { AddScheduleModal } from '../components/gpa/AddScheduleModal';
import { ReminderPromptModal } from '../components/gpa/ReminderPromptModal';
import { AddSubjectModal } from '../components/gpa/AddSubjectModal';
import { ScheduleExceptionModal } from '../components/gpa/ScheduleExceptionModal';
import { TimetableSystemModal } from '../components/gpa/TimetableSystemModal';
import { PredictionSimulatorCard } from '../components/gpa/PredictionSimulatorCard';
import { FixTimetableCard } from '../components/gpa/FixTimetableCard';
import { ResourcesHubCard } from '../components/gpa/ResourcesHubCard';
import {
  SemesterTrendChart,
  SubjectPerformanceChart,
} from '../components/gpa/AcademicCharts';

// === SRM STUDENT REDIRECT LINK ===
const SRM_REDIRECT_URL = 'https://academia.srmist.edu.in/';
const STORAGE_KEY = 'gravityverse_gpa_plus_data_v3';

interface SavedGpaRecord {
  id: string;
  type: 'sgpa' | 'cgpa';
  score: number;
  scale: number;
  totalCredits: number;
  percentage: string;
  createdAt: number;
}

interface GpaWorkspacePayload {
  subjects: SubjectCourse[];
  semesters: SemesterRecord[];
  activeSemesterId: string;
  exceptions: ScheduleException[];
  holidays: HolidayRecord[];
  teachingDays: DayOfWeek[];
  dayOrderCount: number;
  dayOrderOverrides: DayOrderOverrides;
  semesterStartDate: string;
  attendanceConducted: number;
  attendancePresent: number;
  attendanceTarget: number;
  scaleMax: 10 | 4;
  currentScalePresetId: string;
  activeGradeBands: GradeBand[];
  timetableSystem: TimetableSystem;
  timetableSystemConfigured: boolean;
}

/**
 * Recursively removes `undefined` properties and normalizes non-finite numbers
 * so Firestore `setDoc` never fails with Unsupported field value: undefined.
 */
function sanitizeForFirestore<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter(item => item !== undefined)
      .map(item => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out as T;
  }
  return value;
}

function createDefaultDemoWorkspace(defaultBands: GradeBand[]): GpaWorkspacePayload {
  return {
    subjects: [
      {
        id: 'sub-demo-1',
        name: 'Computer Networks',
        code: '21CSC302J',
        semesterId: 'sem-2',
        credits: 4,
        color: '#38bdf8',
        evaluationMode: 'components',
        components: [
          { id: 'c1', name: 'FA 1 (Theory)', obtainedMarks: 15, maximumMarks: 20, isScaled: false },
          { id: 'c2', name: 'FA 2 (Packet Tracer Lab)', obtainedMarks: 17, maximumMarks: 20, isScaled: false },
          { id: 'c3', name: 'FT (Mid-Sem Test)', obtainedMarks: 40, maximumMarks: 50, isScaled: true, scaledMaximum: 15 },
          { id: 'c4', name: 'End Semester Exam', obtainedMarks: 70, maximumMarks: 100, isScaled: true, scaledMaximum: 50 },
        ],
        attendance: {
          conducted: 24,
          present: 21,
        },
        timetable: [
          {
            id: 'slot-1',
            subjectId: 'sub-demo-1',
            day: 'Monday',
            startTime: '10:00 AM',
            endTime: '11:00 AM',
            room: 'Room 204',
            instructor: 'Prof. Ramanathan',
            reminderEnabled: true,
            reminderMinutes: 20,
          },
          {
            id: 'slot-2',
            subjectId: 'sub-demo-1',
            day: 'Wednesday',
            startTime: '10:00 AM',
            endTime: '11:00 AM',
            room: 'Room 204',
            instructor: 'Prof. Ramanathan',
            reminderEnabled: true,
            reminderMinutes: 20,
          },
          {
            id: 'slot-3',
            subjectId: 'sub-demo-1',
            day: 'Friday',
            startTime: '02:00 PM',
            endTime: '03:00 PM',
            room: 'Lab 3 (Tech Park)',
            instructor: 'Prof. Ramanathan',
            reminderEnabled: true,
            reminderMinutes: 20,
          },
        ],
      },
      {
        id: 'sub-demo-2',
        name: 'Database Management Systems',
        code: '21CSC303J',
        semesterId: 'sem-2',
        credits: 3,
        color: '#a855f7',
        evaluationMode: 'components',
        components: [
          { id: 'd1', name: 'Internal Test', obtainedMarks: 45, maximumMarks: 50, isScaled: true, scaledMaximum: 25 },
          { id: 'd2', name: 'SQL Query Practical', obtainedMarks: 23, maximumMarks: 25, isScaled: false },
          { id: 'd3', name: 'End Semester Exam', obtainedMarks: 82, maximumMarks: 100, isScaled: true, scaledMaximum: 50 },
        ],
        attendance: {
          conducted: 20,
          present: 18,
        },
        timetable: [
          {
            id: 'slot-4',
            subjectId: 'sub-demo-2',
            day: 'Tuesday',
            startTime: '11:00 AM',
            endTime: '12:00 PM',
            room: 'TP-401',
            instructor: 'Dr. Priya S.',
            reminderEnabled: true,
            reminderMinutes: 20,
          },
          {
            id: 'slot-5',
            subjectId: 'sub-demo-2',
            day: 'Thursday',
            startTime: '11:00 AM',
            endTime: '12:00 PM',
            room: 'TP-401',
            instructor: 'Dr. Priya S.',
            reminderEnabled: true,
            reminderMinutes: 20,
          },
        ],
      },
    ],
    semesters: [
      { id: 'sem-1', semesterName: 'Semester 1', sgpa: 8.8, totalCredits: 22 },
      { id: 'sem-2', semesterName: 'Semester 2', sgpa: 9.1, totalCredits: 24 },
    ],
    activeSemesterId: 'sem-2',
    exceptions: [],
    holidays: [
      {
        id: 'hol-1',
        date: '2026-10-02',
        name: 'Gandhi Jayanti',
        description: 'National holiday. Day order automatically transfers to the next working day.',
        type: 'HOLIDAY',
        changeType: 'HOLIDAY',
        strategy: 'postpone',
        originalDayOrder: 5,
        createdAt: Date.now(),
      },
    ],
    teachingDays: [...DEFAULT_TEACHING_DAYS],
    dayOrderCount: DEFAULT_DAY_ORDER_COUNT,
    dayOrderOverrides: {},
    semesterStartDate: '',
    attendanceConducted: 60,
    attendancePresent: 52,
    attendanceTarget: 75,
    scaleMax: 10,
    currentScalePresetId: 'srm_ugc_10',
    activeGradeBands: defaultBands,
    timetableSystem: 'day_order',
    timetableSystemConfigured: false,
  };
}

function normalizeWorkspaceData(
  raw: Record<string, any> | null | undefined,
  defaultBands: GradeBand[]
): GpaWorkspacePayload {
  const safeCount =
    typeof raw?.dayOrderCount === 'number' &&
    raw.dayOrderCount >= DEFAULT_DAY_ORDER_COUNT &&
    raw.dayOrderCount <= MAX_DAY_ORDERS
      ? Math.round(raw.dayOrderCount)
      : DEFAULT_DAY_ORDER_COUNT;

  const safeTeachingDays: DayOfWeek[] =
    Array.isArray(raw?.teachingDays) && raw.teachingDays.length >= 1 && raw.teachingDays.length <= 7
      ? (raw.teachingDays.slice(0, 7) as DayOfWeek[])
      : getTeachingDaysForDayOrderCount(safeCount);

  const safeOverrides: DayOrderOverrides = {};
  if (raw?.dayOrderOverrides && typeof raw.dayOrderOverrides === 'object' && !Array.isArray(raw.dayOrderOverrides)) {
    let count = 0;
    for (const [k, v] of Object.entries(raw.dayOrderOverrides)) {
      if (count >= 500) break;
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_DAY_ORDERS) {
        safeOverrides[k] = Math.round(v);
        count++;
      }
    }
  }

  const clampNum = (val: unknown, fallback: number, min: number, max: number) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
    return Math.min(max, Math.max(min, n));
  };

  const rawStartDate =
    typeof raw?.semesterStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.semesterStartDate.trim())
      ? raw.semesterStartDate.trim()
      : '';

  return {
    subjects: Array.isArray(raw?.subjects) ? raw.subjects.slice(0, 200) : [],
    semesters: Array.isArray(raw?.semesters) ? raw.semesters.slice(0, 50) : [],
    activeSemesterId:
      typeof raw?.activeSemesterId === 'string' ? raw.activeSemesterId.slice(0, 128) : '',
    exceptions: Array.isArray(raw?.exceptions) ? raw.exceptions.slice(0, 500) : [],
    holidays: Array.isArray(raw?.holidays) ? raw.holidays.slice(0, 500) : [],
    teachingDays: safeTeachingDays,
    dayOrderCount: safeCount,
    dayOrderOverrides: safeOverrides,
    semesterStartDate: rawStartDate,
    attendanceConducted: clampNum(raw?.attendanceConducted, 0, 0, 100000),
    attendancePresent: clampNum(raw?.attendancePresent, 0, 0, 100000),
    attendanceTarget: clampNum(raw?.attendanceTarget, 75, 1, 100),
    scaleMax: raw?.scaleMax === 4 ? 4 : 10,
    currentScalePresetId:
      typeof raw?.currentScalePresetId === 'string' && raw.currentScalePresetId.trim()
        ? raw.currentScalePresetId.slice(0, 64)
        : 'srm_ugc_10',
    activeGradeBands:
      Array.isArray(raw?.activeGradeBands) && raw.activeGradeBands.length > 0
        ? raw.activeGradeBands.slice(0, 30)
        : defaultBands,
    timetableSystem: raw?.timetableSystem === 'weekday' ? 'weekday' : 'day_order',
    timetableSystemConfigured: Boolean(raw?.timetableSystemConfigured),
  };
}

export function GpaCalculatorPage() {
  const { user, loading, loginWithGoogle, signingIn, authNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Active Main Navigation Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'academics' | 'timetable' | 'attendance' | 'prediction' | 'resources' | 'fix_timetable' | 'cgpa'>('overview');

  // Active Grading Scale State
  const defaultPresets = getDefaultGradingScales();
  const [currentScalePresetId, setCurrentScalePresetId] = useState<string>('srm_ugc_10');
  const [scaleMax, setScaleMax] = useState<10 | 4>(10);
  const [activeGradeBands, setActiveGradeBands] = useState<GradeBand[]>(defaultPresets[0].bands);
  const [showGradingModal, setShowGradingModal] = useState<boolean>(false);

  // --- Subjects & Marks State ---
  const [subjects, setSubjects] = useState<SubjectCourse[]>([]);
  const [subjectNameInput, setSubjectNameInput] = useState('');
  const [subjectCreditsInput, setSubjectCreditsInput] = useState<number>(4);

  // Modals for Subject & Timetable Management
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [scheduleModalSubject, setScheduleModalSubject] = useState<SubjectCourse | null>(null);
  const [isAddScheduleModalOpen, setIsAddScheduleModalOpen] = useState(false);
  const [reminderPromptData, setReminderPromptData] = useState<{
    subject: SubjectCourse;
    slots: TimetableSlot[];
  } | null>(null);

  // --- Multi-Semester CGPA & Active Semester State ---
  const [semesters, setSemesters] = useState<SemesterRecord[]>([]);
  const [activeSemesterId, setActiveSemesterId] = useState<string>('');
  const [showAddSemesterModal, setShowAddSemesterModal] = useState<boolean>(false);
  const [newSemesterName, setNewSemesterName] = useState<string>('');
  const [newSemesterMode, setNewSemesterMode] = useState<'active' | 'completed'>('active');
  const [newSemesterSgpa, setNewSemesterSgpa] = useState<string>('');
  const [newSemesterCredits, setNewSemesterCredits] = useState<string>('');
  const [addSemesterError, setAddSemesterError] = useState<string | null>(null);
  const [savingSemester, setSavingSemester] = useState<boolean>(false);

  // --- Schedule Exceptions & University Holidays State ---
  const [exceptions, setExceptions] = useState<ScheduleException[]>([]);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [teachingDays, setTeachingDays] = useState<DayOfWeek[]>(DEFAULT_TEACHING_DAYS);
  const [showScheduleExceptionModal, setShowScheduleExceptionModal] = useState<boolean>(false);
  const [scheduleExceptionPrefill, setScheduleExceptionPrefill] = useState<{
    date?: string;
    subjectId?: string;
    slotId?: string;
  } | null>(null);
  const [editingException, setEditingException] = useState<ScheduleException | null>(null);
  const [editingHoliday, setEditingHoliday] = useState<HolidayRecord | null>(null);

  // --- Attendance Calculator State ---
  const [attendanceConducted, setAttendanceConducted] = useState<number>(60);
  const [attendancePresent, setAttendancePresent] = useState<number>(52);
  const [attendanceTarget, setAttendanceTarget] = useState<number>(75);

  // --- Timetable System Configuration State ---
  const [timetableSystem, setTimetableSystem] = useState<TimetableSystem>('day_order');
  const [timetableSystemConfigured, setTimetableSystemConfigured] = useState<boolean>(false);
  const [showTimetableSystemModal, setShowTimetableSystemModal] = useState<boolean>(false);
  const [dayOrderCount, setDayOrderCount] = useState<number>(DEFAULT_DAY_ORDER_COUNT);
  const [dayOrderOverrides, setDayOrderOverrides] = useState<DayOrderOverrides>({});
  const [semesterStartDate, setSemesterStartDate] = useState<string>('');

  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // --- Reset & Confirmation Modals ---
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);

  // Persistence & Cloud Sync Notices
  const [saveNotice, setSaveNotice] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Saved Cloud History
  const [savedRecords, setSavedRecords] = useState<SavedGpaRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Mathematical Transparency Expandable
  const [showSgpaFormula, setShowSgpaFormula] = useState(false);

  // Academics UI-only view mode (Marks Editor cards vs Grade Sheet table)
  const [academicsViewMode, setAcademicsViewMode] = useState<'cards' | 'table'>('cards');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);

  // Contextual 'More' Dropdown Menu State
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
    }
    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [moreMenuOpen]);

  // Pre-class banner notification (if a class is upcoming within reminder minutes)
  const [activeClassAlert, setActiveClassAlert] = useState<{
    subjectName: string;
    room?: string;
    startTime: string;
    minutesLeft: number;
  } | null>(null);

  // Account-level automatic Firestore sync state & refs
  const [hydratedCloudUid, setHydratedCloudUid] = useState<string | null>(null);
  const cloudWorkspaceExistedRef = React.useRef<boolean>(false);
  const lastSavedSignatureRef = React.useRef<string>('');
  const latestPendingSaveRef = React.useRef<{
    uid: string;
    payload: GpaWorkspacePayload;
    signature: string;
  } | null>(null);
  const autoSaveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyWorkspaceState = React.useCallback((ws: GpaWorkspacePayload) => {
    setSubjects(ws.subjects);
    setSemesters(ws.semesters);
    setActiveSemesterId(ws.activeSemesterId);
    setExceptions(ws.exceptions);
    setHolidays(ws.holidays);
    setTeachingDays(ws.teachingDays);
    setDayOrderCount(ws.dayOrderCount);
    setDayOrderOverrides(ws.dayOrderOverrides);
    setSemesterStartDate(ws.semesterStartDate);
    setAttendanceConducted(ws.attendanceConducted);
    setAttendancePresent(ws.attendancePresent);
    setAttendanceTarget(ws.attendanceTarget);
    setScaleMax(ws.scaleMax);
    setCurrentScalePresetId(ws.currentScalePresetId);
    setActiveGradeBands(ws.activeGradeBands);
    setTimetableSystem(ws.timetableSystem);
    setTimetableSystemConfigured(ws.timetableSystemConfigured);
  }, []);

  const persistWorkspaceToCloud = React.useCallback(
    async (uid: string, payload: GpaWorkspacePayload, signature: string) => {
      const workspacePath = `users/${uid}/gpa_workspace/current`;
      try {
        const sanitized = sanitizeForFirestore(payload);
        await setDoc(doc(db, 'users', uid, 'gpa_workspace', 'current'), {
          ownerId: uid,
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        lastSavedSignatureRef.current = signature;
        if (latestPendingSaveRef.current?.signature === signature) {
          latestPendingSaveRef.current = null;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, workspacePath);
      }
    },
    []
  );

  // 1. Hydrate complete GPA+ workspace from the signed-in user's Firestore account
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      latestPendingSaveRef.current = null;
      lastSavedSignatureRef.current = '';
      setHydratedCloudUid(null);
      return;
    }

    let cancelled = false;
    setHydratedCloudUid(null);

    const userStorageKey = `${STORAGE_KEY}_${uid}`;
    const workspacePath = `users/${uid}/gpa_workspace/current`;

    const readLocalFallback = (): GpaWorkspacePayload => {
      try {
        const rawUserCache = localStorage.getItem(userStorageKey);
        if (rawUserCache) {
          return normalizeWorkspaceData(JSON.parse(rawUserCache), defaultPresets[0].bands);
        }
        const rawLegacyCache = localStorage.getItem(STORAGE_KEY);
        if (rawLegacyCache) {
          return normalizeWorkspaceData(JSON.parse(rawLegacyCache), defaultPresets[0].bands);
        }
      } catch (err) {
        console.warn('Could not read GPA data from localStorage:', err);
      }
      return createDefaultDemoWorkspace(defaultPresets[0].bands);
    };

    const hydrateFromCloud = async () => {
      try {
        const snap = await getDoc(doc(db, 'users', uid, 'gpa_workspace', 'current'));
        if (cancelled) return;

        if (snap.exists()) {
          cloudWorkspaceExistedRef.current = true;
          const cloudWorkspace = normalizeWorkspaceData(snap.data(), defaultPresets[0].bands);
          const sanitized = sanitizeForFirestore(cloudWorkspace);
          const sig = JSON.stringify(sanitized);
          lastSavedSignatureRef.current = sig;
          applyWorkspaceState(cloudWorkspace);
          try {
            localStorage.setItem(userStorageKey, sig);
          } catch {
            // ignore storage quota errors
          }
          setHydratedCloudUid(uid);
        } else {
          cloudWorkspaceExistedRef.current = false;
          // First time this account uses cloud GPA+ workspace: migrate local/demo state to Firestore immediately
          const initialWorkspace = readLocalFallback();
          const sanitized = sanitizeForFirestore(initialWorkspace);
          const sig = JSON.stringify(sanitized);
          applyWorkspaceState(initialWorkspace);
          try {
            localStorage.setItem(userStorageKey, sig);
          } catch {
            // ignore storage quota errors
          }
          await persistWorkspaceToCloud(uid, initialWorkspace, sig);
          if (!cancelled) {
            setHydratedCloudUid(uid);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, workspacePath);
        if (cancelled) return;
        // Fallback smoothly to cached data if temporarily offline
        const fallback = readLocalFallback();
        applyWorkspaceState(fallback);
        setHydratedCloudUid(uid);
      }
    };

    hydrateFromCloud();

    return () => {
      cancelled = true;
    };
  }, [user?.uid, applyWorkspaceState, persistWorkspaceToCloud]);

  // 2. Automatically save EVERY GPA+ change (subjects, classes, semesters, GPA, attendance, holidays, overrides) to the user's account
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || hydratedCloudUid !== uid) return;

    const normalized = normalizeWorkspaceData(
      {
        subjects,
        semesters,
        activeSemesterId,
        exceptions,
        holidays,
        teachingDays,
        dayOrderCount,
        dayOrderOverrides,
        semesterStartDate,
        attendanceConducted,
        attendancePresent,
        attendanceTarget,
        scaleMax,
        currentScalePresetId,
        activeGradeBands,
        timetableSystem,
        timetableSystemConfigured,
      },
      defaultPresets[0].bands
    );

    const sanitized = sanitizeForFirestore(normalized);
    const sig = JSON.stringify(sanitized);

    // Keep local cache immediately up to date for instant reloads
    try {
      localStorage.setItem(`${STORAGE_KEY}_${uid}`, sig);
      localStorage.setItem(STORAGE_KEY, sig);
    } catch (err) {
      console.warn('Failed to save GPA data to localStorage:', err);
    }

    // Skip redundant cloud write when state already matches last persisted snapshot
    if (sig === lastSavedSignatureRef.current) {
      return;
    }

    latestPendingSaveRef.current = { uid, payload: normalized, signature: sig };

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      persistWorkspaceToCloud(uid, normalized, sig);
    }, 500);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [
    user?.uid,
    hydratedCloudUid,
    subjects,
    semesters,
    activeSemesterId,
    exceptions,
    holidays,
    teachingDays,
    dayOrderCount,
    dayOrderOverrides,
    semesterStartDate,
    attendanceConducted,
    attendancePresent,
    attendanceTarget,
    scaleMax,
    currentScalePresetId,
    activeGradeBands,
    timetableSystem,
    timetableSystemConfigured,
    persistWorkspaceToCloud,
  ]);

  // 3. Flush any debounced cloud save immediately when switching tabs or leaving the page
  useEffect(() => {
    const flushPending = () => {
      const pending = latestPendingSaveRef.current;
      if (pending && pending.signature !== lastSavedSignatureRef.current) {
        if (autoSaveTimerRef.current) {
          clearTimeout(autoSaveTimerRef.current);
          autoSaveTimerRef.current = null;
        }
        persistWorkspaceToCloud(pending.uid, pending.payload, pending.signature);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPending();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushPending();
    };
  }, [persistWorkspaceToCloud]);

  // Keep activeSemesterId synchronized with available semesters
  useEffect(() => {
    if (semesters.length === 0) {
      if (activeSemesterId !== '') setActiveSemesterId('');
      return;
    }
    if (!activeSemesterId || !semesters.some(s => s.id === activeSemesterId)) {
      setActiveSemesterId(semesters[semesters.length - 1].id);
    }
  }, [semesters, activeSemesterId]);

  // Resolve active semester and filter active semester subjects (legacy subjects without semesterId appear in default semester)
  const activeSemester = useMemo(() => {
    if (semesters.length === 0) return null;
    return semesters.find(s => s.id === activeSemesterId) || semesters[semesters.length - 1];
  }, [semesters, activeSemesterId]);

  const defaultLegacySemesterId = semesters.length > 0 ? semesters[semesters.length - 1].id : '';

  const activeSemesterSubjects = useMemo(() => {
    if (!activeSemester) return subjects;
    return subjects.filter(
      s => s.semesterId === activeSemester.id || (!s.semesterId && activeSemester.id === defaultLegacySemesterId)
    );
  }, [subjects, activeSemester, defaultLegacySemesterId]);

  // Keep CGPA synced across all semesters (live subject SGPA for semesters with subjects, manual SGPA for others)
  const effectiveSemesters = useMemo(
    () => getEffectiveSemesterRecords(semesters, subjects, activeGradeBands),
    [semesters, subjects, activeGradeBands]
  );

  // Compute SGPA live from active semester subjects & CGPA across all semesters
  const sgpaMetrics = calculateOverallSgpa(activeSemesterSubjects, activeGradeBands);
  const cgpaResult = calculateOverallCgpa(effectiveSemesters);
  const todayDateStr = formatDateToISO(currentTime);
  const todayScheduleResult = getClassOccurrencesForDate(
    todayDateStr,
    activeSemesterSubjects,
    exceptions,
    holidays,
    currentTime,
    teachingDays,
    timetableSystem,
    dayOrderOverrides,
    semesterStartDate
  );
  const liveClassStatus = getLiveCurrentAndUpcomingClasses(
    activeSemesterSubjects,
    exceptions,
    holidays,
    currentTime,
    teachingDays,
    timetableSystem,
    dayOrderOverrides,
    semesterStartDate
  );

  // Monitor upcoming classes for pre-class reminder banner using Master Occurrence Engine
  useEffect(() => {
    const checkUpcomingClasses = () => {
      const now = new Date();
      const todayStr = formatDateToISO(now);
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      // Master engine evaluates exceptions, cancellations, holidays, moved times, fixed day orders, and extra classes
      const todayResult = getClassOccurrencesForDate(
        todayStr,
        activeSemesterSubjects,
        exceptions,
        holidays,
        now,
        teachingDays,
        timetableSystem,
        dayOrderOverrides,
        semesterStartDate
      );

      // If today is a holiday, no class alerts should trigger
      if (todayResult.isHoliday) {
        setActiveClassAlert(null);
        return;
      }

      // Check each active non-cancelled class
      for (const occ of todayResult.activeOccurrences) {
        if (!occ.reminderEnabled) continue;

        const startMin = occ.startMinutes;
        const diff = startMin - currentMinutes;

        // If class starts within the reminder window (1 to reminderMinutes)
        const threshold = occ.reminderMinutes || 20;
        if (diff > 0 && diff <= threshold) {
          setActiveClassAlert({
            subjectName: occ.subjectName,
            room: occ.room,
            startTime: occ.formattedTimeRange.split(' – ')[0] || 'Upcoming',
            minutesLeft: diff,
          });
          return;
        }
      }
      setActiveClassAlert(null);
    };

    checkUpcomingClasses();
    const interval = setInterval(checkUpcomingClasses, 30000);
    return () => clearInterval(interval);
  }, [activeSemesterSubjects, exceptions, holidays, teachingDays, timetableSystem, dayOrderOverrides, semesterStartDate]);

  // Dynamic Day Orders (DO1–DO5 default, expandable up to DO7) & Date-Specific Fix Timetable Overrides
  const handleAddDayOrder = () => {
    if (dayOrderCount >= MAX_DAY_ORDERS) return;
    const nextCount = Math.min(MAX_DAY_ORDERS, dayOrderCount + 1);
    setDayOrderCount(nextCount);
    setTeachingDays(getTeachingDaysForDayOrderCount(nextCount));
    setSaveNotice({
      message: `Added Day Order ${nextCount} (DO${nextCount}). You can now assign classes and calendar dates to DO${nextCount}.`,
      type: 'success',
    });
  };

  const handleRemoveDayOrder = (dayOrderNum: number) => {
    if (dayOrderNum <= DEFAULT_DAY_ORDER_COUNT) return;
    const nextCount = Math.max(DEFAULT_DAY_ORDER_COUNT, dayOrderNum - 1);
    setDayOrderCount(nextCount);
    setTeachingDays(getTeachingDaysForDayOrderCount(nextCount));
    setDayOrderOverrides(prev => {
      const cleaned: DayOrderOverrides = {};
      for (const [dateKey, val] of Object.entries(prev)) {
        if (val <= nextCount) {
          cleaned[dateKey] = val;
        }
      }
      return cleaned;
    });
    setSaveNotice({
      message: `Removed Day Order ${dayOrderNum}. Active Day Orders: DO1–DO${nextCount}.`,
      type: 'info',
    });
  };

  const handleSetDayOrderOverride = (dateStr: string, dayOrder: number | null) => {
    if (dayOrder !== null && dayOrder > 0) {
      // If fixing a date to an explicit Day Order, remove any holiday record on that date so the override takes effect cleanly
      setHolidays(prev => prev.filter(h => h.date !== dateStr));
    }
    setDayOrderOverrides(prev => {
      const next = { ...prev };
      if (dayOrder === null) {
        delete next[dateStr];
      } else {
        next[dateStr] = dayOrder;
      }
      return next;
    });
  };

  const handleSetSemesterStartDate = (dateStr: string) => {
    const trimmed = dateStr.trim();
    if (!trimmed) {
      setSemesterStartDate('');
      setSaveNotice({
        message: 'Semester start date cleared. Day Orders will follow the default weekday cycle.',
        type: 'info',
      });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return;
    setSemesterStartDate(trimmed);
    setSaveNotice({
      message: `Semester start date set to ${formatDisplayDate(trimmed)}. Day Order 1 (DO1) begins on this date.`,
      type: 'success',
    });
  };

  const handleToggleHolidayDate = (dateStr: string, makeHoliday: boolean) => {
    // Clear any manual override on this date so there is no conflict
    setDayOrderOverrides(prev => {
      if (!(dateStr in prev)) return prev;
      const next = { ...prev };
      delete next[dateStr];
      return next;
    });

    if (!makeHoliday) {
      setHolidays(prev => prev.filter(h => h.date !== dateStr));
      setSaveNotice({
        message: `Holiday removed for ${formatDisplayDate(dateStr)}. Day Order sequence updated.`,
        type: 'info',
      });
      return;
    }

    const cleanedOverrides = { ...dayOrderOverrides };
    delete cleanedOverrides[dateStr];
    const withoutThisHoliday = holidays.filter(h => h.date !== dateStr);
    const beforeInfo = getAcademicDayOrderInfo(
      dateStr,
      withoutThisHoliday,
      teachingDays,
      cleanedOverrides,
      semesterStartDate
    );

    const newHoliday: HolidayRecord = {
      id: 'hol-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
      date: dateStr,
      name: 'Holiday',
      description: 'Declared Holiday in Fix Timetable. Day order automatically transfers to the next working day.',
      type: 'HOLIDAY',
      changeType: 'HOLIDAY',
      strategy: 'postpone',
      originalDayOrder: beforeInfo.effectiveDayOrder > 0 ? beforeInfo.effectiveDayOrder : undefined,
      createdAt: Date.now(),
    };

    const updatedHolidays = [...withoutThisHoliday, newHoliday];
    const afterInfo = getAcademicDayOrderInfo(
      dateStr,
      updatedHolidays,
      teachingDays,
      cleanedOverrides,
      semesterStartDate
    );

    setHolidays(updatedHolidays);

    if (afterInfo.carriedForwardTo) {
      setSaveNotice({
        message: `${formatDisplayDate(dateStr)} marked as Holiday. Day Order ${afterInfo.carriedForwardTo.dayOrder} classes automatically transfer to ${formatDisplayDate(afterInfo.carriedForwardTo.dateStr)}.`,
        type: 'success',
      });
    } else {
      setSaveNotice({
        message: `${formatDisplayDate(dateStr)} marked as Holiday.`,
        type: 'success',
      });
    }
  };

  const handleClearAllDayOrderOverrides = () => {
    setDayOrderOverrides({});
    setSaveNotice({
      message: 'All manual Day Order date fixes cleared.',
      type: 'info',
    });
  };

  // Quick subject add from marks tab form
  const handleQuickAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSemester) {
      setShowAddSemesterModal(true);
      setSaveNotice({
        message: 'Create a semester first before adding a subject.',
        type: 'info',
      });
      return;
    }

    const name = subjectNameInput.trim() || `Subject ${activeSemesterSubjects.length + 1}`;
    const credits = Math.max(1, Number(subjectCreditsInput) || 3);

    const newSubject: SubjectCourse = {
      id: 'sub-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
      name,
      semesterId: activeSemester.id,
      credits,
      evaluationMode: 'components',
      components: [
        {
          id: 'comp-' + Date.now(),
          name: 'Internal Assessment',
          obtainedMarks: 40,
          maximumMarks: 50,
          isScaled: true,
          scaledMaximum: 20,
        },
        {
          id: 'comp-' + (Date.now() + 1),
          name: 'End Semester Exam',
          obtainedMarks: 80,
          maximumMarks: 100,
          isScaled: true,
          scaledMaximum: 50,
        },
      ],
      attendance: {
        conducted: 0,
        present: 0,
      },
      timetable: [],
    };

    setSubjects([...subjects, newSubject]);
    setSubjectNameInput('');

    // Open schedule modal directly for user convenience
    setScheduleModalSubject(newSubject);

    try {
      trackGpa.courseAdded(newSubject.name, newSubject.credits, 10);
    } catch (e) {
      console.warn('Analytics courseAdded failed:', e);
    }
  };

  // Full Subject Modal Creator with Schedule Option
  const handleSubjectCreated = (newSubject: SubjectCourse, openScheduleAfter: boolean) => {
    const resolvedSemesterId = newSubject.semesterId || activeSemester?.id;
    const finalSubject: SubjectCourse = {
      ...newSubject,
      semesterId: resolvedSemesterId,
    };
    setSubjects(prev => [...prev, finalSubject]);
    if (resolvedSemesterId) {
      setActiveSemesterId(resolvedSemesterId);
    }
    if (openScheduleAfter) {
      setScheduleModalSubject(finalSubject);
    }
    try {
      trackGpa.courseAdded(finalSubject.name, finalSubject.credits, 10);
    } catch (e) {
      console.warn(e);
    }
  };

  // Update a single subject's entire object
  const handleUpdateSubject = (updated: SubjectCourse) => {
    setSubjects(subjects.map(s => (s.id === updated.id ? updated : s)));
  };

  const handleDeleteSubject = (id: string) => {
    trackGpa.courseRemoved(id);
    setSubjects(subjects.filter(s => s.id !== id));
  };

  // Handle schedule modal save
  const handleSaveSubjectSchedule = (
    subjectId: string,
    slots: TimetableSlot[],
    promptReminder: boolean
  ) => {
    const targetSubject = subjects.find(s => s.id === subjectId);
    if (!targetSubject) return;

    const updated = {
      ...targetSubject,
      timetable: slots,
    };
    handleUpdateSubject(updated);

    if (promptReminder && slots.length > 0) {
      setReminderPromptData({ subject: updated, slots });
    }
  };

  // Handle reminder modal confirmation
  const handleConfirmReminder = (reminderMinutes: number) => {
    if (!reminderPromptData) return;
    const { subject, slots } = reminderPromptData;

    const updatedSlots: TimetableSlot[] = slots.map(slot => ({
      ...slot,
      reminderEnabled: true,
      reminderMinutes,
    }));

    handleUpdateSubject({
      ...subject,
      timetable: updatedSlots,
    });

    setReminderPromptData(null);
    setSaveNotice({
      message: `Reminders enabled! You'll be notified ${reminderMinutes} minutes before each class of ${subject.name}.`,
      type: 'success',
    });
  };

  // Record Attendance for a subject from Timetable or Attendance View
  // "DO NOT automatically mark attendance merely because a timetable event occurred. Only update attendance after the user explicitly chooses Present or Absent."
  const handleRecordAttendance = (subjectId: string, attended: boolean, sessionId?: string) => {
    setSubjects(prevSubjects =>
      prevSubjects.map(sub => {
        if (sub.id !== subjectId) return sub;

        const currentConducted = sub.attendance?.conducted || 0;
        const currentPresent = sub.attendance?.present || 0;
        const newConducted = currentConducted + 1;
        const newPresent = attended ? currentPresent + 1 : currentPresent;

        return {
          ...sub,
          attendance: {
            conducted: newConducted,
            present: newPresent,
            lastLoggedDate: new Date().toISOString(),
          },
        };
      })
    );

    // Also update global totals
    setAttendanceConducted(prev => prev + 1);
    if (attended) {
      setAttendancePresent(prev => prev + 1);
    }

    const sub = subjects.find(s => s.id === subjectId);
    setSaveNotice({
      message: `Recorded ${attended ? 'Present (+1)' : 'Absent'} for ${sub?.name || 'Subject'}.`,
      type: attended ? 'success' : 'info',
    });
  };

  // Update specific subject's raw attendance numbers
  const handleUpdateSubjectAttendance = (subjectId: string, conducted: number, present: number) => {
    setSubjects(prevSubjects =>
      prevSubjects.map(sub => {
        if (sub.id !== subjectId) return sub;
        return {
          ...sub,
          attendance: {
            ...sub.attendance,
            conducted: Math.max(0, conducted),
            present: Math.max(0, Math.min(conducted, present)),
          },
        };
      })
    );
  };

  // Schedule Exception & Holiday Handlers
  const handleOpenAddScheduleChange = (prefill?: { date?: string; subjectId?: string; slotId?: string }) => {
    setEditingException(null);
    setEditingHoliday(null);
    setScheduleExceptionPrefill(prefill || null);
    setShowScheduleExceptionModal(true);
  };

  const handleOpenAddHoliday = (prefillDate?: string) => {
    setEditingException(null);
    setEditingHoliday(null);
    setScheduleExceptionPrefill({ date: prefillDate });
    setShowScheduleExceptionModal(true);
  };

  const handleEditException = (exception: ScheduleException) => {
    setEditingException(exception);
    setEditingHoliday(null);
    setScheduleExceptionPrefill(null);
    setShowScheduleExceptionModal(true);
  };

  const handleEditHoliday = (holiday: HolidayRecord) => {
    setEditingHoliday(holiday);
    setEditingException(null);
    setScheduleExceptionPrefill(null);
    setShowScheduleExceptionModal(true);
  };

  const handleSaveException = (
    exceptionData: Omit<ScheduleException, 'id' | 'createdAt'>,
    exceptionId?: string
  ) => {
    if (exceptionId) {
      // Update existing
      setExceptions(prev =>
        prev.map(ex =>
          ex.id === exceptionId
            ? { ...ex, ...exceptionData }
            : ex
        )
      );
      setSaveNotice({
        message: 'Schedule exception updated successfully.',
        type: 'success',
      });
    } else {
      // Add new
      const newException: ScheduleException = {
        id: 'exc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
        createdAt: Date.now(),
        ...exceptionData,
      };
      setExceptions(prev => [...prev, newException]);
      setSaveNotice({
        message: 'Schedule change applied for this specific date.',
        type: 'success',
      });
    }
  };

  const handleSaveHoliday = (
    holidayData: Omit<HolidayRecord, 'id' | 'createdAt'>,
    holidayId?: string
  ) => {
    if (holidayId) {
      setHolidays(prev =>
        prev.map(h =>
          h.id === holidayId
            ? { ...h, ...holidayData }
            : h
        )
      );
      setSaveNotice({
        message: 'Holiday updated and synced to your account.',
        type: 'success',
      });
    } else {
      const newHoliday: HolidayRecord = {
        id: 'hol-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
        createdAt: Date.now(),
        ...holidayData,
      };
      // Replace any existing holiday on the same date to avoid duplicates
      setHolidays(prev => [...prev.filter(h => h.date !== newHoliday.date), newHoliday]);
      setDayOrderOverrides(prev => {
        if (!(newHoliday.date in prev)) return prev;
        const next = { ...prev };
        delete next[newHoliday.date];
        return next;
      });
      const isSuspendedEntry =
        newHoliday.changeType === 'SUSPENDED' ||
        newHoliday.type === 'SUSPENDED' ||
        newHoliday.noReplacement;
      setSaveNotice({
        message: isSuspendedEntry
          ? `Classes suspended on ${formatDisplayDate(newHoliday.date)}.`
          : `Holiday "${newHoliday.name}" saved. Day Order ${
              newHoliday.originalDayOrder || ''
            } automatically transfers to ${
              newHoliday.replacementDate
                ? formatDisplayDate(newHoliday.replacementDate)
                : 'the next working day'
            }.`,
        type: 'success',
      });
    }
  };

  const handleSaveHolidays = (holidayBatch: Omit<HolidayRecord, 'id' | 'createdAt'>[]) => {
    if (holidayBatch.length === 0) return;
    const nowTs = Date.now();
    const newRecords: HolidayRecord[] = holidayBatch.map((item, idx) => ({
      id: `hol-${nowTs}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
      createdAt: nowTs + idx,
      ...item,
    }));
    const newDateSet = new Set(newRecords.map(r => r.date));
    setHolidays(prev => [...prev.filter(h => !newDateSet.has(h.date)), ...newRecords]);
    setDayOrderOverrides(prev => {
      let changed = false;
      const next = { ...prev };
      for (const dateKey of newDateSet) {
        if (dateKey in next) {
          delete next[dateKey];
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    const first = newRecords[0];
    setSaveNotice({
      message: `${newRecords.length}-day holiday saved. Day Order ${
        first.originalDayOrder || ''
      } classes automatically transfer to ${
        first.replacementDate ? formatDisplayDate(first.replacementDate) : 'the next working day'
      }.`,
      type: 'success',
    });
  };

  const handleDeleteException = (id: string) => {
    setExceptions(prev => prev.filter(ex => ex.id !== id));
    setSaveNotice({
      message: 'Schedule exception removed. Normal weekly schedule restored.',
      type: 'info',
    });
  };

  const handleDeleteHoliday = (id: string) => {
    setHolidays(prev => prev.filter(h => h.id !== id));
    setSaveNotice({
      message: 'Holiday removed.',
      type: 'info',
    });
  };

  const handleClearAllData = () => {
    setSubjects([]);
    setSemesters([]);
    setActiveSemesterId('');
    setExceptions([]);
    setHolidays([]);
    setTeachingDays(DEFAULT_TEACHING_DAYS);
    setDayOrderCount(DEFAULT_DAY_ORDER_COUNT);
    setDayOrderOverrides({});
    setSemesterStartDate('');
    setAttendanceConducted(0);
    setAttendancePresent(0);
    setShowClearConfirmModal(false);
    localStorage.removeItem(STORAGE_KEY);
    if (user?.uid) {
      localStorage.removeItem(`${STORAGE_KEY}_${user.uid}`);
    }
    setSaveNotice({
      message: 'All GPA+ courses, schedules, semesters, and attendance have been reset.',
      type: 'info',
    });
  };

  // Handlers for Semesters (State + Firestore persistence)
  const handleAddSemester = async (sem?: Omit<SemesterRecord, 'id'>) => {
    const nextSemNumber = semesters.length + 1;
    const createdAt = Date.now();
    const newSem: SemesterRecord = {
      id: 'sem-' + createdAt + '-' + Math.random().toString(36).substring(2, 5),
      semesterName: sem?.semesterName?.trim() || `Semester ${nextSemNumber}`,
      sgpa: sem?.sgpa ?? 0,
      totalCredits: sem?.totalCredits ?? 0,
      createdAt,
    };

    setSemesters(prev => [...prev, newSem]);
    setActiveSemesterId(newSem.id);

    try {
      trackGpa.semAdded(newSem.semesterName, newSem.sgpa, newSem.totalCredits);
    } catch (e) {
      console.warn(e);
    }

    if (user) {
      try {
        const docRef = await addDoc(collection(db, 'users', user.uid, 'gpa_records'), {
          type: 'semester',
          semesterId: newSem.id,
          semesterName: newSem.semesterName,
          sgpa: Number(newSem.sgpa.toFixed(2)),
          totalCredits: newSem.totalCredits,
          scale: scaleMax,
          createdAt,
        });
        setSemesters(prev =>
          prev.map(item =>
            item.id === newSem.id ? { ...item, firestoreDocId: docRef.id } : item
          )
        );
      } catch (err) {
        console.warn('Could not persist semester to Firestore:', err);
      }
    }

    return newSem;
  };

  const handleCreateSemesterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newSemesterName.trim();
    if (!trimmedName) {
      setAddSemesterError('Please enter a semester name (e.g. Semester 3).');
      return;
    }

    if (semesters.some(s => s.semesterName.trim().toLowerCase() === trimmedName.toLowerCase())) {
      setAddSemesterError(`"${trimmedName}" already exists. Please choose a unique name.`);
      return;
    }

    let sgpaVal = 0;
    let creditsVal = 0;

    if (newSemesterMode === 'completed') {
      const parsedSgpa = Number(newSemesterSgpa);
      const parsedCredits = Number(newSemesterCredits);
      if (!Number.isFinite(parsedSgpa) || parsedSgpa < 0 || parsedSgpa > scaleMax) {
        setAddSemesterError(`Term SGPA must be between 0.00 and ${scaleMax.toFixed(2)}.`);
        return;
      }
      if (!Number.isFinite(parsedCredits) || parsedCredits < 1 || parsedCredits > 60) {
        setAddSemesterError('Total credits must be between 1 and 60.');
        return;
      }
      sgpaVal = Number(parsedSgpa.toFixed(2));
      creditsVal = Math.round(parsedCredits);
    }

    setAddSemesterError(null);
    setSavingSemester(true);
    try {
      await handleAddSemester({
        semesterName: trimmedName,
        sgpa: sgpaVal,
        totalCredits: creditsVal,
      });
      setNewSemesterName('');
      setNewSemesterSgpa('');
      setNewSemesterCredits('');
      setNewSemesterMode('active');
      setShowAddSemesterModal(false);
      setSaveNotice({
        message: `"${trimmedName}" added and selected as your active semester.`,
        type: 'success',
      });
    } finally {
      setSavingSemester(false);
    }
  };

  const handleRemoveSemester = async (id: string) => {
    const target = semesters.find(s => s.id === id);
    setSemesters(prev => prev.filter(s => s.id !== id));
    if (user && target?.firestoreDocId) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'gpa_records', target.firestoreDocId));
      } catch (err) {
        console.warn('Could not delete semester from Firestore:', err);
      }
    }
  };

  const handleClearSemesters = () => {
    setSemesters([]);
    setActiveSemesterId('');
  };

  // Scale preset selection
  const handleSelectPreset = (preset: GradingScalePreset) => {
    setCurrentScalePresetId(preset.id);
    setScaleMax(preset.scaleMax);
    setActiveGradeBands(preset.bands);
    trackGpa.scaleChanged(preset.scaleMax);
  };

  const handleSaveCustomBands = (bands: GradeBand[], newScaleMax: 10 | 4) => {
    setCurrentScalePresetId('custom');
    setScaleMax(newScaleMax);
    setActiveGradeBands(bands);
    trackGpa.scaleChanged(newScaleMax);
  };

  // Fetch Cloud Saved records & persisted Semesters for authenticated users
  const fetchSavedRecords = async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const q = query(collection(db, 'users', user.uid, 'gpa_records'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      const list: SavedGpaRecord[] = [];
      const cloudSemesters: SemesterRecord[] = [];

      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        if (data.type === 'semester') {
          cloudSemesters.push({
            id: data.semesterId || docSnap.id,
            semesterName: data.semesterName || 'Semester',
            sgpa: typeof data.sgpa === 'number' ? data.sgpa : 0,
            totalCredits: typeof data.totalCredits === 'number' ? data.totalCredits : 0,
            firestoreDocId: docSnap.id,
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          });
        } else if (data.type === 'sgpa' || data.type === 'cgpa') {
          list.push({ id: docSnap.id, ...data } as SavedGpaRecord);
        }
      });

      setSavedRecords(list);

      if (!cloudWorkspaceExistedRef.current && cloudSemesters.length > 0) {
        // One-time migration of legacy semester docs when workspace doc did not exist yet
        cloudWorkspaceExistedRef.current = true;
        cloudSemesters.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setSemesters(prev => {
          const merged = [...prev];
          for (const cSem of cloudSemesters) {
            const idx = merged.findIndex(
              m =>
                m.id === cSem.id ||
                m.semesterName.trim().toLowerCase() === cSem.semesterName.trim().toLowerCase()
            );
            if (idx === -1) {
              merged.push(cSem);
            } else if (!merged[idx].firestoreDocId && cSem.firestoreDocId) {
              merged[idx] = { ...merged[idx], firestoreDocId: cSem.firestoreDocId };
            }
          }
          return merged;
        });
      }
    } catch (err) {
      console.warn('Could not load saved GPA records:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (user && hydratedCloudUid === user.uid) {
      fetchSavedRecords();
    } else if (!user) {
      setSavedRecords([]);
    }
  }, [user, hydratedCloudUid]);

  // Cloud Save Action
  const handleSaveGpaRecord = async (type: 'sgpa' | 'cgpa') => {
    setSaveNotice(null);

    if (!user) {
      setShowAuthModal(true);
      return;
    }

    const score = type === 'sgpa' ? sgpaMetrics.sgpa : calculateOverallCgpa(effectiveSemesters).cgpa;
    const totalCredits =
      type === 'sgpa' ? sgpaMetrics.totalCredits : calculateOverallCgpa(effectiveSemesters).totalCredits;

    if (totalCredits === 0) {
      setSaveNotice({ message: 'Please add subjects or semester credits before saving.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, 'users', user.uid, 'gpa_records'), {
        type,
        score: Number(score.toFixed(2)),
        scale: scaleMax,
        totalCredits,
        percentage: getEquivalentPercentageString(score, scaleMax),
        createdAt: Date.now(),
      });

      trackGpa.recordSaved(type, Number(score.toFixed(2)), totalCredits);

      setSaveNotice({
        message: `Your ${type.toUpperCase()} result (${score.toFixed(2)} / ${scaleMax.toFixed(1)}) saved successfully to your cloud profile!`,
        type: 'success',
      });
      fetchSavedRecords();
    } catch (err: any) {
      setSaveNotice({ message: 'Failed to save GPA record: ' + (err.message || err), type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'gpa_records', recordId));
      setSavedRecords(savedRecords.filter(r => r.id !== recordId));
      setSaveNotice({ message: 'Record deleted from your cloud profile.', type: 'info' });
    } catch (err) {
      console.warn('Error deleting record:', err);
    }
  };

  // 1. Loading State Screen
  if (loading) {
    return (
      <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col items-center justify-center p-6 pt-24 relative">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[28rem] h-[28rem] bg-brand-blue/10 rounded-full blur-[140px] pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center gap-4 text-center bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl px-8 py-7 shadow-2xl max-w-xs w-full">
          <div className="w-12 h-12 rounded-xl bg-brand-blue/15 border border-brand-blue/25 flex items-center justify-center">
            <Calculator className="w-6 h-6 text-brand-blue" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-serif font-bold text-white">Loading GPA+ Suite</h3>
            <p className="text-xs text-slate-400">Verifying your session and saved records…</p>
          </div>
          <Loader2 className="w-5 h-5 animate-spin text-brand-blue" />
        </div>
      </div>
    );
  }

  // 2. Mandatory Authentication Gate Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-[#030712] text-slate-100 pt-24 sm:pt-28 pb-24 px-4 sm:px-6 relative selection:bg-brand-blue selection:text-white">
        {/* Subtle Ambient Glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] bg-brand-blue/10 rounded-full blur-[160px] pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-[320px] h-[320px] bg-indigo-500/8 rounded-full blur-[120px] pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-2xl mx-auto z-10 relative"
        >
          <div className="bg-[#0b101f]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
            {/* Header */}
            <div className="text-center space-y-4 mb-8">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-300/90">
                <Lock className="w-3.5 h-3.5" />
                <span>Sign in required to sync your workspace</span>
              </div>

              <div className="w-16 h-16 mx-auto rounded-2xl bg-brand-blue/15 border border-brand-blue/30 flex items-center justify-center shadow-lg shadow-brand-blue/10">
                <Calculator className="w-8 h-8 text-brand-blue" />
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-white tracking-tight">
                  Sign in to GravityVerse GPA+
                </h1>
                <p className="text-sm text-slate-400 max-w-lg mx-auto leading-relaxed">
                  Keep your subject marks, weekly timetable, attendance targets, and multi-semester CGPA records synced safely across sessions.
                </p>
              </div>
            </div>

            {/* Feature Highlights Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-start gap-3">
                <div className="p-2 rounded-lg bg-brand-blue/15 text-brand-blue shrink-0">
                  <Calculator className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white">Component Scaling</h4>
                  <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                    Weight internal tests, labs, and final exams into exact SGPA grade points.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-start gap-3">
                <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400 shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white">Schedule & Exceptions</h4>
                  <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                    Track weekday or Day Order timetables, holidays, and class reschedules.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-start gap-3">
                <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white">Attendance Forecast</h4>
                  <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                    Calculate safe bunks or required classes to stay above your 75% threshold.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400 shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white">Cloud Profile Sync</h4>
                  <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                    Save SGPA and CGPA snapshots directly to your GravityVerse profile.
                  </p>
                </div>
              </div>
            </div>

            {/* Auth Notices */}
            {authNotice && (
              <div className="p-3.5 rounded-xl mb-6 bg-blue-500/10 border border-blue-500/25 text-xs text-blue-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed font-medium">{authNotice}</p>
              </div>
            )}

            {/* Auth Action Buttons */}
            <div className="space-y-3">
              <button
                onClick={loginWithGoogle}
                disabled={signingIn}
                type="button"
                className="w-full h-12 px-4 bg-white hover:bg-slate-100 text-slate-900 rounded-xl font-semibold text-sm flex items-center justify-center gap-3 shadow-lg shadow-white/5 transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-900" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>{signingIn ? 'Authenticating…' : 'Continue with Google'}</span>
              </button>

              <Link
                to="/login"
                state={{ from: location }}
                className="w-full h-12 px-4 bg-brand-blue hover:bg-blue-500 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-brand-blue/20 transition-all"
              >
                <span>Sign In or Register with Email</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Bottom Auxiliary Links */}
            <div className="mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
              <Link to="/" className="hover:text-white transition-colors flex items-center gap-1.5">
                <span>← Back to Home</span>
              </Link>
              <a
                href={SRM_REDIRECT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-brand-blue transition-colors flex items-center gap-1"
              >
                <span>SRM Academia Portal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  const subjectColors = subjects.reduce<Record<string, string>>((acc, s) => {
    if (s.color) acc[s.id] = s.color;
    return acc;
  }, {});

  const attendancePct =
    attendanceConducted > 0
      ? Math.round((attendancePresent / attendanceConducted) * 100)
      : null;

  const studentName =
    user.displayName?.trim() ||
    (user.email ? user.email.split('@')[0] : 'Student');
  const studentInitial = studentName.charAt(0).toUpperCase();

  const activeOverrideCount = Object.keys(dayOrderOverrides).length;

  const portalNavItems: Array<{
    id: 'overview' | 'academics' | 'cgpa' | 'timetable' | 'attendance' | 'prediction' | 'resources' | 'fix_timetable';
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    meta?: string;
  }> = [
    {
      id: 'overview',
      label: 'Academic Overview',
      shortLabel: 'Overview',
      icon: LayoutDashboard,
    },
    {
      id: 'academics',
      label: 'Marks & SGPA',
      shortLabel: 'Marks & SGPA',
      icon: Calculator,
      meta: `${activeSemesterSubjects.length}`,
    },
    {
      id: 'cgpa',
      label: 'CGPA Records',
      shortLabel: 'CGPA',
      icon: Star,
      meta: `${semesters.length}`,
    },
    {
      id: 'timetable',
      label: 'Weekly Timetable',
      shortLabel: 'Timetable',
      icon: Calendar,
      meta: `${todayScheduleResult.activeOccurrences.length}`,
    },
    {
      id: 'attendance',
      label: 'Attendance',
      shortLabel: 'Attendance',
      icon: CalendarCheck,
      meta: attendancePct !== null ? `${attendancePct}%` : '—',
    },
    {
      id: 'prediction',
      label: 'What-If Simulator',
      shortLabel: 'Prediction',
      icon: TrendingUp,
    },
    {
      id: 'resources',
      label: 'Resources',
      shortLabel: 'Resources',
      icon: BookOpen,
    },
    {
      id: 'fix_timetable',
      label: 'Fix Timetable',
      shortLabel: 'Fix Timetable',
      icon: SlidersHorizontal,
      meta: activeOverrideCount > 0 ? `${activeOverrideCount}` : `DO1–${dayOrderCount}`,
    },
  ];

  const activeSectionMeta: Record<
    typeof activeTab,
    { title: string; subtitle: string }
  > = {
    overview: {
      title: 'Academic Overview',
      subtitle: 'Live summary of your CGPA, current semester grades, attendance standing, and schedule.',
    },
    academics: {
      title: 'Marks & Semester SGPA',
      subtitle: 'Manage enrolled courses, weighted assessment components, and credit-weighted SGPA.',
    },
    cgpa: {
      title: 'Cumulative CGPA Records',
      subtitle: 'Track semester-by-semester SGPAs, credit loads, progression trends, and overall CGPA.',
    },
    timetable: {
      title: 'Weekly Timetable & Exceptions',
      subtitle: 'Organize class slots, university Day Order rotations, holidays, and class reminders.',
    },
    attendance: {
      title: 'Attendance Tracker',
      subtitle: 'Monitor overall and subject-wise attendance against your target eligibility threshold.',
    },
    prediction: {
      title: 'Academic Prediction Simulator',
      subtitle: 'Model upcoming exams, missed classes, and future semesters before grades lock.',
    },
    resources: {
      title: 'University Study Resources Hub',
      subtitle: 'Browse lab manuals, PYQs, study notes, syllabus links, community uploads, and AI study guides.',
    },
    fix_timetable: {
      title: 'Fix Timetable & Day Orders',
      subtitle: 'Click any calendar date to assign an existing Day Order or add up to 7 Day Orders.',
    },
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 pt-20 sm:pt-24 pb-24 sm:pb-28 selection:bg-brand-blue selection:text-white relative overflow-x-hidden w-full max-w-full">
      {/* Subtle Ambient Lighting */}
      <div className="absolute top-0 left-1/4 w-[28rem] h-[28rem] bg-brand-blue/[0.07] rounded-full blur-[160px] pointer-events-none" />
      <div className="absolute top-1/3 right-0 w-[24rem] h-[24rem] bg-indigo-600/[0.07] rounded-full blur-[150px] pointer-events-none" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full min-w-0">
        {/* CampusWeb-Style Dual-Column Portal Shell */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-7 items-start">
          {/* DESKTOP PORTAL SIDEBAR NAVIGATION RAIL */}
          <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col gap-5 sticky top-24 self-start">
            {/* Student Portal Identity Card */}
            <div className="p-4 bg-[#0b101f]/95 border border-white/[0.08] rounded-2xl space-y-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-brand-blue/15 border border-brand-blue/30 text-blue-300 flex items-center justify-center font-serif font-bold text-base shrink-0">
                  {studentInitial}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {studentName}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    GravityVerse GPA+ Portal
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] grid grid-cols-2 gap-2 text-xs">
                <div className="bg-[#060913] border border-white/[0.06] rounded-lg px-2.5 py-2">
                  <span className="text-[10px] text-slate-500 block">Scale</span>
                  <span className="font-mono font-semibold text-slate-200 tabular-nums">
                    {scaleMax.toFixed(1)} GPA
                  </span>
                </div>
                <div className="bg-[#060913] border border-white/[0.06] rounded-lg px-2.5 py-2">
                  <span className="text-[10px] text-slate-500 block">Schedule</span>
                  <span className="font-medium text-slate-200 truncate block">
                    {timetableSystem === 'day_order' ? 'Day Order' : 'Weekday'}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Portal Navigation */}
            <nav
              role="tablist"
              aria-label="GPA+ Portal Sections"
              className="p-2 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-1"
            >
              <span className="px-3 pt-1.5 pb-1 block text-[11px] font-medium text-slate-500">
                Academic Modules
              </span>
              {portalNavItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMoreMenuOpen(false);
                    }}
                    className={`w-full h-10 px-3 rounded-xl text-[13px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-brand-blue text-white shadow-sm shadow-brand-blue/25'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.meta !== undefined && (
                      <span
                        className={`text-[11px] font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-blue-100' : 'text-slate-500'
                        }`}
                      >
                        {item.meta}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Portal Utilities */}
            <div className="p-2 bg-[#0b101f]/80 border border-white/[0.08] rounded-2xl space-y-0.5 text-xs">
              <span className="px-3 pt-1.5 pb-1 block text-[11px] font-medium text-slate-500">
                Portal Settings &amp; Records
              </span>

              <button
                type="button"
                onClick={() => {
                  if (!user) setShowAuthModal(true);
                  else setShowHistory(true);
                }}
                className="w-full h-9 px-3 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.05] flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <History className="w-3.5 h-3.5 text-brand-blue" />
                  <span>Cloud GPA History</span>
                </span>
                {savedRecords.length > 0 && (
                  <span className="font-mono text-[11px] text-blue-300 tabular-nums">
                    {savedRecords.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowGradingModal(true)}
                className="w-full h-9 px-3 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.05] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <Scale className="w-3.5 h-3.5 text-brand-blue" />
                <span>Grading Scale ({scaleMax}.0)</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTimetableSystemModal(true)}
                className="w-full h-9 px-3 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.05] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
                <span>Timetable System</span>
              </button>

              <a
                href={SRM_REDIRECT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-9 px-3 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.05] flex items-center justify-between gap-2 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  <span>SRM Academia</span>
                </span>
              </a>

              <div className="border-t border-white/[0.06] my-1.5" />

              <button
                type="button"
                onClick={() => setShowClearConfirmModal(true)}
                className="w-full h-9 px-3 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Local Data</span>
              </button>
            </div>
          </aside>

          {/* MAIN PORTAL VIEWPORT */}
          <main className="flex-1 min-w-0 w-full space-y-5 sm:space-y-6">
            {/* MOBILE & TABLET HEADER + TAB NAVIGATION */}
            <div className="lg:hidden space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-serif font-bold text-white tracking-tight">
                    GPA+ Portal
                  </h1>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {scaleMax.toFixed(1)} Scale · {timetableSystem === 'day_order' ? 'Day Order' : 'Weekday'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) setShowAuthModal(true);
                      else setShowHistory(true);
                    }}
                    className="h-9 px-3 bg-[#0b101f] hover:bg-white/[0.07] border border-white/[0.1] text-slate-200 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="View Cloud GPA History"
                  >
                    <History className="w-3.5 h-3.5 text-brand-blue" />
                    <span className="hidden sm:inline">History</span>
                    {savedRecords.length > 0 && (
                      <span className="font-mono text-[11px] text-blue-300 tabular-nums">
                        {savedRecords.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGradingModal(true)}
                    className="h-9 px-3 bg-[#0b101f] hover:bg-white/[0.07] border border-white/[0.1] text-slate-200 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Grading Scale"
                  >
                    <Scale className="w-3.5 h-3.5 text-brand-blue" />
                    <span className="hidden sm:inline">Scale</span>
                  </button>

                  {/* Mobile More Options Dropdown */}
                  <div className="relative" ref={moreMenuRef}>
                    <button
                      type="button"
                      onClick={() => setMoreMenuOpen(prev => !prev)}
                      className={`h-9 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                        moreMenuOpen
                          ? 'bg-white/[0.12] border-white/25 text-white'
                          : 'bg-[#0b101f] hover:bg-white/[0.07] border-white/[0.1] text-slate-300 hover:text-white'
                      }`}
                      aria-label="Academic Settings and More Options"
                      aria-expanded={moreMenuOpen}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    <AnimatePresence>
                      {moreMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.96, y: 4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96, y: 4 }}
                          transition={{ duration: 0.14 }}
                          className="absolute right-0 top-full mt-2 w-56 bg-[#0d1324] border border-white/[0.12] rounded-xl shadow-2xl p-1.5 z-50 space-y-0.5 text-xs text-white"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              setShowTimetableSystemModal(true);
                            }}
                            className="w-full text-left px-3 py-2.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <CalendarClock className="w-4 h-4 text-sky-400 shrink-0" />
                            <span>Timetable System Setup</span>
                          </button>

                          <a
                            href={SRM_REDIRECT_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full text-left px-3 py-2.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2.5 transition-colors"
                          >
                            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>SRM Academia Portal</span>
                          </a>

                          <div className="border-t border-white/[0.08] my-1" />

                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              setShowClearConfirmModal(true);
                            }}
                            className="w-full text-left px-3 py-2.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors cursor-pointer font-medium"
                          >
                            <RotateCcw className="w-4 h-4 text-rose-400 shrink-0" />
                            <span>Reset All GPA+ Data</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Scrollable Mobile/Tablet Portal Nav Bar */}
              <div className="p-1.5 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl overflow-hidden">
                <nav
                  role="tablist"
                  aria-label="GPA+ Sections Mobile"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                >
                  {portalNavItems.map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        aria-selected={isActive}
                        onClick={() => {
                          setActiveTab(tab.id);
                          setMoreMenuOpen(false);
                        }}
                        className={`h-10 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-brand-blue text-white'
                            : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{tab.shortLabel}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* PORTAL WORKSPACE TOP HEADER & BREADCRUMB */}
            <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <span>GravityVerse</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                  <span>GPA+ Portal</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                  <span className="text-slate-200 font-medium">
                    {activeSectionMeta[activeTab].title}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-white tracking-tight">
                  {activeSectionMeta[activeTab].title}
                </h1>
                <p className="text-xs sm:text-sm text-slate-400">
                  {activeSectionMeta[activeTab].subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                <span className="hidden xl:inline-flex items-center gap-2 h-10 px-3.5 bg-[#0b101f] border border-white/[0.08] rounded-xl text-xs font-mono text-slate-300 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-brand-blue" />
                  {formatDisplayDate(formatDateToISO(currentTime), { includeDay: true })}
                </span>

                {(activeTab === 'overview' || activeTab === 'academics' || activeTab === 'cgpa') && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewSemesterName(`Semester ${semesters.length + 1}`);
                      setAddSemesterError(null);
                      setShowAddSemesterModal(true);
                    }}
                    className="h-10 px-3.5 bg-[#0b101f] hover:bg-white/[0.08] border border-white/[0.14] text-slate-100 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-4 h-4 text-emerald-400" />
                    <span>Add Semester</span>
                  </button>
                )}

                {(activeTab === 'overview' || activeTab === 'academics') && (
                  <button
                    type="button"
                    onClick={() => setShowAddSubjectModal(true)}
                    className="h-10 px-4 bg-brand-blue hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors shadow-md shadow-brand-blue/20 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Subject</span>
                  </button>
                )}

                {(activeTab === 'overview' || activeTab === 'timetable' || activeTab === 'prediction') && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('fix_timetable')}
                    className="h-10 px-3.5 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-indigo-200 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-indigo-300" />
                    <span>Fix Timetable</span>
                  </button>
                )}

                {activeTab === 'timetable' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSemesterSubjects.length === 0) setShowAddSubjectModal(true);
                      else setScheduleModalSubject(activeSemesterSubjects[0]);
                    }}
                    className="h-10 px-4 bg-brand-blue hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors shadow-md shadow-brand-blue/20 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Class Slot</span>
                  </button>
                )}
              </div>
            </header>

            {/* Active Semester Selector Bar */}
            {activeTab !== 'cgpa' && activeTab !== 'resources' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[#0b101f]/80 border border-white/[0.08] rounded-2xl">
                <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                  <span className="text-xs font-semibold text-slate-400 inline-flex items-center gap-1.5 shrink-0">
                    <Layers className="w-3.5 h-3.5 text-brand-blue" />
                    <span>Active Semester:</span>
                  </span>

                  {semesters.length === 0 ? (
                    <span className="text-xs text-amber-300">
                      No semesters created yet
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {semesters.map(sem => {
                        const isSelected = activeSemester?.id === sem.id;
                        const semCount = subjects.filter(
                          s =>
                            s.semesterId === sem.id ||
                            (!s.semesterId && sem.id === defaultLegacySemesterId)
                        ).length;
                        return (
                          <button
                            key={sem.id}
                            type="button"
                            onClick={() => setActiveSemesterId(sem.id)}
                            className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-brand-blue text-white shadow-sm shadow-brand-blue/25'
                                : 'bg-white/[0.04] hover:bg-white/[0.09] text-slate-300 hover:text-white border border-white/[0.06]'
                            }`}
                          >
                            <span>{sem.semesterName}</span>
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                isSelected ? 'text-blue-100' : 'text-slate-500'
                              }`}
                            >
                              ({semCount})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setNewSemesterName(`Semester ${semesters.length + 1}`);
                    setAddSemesterError(null);
                    setShowAddSemesterModal(true);
                  }}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Semester</span>
                </button>
              </div>
            )}

            {/* Pre-class Active Reminder Alert Banner */}
            {activeClassAlert && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3.5 sm:px-4 bg-brand-blue/10 border border-brand-blue/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 text-slate-100">
                  <div className="w-9 h-9 rounded-lg bg-brand-blue/20 border border-brand-blue/30 flex items-center justify-center text-blue-300 shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="font-semibold text-blue-300 block">
                      Upcoming Class Reminder
                    </span>
                    <p className="text-slate-200 tabular-nums">
                      <strong className="text-white">{activeClassAlert.subjectName}</strong> starts in{' '}
                      <strong className="text-white">{activeClassAlert.minutesLeft} mins</strong> at{' '}
                      <strong className="text-white">{activeClassAlert.startTime}</strong>
                      {activeClassAlert.room && ` (${activeClassAlert.room})`}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveClassAlert(null)}
                  className="self-end sm:self-center text-slate-300 hover:text-white text-xs font-medium px-3 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Dismiss</span>
                </button>
              </motion.div>
            )}

            {/* Timetable System Setup Prompt Banner */}
            {!timetableSystemConfigured && activeTab === 'overview' && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 sm:p-5 bg-[#0b101f]/95 border border-sky-500/25 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
                    <CalendarClock className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-sans font-semibold text-white">
                      Configure your university timetable format
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Choose <strong className="text-slate-200">Day Order (Day 1, 2, 3…)</strong> for cyclical schedules like SRM, or <strong className="text-slate-200">Weekday (Mon–Sun)</strong> for standard weekly classes.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowTimetableSystemModal(true)}
                  className="w-full md:w-auto h-10 px-4 bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <span>Choose Format</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            )}

            {/* Save Notice Alert Banner */}
            {saveNotice && (
              <motion.div
                role="status"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 transition-all ${
                  saveNotice.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : saveNotice.type === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : 'bg-blue-500/10 border-blue-500/30 text-blue-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {saveNotice.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : saveNotice.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  ) : (
                    <Info className="w-4 h-4 text-blue-400 shrink-0" />
                  )}
                  <span>{saveNotice.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSaveNotice(null)}
                  className="text-slate-300 hover:text-white font-medium text-xs px-2 py-1 rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </motion.div>
            )}

            {/* MAIN WORKSPACE CONTENT BY TAB */}
            <AnimatePresence mode="wait">
              {/* 1. OVERVIEW PORTAL DASHBOARD (1. Current & Upcoming Class -> 2. Timetable -> 3. All Other Overview Cards) */}
              {activeTab === 'overview' && (
                <motion.div
                  key="tab-overview"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-6"
                >
                  {/* 1. CURRENT CLASS & UPCOMING CLASS CARD (TOP PRIORITY) */}
                  <section className="p-5 sm:p-6 bg-[#0b101f]/95 border border-white/[0.1] rounded-2xl shadow-xl space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-white/[0.08]">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="text-base font-sans font-semibold text-white">
                            Current &amp; Upcoming Class
                          </h2>
                          <p className="text-xs text-slate-400 tabular-nums">
                            {formatDisplayDate(liveClassStatus.todayDate, { includeDay: true })}
                            {timetableSystem === 'day_order' && liveClassStatus.todayDayOrder
                              ? ` · Day Order ${liveClassStatus.todayDayOrder}`
                              : ''}
                            {' · '}
                            {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenAddScheduleChange()}
                          className="h-8 px-3 bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-300 hover:text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                        >
                          Schedule Change
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (activeSemesterSubjects.length === 0) setShowAddSubjectModal(true);
                            else setScheduleModalSubject(activeSemesterSubjects[0]);
                          }}
                          className="h-8 px-3 bg-brand-blue/15 hover:bg-brand-blue/25 border border-brand-blue/30 text-blue-200 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Slot</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Left: Live Ongoing Class */}
                      <div
                        className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-4 min-w-0 ${
                          liveClassStatus.currentClass
                            ? 'bg-emerald-500/[0.08] border-emerald-500/35'
                            : 'bg-[#060913]/80 border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                liveClassStatus.currentClass
                                  ? 'bg-emerald-400 animate-pulse'
                                  : 'bg-slate-600'
                              }`}
                            />
                            <span>Current Class</span>
                          </span>
                          {liveClassStatus.currentClass ? (
                            <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 text-[11px] font-mono font-bold tabular-nums">
                              {liveClassStatus.currentClass.minutesUntilEnd >= 60
                                ? `${Math.floor(liveClassStatus.currentClass.minutesUntilEnd / 60)}h ${liveClassStatus.currentClass.minutesUntilEnd % 60}m left`
                                : `${Math.max(1, liveClassStatus.currentClass.minutesUntilEnd)}m remaining`}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">
                              {liveClassStatus.isTodayHoliday
                                ? 'Holiday'
                                : liveClassStatus.isTodaySuspended
                                ? 'Suspended'
                                : 'No ongoing class'}
                            </span>
                          )}
                        </div>

                        {liveClassStatus.currentClass ? (
                          <div className="space-y-3 min-w-0">
                            <div className="space-y-1">
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <h3 className="text-lg font-bold text-white truncate">
                                  {liveClassStatus.currentClass.subjectName}
                                </h3>
                                {liveClassStatus.currentClass.subjectCode && (
                                  <span className="text-xs font-mono text-emerald-300/90">
                                    {liveClassStatus.currentClass.subjectCode}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-300 font-mono tabular-nums">
                                {liveClassStatus.currentClass.startTime} – {liveClassStatus.currentClass.endTime}
                                {liveClassStatus.currentClass.room
                                  ? ` · ${liveClassStatus.currentClass.room}`
                                  : ''}
                                {liveClassStatus.currentClass.instructor
                                  ? ` · ${liveClassStatus.currentClass.instructor}`
                                  : ''}
                              </p>
                            </div>

                            {/* Live Session Progress Bar */}
                            <div className="space-y-1">
                              <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                                  style={{ width: `${liveClassStatus.currentClassProgressPercent}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                                <span>{liveClassStatus.currentClassProgressPercent}% elapsed</span>
                                <span>Ends at {liveClassStatus.currentClass.endTime}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleRecordAttendance(
                                    liveClassStatus.currentClass!.subjectId,
                                    true,
                                    liveClassStatus.currentClass!.id
                                  )
                                }
                                className="flex-1 h-8 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Mark Present</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRecordAttendance(
                                    liveClassStatus.currentClass!.subjectId,
                                    false,
                                    liveClassStatus.currentClass!.id
                                  )
                                }
                                className="flex-1 h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Mark Absent</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="py-3 space-y-1">
                            <p className="text-sm font-semibold text-slate-200">
                              {liveClassStatus.isTodayHoliday
                                ? `${liveClassStatus.holidayName || 'University Holiday'} — Classes Cancelled`
                                : liveClassStatus.isTodaySuspended
                                ? 'Classes are suspended today'
                                : 'You have no class in session right now'}
                            </p>
                            <p className="text-xs text-slate-400">
                              {liveClassStatus.todayActiveCount > 0
                                ? `${liveClassStatus.todayActiveCount} active ${liveClassStatus.todayActiveCount === 1 ? 'class' : 'classes'} scheduled today.`
                                : 'Check your next upcoming class or add periods in your timetable below.'}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Right: Next Upcoming Class */}
                      <div
                        className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-4 min-w-0 ${
                          liveClassStatus.upcomingClass
                            ? 'bg-brand-blue/[0.08] border-brand-blue/30'
                            : 'bg-[#060913]/80 border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                            <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
                            <span>Upcoming Class</span>
                          </span>
                          {liveClassStatus.upcomingClass ? (
                            <span className="px-2.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[11px] font-mono font-bold tabular-nums">
                              {liveClassStatus.upcomingClassIsToday
                                ? liveClassStatus.upcomingClass.minutesUntilStart >= 60
                                  ? `In ${Math.floor(liveClassStatus.upcomingClass.minutesUntilStart / 60)}h ${liveClassStatus.upcomingClass.minutesUntilStart % 60}m`
                                  : `In ${Math.max(1, liveClassStatus.upcomingClass.minutesUntilStart)}m`
                                : formatDisplayDate(liveClassStatus.upcomingClass.date, { includeDay: true })}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">None scheduled</span>
                          )}
                        </div>

                        {liveClassStatus.upcomingClass ? (
                          <div className="space-y-3 min-w-0">
                            <div className="space-y-1">
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{
                                    backgroundColor:
                                      liveClassStatus.upcomingClass.subjectColor || '#38bdf8',
                                  }}
                                />
                                <h3 className="text-lg font-bold text-white truncate">
                                  {liveClassStatus.upcomingClass.subjectName}
                                </h3>
                                {liveClassStatus.upcomingClass.subjectCode && (
                                  <span className="text-xs font-mono text-sky-300/90">
                                    {liveClassStatus.upcomingClass.subjectCode}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-300 font-mono tabular-nums">
                                {liveClassStatus.upcomingClass.startTime} – {liveClassStatus.upcomingClass.endTime}
                                {liveClassStatus.upcomingClass.room
                                  ? ` · ${liveClassStatus.upcomingClass.room}`
                                  : ''}
                                {liveClassStatus.upcomingClass.instructor
                                  ? ` · ${liveClassStatus.upcomingClass.instructor}`
                                  : ''}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs text-slate-400">
                              <span className="truncate">
                                {liveClassStatus.upcomingClassIsToday
                                  ? 'Up next today'
                                  : `Next scheduled session${
                                      timetableSystem === 'day_order' &&
                                      liveClassStatus.upcomingClass.dayOrder
                                        ? ` · Day Order ${liveClassStatus.upcomingClass.dayOrder}`
                                        : ''
                                    }`}
                                {liveClassStatus.upcomingClass.type === 'rescheduled'
                                  ? ' · Rescheduled'
                                  : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveTab('timetable')}
                                className="text-sky-300 hover:text-sky-200 font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                <span>Full Timetable</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="py-3 space-y-2">
                            <p className="text-sm font-semibold text-slate-200">
                              No upcoming classes found in the next 14 days
                            </p>
                            <p className="text-xs text-slate-400">
                              Add timetable slots to your subjects to see live countdowns and session tracking here.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 2. TIMETABLE (PLACED DIRECTLY BELOW CURRENT & UPCOMING CLASS CARD) */}
                  <TimetableScheduleCard
                    subjects={activeSemesterSubjects}
                    exceptions={exceptions}
                    holidays={holidays}
                    teachingDays={teachingDays}
                    timetableSystem={timetableSystem}
                    dayOrderCount={dayOrderCount}
                    dayOrderOverrides={dayOrderOverrides}
                    semesterStartDate={semesterStartDate}
                    onOpenFixTimetable={() => setActiveTab('fix_timetable')}
                    onSetDayOrderOverride={handleSetDayOrderOverride}
                    onAddDayOrder={handleAddDayOrder}
                    onOpenTimetableSystemModal={() => setShowTimetableSystemModal(true)}
                    onUpdateSubjectSchedule={(subjectId, slots) => {
                      setSubjects(prev =>
                        prev.map(s => (s.id === subjectId ? { ...s, timetable: slots } : s))
                      );
                    }}
                    onOpenAddScheduleModal={course => {
                      setScheduleModalSubject(course || null);
                      setIsAddScheduleModalOpen(true);
                    }}
                    onOpenAddSubjectModal={() => setShowAddSubjectModal(true)}
                    onRecordAttendance={handleRecordAttendance}
                    onUpdateReminder={(subjectId, slotId, enabled, minutes) => {
                      setSubjects(prev =>
                        prev.map(s => {
                          if (s.id !== subjectId) return s;
                          const updatedSlots = (s.timetable || []).map(slot =>
                            slot.id === slotId
                              ? {
                                  ...slot,
                                  reminderEnabled: enabled,
                                  reminderMinutes: minutes ?? slot.reminderMinutes,
                                }
                              : slot
                          );
                          return { ...s, timetable: updatedSlots };
                        })
                      );
                    }}
                    onOpenAddScheduleChange={handleOpenAddScheduleChange}
                    onOpenAddHoliday={handleOpenAddHoliday}
                    onEditException={handleEditException}
                    onEditHoliday={handleEditHoliday}
                    onDeleteException={handleDeleteException}
                    onDeleteHoliday={handleDeleteHoliday}
                  />

                  {/* 3. ALL OTHER OVERVIEW CARDS: ATTENDANCE SUMMARY, SUBJECT MARKS, CGPA AGGREGATOR & CHARTS */}
                  {/* 4-COLUMN REAL-DATA ACADEMIC KPI STRIP */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {/* Overall Attendance Summary */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('attendance')}
                      className="text-left p-5 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl hover:border-indigo-400/40 hover:bg-[#0e1528] transition-all cursor-pointer group flex flex-col justify-between gap-3.5"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-medium text-slate-400">Attendance Summary</span>
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                          <CalendarCheck className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-baseline gap-2 tabular-nums">
                          <span className="text-3xl font-mono font-bold text-white tracking-tight">
                            {attendancePct !== null ? `${attendancePct}%` : '—'}
                          </span>
                          {attendancePct !== null && (
                            <span
                              className={`text-xs font-medium ${
                                attendancePct >= attendanceTarget
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {attendancePct >= attendanceTarget ? 'On track' : 'Below goal'}
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 bg-[#060913] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              attendancePct === null
                                ? 'bg-slate-600'
                                : attendancePct >= attendanceTarget
                                ? 'bg-emerald-400'
                                : 'bg-rose-400'
                            }`}
                            style={{ width: `${attendancePct ?? 0}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                          <span className="truncate">
                            {attendanceConducted > 0
                              ? `${attendancePresent}/${attendanceConducted} classes · Target ${attendanceTarget}%`
                              : `Target ${attendanceTarget}% · No classes`}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      </div>
                    </button>

                    {/* Active Semester SGPA */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('academics')}
                      className="text-left p-5 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl hover:border-brand-blue/45 hover:bg-[#0e1528] transition-all cursor-pointer group flex flex-col justify-between gap-3.5"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-medium text-slate-400 truncate pr-2">
                          {activeSemester ? `${activeSemester.semesterName} SGPA` : 'Semester SGPA'}
                        </span>
                        <div className="w-8 h-8 rounded-lg bg-brand-blue/15 text-brand-blue flex items-center justify-center shrink-0">
                          <Calculator className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-baseline gap-1.5 tabular-nums">
                          <span className="text-3xl font-mono font-bold text-white tracking-tight">
                            {sgpaMetrics.totalCredits > 0 ? sgpaMetrics.sgpa.toFixed(2) : '—'}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            / {scaleMax.toFixed(1)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#060913] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-blue rounded-full transition-all duration-500"
                            style={{
                              width: `${
                                sgpaMetrics.totalCredits > 0
                                  ? Math.min(100, (sgpaMetrics.sgpa / scaleMax) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                          <span className="truncate">
                            {sgpaMetrics.totalCredits > 0
                              ? `${sgpaMetrics.totalCredits} credits · ${getEquivalentPercentageString(sgpaMetrics.sgpa, scaleMax)}`
                              : 'Add subjects to calculate'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-brand-blue group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      </div>
                    </button>

                    {/* Cumulative CGPA Across All Semesters */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('cgpa')}
                      className="text-left p-5 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl hover:border-emerald-500/40 hover:bg-[#0e1528] transition-all cursor-pointer group flex flex-col justify-between gap-3.5"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-medium text-slate-400">Cumulative CGPA</span>
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-400 flex items-center justify-center">
                          <Star className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-baseline gap-1.5 tabular-nums">
                          <span className="text-3xl font-mono font-bold text-white tracking-tight">
                            {cgpaResult.isValid ? cgpaResult.cgpa.toFixed(2) : '—'}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            / {scaleMax.toFixed(1)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#060913] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                            style={{
                              width: `${
                                cgpaResult.isValid
                                  ? Math.min(100, (cgpaResult.cgpa / scaleMax) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                          <span className="truncate">
                            {cgpaResult.isValid
                              ? `${effectiveSemesters.length} ${effectiveSemesters.length === 1 ? 'term' : 'terms'} · ${getEquivalentPercentageString(cgpaResult.cgpa, scaleMax)}`
                              : 'No semesters logged'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      </div>
                    </button>

                    {/* What-If Leave & Score Simulator Quick Jump */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('prediction')}
                      className="text-left p-5 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl hover:border-sky-500/40 hover:bg-[#0e1528] transition-all cursor-pointer group flex flex-col justify-between gap-3.5"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-medium text-slate-400">
                          Leave &amp; GPA Predictor
                        </span>
                        <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
                          <TrendingUp className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="space-y-2 min-w-0">
                        <div className="text-2xl font-mono font-bold text-white truncate tracking-tight">
                          What-If Lab
                        </div>
                        <div className="text-xs text-slate-400">
                          Plan leave dates, OD/ML &amp; target grades
                        </div>
                        <div className="flex items-center justify-between text-xs text-sky-300 gap-2">
                          <span className="truncate">Open Leave Calendar</span>
                          <ArrowRight className="w-3.5 h-3.5 text-sky-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* ANALYTICS ROW: SEMESTER PROGRESSION + SUBJECT PERFORMANCE CHARTS */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                    <div className="xl:col-span-7 min-w-0">
                      <SemesterTrendChart
                        semesters={effectiveSemesters}
                        scaleMax={scaleMax}
                        compact
                        onAction={() => setActiveTab('cgpa')}
                        actionLabel="Open CGPA Records"
                      />
                    </div>
                    <div className="xl:col-span-5 min-w-0">
                      <SubjectPerformanceChart
                        subjectResults={sgpaMetrics.subjectResults}
                        subjectColors={subjectColors}
                        scaleMax={scaleMax}
                        onAction={() => setShowAddSubjectModal(true)}
                        actionLabel="Add First Subject"
                      />
                    </div>
                  </div>

                  {/* SUBJECT MARKS + CGPA AGGREGATOR SUMMARY ROW */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Left: Active Semester Subject Marks & Grades */}
                    <section className="xl:col-span-6 p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-4 min-w-0">
                      <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                        <div>
                          <h3 className="text-base font-sans font-semibold text-white">
                            {activeSemester
                              ? `${activeSemester.semesterName} — Subject Marks`
                              : 'Current Semester Grades'}
                          </h3>
                          <p className="text-xs text-slate-400 tabular-nums">
                            {activeSemesterSubjects.length}{' '}
                            {activeSemesterSubjects.length === 1 ? 'course' : 'courses'} · {sgpaMetrics.totalCredits} credits
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('academics')}
                          className="h-8 px-3 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-slate-100 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                        >
                          <span>Edit Marks</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                      </div>

                      {sgpaMetrics.subjectResults.length === 0 ? (
                        <div className="py-10 px-4 text-center rounded-xl bg-[#060913]/60 border border-dashed border-white/[0.08] space-y-2">
                          <BookOpen className="w-6 h-6 text-slate-500 mx-auto" />
                          <p className="text-sm font-semibold text-slate-200">
                            No courses in {activeSemester?.semesterName || 'this semester'}
                          </p>
                          <p className="text-xs text-slate-400 max-w-xs mx-auto">
                            Click &ldquo;Add Subject&rdquo; to assign courses to this semester and compute live SGPA.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-white/[0.08] text-slate-400">
                                <th className="py-2.5 pr-2 font-medium">Course</th>
                                <th className="py-2.5 px-2 text-right font-medium">Cr</th>
                                <th className="py-2.5 px-2 text-right font-medium">Grade</th>
                                <th className="py-2.5 pl-2 text-right font-medium">GP</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06]">
                              {sgpaMetrics.subjectResults.map(res => (
                                <tr key={res.id} className="hover:bg-white/[0.025] transition-colors">
                                  <td className="py-3 pr-2 max-w-[180px]">
                                    <p className="font-medium text-white truncate">{res.name}</p>
                                    {res.evaluationMode === 'components' && res.isValid && (
                                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                                        {res.percentage.toFixed(1)}%
                                      </p>
                                    )}
                                  </td>
                                  <td className="py-3 px-2 text-right font-mono text-slate-300 tabular-nums">
                                    {res.credits}
                                  </td>
                                  <td className="py-3 px-2 text-right font-mono font-semibold text-white tabular-nums">
                                    {res.isValid ? res.grade : '—'}
                                  </td>
                                  <td className="py-3 pl-2 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                                    {res.isValid ? res.gradePoint.toFixed(1) : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t border-white/[0.1] bg-white/[0.02] font-mono tabular-nums">
                                <td className="py-3 pr-2 font-sans font-semibold text-slate-200">
                                  Semester SGPA
                                </td>
                                <td className="py-3 px-2 text-right font-semibold text-white">
                                  {sgpaMetrics.totalCredits}
                                </td>
                                <td className="py-3 px-2 text-right text-slate-500">—</td>
                                <td className="py-3 pl-2 text-right font-bold text-blue-300">
                                  {sgpaMetrics.totalCredits > 0 ? sgpaMetrics.sgpa.toFixed(2) : '—'}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </section>

                    {/* Right: CGPA Aggregator Summary Across All Semesters */}
                    <section className="xl:col-span-6 p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-4 min-w-0">
                      <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                        <div>
                          <h3 className="text-base font-sans font-semibold text-white">
                            CGPA Aggregator (All Semesters)
                          </h3>
                          <p className="text-xs text-slate-400 tabular-nums">
                            {effectiveSemesters.length}{' '}
                            {effectiveSemesters.length === 1 ? 'semester' : 'semesters'} · {cgpaResult.totalCredits} total credits
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setNewSemesterName(`Semester ${semesters.length + 1}`);
                              setAddSemesterError(null);
                              setShowAddSemesterModal(true);
                            }}
                            className="h-8 px-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Semester</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('cgpa')}
                            className="h-8 px-3 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-slate-100 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <span>Full CGPA</span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        </div>
                      </div>

                      {effectiveSemesters.length === 0 ? (
                        <div className="py-10 px-4 text-center rounded-xl bg-[#060913]/60 border border-dashed border-white/[0.08] space-y-2">
                          <GraduationCap className="w-6 h-6 text-slate-500 mx-auto" />
                          <p className="text-sm font-semibold text-slate-200">No semesters recorded</p>
                          <p className="text-xs text-slate-400 max-w-xs mx-auto">
                            Add semesters to track your cumulative CGPA across your degree.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-white/[0.08] text-slate-400">
                                <th className="py-2.5 pr-2 font-medium">Semester</th>
                                <th className="py-2.5 px-2 text-right font-medium">Credits</th>
                                <th className="py-2.5 px-2 text-right font-medium">SGPA</th>
                                <th className="py-2.5 pl-2 text-right font-medium">Running CGPA</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06]">
                              {effectiveSemesters.map((sem, idx) => {
                                const running = calculateOverallCgpa(
                                  effectiveSemesters.slice(0, idx + 1)
                                );
                                const isCurrent = activeSemester?.id === sem.id;
                                return (
                                  <tr
                                    key={sem.id}
                                    onClick={() => setActiveSemesterId(sem.id)}
                                    className={`cursor-pointer transition-colors ${
                                      isCurrent ? 'bg-brand-blue/[0.08]' : 'hover:bg-white/[0.025]'
                                    }`}
                                  >
                                    <td className="py-3 pr-2 font-medium text-white">
                                      <span className="inline-flex items-center gap-1.5">
                                        {sem.semesterName}
                                        {isCurrent && (
                                          <span className="text-[10px] font-semibold text-blue-300">
                                            (Active)
                                          </span>
                                        )}
                                      </span>
                                    </td>
                                    <td className="py-3 px-2 text-right font-mono text-slate-300 tabular-nums">
                                      {sem.totalCredits}
                                    </td>
                                    <td className="py-3 px-2 text-right font-mono font-semibold text-white tabular-nums">
                                      {sem.totalCredits > 0 ? sem.sgpa.toFixed(2) : '—'}
                                    </td>
                                    <td className="py-3 pl-2 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                                      {running.isValid ? running.cgpa.toFixed(2) : '—'}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                            <tfoot>
                              <tr className="border-t border-white/[0.1] bg-white/[0.02] font-mono tabular-nums">
                                <td className="py-3 pr-2 font-sans font-semibold text-slate-200">
                                  Cumulative CGPA
                                </td>
                                <td className="py-3 px-2 text-right font-semibold text-white">
                                  {cgpaResult.totalCredits}
                                </td>
                                <td className="py-3 px-2 text-right text-slate-500">—</td>
                                <td className="py-3 pl-2 text-right font-bold text-emerald-400">
                                  {cgpaResult.isValid ? cgpaResult.cgpa.toFixed(2) : '—'}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </section>
                  </div>
                </motion.div>
              )}

              {/* 2. ACADEMICS WORKSPACE (MARKS, GRADE SHEET TABLE & LIVE SGPA) */}
              {activeTab === 'academics' && (
                <motion.div
                  key="tab-academics"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.16 }}
                  className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
                >
                  {/* Left 8 Cols: Subject Quick Add + Editor/Table Switcher + Analytics */}
                  <div className="xl:col-span-8 space-y-6 min-w-0">
                    {/* Add Subject Quick Form */}
                    <section className="p-5 sm:p-6 bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-white/[0.08]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-brand-blue/15 text-brand-blue flex items-center justify-center shrink-0">
                            <BookOpen className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-sans font-semibold text-white">
                              Quick Add Course
                            </h3>
                            <p className="text-xs text-slate-400">
                              Add a course with default internal &amp; end-semester scaling.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddSubjectModal(true)}
                          className="text-xs text-blue-400 hover:text-blue-300 font-medium inline-flex items-center gap-1 self-start sm:self-auto cursor-pointer transition-colors"
                        >
                          <span>Full Setup (Code &amp; Timetable)</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <form onSubmit={handleQuickAddSubject} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-7">
                          <label
                            htmlFor="gpa-quick-subject-name"
                            className="block text-xs font-medium text-slate-300 mb-1.5"
                          >
                            Subject / Course Name
                          </label>
                          <input
                            id="gpa-quick-subject-name"
                            type="text"
                            value={subjectNameInput}
                            onChange={e => setSubjectNameInput(e.target.value)}
                            placeholder="e.g. Computer Networks, Data Structures"
                            className="w-full h-11 px-3.5 bg-[#060913] border border-white/[0.1] rounded-xl text-white placeholder:text-slate-500 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 text-sm transition-all"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="gpa-quick-subject-credits"
                            className="block text-xs font-medium text-slate-300 mb-1.5"
                          >
                            Credits
                          </label>
                          <select
                            id="gpa-quick-subject-credits"
                            value={subjectCreditsInput}
                            onChange={e => setSubjectCreditsInput(Number(e.target.value))}
                            className="w-full h-11 px-3 bg-[#060913] border border-white/[0.1] rounded-xl text-white font-mono font-semibold text-sm tabular-nums outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-all"
                          >
                            {[1, 2, 3, 4, 5, 6, 8, 10, 12].map(cr => (
                              <option key={cr} value={cr}>
                                {cr} Cr
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-3">
                          <button
                            type="submit"
                            className="w-full h-11 bg-brand-blue hover:bg-blue-500 font-semibold text-xs sm:text-sm text-white rounded-xl transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-brand-blue/20 cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4 text-white" />
                            <span>Add Subject</span>
                          </button>
                        </div>
                      </form>
                    </section>

                    {/* Enrolled Courses Header + Editor / Table Toggle */}
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <h3 className="text-base font-sans font-semibold text-white">
                            {activeSemester
                              ? `${activeSemester.semesterName} — Enrolled Courses`
                              : 'Enrolled Courses'}
                          </h3>
                          <span className="text-xs text-slate-400 font-mono tabular-nums">
                            {activeSemesterSubjects.length}{' '}
                            {activeSemesterSubjects.length === 1 ? 'course' : 'courses'} · {sgpaMetrics.totalCredits} credits
                          </span>
                        </div>

                        {activeSemesterSubjects.length > 0 && (
                          <div className="inline-flex p-1 bg-[#0b101f] border border-white/[0.08] rounded-xl self-start sm:self-auto">
                            <button
                              type="button"
                              onClick={() => setAcademicsViewMode('cards')}
                              className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                academicsViewMode === 'cards'
                                  ? 'bg-brand-blue text-white'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              <LayoutGrid className="w-3.5 h-3.5" />
                              <span>Marks Editor</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setAcademicsViewMode('table')}
                              className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                academicsViewMode === 'table'
                                  ? 'bg-brand-blue text-white'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              <Table2 className="w-3.5 h-3.5" />
                              <span>Grade Sheet</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {activeSemesterSubjects.length === 0 ? (
                        <div className="py-12 px-6 text-center rounded-2xl border border-dashed border-white/[0.1] bg-[#0b101f]/50 space-y-3">
                          <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto text-slate-400">
                            <BookOpen className="w-5 h-5" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm text-white font-semibold">
                              No courses added in {activeSemester?.semesterName || 'this semester'} yet
                            </p>
                            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                              Add a course above or click Open Full Subject Setup to assign subjects to your selected semester.
                            </p>
                          </div>
                          <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setShowAddSubjectModal(true)}
                              className="h-9 px-4 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Open Full Subject Setup</span>
                            </button>
                          </div>
                        </div>
                      ) : academicsViewMode === 'table' ? (
                        /* CampusWeb-Style Official Semester Grade Sheet Table */
                        <div className="bg-[#0b101f]/90 border border-white/[0.08] rounded-2xl overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm border-collapse min-w-[640px]">
                              <thead>
                                <tr className="border-b border-white/[0.08] bg-white/[0.02] text-xs font-medium text-slate-400">
                                  <th className="py-3.5 pl-5 pr-3">Course</th>
                                  <th className="py-3.5 px-3 text-right">Credits</th>
                                  <th className="py-3.5 px-3 text-right">Score</th>
                                  <th className="py-3.5 px-3 text-right">Grade</th>
                                  <th className="py-3.5 px-3 text-right">Grade Pt</th>
                                  <th className="py-3.5 px-3 text-right">Weighted</th>
                                  <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/[0.06]">
                                {activeSemesterSubjects.map((course, idx) => {
                                  const res = sgpaMetrics.subjectResults[idx];
                                  return (
                                    <tr key={course.id} className="hover:bg-white/[0.025] transition-colors">
                                      <td className="py-3.5 pl-5 pr-3">
                                        <div className="flex items-center gap-2.5">
                                          <span
                                            className="w-2 h-2 rounded-full shrink-0"
                                            style={{ backgroundColor: course.color || '#38bdf8' }}
                                            aria-hidden="true"
                                          />
                                          <div className="min-w-0">
                                            <p className="font-medium text-white truncate max-w-[220px]">
                                              {course.name || 'Untitled Course'}
                                            </p>
                                            <p className="text-[11px] font-mono text-slate-500">
                                              {course.code || (course.evaluationMode === 'direct_grade' ? 'Direct Grade' : `${course.components.length} components`)}
                                            </p>
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                                        {course.credits}
                                      </td>
                                      <td className="py-3.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                                        {course.evaluationMode === 'direct_grade'
                                          ? 'Direct'
                                          : res?.isValid
                                          ? `${res.percentage.toFixed(1)}%`
                                          : 'Invalid'}
                                      </td>
                                      <td className="py-3.5 px-3 text-right font-mono font-bold text-white tabular-nums">
                                        {res?.isValid ? res.grade : '—'}
                                      </td>
                                      <td className="py-3.5 px-3 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                                        {res?.isValid ? res.gradePoint.toFixed(1) : '0.0'}
                                      </td>
                                      <td className="py-3.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                                        {res?.isValid ? res.weightedPoints.toFixed(1) : '0.0'}
                                      </td>
                                      <td className="py-3.5 pl-3 pr-5 text-right">
                                        <div className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingSubjectId(course.id);
                                              setAcademicsViewMode('cards');
                                            }}
                                            className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-brand-blue/20 text-slate-300 hover:text-blue-200 text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                                            title="Edit Marks"
                                          >
                                            <Pencil className="w-3.5 h-3.5" />
                                            <span>Edit</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteSubject(course.id)}
                                            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                            title="Delete Course"
                                            aria-label={`Delete ${course.name}`}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                              <tfoot>
                                <tr className="border-t border-white/[0.1] bg-white/[0.025] text-xs font-mono tabular-nums">
                                  <td className="py-3.5 pl-5 pr-3 font-sans font-semibold text-slate-200">
                                    Semester Total
                                  </td>
                                  <td className="py-3.5 px-3 text-right font-semibold text-white">
                                    {sgpaMetrics.totalCredits}
                                  </td>
                                  <td className="py-3.5 px-3 text-right text-blue-300 font-semibold">
                                    {sgpaMetrics.totalCredits > 0
                                      ? getEquivalentPercentageString(sgpaMetrics.sgpa, scaleMax)
                                      : '—'}
                                  </td>
                                  <td className="py-3.5 px-3 text-right text-slate-500">—</td>
                                  <td className="py-3.5 px-3 text-right font-bold text-blue-300">
                                    {sgpaMetrics.totalCredits > 0 ? sgpaMetrics.sgpa.toFixed(2) : '—'}
                                  </td>
                                  <td className="py-3.5 px-3 text-right font-semibold text-white">
                                    {sgpaMetrics.totalWeightedPoints.toFixed(1)}
                                  </td>
                                  <td />
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {activeSemesterSubjects.map((course, idx) => (
                            <SubjectMarksCard
                              key={course.id}
                              course={course}
                              bands={activeGradeBands}
                              scaleMax={scaleMax}
                              index={idx}
                              defaultExpanded={editingSubjectId === course.id}
                              onUpdateCourse={handleUpdateSubject}
                              onDeleteCourse={handleDeleteSubject}
                              onOpenSchedule={c => setScheduleModalSubject(c)}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Subject Performance Breakdown Chart */}
                    {activeSemesterSubjects.length > 0 && (
                      <SubjectPerformanceChart
                        subjectResults={sgpaMetrics.subjectResults}
                        subjectColors={subjectColors}
                        scaleMax={scaleMax}
                      />
                    )}
                  </div>

                  {/* Right 4 Cols (Sticky): SGPA Score Card + Formula Breakdown */}
                  <aside className="xl:col-span-4 space-y-4 xl:sticky xl:top-24">
                    <div className="p-6 bg-[#0b101f]/95 border border-white/[0.08] rounded-2xl flex flex-col items-center text-center">
                      <div className="w-full flex items-center justify-between mb-5">
                        <h3 className="text-sm font-sans font-semibold text-white">
                          Semester SGPA
                        </h3>
                        <span className="text-xs font-mono text-slate-400 tabular-nums">
                          {scaleMax.toFixed(1)} Scale
                        </span>
                      </div>

                      {/* SVG Circle Gauge Dial */}
                      <div className="relative w-44 h-44 mb-5 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                          <circle
                            cx="50"
                            cy="50"
                            r="42"
                            className="stroke-white/[0.06]"
                            strokeWidth="7"
                            fill="transparent"
                          />
                          <circle
                            cx="50"
                            cy="50"
                            r="42"
                            className="stroke-brand-blue transition-all duration-500"
                            strokeWidth="7"
                            fill="transparent"
                            strokeDasharray={263.8}
                            strokeDashoffset={
                              263.8 -
                              263.8 *
                                Math.min(
                                  1,
                                  sgpaMetrics.totalCredits > 0 ? sgpaMetrics.sgpa / scaleMax : 0
                                )
                            }
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute flex flex-col items-center">
                          <span className="text-4xl font-mono font-bold text-white tabular-nums tracking-tight">
                            {sgpaMetrics.totalCredits > 0 ? sgpaMetrics.sgpa.toFixed(2) : '—'}
                          </span>
                          <span className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                            / {scaleMax.toFixed(1)} Scale
                          </span>
                        </div>
                      </div>

                      {/* Key Stats Metric Cards */}
                      <div className="grid grid-cols-2 gap-3 w-full mb-3">
                        <div className="p-3 bg-[#060913] border border-white/[0.07] rounded-xl text-left">
                          <span className="block text-[11px] text-slate-400 mb-0.5">
                            Total Credits
                          </span>
                          <span className="text-lg font-mono font-bold text-white tabular-nums">
                            {sgpaMetrics.totalCredits}
                          </span>
                        </div>

                        <div className="p-3 bg-[#060913] border border-white/[0.07] rounded-xl text-left">
                          <span className="block text-[11px] text-slate-400 mb-0.5">
                            Equiv. Percent
                          </span>
                          <span className="text-lg font-mono font-bold text-blue-400 tabular-nums">
                            {sgpaMetrics.totalCredits > 0
                              ? getEquivalentPercentageString(sgpaMetrics.sgpa, scaleMax)
                              : '—'}
                          </span>
                        </div>
                      </div>

                      {/* Weighted Points Summary */}
                      <div className="px-3.5 py-3 bg-brand-blue/[0.07] border border-brand-blue/20 rounded-xl w-full flex items-center justify-between text-xs">
                        <span className="text-slate-300">Weighted Grade Points</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {sgpaMetrics.totalWeightedPoints} pts
                        </span>
                      </div>

                      {/* Explicit Cloud Save Button */}
                      <button
                        type="button"
                        onClick={() => handleSaveGpaRecord('sgpa')}
                        disabled={saving || sgpaMetrics.totalCredits === 0}
                        className="w-full mt-4 h-11 px-4 bg-brand-blue hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors shadow-md shadow-brand-blue/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                        ) : (
                          <>
                            <Save className="w-4 h-4 text-white" />
                            <span>Save Semester SGPA</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Mathematical Formula Explanation Box */}
                    <div className="p-4 sm:p-5 bg-[#0b101f]/70 border border-white/[0.08] rounded-2xl space-y-3">
                      <button
                        type="button"
                        onClick={() => setShowSgpaFormula(!showSgpaFormula)}
                        className="w-full flex items-center justify-between text-left cursor-pointer group"
                        aria-expanded={showSgpaFormula}
                      >
                        <span className="text-xs font-semibold text-slate-300 group-hover:text-white flex items-center gap-2 transition-colors">
                          <Info className="w-3.5 h-3.5 text-brand-blue shrink-0" />
                          <span>SGPA Formula Breakdown</span>
                        </span>
                        {showSgpaFormula ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </button>

                      <p className="text-xs text-slate-300 leading-relaxed font-mono tabular-nums bg-[#060913] p-3 rounded-xl border border-white/[0.06] break-words">
                        {sgpaMetrics.formulaSummary}
                      </p>

                      <AnimatePresence>
                        {showSgpaFormula && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden text-xs text-slate-400 space-y-2 pt-2 border-t border-white/[0.06] leading-relaxed"
                          >
                            <p>
                              <strong className="text-slate-200">Formula:</strong> SGPA = Σ (Subject Credits × Grade Point) ÷ Σ (Total Credits).
                            </p>
                            <p>
                              Each subject&apos;s scaled percentage converts to a letter grade and grade point using your active {scaleMax}.0 grading scale.
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </aside>
                </motion.div>
              )}

          {activeTab === 'timetable' && (
            <motion.div
              key="tab-timetable"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.18 }}
            >
              <TimetableScheduleCard
                subjects={activeSemesterSubjects}
                exceptions={exceptions}
                holidays={holidays}
                teachingDays={teachingDays}
                timetableSystem={timetableSystem}
                dayOrderCount={dayOrderCount}
                dayOrderOverrides={dayOrderOverrides}
                semesterStartDate={semesterStartDate}
                onOpenFixTimetable={() => setActiveTab('fix_timetable')}
                onSetDayOrderOverride={handleSetDayOrderOverride}
                onAddDayOrder={handleAddDayOrder}
                onOpenTimetableSystemModal={() => setShowTimetableSystemModal(true)}
                onUpdateSubjectSchedule={(subjectId, slots) => {
                  setSubjects(prev =>
                    prev.map(s => (s.id === subjectId ? { ...s, timetable: slots } : s))
                  );
                }}
                onOpenAddScheduleModal={course => {
                  setScheduleModalSubject(course || null);
                  setIsAddScheduleModalOpen(true);
                }}
                onOpenAddSubjectModal={() => setShowAddSubjectModal(true)}
                onRecordAttendance={handleRecordAttendance}
                onUpdateReminder={(subjectId, slotId, enabled, minutes) => {
                  setSubjects(prev =>
                    prev.map(s => {
                      if (s.id !== subjectId) return s;
                      const updatedSlots = (s.timetable || []).map(slot =>
                        slot.id === slotId
                          ? { ...slot, reminderEnabled: enabled, reminderMinutes: minutes ?? slot.reminderMinutes }
                          : slot
                      );
                      return { ...s, timetable: updatedSlots };
                    })
                  );
                }}
                onOpenAddScheduleChange={handleOpenAddScheduleChange}
                onOpenAddHoliday={handleOpenAddHoliday}
                onEditException={handleEditException}
                onEditHoliday={handleEditHoliday}
                onDeleteException={handleDeleteException}
                onDeleteHoliday={handleDeleteHoliday}
              />
            </motion.div>
          )}

          {activeTab === 'attendance' && (
            <motion.div
              key="tab-attendance"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.18 }}
            >
              <AttendanceCalculatorCard
                conducted={attendanceConducted}
                present={attendancePresent}
                targetPercent={attendanceTarget}
                subjects={activeSemesterSubjects}
                onChangeConducted={setAttendanceConducted}
                onChangePresent={setAttendancePresent}
                onChangeTargetPercent={setAttendanceTarget}
                onUpdateSubjectAttendance={handleUpdateSubjectAttendance}
                onNavigateToPrediction={() => setActiveTab('prediction')}
                onReset={() => {
                  setAttendanceConducted(60);
                  setAttendancePresent(52);
                  setAttendanceTarget(75);
                }}
              />
            </motion.div>
          )}

          {activeTab === 'prediction' && (
            <motion.div
              key="tab-prediction"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.18 }}
            >
              <PredictionSimulatorCard
                subjects={activeSemesterSubjects}
                activeGradeBands={activeGradeBands}
                semesters={effectiveSemesters}
                holidays={holidays}
                exceptions={exceptions}
                teachingDays={teachingDays}
                timetableSystem={timetableSystem}
                dayOrderOverrides={dayOrderOverrides}
                semesterStartDate={semesterStartDate}
                overallAttendanceConducted={attendanceConducted}
                overallAttendancePresent={attendancePresent}
                overallAttendanceTarget={attendanceTarget}
                scaleMax={scaleMax}
                onNavigateTab={tab => setActiveTab(tab)}
              />
            </motion.div>
          )}

          {activeTab === 'resources' && (
            <motion.div
              key="tab-resources"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.18 }}
            >
              <ResourcesHubCard
                userId={user.uid}
                userDisplayName={studentName}
                isAdmin={user.email === 'satyamanikantareddysathi@gmail.com'}
                onNotify={(message, type) => setSaveNotice({ message, type })}
              />
            </motion.div>
          )}

          {activeTab === 'fix_timetable' && (
            <motion.div
              key="tab-fix-timetable"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.18 }}
            >
              <FixTimetableCard
                subjects={activeSemesterSubjects}
                exceptions={exceptions}
                holidays={holidays}
                teachingDays={teachingDays}
                timetableSystem={timetableSystem}
                dayOrderCount={dayOrderCount}
                dayOrderOverrides={dayOrderOverrides}
                semesterStartDate={semesterStartDate}
                onSetSemesterStartDate={handleSetSemesterStartDate}
                onAddDayOrder={handleAddDayOrder}
                onRemoveDayOrder={handleRemoveDayOrder}
                onSetDayOrderOverride={handleSetDayOrderOverride}
                onToggleHolidayDate={handleToggleHolidayDate}
                onClearAllOverrides={handleClearAllDayOrderOverrides}
                onSwitchToDayOrderSystem={() => {
                  setTimetableSystem('day_order');
                  setTimetableSystemConfigured(true);
                  setSaveNotice({
                    type: 'info',
                    message: 'Switched to Day Order timetable system.',
                  });
                }}
                onOpenAddScheduleModal={() => {
                  if (activeSemesterSubjects.length === 0) {
                    setShowAddSubjectModal(true);
                  } else {
                    setScheduleModalSubject(activeSemesterSubjects[0]);
                    setIsAddScheduleModalOpen(true);
                  }
                }}
              />
            </motion.div>
          )}

          {activeTab === 'cgpa' && (
            <motion.div
              key="tab-cgpa"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.18 }}
            >
              <CgpaAggregatorCard
                semesters={effectiveSemesters}
                scaleMax={scaleMax}
                onAddSemester={handleAddSemester}
                onRemoveSemester={handleRemoveSemester}
                onClearSemesters={handleClearSemesters}
                onSaveCgpa={() => handleSaveGpaRecord('cgpa')}
                onNavigateToPrediction={() => setActiveTab('prediction')}
                saving={saving}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Add Semester Modal */}
        <AnimatePresence>
          {showAddSemesterModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="w-full max-w-md bg-[#0b101f] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5 text-white my-auto"
              >
                <div className="flex items-start justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black uppercase tracking-wide">
                        Add Semester
                      </h3>
                      <p className="text-xs text-slate-400">
                        Create a named semester to organize subjects and CGPA
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddSemesterModal(false)}
                    className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {addSemesterError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{addSemesterError}</span>
                  </div>
                )}

                <form onSubmit={handleCreateSemesterSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="add-semester-name-input"
                      className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5"
                    >
                      Semester Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="add-semester-name-input"
                      type="text"
                      value={newSemesterName}
                      onChange={e => {
                        setNewSemesterName(e.target.value);
                        setAddSemesterError(null);
                      }}
                      placeholder={`e.g. Semester ${semesters.length + 1}`}
                      className="w-full h-11 px-3.5 bg-[#03060d] border border-white/10 rounded-xl text-white text-sm font-bold placeholder:text-slate-600 outline-none focus:border-brand-blue transition-colors"
                      autoFocus
                    />
                  </div>

                  {/* Mode: Current / Active vs Completed Past Semester */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNewSemesterMode('active');
                        setAddSemesterError(null);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        newSemesterMode === 'active'
                          ? 'bg-brand-blue/20 border-brand-blue text-white'
                          : 'bg-[#060913] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      In-Progress (Auto SGPA)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewSemesterMode('completed');
                        if (!newSemesterSgpa) setNewSemesterSgpa(scaleMax === 10 ? '8.50' : '3.50');
                        if (!newSemesterCredits) setNewSemesterCredits('22');
                        setAddSemesterError(null);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        newSemesterMode === 'completed'
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-white'
                          : 'bg-[#060913] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      Completed Term (Manual)
                    </button>
                  </div>

                  {newSemesterMode === 'completed' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                          Term SGPA (0–{scaleMax})
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max={scaleMax}
                          value={newSemesterSgpa}
                          onChange={e => setNewSemesterSgpa(e.target.value)}
                          className="w-full h-11 px-3 bg-[#03060d] border border-white/10 rounded-xl text-white text-sm font-mono font-bold outline-none focus:border-brand-blue"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                          Total Credits
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="60"
                          value={newSemesterCredits}
                          onChange={e => setNewSemesterCredits(e.target.value)}
                          className="w-full h-11 px-3 bg-[#03060d] border border-white/10 rounded-xl text-white text-sm font-mono font-bold outline-none focus:border-brand-blue"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 bg-[#060913] border border-white/[0.06] rounded-xl p-3 leading-relaxed">
                      This semester&apos;s SGPA and total credits will calculate automatically from the subjects you assign to it and roll straight into your cumulative CGPA.
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setShowAddSemesterModal(false)}
                      className="px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingSemester}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {savingSemester ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>Save Semester</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Add Subject Modal with Semester Dropdown & immediate Schedule flow */}
        <AddSubjectModal
          isOpen={showAddSubjectModal}
          onClose={() => setShowAddSubjectModal(false)}
          onAddSubject={handleSubjectCreated}
          existingSubjectCount={subjects.length}
          semesters={semesters}
          defaultSemesterId={activeSemester?.id}
          onOpenAddSemester={() => {
            setNewSemesterName(`Semester ${semesters.length + 1}`);
            setAddSemesterError(null);
            setShowAddSemesterModal(true);
          }}
        />

        {/* Add / Manage Class Schedule Modal */}
        <AddScheduleModal
          isOpen={isAddScheduleModalOpen || scheduleModalSubject !== null}
          subjects={activeSemesterSubjects}
          subject={scheduleModalSubject}
          initialSubjectId={
            scheduleModalSubject?.id ||
            (activeSemesterSubjects.length > 0 ? activeSemesterSubjects[0].id : null)
          }
          timetableSystem={timetableSystem}
          dayOrderCount={dayOrderCount}
          onAddDayOrder={handleAddDayOrder}
          onRemoveDayOrder={handleRemoveDayOrder}
          onUpdateTimetableSystem={newSys => {
            setTimetableSystem(newSys);
            setTimetableSystemConfigured(true);
          }}
          onOpenAddSubjectModal={() => {
            setIsAddScheduleModalOpen(false);
            setScheduleModalSubject(null);
            setShowAddSubjectModal(true);
          }}
          onClose={() => {
            setIsAddScheduleModalOpen(false);
            setScheduleModalSubject(null);
          }}
          onSaveSchedule={(targetSubjectId, slots, promptReminder) => {
            handleSaveSubjectSchedule(targetSubjectId, slots, promptReminder);
            setIsAddScheduleModalOpen(false);
            setScheduleModalSubject(null);
          }}
        />

        {/* Reminder Setup Prompt Modal */}
        <ReminderPromptModal
          isOpen={reminderPromptData !== null}
          subject={reminderPromptData?.subject || null}
          slots={reminderPromptData?.slots || []}
          onConfirm={handleConfirmReminder}
          onDecline={() => setReminderPromptData(null)}
        />

        {/* Schedule Exception & University Holiday Modal */}
        <ScheduleExceptionModal
          isOpen={showScheduleExceptionModal}
          onClose={() => {
            setShowScheduleExceptionModal(false);
            setEditingException(null);
            setEditingHoliday(null);
            setScheduleExceptionPrefill(null);
          }}
          subjects={activeSemesterSubjects}
          holidays={holidays}
          dayOrderOverrides={dayOrderOverrides}
          semesterStartDate={semesterStartDate}
          teachingDays={teachingDays}
          timetableSystem={timetableSystem}
          onUpdateTeachingDays={setTeachingDays}
          initialDate={scheduleExceptionPrefill?.date}
          initialSubjectId={scheduleExceptionPrefill?.subjectId}
          initialSlotId={scheduleExceptionPrefill?.slotId}
          editingException={editingException}
          editingHoliday={editingHoliday}
          onSaveException={handleSaveException}
          onSaveHoliday={handleSaveHoliday}
          onSaveHolidays={handleSaveHolidays}
          onDeleteException={handleDeleteException}
          onDeleteHoliday={handleDeleteHoliday}
        />

        {/* Timetable System Setup Modal */}
        <TimetableSystemModal
          isOpen={showTimetableSystemModal}
          onClose={() => setShowTimetableSystemModal(false)}
          currentSystem={timetableSystem}
          onSelectSystem={(newSys) => {
            setTimetableSystem(newSys);
            setTimetableSystemConfigured(true);
            setSaveNotice({
              type: 'info',
              message: `Timetable system switched to ${newSys === 'day_order' ? 'Day Order (SRM & Cyclical)' : 'Weekday (Monday–Sunday)'}.`,
            });
          }}
        />

        {/* Clear All Confirmation Modal */}
        <AnimatePresence>
          {showClearConfirmModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="bg-[#0b101f] border border-white/[0.12] p-6 rounded-2xl max-w-md w-full shadow-2xl relative space-y-4"
              >
                <div className="w-11 h-11 bg-rose-500/15 border border-rose-500/30 rounded-xl flex items-center justify-center text-rose-400 mx-auto">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div className="space-y-1.5 text-center">
                  <h3 className="text-lg font-serif font-bold text-white">
                    Reset All GPA+ Data?
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    This will clear all local subjects, marks components, class timetables, semesters, and attendance values. This action cannot be undone.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowClearConfirmModal(false)}
                    className="h-10 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAllData}
                    className="h-10 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold text-xs transition-colors shadow-md shadow-rose-600/20 cursor-pointer"
                  >
                    Yes, Reset All
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Grading Scale Customizer Modal */}
        <GradingScaleModal
          isOpen={showGradingModal}
          onClose={() => setShowGradingModal(false)}
          currentScaleId={currentScalePresetId}
          customBands={activeGradeBands}
          scaleMax={scaleMax}
          onSelectPreset={handleSelectPreset}
          onSaveCustomBands={handleSaveCustomBands}
        />

        {/* Auth Prompt Modal for Logged-Out Users attempting to Save to Cloud */}
        <AnimatePresence>
          {showAuthModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="bg-[#0b101f] border border-white/[0.12] p-6 rounded-2xl max-w-md w-full shadow-2xl relative space-y-5"
              >
                <div className="space-y-3 text-center">
                  <div className="w-11 h-11 bg-brand-blue/15 border border-brand-blue/30 rounded-xl flex items-center justify-center text-brand-blue mx-auto">
                    <LogIn className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-serif font-bold text-white">
                    Sign In for Cloud GPA Save
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Your calculator data saves locally in your browser. Sign in or register to sync SGPA and CGPA snapshots to your cloud profile.
                  </p>
                </div>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAuthModal(false);
                      navigate('/auth', { state: { from: location.pathname } });
                    }}
                    className="w-full h-11 bg-brand-blue hover:bg-blue-500 text-white rounded-xl font-semibold text-xs sm:text-sm transition-colors shadow-md shadow-brand-blue/20 cursor-pointer"
                  >
                    Sign In or Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(false)}
                    className="w-full h-10 bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white rounded-xl font-medium text-xs transition-colors cursor-pointer"
                  >
                    Continue Locally Without Cloud Save
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Saved Cloud History Modal */}
        <AnimatePresence>
          {showHistory && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="bg-[#0b101f] border border-white/[0.12] p-5 sm:p-6 rounded-2xl max-w-xl w-full shadow-2xl relative max-h-[82vh] flex flex-col"
              >
                <div className="flex items-center justify-between mb-4 pb-3.5 border-b border-white/[0.08]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-brand-blue/15 text-brand-blue flex items-center justify-center">
                      <History className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-serif font-bold text-white">Cloud GPA History</h3>
                      <p className="text-xs text-slate-400">Saved SGPA and CGPA snapshots</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHistory(false)}
                    aria-label="Close Cloud GPA History"
                    className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="overflow-y-auto flex-1 space-y-2.5 pr-1">
                  {loadingHistory ? (
                    <div className="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-brand-blue" />
                      <span>Loading saved records…</span>
                    </div>
                  ) : savedRecords.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-xl bg-white/[0.02] border border-dashed border-white/[0.08] space-y-1.5">
                      <History className="w-6 h-6 text-slate-500 mx-auto" />
                      <p className="text-sm font-semibold text-slate-200">No saved records yet</p>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                        Click &ldquo;Save Semester SGPA&rdquo; or &ldquo;Save Cumulative CGPA&rdquo; to store snapshots in your cloud profile.
                      </p>
                    </div>
                  ) : (
                    savedRecords.map(rec => (
                      <div
                        key={rec.id}
                        className="p-4 bg-white/[0.02] border border-white/[0.07] rounded-xl flex items-center justify-between gap-4 hover:border-white/[0.14] transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 font-mono font-semibold text-[11px] uppercase rounded-md border ${
                                rec.type === 'cgpa'
                                  ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-300'
                                  : 'bg-brand-blue/15 border-brand-blue/25 text-blue-300'
                              }`}
                            >
                              {rec.type.toUpperCase()}
                            </span>
                            <span className="text-sm font-mono font-bold text-white tabular-nums">
                              {rec.score.toFixed(2)}{' '}
                              <span className="text-xs font-normal text-slate-400">/ {rec.scale.toFixed(1)} Scale</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 tabular-nums">
                            {rec.totalCredits} credits · Equivalent {rec.percentage}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            Saved {new Date(rec.createdAt).toLocaleDateString()} at{' '}
                            {new Date(rec.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec.id)}
                          className="p-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 rounded-lg transition-colors cursor-pointer shrink-0"
                          title="Delete Record"
                          aria-label="Delete saved GPA record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  );
}

export default GpaCalculatorPage;
