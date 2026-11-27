import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileImage,
  FileSpreadsheet,
  FileText,
  Globe2,
  Link2,
  Loader2,
  Search,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  MAX_UPLOAD_FILE_BYTES,
  detectFastPageCount,
  uploadBinaryChunksToFirestore,
} from '../../lib/studyDocumentStorage';
import {
  ACADEMIC_REGIONS,
  ACADEMIC_YEAR_OPTIONS,
  AcademicRegion,
  DEPARTMENT_CATALOG,
  STUDY_RESOURCE_CATEGORIES,
  StudyResourceCategory,
  StudyResourceDoc,
  SubjectCatalogItem,
  UNIVERSITY_CATALOG,
  formatFileSize,
  getCategoryMeta,
  getDepartmentsForUniversity,
  getSemestersForDepartment,
  getSubjectsForSelection,
  getUniversitiesByRegion,
  normalizeCatalogKey,
} from '../../lib/universityCatalog';

interface UploadResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  userDisplayName: string;
  initialSelection?: {
    universityId?: string;
    departmentId?: string;
    semesterNumber?: number;
    subjectKey?: string;
    manualMode?: boolean;
    manualUniversity?: string;
    manualDepartment?: string;
    manualSemester?: string;
    manualSubject?: string;
  };
  extraCoursesByKey?: Record<string, SubjectCatalogItem[]>;
  onPublished: (newDoc: StudyResourceDoc) => void;
  onNotify?: (message: string, type: 'success' | 'error') => void;
}

interface SearchSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

const ModalSearchDropdown: React.FC<{
  label: string;
  placeholder: string;
  value: string;
  options: SearchSelectOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
  onSelectManual: () => void;
}> = ({ label, placeholder, value, options, disabled, onChange, onSelectManual }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const selected = options.find(o => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      o =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)),
    );
  }, [options, query]);

  return (
    <div ref={boxRef} className="relative">
      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
        {label} <span className="text-rose-400">*</span>
      </label>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setOpen(prev => !prev);
            setQuery('');
          }
        }}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left text-sm transition-all ${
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
        <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl bg-[#0a1020] border border-white/[0.14] shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-white/[0.08] bg-[#060913]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={`Search ${label.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0d1426] border border-white/[0.08] text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-blue/60"
              />
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3.5 py-3 text-xs text-gray-500 text-center">No match found.</p>
            ) : (
              filtered.map(opt => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                      active ? 'bg-brand-blue/15 text-white' : 'text-gray-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{opt.label}</p>
                      {opt.sublabel && <p className="text-[10px] text-gray-400 truncate">{opt.sublabel}</p>}
                    </div>
                    {active && <Check className="w-3.5 h-3.5 text-brand-blue shrink-0" />}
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

function getFileExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1].slice(0, 16) : 'txt';
}

export const UploadResourceModal: React.FC<UploadResourceModalProps> = ({
  isOpen,
  onClose,
  userId,
  userDisplayName,
  initialSelection,
  extraCoursesByKey = {},
  onPublished,
  onNotify,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Hierarchy state
  const [regionFilter, setRegionFilter] = useState<'all' | AcademicRegion>('all');
  const [manualMode, setManualMode] = useState(false);
  const [universityId, setUniversityId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [semesterNumber, setSemesterNumber] = useState<number>(0);
  const [subjectKey, setSubjectKey] = useState('');

  // Manual inputs
  const [manualUniversity, setManualUniversity] = useState('');
  const [manualDepartment, setManualDepartment] = useState('');
  const [manualSemester, setManualSemester] = useState('Semester 1');
  const [manualSubjectCode, setManualSubjectCode] = useState('');
  const [manualSubjectName, setManualSubjectName] = useState('');

  // Step 2: File & Metadata state
  const [contentMode, setContentMode] = useState<'file' | 'notes_link'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [detectedPageCount, setDetectedPageCount] = useState<number>(1);
  const [isCheckingFile, setIsCheckingFile] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number>(0);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StudyResourceCategory>('lecture_notes');
  const [academicYear, setAcademicYear] = useState<string>('2025/2026');
  const [description, setDescription] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [writtenNotes, setWrittenNotes] = useState('');

  // Step 3: Publish state
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishStatus, setPublishStatus] = useState('');
  const [publishError, setPublishError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);
  const initialSelectionRef = useRef(initialSelection);
  initialSelectionRef.current = initialSelection;

  // Reset / hydrate strictly ONCE when modal transitions from closed -> open
  // (Never re-trigger on parent re-renders caused by live timers or Firestore sync)
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    const init = initialSelectionRef.current;
    setStep(1);
    setPublishError(null);
    setFileError(null);
    setPublishStatus('');
    setUploadPercent(0);
    setSelectedFile(null);
    setDetectedPageCount(1);
    setTitle('');
    setDescription('');
    setExternalUrl('');
    setWrittenNotes('');
    setCategory('lecture_notes');
    setAcademicYear('2025/2026');
    setContentMode('file');

    if (init) {
      setManualMode(Boolean(init.manualMode));
      setUniversityId(init.universityId || '');
      setDepartmentId(init.departmentId || '');
      setSemesterNumber(init.semesterNumber || 0);
      setSubjectKey(init.subjectKey || '');
      setManualUniversity(init.manualUniversity || '');
      setManualDepartment(init.manualDepartment || '');
      setManualSemester(init.manualSemester || 'Semester 1');
      setManualSubjectName(init.manualSubject || '');
      setManualSubjectCode('');
    }
  }, [isOpen]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isPublishingRef = useRef(isPublishing);
  isPublishingRef.current = isPublishing;

  // Lock background page scroll while upload modal is open (strictly [isOpen] so parent re-renders never flicker)
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevBodyPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - html.clientWidth;

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPublishingRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;
      body.style.paddingRight = prevBodyPaddingRight;
      window.scrollTo(0, scrollY);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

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
    universityId && departmentId ? `${normalizeCatalogKey(universityId)}__${normalizeCatalogKey(departmentId)}` : '';
  const availableSubjects = useMemo(() => {
    if (!universityId || !departmentId || !semesterNumber) return [];
    const extras = extraCoursesByKey[cacheMapKey] || [];
    return getSubjectsForSelection(universityId, departmentId, semesterNumber, extras);
  }, [universityId, departmentId, semesterNumber, extraCoursesByKey, cacheMapKey]);

  const selectedSubjectObj = useMemo(
    () => availableSubjects.find(s => `${s.code} — ${s.title}` === subjectKey) || null,
    [availableSubjects, subjectKey],
  );

  // Resolved labels
  const resolvedUniversity = manualMode ? manualUniversity.trim() : selectedUniversity?.name || '';
  const resolvedDepartment = manualMode ? manualDepartment.trim() : selectedDepartment?.name || '';
  const resolvedSemester = manualMode
    ? manualSemester.trim()
    : semesterNumber > 0
      ? `Semester ${semesterNumber}`
      : '';
  const resolvedSubjectCode = manualMode
    ? manualSubjectCode.trim().toUpperCase()
    : selectedSubjectObj?.code || '';
  const resolvedSubjectName = manualMode
    ? manualSubjectName.trim()
    : selectedSubjectObj?.title || '';
  const resolvedRegion = manualMode ? '' : selectedUniversity?.region || '';
  const resolvedCountry = manualMode ? '' : selectedUniversity?.country || '';

  const isStep1Valid =
    resolvedUniversity.length >= 2 &&
    resolvedDepartment.length >= 2 &&
    resolvedSemester.length >= 1 &&
    resolvedSubjectName.length >= 2;

  const isStep2Valid = useMemo(() => {
    if (title.trim().length < 2) return false;
    if (contentMode === 'file') {
      return Boolean(selectedFile) && !isCheckingFile;
    }
    const cleanUrl = externalUrl.trim();
    const hasUrl = /^https?:\/\//i.test(cleanUrl);
    const hasNotes = writtenNotes.trim().length >= 10;
    return hasUrl || hasNotes;
  }, [title, contentMode, selectedFile, isCheckingFile, externalUrl, writtenNotes]);

  const handleFileSelect = async (file: File) => {
    setFileError(null);
    if (file.size > MAX_UPLOAD_FILE_BYTES) {
      setFileError('File exceeds 25 MB limit. Please upload a smaller document.');
      return;
    }

    const ext = getFileExtension(file.name);
    const allowed = ['pdf', 'docx', 'xlsx', 'xls', 'csv', 'pptx', 'txt', 'md', 'png', 'jpg', 'jpeg', 'webp'];
    if (!allowed.includes(ext)) {
      setFileError(
        `Unsupported file type ".${ext}". Supported: PDF, Word (.docx), Excel (.xlsx, .xls, .csv), PowerPoint (.pptx), TXT, MD, PNG, JPG, WEBP.`,
      );
      return;
    }

    setSelectedFile(file);
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleanName.slice(0, 180));
    }

    setIsCheckingFile(true);
    try {
      const pages = await detectFastPageCount(file);
      setDetectedPageCount(Math.max(1, pages));
    } catch {
      setDetectedPageCount(1);
    } finally {
      setIsCheckingFile(false);
    }
  };

  const handlePublish = async () => {
    if (!isStep1Valid || !isStep2Valid || isPublishing) return;
    setIsPublishing(true);
    setPublishError(null);
    setUploadPercent(0);

    try {
      const docId = `res_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const uploadedFileUrl = contentMode === 'notes_link' ? externalUrl.trim() : '';
      let storageMode: 'firestore_chunks' | 'external_link' | 'notes_only' = 'notes_only';
      let chunkCount = 0;

      if (contentMode === 'file' && selectedFile) {
        storageMode = 'firestore_chunks';
        setPublishStatus('Uploading exact original file...');
        const chunkResult = await uploadBinaryChunksToFirestore(
          docId,
          selectedFile,
          userId,
          (pct, label) => {
            setUploadPercent(pct);
            setPublishStatus(label);
          },
        );
        chunkCount = chunkResult.chunkCount;
      } else if (uploadedFileUrl && !writtenNotes.trim()) {
        storageMode = 'external_link';
      } else {
        storageMode = 'notes_only';
      }

      setPublishStatus('Indexing document for all students...');

      const safeExtractedText =
        contentMode === 'notes_link' ? writtenNotes.trim().slice(0, 58000) : '';

      const finalFileName =
        contentMode === 'file' && selectedFile
          ? selectedFile.name.slice(0, 240)
          : `${normalizeCatalogKey(title) || 'study-notes'}.md`;
      const finalFileExt =
        contentMode === 'file' && selectedFile
          ? getFileExtension(selectedFile.name)
          : uploadedFileUrl && !safeExtractedText
            ? 'link'
            : 'md';
      const finalFileType =
        contentMode === 'file' && selectedFile
          ? (selectedFile.type || `application/${finalFileExt}`).slice(0, 100)
          : finalFileExt === 'link'
            ? 'text/uri-list'
            : 'text/markdown';
      const finalFileSize =
        contentMode === 'file' && selectedFile
          ? selectedFile.size
          : new Blob([safeExtractedText]).size;
      const finalPageCount =
        contentMode === 'file'
          ? Math.max(1, detectedPageCount)
          : Math.max(1, Math.ceil(safeExtractedText.length / 2200) || 1);

      const universityKey = normalizeCatalogKey(resolvedUniversity);
      const departmentKey = normalizeCatalogKey(resolvedDepartment);
      const semesterKey = normalizeCatalogKey(resolvedSemester);
      const subjectDisplay = resolvedSubjectCode
        ? `${resolvedSubjectCode} ${resolvedSubjectName}`
        : resolvedSubjectName;
      const subjectKeyNorm = normalizeCatalogKey(subjectDisplay);

      const payload: Record<string, any> = {
        title: title.trim().slice(0, 220),
        titleLower: title.trim().toLowerCase().slice(0, 220),
        description: description.trim().slice(0, 3000),
        category,
        academicYear: academicYear.trim() || '2025/2026',
        region: resolvedRegion,
        country: resolvedCountry,
        university: resolvedUniversity.slice(0, 200),
        universityKey,
        universityLower: resolvedUniversity.toLowerCase().slice(0, 200),
        department: resolvedDepartment.slice(0, 180),
        departmentKey,
        departmentLower: resolvedDepartment.toLowerCase().slice(0, 180),
        semester: resolvedSemester.slice(0, 48),
        semesterKey,
        semesterLower: resolvedSemester.toLowerCase().slice(0, 48),
        subjectCode: resolvedSubjectCode.slice(0, 48),
        subjectCodeLower: resolvedSubjectCode.toLowerCase().slice(0, 48),
        subjectName: resolvedSubjectName.slice(0, 220),
        subjectNameLower: resolvedSubjectName.toLowerCase().slice(0, 220),
        subjectKey: subjectKeyNorm,
        fileName: finalFileName,
        fileType: finalFileType,
        fileExt: finalFileExt,
        fileSize: finalFileSize,
        pageCount: finalPageCount,
        fileUrl: uploadedFileUrl.slice(0, 2000),
        fileDataUrl: '',
        extractedText: safeExtractedText,
        storagePath: '',
        storageMode,
        chunkCount,
        isManualEntry: manualMode,
        sourceType: 'student_upload' as const,
        uploaderId: userId,
        uploaderName: (userDisplayName || 'Student Contributor').trim().slice(0, 100),
        downloads: 0,
        helpfulUpvotes: 0,
        helpfulDownvotes: 0,
        helpfulScore: 0,
        createdAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'study_resources', docId), payload);

      const createdLocalDoc: StudyResourceDoc = {
        ...(payload as Omit<StudyResourceDoc, 'id'>),
        id: docId,
        createdAt: new Date(),
      };

      onPublished(createdLocalDoc);
      onNotify?.(`"${createdLocalDoc.title}" uploaded & live for all students!`, 'success');
      onClose();
    } catch (err: any) {
      console.error('[UploadResourceModal] Publish failed:', err);
      setPublishError(err?.message || 'Failed to publish study resource. Please check your connection and try again.');
    } finally {
      setIsPublishing(false);
      setPublishStatus('');
      setUploadPercent(0);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const catMeta = getCategoryMeta(category);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm overflow-hidden overscroll-contain"
      onWheel={e => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Upload Study Resources"
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0b101f] border border-white/[0.12] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08] bg-[#070b16]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-brand-blue/15 border border-brand-blue/35 flex items-center justify-center shrink-0">
              <UploadCloud className="w-4 h-4 text-brand-blue" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-white truncate">Upload Study Resources</h2>
              <p className="text-xs text-gray-400 truncate">
                Share notes, PYQs, lab manuals or summaries with students in your course
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isPublishing}
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.08] transition-colors disabled:opacity-40"
            aria-label="Close upload modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="shrink-0 px-5 py-3 bg-[#080d1a] border-b border-white/[0.06] flex items-center justify-between gap-2">
          {[
            { num: 1 as const, label: '1. Course & University' },
            { num: 2 as const, label: '2. File & Details' },
            { num: 3 as const, label: '3. Review & Publish' },
          ].map(item => {
            const active = step === item.num;
            const done = step > item.num;
            return (
              <div
                key={item.num}
                className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'bg-brand-blue/20 text-brand-blue border border-brand-blue/40'
                    : done
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/25'
                      : 'text-gray-500 border border-transparent'
                }`}
              >
                {done ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : null}
                <span className="truncate">{item.label}</span>
              </div>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-[340px] p-5 overflow-y-auto overscroll-contain space-y-4">
          {step === 1 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {!manualMode && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ACADEMIC_REGIONS.map(r => (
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
                            : 'bg-white/[0.04] text-gray-400 hover:text-white border border-white/[0.08]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setManualMode(prev => !prev)}
                  className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    manualMode
                      ? 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                      : 'bg-white/[0.04] text-gray-300 border-white/[0.1] hover:border-amber-400/40'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {manualMode ? 'Switch to University Catalog' : 'University / Course Not Listed? Enter Manually'}
                </button>
              </div>

              {!manualMode ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <ModalSearchDropdown
                    label="University"
                    placeholder="Select university (50+ India & Global)..."
                    value={universityId}
                    options={filteredUniversities.map(u => ({
                      value: u.id,
                      label: u.name,
                      sublabel: `${u.location}, ${u.country}`,
                    }))}
                    onChange={val => {
                      setUniversityId(val);
                      setDepartmentId('');
                      setSemesterNumber(0);
                      setSubjectKey('');
                    }}
                    onSelectManual={() => setManualMode(true)}
                  />

                  <ModalSearchDropdown
                    label="Department / Degree"
                    placeholder={universityId ? 'Select department or degree...' : 'Select university first'}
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
                    }}
                    onSelectManual={() => setManualMode(true)}
                  />

                  <ModalSearchDropdown
                    label="Semester"
                    placeholder={departmentId ? 'Select semester...' : 'Select department first'}
                    value={semesterNumber > 0 ? String(semesterNumber) : ''}
                    disabled={!departmentId}
                    options={availableSemesters.map((label, idx) => ({
                      value: String(idx + 1),
                      label,
                    }))}
                    onChange={val => {
                      setSemesterNumber(Number(val));
                      setSubjectKey('');
                    }}
                    onSelectManual={() => setManualMode(true)}
                  />

                  <ModalSearchDropdown
                    label="Course / Subject"
                    placeholder={semesterNumber > 0 ? 'Select course code & subject...' : 'Select semester first'}
                    value={subjectKey}
                    disabled={!semesterNumber}
                    options={availableSubjects.map(s => ({
                      value: `${s.code} — ${s.title}`,
                      label: `${s.code} — ${s.title}`,
                      sublabel: s.credits ? `${s.credits} Credits${s.hasLab ? ' • Includes Lab' : ''}` : undefined,
                    }))}
                    onChange={val => setSubjectKey(val)}
                    onSelectManual={() => setManualMode(true)}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 rounded-xl bg-amber-500/[0.04] border border-amber-400/20">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                      University Name *
                    </label>
                    <input
                      type="text"
                      value={manualUniversity}
                      onChange={e => setManualUniversity(e.target.value)}
                      placeholder="e.g., SRMIST Kattankulathur, Stanford..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                      Department / Branch *
                    </label>
                    <input
                      type="text"
                      value={manualDepartment}
                      onChange={e => setManualDepartment(e.target.value)}
                      placeholder="e.g., CSE - AI & ML, MBA, MBBS..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                      Semester *
                    </label>
                    <input
                      type="text"
                      value={manualSemester}
                      onChange={e => setManualSemester(e.target.value)}
                      placeholder="e.g., Semester 4 or Fall Term"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                      Course Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={manualSubjectCode}
                      onChange={e => setManualSubjectCode(e.target.value)}
                      placeholder="e.g., 21CSC201J, CS101"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
                      Subject / Course Title *
                    </label>
                    <input
                      type="text"
                      value={manualSubjectName}
                      onChange={e => setManualSubjectName(e.target.value)}
                      placeholder="e.g., Data Structures and Algorithms"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                </div>
              )}

              {isStep1Valid && (
                <div className="p-3.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/25 flex items-center gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <p className="text-xs text-emerald-200">
                    Tagging for <span className="font-bold text-white">{resolvedUniversity}</span> •{' '}
                    <span className="font-semibold">{resolvedDepartment}</span> • {resolvedSemester} •{' '}
                    <span className="font-bold text-white">
                      {resolvedSubjectCode ? `${resolvedSubjectCode} — ` : ''}
                      {resolvedSubjectName}
                    </span>
                  </p>
                </div>
              )}
            </>
          )}

          {step === 2 && (
            <>
              {/* Upload mode switch */}
              <div className="flex items-center gap-2 p-1 rounded-xl bg-[#070b16] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setContentMode('file')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                    contentMode === 'file' ? 'bg-brand-blue text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload File (PDF, Word, Excel, PPT, TXT, Images)
                </button>
                <button
                  type="button"
                  onClick={() => setContentMode('notes_link')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                    contentMode === 'notes_link' ? 'bg-brand-blue text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Write Study Notes / Share Link
                </button>
              </div>

              {contentMode === 'file' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.xlsx,.xls,.csv,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) handleFileSelect(f);
                    }}
                    className="hidden"
                  />
                  <div
                    onDragOver={e => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={e => {
                      e.preventDefault();
                      setIsDragging(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) handleFileSelect(f);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                      isDragging
                        ? 'border-brand-blue bg-brand-blue/10'
                        : selectedFile
                          ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                          : 'border-white/[0.15] bg-[#070b16] hover:border-brand-blue/50'
                    }`}
                  >
                    {isCheckingFile ? (
                      <div className="space-y-2.5">
                        <Loader2 className="w-7 h-7 text-brand-blue animate-spin mx-auto" />
                        <p className="text-sm font-bold text-white">Preparing exact original file preview...</p>
                      </div>
                    ) : selectedFile ? (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                            {selectedFile.type.startsWith('image/') ? (
                              <FileImage className="w-5 h-5 text-emerald-300" />
                            ) : selectedFile.name.match(/\.(pptx|xlsx|xls|csv)$/i) ? (
                              <FileSpreadsheet className="w-5 h-5 text-emerald-300" />
                            ) : (
                              <FileText className="w-5 h-5 text-emerald-300" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">{selectedFile.name}</p>
                            <p className="text-xs text-emerald-300">
                              {formatFileSize(selectedFile.size)}
                              {` • ${detectedPageCount} ${
                                selectedFile.name.match(/\.(xlsx|xls|csv)$/i)
                                  ? detectedPageCount === 1
                                    ? 'sheet'
                                    : 'sheets'
                                  : selectedFile.name.endsWith('.pptx')
                                    ? detectedPageCount === 1
                                      ? 'slide'
                                      : 'slides'
                                    : detectedPageCount === 1
                                      ? 'page'
                                      : 'pages'
                              }`}
                              {' • Exact original preview ready'}
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs font-semibold text-gray-300 hover:text-white shrink-0">
                          Change File
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <UploadCloud className="w-8 h-8 text-brand-blue mx-auto" />
                        <p className="text-sm font-bold text-white">
                          Drag & drop your study document here, or <span className="text-brand-blue underline">browse</span>
                        </p>
                        <p className="text-xs text-gray-400">
                          Supports PDF, Word (.docx), Excel (.xlsx, .xls, .csv), PowerPoint (.pptx), TXT, MD, and Images (max 25 MB). Displayed to every student exactly as uploaded.
                        </p>
                      </div>
                    )}
                  </div>
                  {fileError && <p className="mt-1.5 text-xs text-rose-400 font-medium">{fileError}</p>}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Resource Link (Google Drive / GitHub / PDF URL)
                    </label>
                    <input
                      type="url"
                      value={externalUrl}
                      onChange={e => setExternalUrl(e.target.value)}
                      placeholder="https://drive.google.com/... or https://github.com/..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-blue/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Markdown Study Notes / Solved Answers (Rendered directly in Reader)
                    </label>
                    <textarea
                      rows={5}
                      value={writtenNotes}
                      onChange={e => setWrittenNotes(e.target.value)}
                      placeholder="# Unit 1 Summary&#10;- Key formulas, definitions, viva questions, or step-by-step derivations..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-blue/60 font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Metadata Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Document Title <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g., Complete Unit 1-5 Lecture Notes with Solved PYQs"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-blue/60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Resource Category <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as StudyResourceCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-brand-blue/60"
                  >
                    {STUDY_RESOURCE_CATEGORIES.map(c => (
                      <option key={c.id} value={c.id} className="bg-[#0b101f]">
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Academic Year / Exam Session <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={academicYear}
                    onChange={e => setAcademicYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-brand-blue/60"
                  >
                    {ACADEMIC_YEAR_OPTIONS.map(yr => (
                      <option key={yr} value={yr} className="bg-[#0b101f]">
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Description (Topics Covered, Professor / Exam Cycle)
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Briefly describe which chapters, lab experiments, or exam questions are included..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b16] border border-white/[0.1] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-brand-blue/60"
                  />
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-[#070b16] border border-white/[0.1] space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${catMeta.badgeClass}`}>
                    {catMeta.shortLabel}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/[0.06] text-gray-300 border border-white/[0.08]">
                    {academicYear}
                  </span>
                  {resolvedSubjectCode && (
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-brand-blue/15 text-brand-blue border border-brand-blue/30">
                      {resolvedSubjectCode}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-black text-white">{title.trim()}</h3>
                  {description.trim() && <p className="text-xs text-gray-400 mt-1">{description.trim()}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.07] text-xs">
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-bold">University</span>
                    <span className="text-white font-semibold">{resolvedUniversity}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-bold">Department & Semester</span>
                    <span className="text-white font-semibold">
                      {resolvedDepartment} • {resolvedSemester}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-bold">Course / Subject</span>
                    <span className="text-white font-semibold">{resolvedSubjectName}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-bold">Document Source</span>
                    <span className="text-emerald-300 font-semibold">
                      {contentMode === 'file' && selectedFile
                        ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                        : externalUrl.trim()
                          ? 'External Link + Study Notes'
                          : 'In-App Markdown Study Notes'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-brand-blue/[0.08] border border-brand-blue/25 flex items-start gap-2.5 text-xs text-blue-200">
                <Globe2 className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" />
                <p>
                  Once published, your exact original file is stored and indexed by University, Department, Semester, and Course Code so every student can preview it visually and download it with GravityVerse branding.
                </p>
              </div>

              {isPublishing && (
                <div className="p-3.5 rounded-xl bg-[#070b16] border border-emerald-500/25 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-300">{publishStatus || 'Uploading original file...'}</span>
                    <span className="font-mono font-bold text-white">{uploadPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-blue to-emerald-400 transition-all duration-200"
                      style={{ width: `${Math.max(6, uploadPercent)}%` }}
                    />
                  </div>
                </div>
              )}

              {publishError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-medium">
                  {publishError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-white/[0.08] bg-[#070b16] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              disabled={isPublishing}
              onClick={() => setStep(prev => (prev === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-bold text-gray-200 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-bold text-gray-300 transition-colors"
            >
              Cancel
            </button>
          )}

          {step === 1 && (
            <button
              type="button"
              disabled={!isStep1Valid}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black text-white transition-all"
            >
              Continue to File Upload
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          {step === 2 && (
            <button
              type="button"
              disabled={!isStep2Valid}
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black text-white transition-all"
            >
              Review & Index
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          {step === 3 && (
            <button
              type="button"
              disabled={isPublishing}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-xs font-black text-slate-950 transition-all"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {publishStatus || 'Publishing...'}
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Publish & Index Document
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
