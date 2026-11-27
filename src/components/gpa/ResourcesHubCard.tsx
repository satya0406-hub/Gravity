import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  ArrowUpDown,
  BookOpen,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Download,
  Edit3,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  FileText,
  Filter,
  Globe2,
  GraduationCap,
  Layers,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsUp,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { getApiBaseUrl } from '../../lib/utils';
import {
  ACADEMIC_REGIONS,
  AcademicRegion,
  CourseSearchEntry,
  DEPARTMENT_CATALOG,
  STUDY_RESOURCE_CATEGORIES,
  StudyResourceCategory,
  StudyResourceDoc,
  SubjectCatalogItem,
  UNIVERSITY_CATALOG,
  buildCuratedReferenceLinks,
  fetchDynamicCoursesWithAI,
  getCategoryMeta,
  getDepartmentsForUniversity,
  getGlobalCourseSearchIndex,
  getSemestersForDepartment,
  getSubjectsForSelection,
  getUniversitiesByRegion,
  normalizeCatalogKey,
} from '../../lib/universityCatalog';
import { UploadResourceModal } from './UploadResourceModal';
import { ResourceReaderModal } from './ResourceReaderModal';

interface ResourcesHubCardProps {
  userId: string;
  userDisplayName: string;
  isAdmin?: boolean;
  onNotify?: (message: string, type: 'success' | 'error') => void;
}

type SortMode = 'helpful' | 'downloads' | 'newest';

interface FilterDropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
}

const FilterSearchDropdown: React.FC<{
  label: string;
  placeholder: string;
  value: string;
  options: FilterDropdownOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
  onSelectManual: () => void;
}> = ({ label, placeholder, value, options, disabled, onChange, onSelectManual }) => {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const selected = options.find(o => o.value === value);
  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      o =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)) ||
        (o.badge && o.badge.toLowerCase().includes(q)),
    );
  }, [options, searchTerm]);

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{label}</label>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[10px] font-semibold text-gray-500 hover:text-white transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setOpen(prev => !prev);
            setSearchTerm('');
          }
        }}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left text-xs transition-all ${
          disabled
            ? 'bg-white/[0.02] border-white/[0.05] text-gray-600 cursor-not-allowed'
            : open
              ? 'bg-[#0b1328] border-brand-blue/60 text-white'
              : 'bg-[#070b16] border-white/[0.1] text-white hover:border-white/[0.2]'
        }`}
      >
        <div className="min-w-0 flex-1">
          {selected ? (
            <p className="truncate font-semibold text-white">{selected.label}</p>
          ) : (
            <p className="truncate text-gray-500">{placeholder}</p>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && !disabled && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-[#0a1020] border border-white/[0.14] shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-white/[0.08] bg-[#060913]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder={`Filter ${label.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0d1426] border border-white/[0.08] text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-blue/60"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3.5 py-3 text-xs text-gray-500 text-center">No matches found.</p>
            ) : (
              filtered.map(opt => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-brand-blue/15 text-white' : 'text-gray-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{opt.label}</p>
                      {opt.sublabel && <p className="text-[10px] text-gray-400 truncate">{opt.sublabel}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-bold text-gray-300">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-brand-blue" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-white/[0.08] p-1.5 bg-[#060a14]">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSelectManual();
              }}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Not Listed? Enter Details Manually
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

function getTimestampMillis(ts: any): number {
  if (!ts) return 0;
  if (typeof ts?.toMillis === 'function') return ts.toMillis();
  if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
  if (ts instanceof Date) return ts.getTime();
  const parsed = Date.parse(String(ts));
  return Number.isFinite(parsed) ? parsed : 0;
}

function mapLegacyResourceType(oldType: string): StudyResourceCategory {
  switch (oldType) {
    case 'lab_notes':
      return 'lab_manuals';
    case 'pyqs':
      return 'practice_pyqs';
    case 'study_notes':
      return 'lecture_notes';
    case 'syllabus_books':
      return 'syllabus_assignments';
    default:
      return 'other';
  }
}

export const ResourcesHubCard: React.FC<ResourcesHubCardProps> = ({
  userId,
  userDisplayName,
  isAdmin = false,
  onNotify,
}) => {
  // Hero Search State
  const [heroQuery, setHeroQuery] = useState('');
  const [heroDropdownOpen, setHeroDropdownOpen] = useState(false);
  const heroSearchRef = useRef<HTMLDivElement>(null);

  // Hierarchical Browse Filter State
  const [regionFilter, setRegionFilter] = useState<'all' | AcademicRegion>('all');
  const [manualMode, setManualMode] = useState(false);
  const [universityId, setUniversityId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [semesterNumber, setSemesterNumber] = useState<number>(0);
  const [subjectKey, setSubjectKey] = useState('');

  // Manual Entry Filter State
  const [manualUniversity, setManualUniversity] = useState('');
  const [manualDepartment, setManualDepartment] = useState('');
  const [manualSemester, setManualSemester] = useState('');
  const [manualSubject, setManualSubject] = useState('');

  // Category & Sort State
  const [categoryFilter, setCategoryFilter] = useState<'all' | StudyResourceCategory>('all');
  const [sortMode, setSortMode] = useState<SortMode>('helpful');

  // Documents Data State
  const [allDocuments, setAllDocuments] = useState<StudyResourceDoc[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Dynamic AI Course Cache State
  const [extraCoursesByKey, setExtraCoursesByKey] = useState<Record<string, SubjectCatalogItem[]>>({});
  const [isExpandingCourses, setIsExpandingCourses] = useState(false);

  // Modals State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [activeReaderDoc, setActiveReaderDoc] = useState<StudyResourceDoc | null>(null);

  // AI Study Guide Finder State
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiStudyGuide, setAiStudyGuide] = useState<string | null>(null);
  const [aiSources, setAiSources] = useState<Array<{ title?: string; url?: string }>>([]);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isPublishingAiGuide, setIsPublishingAiGuide] = useState(false);

  // Close hero dropdown on outside click
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (heroSearchRef.current && !heroSearchRef.current.contains(e.target as Node)) {
        setHeroDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Load all study documents from Firestore (`study_resources` + any legacy `resources`)
  const fetchAllStudyDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    setLoadError(null);
    try {
      const studySnap = await getDocs(query(collection(db, 'study_resources'), limit(200)));
      const docs: StudyResourceDoc[] = studySnap.docs.map(d => {
        const data = d.data() as any;
        return {
          id: d.id,
          title: data.title || 'Untitled Document',
          titleLower: data.titleLower || (data.title || '').toLowerCase(),
          description: data.description || '',
          category: data.category || 'other',
          academicYear: data.academicYear || '2025/2026',
          region: data.region || '',
          country: data.country || '',
          university: data.university || '',
          universityKey: data.universityKey || normalizeCatalogKey(data.university || ''),
          universityLower: data.universityLower || (data.university || '').toLowerCase(),
          department: data.department || '',
          departmentKey: data.departmentKey || normalizeCatalogKey(data.department || ''),
          departmentLower: data.departmentLower || (data.department || '').toLowerCase(),
          semester: data.semester || '',
          semesterKey: data.semesterKey || normalizeCatalogKey(data.semester || ''),
          semesterLower: data.semesterLower || (data.semester || '').toLowerCase(),
          subjectCode: data.subjectCode || '',
          subjectCodeLower: data.subjectCodeLower || (data.subjectCode || '').toLowerCase(),
          subjectName: data.subjectName || '',
          subjectNameLower: data.subjectNameLower || (data.subjectName || '').toLowerCase(),
          subjectKey: data.subjectKey || normalizeCatalogKey(data.subjectName || ''),
          fileName: data.fileName || 'study-notes.md',
          fileType: data.fileType || 'text/markdown',
          fileExt: data.fileExt || 'md',
          fileSize: Number(data.fileSize) || 0,
          pageCount: Number(data.pageCount) || 1,
          fileUrl: data.fileUrl || '',
          fileDataUrl: data.fileDataUrl || '',
          extractedText: data.extractedText || '',
          storagePath: data.storagePath || '',
          storageMode: data.storageMode,
          chunkCount: Number(data.chunkCount) || 0,
          isManualEntry: Boolean(data.isManualEntry),
          sourceType: data.sourceType || 'student_upload',
          uploaderId: data.uploaderId || '',
          uploaderName: data.uploaderName || 'Student Contributor',
          downloads: Number(data.downloads) || 0,
          helpfulUpvotes: Number(data.helpfulUpvotes) || 0,
          helpfulDownvotes: Number(data.helpfulDownvotes) || 0,
          helpfulScore: Number(data.helpfulScore) || 0,
          createdAt: data.createdAt,
        };
      });

      // Also merge any earlier docs saved in legacy `resources` collection so no student work is ever lost
      try {
        const legacySnap = await getDocs(query(collection(db, 'resources'), limit(60)));
        const existingIds = new Set(docs.map(x => x.id));
        legacySnap.docs.forEach(d => {
          if (existingIds.has(d.id)) return;
          const data = d.data() as any;
          docs.push({
            id: `legacy_${d.id}`,
            title: data.title || 'Shared Resource',
            titleLower: (data.title || '').toLowerCase(),
            description: data.description || '',
            category: mapLegacyResourceType(data.resourceType),
            academicYear: '2025/2026',
            university: data.university || '',
            universityKey: data.universityKey || normalizeCatalogKey(data.university || ''),
            universityLower: (data.university || '').toLowerCase(),
            department: data.department || '',
            departmentKey: data.departmentKey || normalizeCatalogKey(data.department || ''),
            departmentLower: (data.department || '').toLowerCase(),
            semester: data.semester || '',
            semesterKey: data.semesterKey || normalizeCatalogKey(data.semester || ''),
            semesterLower: (data.semester || '').toLowerCase(),
            subjectCode: data.subjectCode || '',
            subjectCodeLower: (data.subjectCode || '').toLowerCase(),
            subjectName: data.subject || '',
            subjectNameLower: (data.subject || '').toLowerCase(),
            subjectKey: data.subjectKey || normalizeCatalogKey(data.subject || ''),
            fileName: data.url ? 'external-link' : 'study-notes.md',
            fileType: data.url ? 'text/uri-list' : 'text/markdown',
            fileExt: data.url ? 'link' : 'md',
            fileSize: (data.notesContent || '').length,
            pageCount: Math.max(1, Math.ceil((data.notesContent || '').length / 2200)),
            fileUrl: data.url || '',
            extractedText: data.notesContent || '',
            isManualEntry: Boolean(data.isManualEntry),
            sourceType: data.sourceType === 'ai_saved' ? 'ai_generated' : 'student_upload',
            uploaderId: data.authorId || '',
            uploaderName: data.authorName || 'Student Contributor',
            downloads: 0,
            helpfulUpvotes: 0,
            helpfulDownvotes: 0,
            helpfulScore: 0,
            createdAt: data.createdAt,
          });
        });
      } catch {
        // Legacy collection optional
      }

      setAllDocuments(docs);
    } catch (err: any) {
      console.error('[ResourcesHubCard] Failed to fetch study resources:', err);
      setLoadError('Unable to sync community documents right now. Try refreshing.');
    } finally {
      setIsLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    fetchAllStudyDocuments();
  }, [fetchAllStudyDocuments]);

  // Derived catalog selections
  const filteredUniversities = useMemo(() => getUniversitiesByRegion(regionFilter), [regionFilter]);
  const selectedUniversity = useMemo(
    () => UNIVERSITY_CATALOG.find(u => u.id === universityId) || null,
    [universityId],
  );
  const availableDepartments = useMemo(
    () => (universityId ? getDepartmentsForUniversity(universityId) : []),
    [universityId],
  );
  const selectedDepartment = useMemo(
    () => DEPARTMENT_CATALOG.find(d => d.id === departmentId) || null,
    [departmentId],
  );
  const availableSemesters = useMemo(
    () => (departmentId ? getSemestersForDepartment(departmentId) : []),
    [departmentId],
  );

  const cacheMapKey =
    universityId && departmentId
      ? `${normalizeCatalogKey(universityId)}__${normalizeCatalogKey(departmentId)}`
      : '';

  // Auto-load any cached AI courses from Firestore when University + Department are chosen
  useEffect(() => {
    if (!cacheMapKey || extraCoursesByKey[cacheMapKey]) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'course_catalog_cache', cacheMapKey));
        if (!cancelled && snap.exists()) {
          const data = snap.data() as any;
          if (Array.isArray(data.courses) && data.courses.length > 0) {
            setExtraCoursesByKey(prev => ({
              ...prev,
              [cacheMapKey]: data.courses,
            }));
          }
        }
      } catch {
        // Ignore cache read error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cacheMapKey, extraCoursesByKey]);

  const availableSubjects = useMemo(() => {
    if (!universityId || !departmentId || !semesterNumber) return [];
    const extras = extraCoursesByKey[cacheMapKey] || [];
    return getSubjectsForSelection(universityId, departmentId, semesterNumber, extras);
  }, [universityId, departmentId, semesterNumber, extraCoursesByKey, cacheMapKey]);

  const selectedSubjectObj = useMemo(
    () => availableSubjects.find(s => `${s.code} — ${s.title}` === subjectKey) || null,
    [availableSubjects, subjectKey],
  );

  // Active filter strings
  const activeUniversity = manualMode ? manualUniversity.trim() : selectedUniversity?.name || '';
  const activeDepartment = manualMode ? manualDepartment.trim() : selectedDepartment?.name || '';
  const activeSemester = manualMode
    ? manualSemester.trim()
    : semesterNumber > 0
      ? `Semester ${semesterNumber}`
      : '';
  const activeSubjectName = manualMode ? manualSubject.trim() : selectedSubjectObj?.title || '';
  const activeSubjectCode = manualMode ? '' : selectedSubjectObj?.code || '';
  const activeSubjectDisplay = activeSubjectCode
    ? `${activeSubjectCode} — ${activeSubjectName}`
    : activeSubjectName;

  const hasAnyHierarchyFilter = Boolean(
    activeUniversity || activeDepartment || activeSemester || activeSubjectName,
  );
  const isFullCourseSelected = Boolean(
    activeUniversity && activeDepartment && activeSemester && activeSubjectName,
  );

  // Instant Hero Search Suggestions (Courses + Study Documents)
  const globalCourseIndex = useMemo(() => getGlobalCourseSearchIndex(), []);

  const heroSuggestions = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    if (q.length < 2) return { courses: [] as Array<CourseSearchEntry & { docCount: number }>, docs: [] as StudyResourceDoc[] };

    const terms = q.split(/\s+/).filter(Boolean);

    const matchedCourses = globalCourseIndex
      .filter(entry => terms.every(t => entry.searchText.includes(t)))
      .slice(0, 5)
      .map(entry => {
        const docCount = allDocuments.filter(
          d =>
            (d.subjectCodeLower && d.subjectCodeLower === entry.code.toLowerCase()) ||
            (d.subjectNameLower.includes(entry.title.toLowerCase()) &&
              d.universityLower.includes(entry.universityShortName.toLowerCase())),
        ).length;
        return { ...entry, docCount };
      });

    const matchedDocs = allDocuments
      .filter(d => {
        const hay = `${d.titleLower} ${d.universityLower} ${d.departmentLower} ${d.subjectCodeLower || ''} ${d.subjectNameLower} ${d.description.toLowerCase()}`;
        return terms.every(t => hay.includes(t));
      })
      .slice(0, 5);

    return { courses: matchedCourses, docs: matchedDocs };
  }, [heroQuery, globalCourseIndex, allDocuments]);

  // Filtered & Sorted Study Documents Grid
  const filteredDocuments = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];

    const filtered = allDocuments.filter(docItem => {
      if (regionFilter !== 'all' && !manualMode && docItem.region && docItem.region !== regionFilter) {
        return false;
      }

      if (activeUniversity) {
        const uniKey = normalizeCatalogKey(activeUniversity);
        const uniLow = activeUniversity.toLowerCase();
        const shortLow = selectedUniversity?.shortName.toLowerCase() || '';
        const matchesUni =
          docItem.universityKey === uniKey ||
          docItem.universityLower.includes(uniLow) ||
          (shortLow && docItem.universityLower.includes(shortLow));
        if (!matchesUni) return false;
      }

      if (activeDepartment) {
        const deptKey = normalizeCatalogKey(activeDepartment);
        const deptLow = activeDepartment.toLowerCase();
        const shortLow = selectedDepartment?.shortName.toLowerCase() || '';
        const matchesDept =
          docItem.departmentKey === deptKey ||
          docItem.departmentLower.includes(deptLow) ||
          (shortLow && docItem.departmentLower.includes(shortLow));
        if (!matchesDept) return false;
      }

      if (activeSemester) {
        const semKey = normalizeCatalogKey(activeSemester);
        const semLow = activeSemester.toLowerCase();
        if (docItem.semesterKey !== semKey && !docItem.semesterLower.includes(semLow)) {
          return false;
        }
      }

      if (activeSubjectName) {
        const subNameLow = activeSubjectName.toLowerCase();
        const subCodeLow = activeSubjectCode.toLowerCase();
        const matchesSub =
          (subCodeLow && docItem.subjectCodeLower === subCodeLow) ||
          docItem.subjectNameLower.includes(subNameLow) ||
          subNameLow.includes(docItem.subjectNameLower);
        if (!matchesSub) return false;
      }

      if (categoryFilter !== 'all' && docItem.category !== categoryFilter) {
        return false;
      }

      if (terms.length > 0) {
        const hay = `${docItem.titleLower} ${docItem.universityLower} ${docItem.departmentLower} ${docItem.semesterLower} ${docItem.subjectCodeLower || ''} ${docItem.subjectNameLower} ${docItem.description.toLowerCase()} ${(docItem.extractedText || '').slice(0, 1200).toLowerCase()}`;
        if (!terms.every(t => hay.includes(t))) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (sortMode === 'helpful') {
        if (b.helpfulScore !== a.helpfulScore) return b.helpfulScore - a.helpfulScore;
        if (b.helpfulUpvotes !== a.helpfulUpvotes) return b.helpfulUpvotes - a.helpfulUpvotes;
        return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
      }
      if (sortMode === 'downloads') {
        if (b.downloads !== a.downloads) return b.downloads - a.downloads;
        return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
      }
      return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
    });
  }, [
    allDocuments,
    regionFilter,
    manualMode,
    activeUniversity,
    selectedUniversity,
    activeDepartment,
    selectedDepartment,
    activeSemester,
    activeSubjectName,
    activeSubjectCode,
    categoryFilter,
    heroQuery,
    sortMode,
  ]);

  // Dynamic category counts (respecting hierarchy & search, ignoring active category tab)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    STUDY_RESOURCE_CATEGORIES.forEach(c => {
      counts[c.id] = 0;
    });
    const q = heroQuery.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];

    allDocuments.forEach(docItem => {
      if (activeUniversity) {
        const uniKey = normalizeCatalogKey(activeUniversity);
        const shortLow = selectedUniversity?.shortName.toLowerCase() || '';
        const ok =
          docItem.universityKey === uniKey ||
          docItem.universityLower.includes(activeUniversity.toLowerCase()) ||
          (shortLow && docItem.universityLower.includes(shortLow));
        if (!ok) return;
      }
      if (activeDepartment) {
        const deptKey = normalizeCatalogKey(activeDepartment);
        const shortLow = selectedDepartment?.shortName.toLowerCase() || '';
        const ok =
          docItem.departmentKey === deptKey ||
          docItem.departmentLower.includes(activeDepartment.toLowerCase()) ||
          (shortLow && docItem.departmentLower.includes(shortLow));
        if (!ok) return;
      }
      if (activeSemester && docItem.semesterKey !== normalizeCatalogKey(activeSemester)) return;
      if (activeSubjectName) {
        const subNameLow = activeSubjectName.toLowerCase();
        const subCodeLow = activeSubjectCode.toLowerCase();
        const ok =
          (subCodeLow && docItem.subjectCodeLower === subCodeLow) ||
          docItem.subjectNameLower.includes(subNameLow);
        if (!ok) return;
      }
      if (terms.length > 0) {
        const hay = `${docItem.titleLower} ${docItem.universityLower} ${docItem.departmentLower} ${docItem.subjectCodeLower || ''} ${docItem.subjectNameLower}`;
        if (!terms.every(t => hay.includes(t))) return;
      }
      counts.all += 1;
      counts[docItem.category] = (counts[docItem.category] || 0) + 1;
    });
    return counts;
  }, [
    allDocuments,
    activeUniversity,
    selectedUniversity,
    activeDepartment,
    selectedDepartment,
    activeSemester,
    activeSubjectName,
    activeSubjectCode,
    heroQuery,
  ]);

  const curatedLinks = useMemo(() => {
    if (!activeUniversity || !activeSubjectName) return [];
    const links = buildCuratedReferenceLinks(
      activeUniversity,
      activeDepartment || 'Academic Program',
      activeSemester || 'Current Semester',
      activeSubjectDisplay,
    );
    if (categoryFilter === 'all') return links;
    const filtered = links.filter(l => l.category === categoryFilter);
    return filtered.length > 0 ? filtered : links;
  }, [activeUniversity, activeDepartment, activeSemester, activeSubjectName, activeSubjectDisplay, categoryFilter]);

  // Expand courses dynamically via AI & cache to Firestore
  const handleExpandCoursesWithAI = async () => {
    if (!universityId || !departmentId || !selectedUniversity || !selectedDepartment || isExpandingCourses) {
      return;
    }
    setIsExpandingCourses(true);
    try {
      const courses = await fetchDynamicCoursesWithAI(selectedUniversity.name, selectedDepartment.name);
      if (courses.length === 0) {
        onNotify?.('No additional courses were returned. You can use manual entry for custom courses.', 'error');
        return;
      }
      setExtraCoursesByKey(prev => ({ ...prev, [cacheMapKey]: courses }));

      try {
        await setDoc(doc(db, 'course_catalog_cache', cacheMapKey), {
          university: selectedUniversity.name.slice(0, 200),
          universityKey: normalizeCatalogKey(selectedUniversity.id),
          department: selectedDepartment.name.slice(0, 180),
          departmentKey: normalizeCatalogKey(selectedDepartment.id),
          courses,
          updatedBy: userId,
          updatedAt: serverTimestamp(),
        });
      } catch (cacheErr) {
        console.warn('[ResourcesHubCard] Course catalog cache save skipped:', cacheErr);
      }

      onNotify?.(
        `Loaded ${courses.length} authentic courses for ${selectedUniversity.shortName} • ${selectedDepartment.shortName}!`,
        'success',
      );
    } catch (err: any) {
      console.error('[ResourcesHubCard] Course expansion error:', err);
      onNotify?.(err?.message || 'Could not load extra courses right now.', 'error');
    } finally {
      setIsExpandingCourses(false);
    }
  };

  // Generate AI Study Guide
  const handleGenerateAiStudyGuide = async () => {
    if (!activeUniversity || !activeSubjectName || isGeneratingAi) return;
    setIsGeneratingAi(true);
    setAiError(null);
    setAiStudyGuide(null);
    setAiSources([]);

    const catLabel =
      categoryFilter === 'all'
        ? 'Lecture Notes, Previous Year Questions (PYQs), Lab Manuals, and Exam Cheat Sheets'
        : getCategoryMeta(categoryFilter).label;

    const prompt = [
      `Create a comprehensive, exam-ready Studocu-style academic study guide for:`,
      `- University: ${activeUniversity}`,
      `- Department / Degree: ${activeDepartment || 'General'}`,
      `- Semester: ${activeSemester || 'Undergraduate'}`,
      `- Course / Subject: ${activeSubjectDisplay}`,
      `- Focus Category: ${catLabel}`,
      ``,
      `Structure the response clearly in Markdown with:`,
      `1. **Unit-by-Unit Core Concepts & Formulas**`,
      `2. **High-Probability Previous Year Exam Questions (Short & Long Answer Patterns)**`,
      `3. **Lab Experiments / Practical Viva Questions (if applicable)**`,
      `4. **Recommended Standard Textbooks & Verified Open Online Links**`,
    ].join('\n');

    try {
      const response = await fetch(`${getApiBaseUrl()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          model: 'auto',
          stream: false,
          webSearch: true,
          forceWebSearch: true,
          systemInstruction:
            'You are an expert university academic tutor creating concise, accurate, syllabus-aligned study notes and exam prep guides.',
        }),
      });

      if (!response.ok) {
        throw new Error(`AI service responded with status ${response.status}`);
      }

      const data = await response.json();
      const text = String(data?.text || data?.response || '').trim();
      if (!text) throw new Error('AI returned an empty study guide.');
      setAiStudyGuide(text);
      if (Array.isArray(data?.groundingSources)) {
        setAiSources(data.groundingSources);
      }
    } catch (err: any) {
      console.error('[ResourcesHubCard] AI Study Guide error:', err);
      setAiError(err?.message || 'Failed to generate AI study resources.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handlePublishAiGuideToHub = async () => {
    if (!aiStudyGuide || !activeUniversity || !activeSubjectName || isPublishingAiGuide) return;
    setIsPublishingAiGuide(true);
    try {
      const docId = `ai_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const guideCategory: StudyResourceCategory =
        categoryFilter === 'all' ? 'summaries' : categoryFilter;
      const guideTitle = `${activeSubjectDisplay} — AI Exam Study Guide & PYQ Pack`.slice(0, 220);
      const safeText = aiStudyGuide.slice(0, 58000);

      const payload: Record<string, any> = {
        title: guideTitle,
        titleLower: guideTitle.toLowerCase(),
        description: `Structured unit notes, formulas, viva questions, and PYQ patterns for ${activeSubjectDisplay} (${activeUniversity}).`,
        category: guideCategory,
        academicYear: '2025/2026',
        region: selectedUniversity?.region || '',
        country: selectedUniversity?.country || '',
        university: activeUniversity.slice(0, 200),
        universityKey: normalizeCatalogKey(activeUniversity),
        universityLower: activeUniversity.toLowerCase().slice(0, 200),
        department: (activeDepartment || 'General').slice(0, 180),
        departmentKey: normalizeCatalogKey(activeDepartment || 'General'),
        departmentLower: (activeDepartment || 'General').toLowerCase().slice(0, 180),
        semester: (activeSemester || 'Semester 1').slice(0, 48),
        semesterKey: normalizeCatalogKey(activeSemester || 'Semester 1'),
        semesterLower: (activeSemester || 'Semester 1').toLowerCase().slice(0, 48),
        subjectCode: activeSubjectCode.slice(0, 48),
        subjectCodeLower: activeSubjectCode.toLowerCase().slice(0, 48),
        subjectName: activeSubjectName.slice(0, 220),
        subjectNameLower: activeSubjectName.toLowerCase().slice(0, 220),
        subjectKey: normalizeCatalogKey(activeSubjectDisplay),
        fileName: `${normalizeCatalogKey(activeSubjectName) || 'study-guide'}.md`,
        fileType: 'text/markdown',
        fileExt: 'md',
        fileSize: new Blob([safeText]).size,
        pageCount: Math.max(1, Math.ceil(safeText.length / 2200)),
        fileUrl: '',
        fileDataUrl: '',
        extractedText: safeText,
        storagePath: '',
        isManualEntry: manualMode,
        sourceType: 'ai_generated' as const,
        uploaderId: userId,
        uploaderName: (userDisplayName || 'Student Contributor').slice(0, 100),
        downloads: 0,
        helpfulUpvotes: 0,
        helpfulDownvotes: 0,
        helpfulScore: 0,
        createdAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'study_resources', docId), payload);
      const localDoc: StudyResourceDoc = {
        ...(payload as Omit<StudyResourceDoc, 'id'>),
        id: docId,
        createdAt: new Date(),
      };
      setAllDocuments(prev => [localDoc, ...prev]);
      onNotify?.('AI Study Guide published to the Resources Hub for all students!', 'success');
    } catch (err: any) {
      console.error('[ResourcesHubCard] Publish AI Guide failed:', err);
      onNotify?.('Failed to publish AI study guide.', 'error');
    } finally {
      setIsPublishingAiGuide(false);
    }
  };

  const handleSelectCourseFromHero = (course: CourseSearchEntry) => {
    setManualMode(false);
    setRegionFilter('all');
    setUniversityId(course.universityId);
    setDepartmentId(course.departmentId);
    setSemesterNumber(course.semesterNumber);
    setSubjectKey(`${course.code} — ${course.title}`);
    setHeroQuery('');
    setHeroDropdownOpen(false);
  };

  const handleClearAllFilters = () => {
    setHeroQuery('');
    setRegionFilter('all');
    setManualMode(false);
    setUniversityId('');
    setDepartmentId('');
    setSemesterNumber(0);
    setSubjectKey('');
    setManualUniversity('');
    setManualDepartment('');
    setManualSemester('');
    setManualSubject('');
    setCategoryFilter('all');
    setAiStudyGuide(null);
    setAiError(null);
  };

  const renderFileIcon = (docItem: StudyResourceDoc) => {
    if (docItem.fileExt === 'pdf') return <FileText className="w-5 h-5 text-rose-400" />;
    if (['png', 'jpg', 'jpeg', 'webp'].includes(docItem.fileExt))
      return <FileImage className="w-5 h-5 text-sky-400" />;
    if (['xlsx', 'xls', 'csv'].includes(docItem.fileExt))
      return <FileSpreadsheet className="w-5 h-5 text-emerald-400" />;
    if (docItem.fileExt === 'pptx') return <FileSpreadsheet className="w-5 h-5 text-amber-400" />;
    if (docItem.fileExt === 'docx') return <FileText className="w-5 h-5 text-blue-400" />;
    if (docItem.fileExt === 'link') return <Link2 className="w-5 h-5 text-indigo-400" />;
    return <BookOpen className="w-5 h-5 text-emerald-400" />;
  };

  return (
    <div className="space-y-6">
      {/* PART A: Studocu Hero Banner + Prominent Upload CTA + Instant Search Bar */}
      <div className="relative rounded-2xl bg-gradient-to-br from-[#0e172e] via-[#0b101f] to-[#070b16] border border-white/[0.1] p-5 sm:p-7 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-brand-blue">
              <GraduationCap className="w-4 h-4" />
              Global & Indian University Study Hub
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Find Lecture Notes, PYQs, Lab Manuals & Summaries
            </h2>
            <p className="text-xs sm:text-sm text-gray-400 max-w-2xl">
              Browse 50+ Indian & Global universities across 28 degree programs, read peer documents in-app, rate helpfulness, or upload your own notes to help classmates.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/20 transition-all"
            >
              <UploadCloud className="w-4 h-4" />
              Upload Resources
            </button>
          </div>
        </div>

        {/* Studocu Hero Instant Search Bar */}
        <div ref={heroSearchRef} className="relative">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={heroQuery}
              onFocus={() => setHeroDropdownOpen(true)}
              onChange={e => {
                setHeroQuery(e.target.value);
                setHeroDropdownOpen(true);
              }}
              placeholder="Search for courses, books or documents (e.g., 21CSC201J, Data Structures, SRMIST, Operating Systems)..."
              className="w-full pl-11 sm:pl-12 pr-10 py-3.5 rounded-xl bg-[#050914] border border-white/[0.14] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-blue/70 focus:ring-2 focus:ring-brand-blue/20 transition-all"
            />
            {heroQuery && (
              <button
                type="button"
                onClick={() => setHeroQuery('')}
                className="absolute right-3 p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.08]"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Real-Time Instant Dropdown: Courses & Study Documents */}
          {heroDropdownOpen && heroQuery.trim().length >= 2 && (
            <div className="absolute left-0 right-0 mt-2 z-50 rounded-2xl bg-[#0a1020] border border-white/[0.14] shadow-2xl overflow-hidden divide-y divide-white/[0.08]">
              {/* Courses Section */}
              <div className="p-3">
                <p className="px-2 pb-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Courses ({heroSuggestions.courses.length})
                </p>
                {heroSuggestions.courses.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-gray-500">
                    No catalog course matched "{heroQuery}". Use the University & Department browser below or Upload your course!
                  </p>
                ) : (
                  <div className="space-y-1">
                    {heroSuggestions.courses.map((course, idx) => (
                      <button
                        key={`${course.universityId}-${course.departmentId}-${course.code}-${idx}`}
                        type="button"
                        onClick={() => handleSelectCourseFromHero(course)}
                        className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between gap-3 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-brand-blue/15 text-brand-blue font-mono text-[10px] font-bold shrink-0">
                              {course.code}
                            </span>
                            <p className="text-xs font-bold text-white truncate">{course.title}</p>
                          </div>
                          <p className="text-[11px] text-gray-400 truncate mt-0.5">
                            {course.universityShortName} • {course.departmentShortName} • {course.semesterLabel}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-[10px] font-semibold text-gray-300 shrink-0">
                          {course.docCount} {course.docCount === 1 ? 'doc' : 'docs'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Study Documents Section */}
              <div className="p-3">
                <p className="px-2 pb-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Study Documents ({heroSuggestions.docs.length})
                </p>
                {heroSuggestions.docs.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-gray-500">
                    No uploaded documents match "{heroQuery}" yet. Be the first to upload one!
                  </p>
                ) : (
                  <div className="space-y-1">
                    {heroSuggestions.docs.map(docItem => {
                      const cat = getCategoryMeta(docItem.category);
                      return (
                        <button
                          key={docItem.id}
                          type="button"
                          onClick={() => {
                            setActiveReaderDoc(docItem);
                            setHeroDropdownOpen(false);
                          }}
                          className="w-full px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between gap-3 text-left transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-white/[0.05] flex items-center justify-center shrink-0">
                              {renderFileIcon(docItem)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{docItem.title}</p>
                              <p className="text-[11px] text-gray-400 truncate">
                                {docItem.university} • {docItem.subjectCode ? `${docItem.subjectCode} ` : ''}
                                {docItem.subjectName}
                              </p>
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${cat.badgeClass}`}>
                            {cat.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Quick stats row */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-400">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-brand-blue" />
            <strong className="text-white">{UNIVERSITY_CATALOG.length}</strong> Universities (India & Global)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            <strong className="text-white">{DEPARTMENT_CATALOG.length}</strong> Departments & Degrees
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <strong className="text-white">{allDocuments.length}</strong> Indexed Study Documents
          </span>
        </div>
      </div>

      {/* Hierarchical Studocu Taxonomy Browser */}
      <div className="rounded-2xl bg-[#0b101f] border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white mr-1">
              <Filter className="w-3.5 h-3.5 text-brand-blue" />
              Browse by University
            </span>
            {!manualMode &&
              ACADEMIC_REGIONS.map(r => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRegionFilter(r.id);
                    setUniversityId('');
                    setDepartmentId('');
                    setSemesterNumber(0);
                    setSubjectKey('');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    regionFilter === r.id
                      ? 'bg-brand-blue text-white'
                      : 'bg-white/[0.04] text-gray-400 hover:text-white border border-white/[0.07]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasAnyHierarchyFilter && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-gray-300 transition-colors"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => setManualMode(prev => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                manualMode
                  ? 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                  : 'bg-white/[0.04] text-gray-300 border-white/[0.1] hover:border-amber-400/40'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              {manualMode ? 'Use University Catalog' : 'University / Course Not Listed? Enter Details Manually'}
            </button>
          </div>
        </div>

        {!manualMode ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <FilterSearchDropdown
                label="1. University"
                placeholder="All 50+ Universities..."
                value={universityId}
                options={filteredUniversities.map(u => ({
                  value: u.id,
                  label: u.name,
                  sublabel: `${u.location}, ${u.country}`,
                  badge: u.region === 'India' ? 'IN' : u.country.slice(0, 2).toUpperCase(),
                }))}
                onChange={val => {
                  setUniversityId(val);
                  setDepartmentId('');
                  setSemesterNumber(0);
                  setSubjectKey('');
                  setAiStudyGuide(null);
                }}
                onSelectManual={() => setManualMode(true)}
              />

              <FilterSearchDropdown
                label="2. Department / Degree"
                placeholder={universityId ? 'Select Department...' : 'Select University first'}
                value={departmentId}
                disabled={!universityId}
                options={availableDepartments.map(d => ({
                  value: d.id,
                  label: d.name,
                  sublabel: d.degreeGroup,
                }))}
                onChange={val => {
                  setDepartmentId(val);
                  setSemesterNumber(0);
                  setSubjectKey('');
                  setAiStudyGuide(null);
                }}
                onSelectManual={() => setManualMode(true)}
              />

              <FilterSearchDropdown
                label="3. Semester"
                placeholder={departmentId ? 'Select Semester...' : 'Select Department first'}
                value={semesterNumber > 0 ? String(semesterNumber) : ''}
                disabled={!departmentId}
                options={availableSemesters.map((label, idx) => ({
                  value: String(idx + 1),
                  label,
                }))}
                onChange={val => {
                  setSemesterNumber(val ? Number(val) : 0);
                  setSubjectKey('');
                  setAiStudyGuide(null);
                }}
                onSelectManual={() => setManualMode(true)}
              />

              <FilterSearchDropdown
                label="4. Course / Subject"
                placeholder={semesterNumber > 0 ? 'Select Course Code & Title...' : 'Select Semester first'}
                value={subjectKey}
                disabled={!semesterNumber}
                options={availableSubjects.map(s => ({
                  value: `${s.code} — ${s.title}`,
                  label: `${s.code} — ${s.title}`,
                  sublabel: s.isAiGenerated
                    ? 'AI-expanded university course'
                    : s.credits
                      ? `${s.credits} Credits${s.hasLab ? ' • Lab' : ''}`
                      : undefined,
                }))}
                onChange={val => {
                  setSubjectKey(val);
                  setAiStudyGuide(null);
                }}
                onSelectManual={() => setManualMode(true)}
              />
            </div>

            {/* Dynamic AI Course Expansion bar when University + Department are chosen */}
            {universityId && departmentId && selectedUniversity && selectedDepartment && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <span className="text-gray-400">
                  {extraCoursesByKey[cacheMapKey]?.length ? (
                    <span className="text-emerald-300 font-semibold">
                      ✓ {extraCoursesByKey[cacheMapKey].length} extra AI-verified courses loaded for{' '}
                      {selectedUniversity.shortName} • {selectedDepartment.shortName}
                    </span>
                  ) : (
                    <span>
                      Missing a specific course code for{' '}
                      <strong className="text-white">{selectedUniversity.shortName}</strong>?
                    </span>
                  )}
                </span>

                <button
                  type="button"
                  disabled={isExpandingCourses}
                  onClick={handleExpandCoursesWithAI}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-blue/15 hover:bg-brand-blue/25 border border-brand-blue/35 text-brand-blue font-bold transition-colors disabled:opacity-50"
                >
                  {isExpandingCourses ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Fetching Authentic Syllabus Courses...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Load / Fetch More Courses for {selectedUniversity.shortName} ({selectedDepartment.shortName})
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-amber-500/[0.04] border border-amber-400/20">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                University Name
              </label>
              <input
                type="text"
                value={manualUniversity}
                onChange={e => setManualUniversity(e.target.value)}
                placeholder="e.g., SRMIST, Stanford..."
                className="w-full px-3 py-2 rounded-xl bg-[#070b16] border border-white/[0.1] text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                Department / Branch
              </label>
              <input
                type="text"
                value={manualDepartment}
                onChange={e => setManualDepartment(e.target.value)}
                placeholder="e.g., CSE, MBA, Law..."
                className="w-full px-3 py-2 rounded-xl bg-[#070b16] border border-white/[0.1] text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                Semester
              </label>
              <input
                type="text"
                value={manualSemester}
                onChange={e => setManualSemester(e.target.value)}
                placeholder="e.g., Semester 4"
                className="w-full px-3 py-2 rounded-xl bg-[#070b16] border border-white/[0.1] text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                Subject / Course Code
              </label>
              <input
                type="text"
                value={manualSubject}
                onChange={e => setManualSubject(e.target.value)}
                placeholder="e.g., 21CSC201J Data Structures"
                className="w-full px-3 py-2 rounded-xl bg-[#070b16] border border-white/[0.1] text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>
          </div>
        )}
      </div>

      {/* Category Filter Tabs + Sort Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
              categoryFilter === 'all'
                ? 'bg-brand-blue text-white border-brand-blue'
                : 'bg-[#0b101f] text-gray-300 border-white/[0.08] hover:border-white/[0.2]'
            }`}
          >
            All Documents ({categoryCounts.all || 0})
          </button>
          {STUDY_RESOURCE_CATEGORIES.map(cat => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                  active
                    ? 'bg-brand-blue text-white border-brand-blue'
                    : 'bg-[#0b101f] text-gray-400 border-white/[0.08] hover:text-white hover:border-white/[0.2]'
                }`}
              >
                {cat.shortLabel} ({categoryCounts[cat.id] || 0})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0b101f] border border-white/[0.1]">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            <select
              value={sortMode}
              onChange={e => setSortMode(e.target.value as SortMode)}
              className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
            >
              <option value="helpful" className="bg-[#0b101f]">
                Most Helpful (Rating %)
              </option>
              <option value="downloads" className="bg-[#0b101f]">
                Most Downloaded
              </option>
              <option value="newest" className="bg-[#0b101f]">
                Newest Uploads
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={fetchAllStudyDocuments}
            title="Refresh documents"
            className="p-2 rounded-xl bg-[#0b101f] border border-white/[0.1] text-gray-400 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDocs ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Selected Course Action Bar (AI Study Finder + Quick Upload) */}
      {activeUniversity && activeSubjectName && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-brand-blue/10 via-[#0b101f] to-emerald-500/10 border border-brand-blue/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Active Course Hub</p>
            <h3 className="text-sm sm:text-base font-black text-white truncate">
              {activeSubjectDisplay}
            </h3>
            <p className="text-xs text-gray-400 truncate">
              {activeUniversity}
              {activeDepartment ? ` • ${activeDepartment}` : ''}
              {activeSemester ? ` • ${activeSemester}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isGeneratingAi}
              onClick={handleGenerateAiStudyGuide}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-blue hover:bg-blue-500 disabled:opacity-50 text-xs font-black text-white transition-all"
            >
              {isGeneratingAi ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Generating AI Study Pack...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Find & Generate Study Resources with AI
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-bold text-emerald-300 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Upload to this Course
            </button>
          </div>
        </div>
      )}

      {/* AI Generated Study Guide Output Card */}
      {(aiStudyGuide || aiError) && (
        <div className="rounded-2xl bg-[#0b101f] border border-brand-blue/30 p-5 space-y-4 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-blue" />
              <h3 className="text-sm font-black text-white">
                AI-Curated Study Pack — {activeSubjectDisplay}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {aiStudyGuide && (
                <button
                  type="button"
                  disabled={isPublishingAiGuide}
                  onClick={handlePublishAiGuideToHub}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-black transition-all"
                >
                  {isPublishingAiGuide ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5" />
                  )}
                  Publish Guide to Study Hub
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAiStudyGuide(null);
                  setAiError(null);
                }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {aiError ? (
            <p className="text-xs text-rose-300">{aiError}</p>
          ) : (
            <>
              <div className="prose prose-invert prose-sm max-w-none max-h-[420px] overflow-y-auto pr-2 prose-headings:text-white prose-a:text-brand-blue prose-code:text-emerald-300">
                <ReactMarkdown>{aiStudyGuide || ''}</ReactMarkdown>
              </div>
              {aiSources.length > 0 && (
                <div className="pt-3 border-t border-white/[0.07] flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-gray-400">Sources:</span>
                  {aiSources.slice(0, 5).map((src, idx) =>
                    src.url ? (
                      <a
                        key={idx}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-brand-blue"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {src.title || 'Reference'}
                      </a>
                    ) : null,
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Studocu Study Documents Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white uppercase tracking-wider">
            {isFullCourseSelected
              ? `Documents for ${activeSubjectDisplay}`
              : hasAnyHierarchyFilter || heroQuery.trim()
                ? `Matching Study Documents (${filteredDocuments.length})`
                : `Community Study Documents (${filteredDocuments.length})`}
          </h3>
          {loadError && <span className="text-xs text-amber-300">{loadError}</span>}
        </div>

        {isLoadingDocs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(n => (
              <div
                key={n}
                className="h-52 rounded-2xl bg-[#0b101f] border border-white/[0.06] animate-pulse p-5"
              />
            ))}
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="rounded-2xl bg-[#0b101f] border border-dashed border-white/[0.12] p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-blue/10 border border-brand-blue/25 flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6 text-brand-blue" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h4 className="text-base font-black text-white">
                No peer-uploaded documents match this filter yet
              </h4>
              <p className="text-xs text-gray-400">
                Upload your lecture notes, solved PYQs, or lab manuals to help fellow students — or generate an instant AI study pack for your selected course.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-all"
              >
                <UploadCloud className="w-4 h-4" />
                Upload First Study Resource
              </button>
              {activeUniversity && activeSubjectName && (
                <button
                  type="button"
                  disabled={isGeneratingAi}
                  onClick={handleGenerateAiStudyGuide}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-500 text-white text-xs font-black transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate AI Study Guide
                </button>
              )}
              {(hasAnyHierarchyFilter || heroQuery.trim() || categoryFilter !== 'all') && (
                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-bold text-gray-200 transition-colors"
                >
                  Show All Documents
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocuments.map(docItem => {
              const cat = getCategoryMeta(docItem.category);
              const totalVotes = (docItem.helpfulUpvotes || 0) + (docItem.helpfulDownvotes || 0);
              return (
                <article
                  key={docItem.id}
                  onClick={() => setActiveReaderDoc(docItem)}
                  className="group cursor-pointer rounded-2xl bg-[#0b101f] hover:bg-[#0e1529] border border-white/[0.08] hover:border-brand-blue/45 p-4 flex flex-col justify-between gap-3.5 transition-all shadow-lg hover:shadow-brand-blue/10"
                >
                  <div className="space-y-3">
                    {/* Card Header: File Thumbnail Icon + Category + Year */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-[#070b16] border border-white/[0.1] flex flex-col items-center justify-center shrink-0 group-hover:border-brand-blue/40 transition-colors">
                          {renderFileIcon(docItem)}
                        </div>
                        <div>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${cat.badgeClass}`}
                          >
                            {cat.shortLabel}
                          </span>
                          <div className="flex items-center gap-1.5 mt-1 text-[10px] text-gray-500 font-semibold uppercase">
                            <span>{docItem.fileExt || 'DOC'}</span>
                            <span>•</span>
                            <span>{docItem.pageCount || 1} pg</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 text-gray-400">
                              <Calendar className="w-2.5 h-2.5" />
                              {docItem.academicYear}
                            </span>
                          </div>
                        </div>
                      </div>

                      {docItem.sourceType === 'ai_generated' && (
                        <span className="px-2 py-0.5 rounded-md bg-brand-blue/15 text-brand-blue border border-brand-blue/30 text-[10px] font-bold shrink-0">
                          AI Pack
                        </span>
                      )}
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h4 className="text-sm font-black text-white group-hover:text-brand-blue transition-colors line-clamp-2 leading-snug">
                        {docItem.title}
                      </h4>
                      {docItem.description && (
                        <p className="text-xs text-gray-400 line-clamp-2 mt-1 leading-relaxed">
                          {docItem.description}
                        </p>
                      )}
                    </div>

                    {/* Course & University Badges */}
                    <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                      <div className="flex items-center gap-1.5 text-xs">
                        {docItem.subjectCode && (
                          <span className="px-1.5 py-0.5 rounded bg-brand-blue/15 text-brand-blue font-mono text-[10px] font-bold shrink-0">
                            {docItem.subjectCode}
                          </span>
                        )}
                        <span className="text-gray-200 font-semibold truncate">{docItem.subjectName}</span>
                      </div>
                      <p className="text-[11px] text-gray-400 truncate flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                        <span className="truncate">
                          {docItem.university} • {docItem.department} • {docItem.semester}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Uploader + Helpful % + Downloads */}
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06] text-[11px]">
                    <span className="inline-flex items-center gap-1 text-gray-400 truncate max-w-[46%]">
                      <User className="w-3 h-3 shrink-0" />
                      <span className="truncate">{docItem.uploaderName}</span>
                    </span>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          totalVotes > 0 ? 'text-emerald-400' : 'text-gray-500'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        {totalVotes > 0 ? `${docItem.helpfulScore}%` : 'New'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-gray-300 font-semibold">
                        <Download className="w-3 h-3 text-brand-blue" />
                        {docItem.downloads || 0}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Curated Open Academic Reference Portals (when a course is selected) */}
      {curatedLinks.length > 0 && (
        <div className="rounded-2xl bg-[#0b101f] border border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-brand-blue" />
              <h3 className="text-xs font-black uppercase tracking-wider text-white">
                Open Academic Reference Indexes for {activeSubjectDisplay}
              </h3>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {curatedLinks.map(link => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3.5 rounded-xl bg-[#070b16] hover:bg-[#0d1428] border border-white/[0.08] hover:border-brand-blue/40 transition-all flex flex-col justify-between gap-2"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-blue">
                    {link.provider}
                  </span>
                  <p className="text-xs font-bold text-white mt-1 line-clamp-2">{link.title}</p>
                  <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">{link.description}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                  Open Resource <ExternalLink className="w-3 h-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Part B: 3-Step Upload & Tagging Modal */}
      <UploadResourceModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        userId={userId}
        userDisplayName={userDisplayName}
        extraCoursesByKey={extraCoursesByKey}
        initialSelection={{
          universityId,
          departmentId,
          semesterNumber,
          subjectKey,
          manualMode,
          manualUniversity,
          manualDepartment,
          manualSemester,
          manualSubject,
        }}
        onPublished={newDoc => {
          setAllDocuments(prev => [newDoc, ...prev]);
        }}
        onNotify={onNotify}
      />

      {/* In-App Document Reader, Upvote & Download Modal */}
      <ResourceReaderModal
        resource={activeReaderDoc}
        onClose={() => setActiveReaderDoc(null)}
        userId={userId}
        isAdmin={isAdmin}
        onResourceUpdated={updated => {
          setAllDocuments(prev => prev.map(d => (d.id === updated.id ? updated : d)));
          setActiveReaderDoc(updated);
        }}
        onResourceDeleted={deletedId => {
          setAllDocuments(prev => prev.filter(d => d.id !== deletedId));
        }}
        onNotify={onNotify}
      />
    </div>
  );
};
