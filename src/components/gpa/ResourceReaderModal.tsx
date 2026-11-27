import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { renderAsync as renderDocxAsync } from 'docx-preview';
import mammoth from 'mammoth';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Loader2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { deleteDoc, doc, increment, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  StudyResourceDoc,
  formatFileSize,
  getCategoryMeta,
} from '../../lib/universityCatalog';
import {
  ExcelSheetPreview,
  PptxSlideVisual,
  buildBrandedDownloadBlob,
  deleteStudyDocumentChunks,
  loadStudyDocumentBytes,
  parseExcelVisualSheets,
  parsePptxVisualSlides,
} from '../../lib/studyDocumentStorage';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

interface ResourceReaderModalProps {
  resource: StudyResourceDoc | null;
  onClose: () => void;
  userId: string;
  isAdmin?: boolean;
  onResourceUpdated: (updated: StudyResourceDoc) => void;
  onResourceDeleted: (docId: string) => void;
  onNotify?: (message: string, type: 'success' | 'error') => void;
}

type VoteChoice = 'up' | 'down' | null;

function excelColumnLetter(colIdx: number): string {
  let letter = '';
  let n = colIdx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

/**
 * Renders a single PDF page onto a high-DPI HTML5 canvas exactly as uploaded.
 */
const PdfPageCanvas: React.FC<{
  pdfDoc: any;
  pageNumber: number;
  totalPages: number;
  zoom: number;
}> = ({ pdfDoc, pageNumber, totalPages, zoom }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;

    (async () => {
      try {
        setRendering(true);
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseScale = (zoom / 100) * 1.35;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: baseScale });
        const hiDpiViewport = page.getViewport({ scale: baseScale * dpr });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(hiDpiViewport.width);
        canvas.height = Math.floor(hiDpiViewport.height);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        renderTask = page.render({
          canvasContext: ctx,
          viewport: hiDpiViewport,
        });
        await renderTask.promise;
        if (!cancelled) setRendering(false);
      } catch (err: any) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          console.warn(`[PdfPageCanvas] Page ${pageNumber} render warning:`, err);
          setRendering(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask && typeof renderTask.cancel === 'function') {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, zoom]);

  return (
    <div className="mx-auto w-fit max-w-full rounded-xl overflow-hidden shadow-2xl border border-white/[0.12] bg-white">
      <div className="relative overflow-x-auto bg-white">
        {rendering && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 min-h-[260px]">
            <Loader2 className="w-6 h-6 text-brand-blue animate-spin" />
          </div>
        )}
        <canvas ref={canvasRef} className="block max-w-full h-auto" />
      </div>
      <div className="px-4 py-1.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
        <span className="font-bold text-blue-700">GravityVerse</span>
        <span className="font-medium text-slate-500">
          Page {pageNumber} of {totalPages}
        </span>
      </div>
    </div>
  );
};

export const ResourceReaderModal: React.FC<ResourceReaderModalProps> = ({
  resource,
  onClose,
  userId,
  isAdmin = false,
  onResourceUpdated,
  onResourceDeleted,
  onNotify,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [userVote, setUserVote] = useState<VoteChoice>(null);
  const [isVoting, setIsVoting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Loaded exact binary file state
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Format-specific visual states
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [imageObjectUrl, setImageObjectUrl] = useState<string>('');
  const [docxFallbackHtml, setDocxFallbackHtml] = useState<string>('');
  const [excelSheets, setExcelSheets] = useState<ExcelSheetPreview[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [pptxSlides, setPptxSlides] = useState<PptxSlideVisual[]>([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [rawTxtContent, setRawTxtContent] = useState<string>('');

  const docxContainerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isReaderOpen = Boolean(resource);

  const fileExt = useMemo(() => (resource?.fileExt || '').toLowerCase(), [resource?.fileExt]);
  const fileType = useMemo(() => (resource?.fileType || '').toLowerCase(), [resource?.fileType]);

  const fileKind = useMemo<'pdf' | 'image' | 'docx' | 'excel' | 'pptx' | 'txt' | 'markdown' | 'link' | 'other'>(() => {
    if (!resource) return 'other';
    if (fileExt === 'pdf' || fileType.includes('pdf')) return 'pdf';
    if (['png', 'jpg', 'jpeg', 'webp'].includes(fileExt) || fileType.startsWith('image/')) return 'image';
    if (fileExt === 'docx' || fileType.includes('wordprocessingml')) return 'docx';
    if (['xlsx', 'xls', 'csv'].includes(fileExt) || fileType.includes('spreadsheet') || fileType.includes('excel'))
      return 'excel';
    if (fileExt === 'pptx' || fileType.includes('presentationml')) return 'pptx';
    if (fileExt === 'txt') return 'txt';
    if (fileExt === 'md') return 'markdown';
    if (fileExt === 'link') return 'link';
    return 'other';
  }, [resource, fileExt, fileType]);

  // Restore saved vote & reset viewer controls when switching document
  useEffect(() => {
    if (!resource) return;
    setZoom(100);
    setActiveSheetIdx(0);
    setActiveSlideIdx(0);
    setLoadError(null);
    try {
      const saved = localStorage.getItem(`gv_study_vote_${userId}_${resource.id}`);
      setUserVote(saved === 'up' || saved === 'down' ? saved : null);
    } catch {
      setUserVote(null);
    }
  }, [resource?.id, userId]);

  // Lock background page scroll cleanly while reader modal is open
  useEffect(() => {
    if (!isReaderOpen || typeof document === 'undefined') return;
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
      if (e.key === 'Escape') {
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
  }, [isReaderOpen]);

  // Load exact original binary bytes whenever resource changes
  useEffect(() => {
    if (!resource) {
      setFileBytes(null);
      return;
    }

    let cancelled = false;
    setFileBytes(null);
    setPdfDoc(null);
    setPdfPageCount(0);
    setDocxFallbackHtml('');
    setExcelSheets([]);
    setPptxSlides([]);
    setRawTxtContent('');
    setLoadError(null);

    if (fileKind === 'link' || (fileKind === 'markdown' && resource.sourceType === 'ai_generated')) {
      setIsLoadingFile(false);
      return;
    }

    (async () => {
      setIsLoadingFile(true);
      setLoadProgress(15);
      try {
        const bytes = await loadStudyDocumentBytes(resource, pct => {
          if (!cancelled) setLoadProgress(pct);
        });
        if (cancelled) return;
        setFileBytes(bytes);
      } catch (err: any) {
        if (!cancelled) {
          console.error('[ResourceReaderModal] Failed to load original file bytes:', err);
          setLoadError('Could not load original file from cloud storage. Please retry.');
        }
      } finally {
        if (!cancelled) setIsLoadingFile(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resource?.id, fileKind]);

  // Decode & render format-specific exact preview once fileBytes arrive
  useEffect(() => {
    if (!resource || !fileBytes) {
      setImageObjectUrl('');
      return;
    }

    let cancelled = false;
    let activePdf: any = null;
    let createdObjUrl = '';

    (async () => {
      try {
        if (fileKind === 'pdf') {
          const loadingTask = pdfjsLib.getDocument({ data: fileBytes.slice() });
          activePdf = await loadingTask.promise;
          if (!cancelled) {
            setPdfDoc(activePdf);
            setPdfPageCount(activePdf.numPages || 1);
          }
        } else if (fileKind === 'image') {
          const blob = new Blob([new Uint8Array(fileBytes)], {
            type: resource.fileType || `image/${fileExt || 'png'}`,
          });
          createdObjUrl = URL.createObjectURL(blob);
          if (!cancelled) setImageObjectUrl(createdObjUrl);
        } else if (fileKind === 'docx') {
          const arrayBuf = fileBytes.buffer.slice(
            fileBytes.byteOffset,
            fileBytes.byteOffset + fileBytes.byteLength,
          );
          if (docxContainerRef.current) {
            docxContainerRef.current.innerHTML = '';
            try {
              await renderDocxAsync(arrayBuf, docxContainerRef.current, undefined, {
                inWrapper: true,
                ignoreWidth: false,
                ignoreHeight: false,
                breakPages: true,
                useBase64URL: true,
              });
            } catch (docxErr) {
              console.warn('[ResourceReaderModal] docx-preview fallback to mammoth HTML:', docxErr);
              const res = await mammoth.convertToHtml({ arrayBuffer: arrayBuf as ArrayBuffer });
              if (!cancelled) setDocxFallbackHtml(res.value || '');
            }
          }
        } else if (fileKind === 'excel') {
          const sheets = parseExcelVisualSheets(fileBytes);
          if (!cancelled) {
            setExcelSheets(sheets);
            setActiveSheetIdx(0);
          }
        } else if (fileKind === 'pptx') {
          const slides = await parsePptxVisualSlides(fileBytes);
          if (!cancelled) {
            setPptxSlides(slides);
            setActiveSlideIdx(0);
          }
        } else if (fileKind === 'txt' || fileKind === 'markdown') {
          const decoded = new TextDecoder('utf-8').decode(fileBytes);
          if (!cancelled) setRawTxtContent(decoded);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error('[ResourceReaderModal] Preview rendering error:', err);
          setLoadError('Unable to render visual preview for this file, but you can still download the original file above.');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (createdObjUrl) URL.revokeObjectURL(createdObjUrl);
      if (activePdf && typeof activePdf.destroy === 'function') {
        activePdf.destroy().catch(() => {});
      }
    };
  }, [resource?.id, fileBytes, fileKind, fileExt]);

  // Early return strictly AFTER every hook
  if (!resource || typeof document === 'undefined') return null;

  const catMeta = getCategoryMeta(resource.category);
  const totalVotes = (resource.helpfulUpvotes || 0) + (resource.helpfulDownvotes || 0);
  const ratingPercent =
    totalVotes > 0 ? Math.round(((resource.helpfulUpvotes || 0) / totalVotes) * 100) : null;
  const canDelete = resource.uploaderId === userId || isAdmin;

  const handleVote = async (choice: 'up' | 'down') => {
    if (isVoting) return;
    setIsVoting(true);

    const prevVote = userVote;
    const nextVote: VoteChoice = prevVote === choice ? null : choice;

    let nextUp = resource.helpfulUpvotes || 0;
    let nextDown = resource.helpfulDownvotes || 0;

    if (prevVote === 'up') nextUp = Math.max(0, nextUp - 1);
    if (prevVote === 'down') nextDown = Math.max(0, nextDown - 1);
    if (nextVote === 'up') nextUp += 1;
    if (nextVote === 'down') nextDown += 1;

    const nextTotal = nextUp + nextDown;
    const nextScore = nextTotal > 0 ? Math.round((nextUp / nextTotal) * 100) : 0;

    try {
      await updateDoc(doc(db, 'study_resources', resource.id), {
        helpfulUpvotes: nextUp,
        helpfulDownvotes: nextDown,
        helpfulScore: nextScore,
      });

      setUserVote(nextVote);
      try {
        if (nextVote) {
          localStorage.setItem(`gv_study_vote_${userId}_${resource.id}`, nextVote);
        } else {
          localStorage.removeItem(`gv_study_vote_${userId}_${resource.id}`);
        }
      } catch {
        // ignore
      }

      onResourceUpdated({
        ...resource,
        helpfulUpvotes: nextUp,
        helpfulDownvotes: nextDown,
        helpfulScore: nextScore,
      });
    } catch (err: any) {
      console.error('[ResourceReaderModal] Vote error:', err);
      onNotify?.('Could not record your rating right now. Please sign in and retry.', 'error');
    } finally {
      setIsVoting(false);
    }
  };

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      let bytesToDownload = fileBytes;
      if (!bytesToDownload && (resource.chunkCount || resource.fileDataUrl || resource.fileUrl)) {
        bytesToDownload = await loadStudyDocumentBytes(resource);
      }

      try {
        await updateDoc(doc(db, 'study_resources', resource.id), {
          downloads: increment(1),
        });
        onResourceUpdated({
          ...resource,
          downloads: (resource.downloads || 0) + 1,
        });
      } catch {
        // Ignore download increment error if unauthenticated
      }

      if (bytesToDownload) {
        const { blob, stamped } = await buildBrandedDownloadBlob(
          bytesToDownload,
          resource.fileExt || 'pdf',
          resource.fileType || 'application/octet-stream',
        );
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = resource.fileName || `${resource.title}.${resource.fileExt || 'pdf'}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);

        onNotify?.(
          stamped
            ? `Downloaded "${resource.title}" with GravityVerse page footer!`
            : `Downloading "${resource.title}"...`,
          'success',
        );
      } else if (resource.fileUrl) {
        const link = document.createElement('a');
        link.href = resource.fileUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = resource.fileName || resource.title;
        document.body.appendChild(link);
        link.click();
        link.remove();
        onNotify?.(`Opening "${resource.title}"...`, 'success');
      } else if (resource.extractedText) {
        const header = `# ${resource.title}\n\n- **University:** ${resource.university}\n- **Department:** ${resource.department}\n- **Semester:** ${resource.semester}\n- **Course:** ${resource.subjectCode ? `${resource.subjectCode} — ` : ''}${resource.subjectName}\n\n---\n\n`;
        const footer = `\n\n---\n*GravityVerse • gravityverse.in*\n`;
        const blob = new Blob([header + resource.extractedText + footer], {
          type: 'text/markdown;charset=utf-8',
        });
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `${resource.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60)}.md`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
        onNotify?.(`Downloaded "${resource.title}" with GravityVerse footer!`, 'success');
      } else {
        onNotify?.('Original binary file is unavailable for this older entry. Please re-upload it.', 'error');
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (!canDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteStudyDocumentChunks(resource.id);
      await deleteDoc(doc(db, 'study_resources', resource.id));
      onResourceDeleted(resource.id);
      onNotify?.(`Deleted "${resource.title}".`, 'success');
      onClose();
    } catch (err: any) {
      console.error('[ResourceReaderModal] Delete error:', err);
      onNotify?.('Failed to delete resource.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const activeExcelSheet = excelSheets[activeSheetIdx] || null;
  const maxExcelCols = activeExcelSheet
    ? Math.max(1, ...activeExcelSheet.rows.map(r => r.length))
    : 0;
  const activePptSlide = pptxSlides[activeSlideIdx] || null;
  const showZoomControls = fileKind === 'pdf' || fileKind === 'image';

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md overflow-hidden overscroll-contain"
      onWheel={e => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={resource.title}
        className="w-full max-w-5xl h-[92vh] rounded-2xl bg-[#0b101f] border border-white/[0.12] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Studocu Reader Header */}
        <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-white/[0.08] bg-[#070b16] flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${catMeta.badgeClass}`}>
                  {catMeta.shortLabel}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/[0.06] text-gray-300 border border-white/[0.08] inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-gray-400" />
                  {resource.academicYear}
                </span>
                {resource.subjectCode && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-brand-blue/15 text-brand-blue border border-brand-blue/30">
                    {resource.subjectCode}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold uppercase bg-white/[0.04] text-gray-400 border border-white/[0.07]">
                  {resource.fileExt || 'DOC'} • {pdfPageCount || resource.pageCount || 1}{' '}
                  {fileKind === 'excel' ? 'SH' : fileKind === 'pptx' ? 'SLIDES' : 'PG'}
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                {resource.title}
              </h2>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400">
                <span className="inline-flex items-center gap-1 text-gray-200 font-semibold">
                  <GraduationCap className="w-3.5 h-3.5 text-brand-blue" />
                  {resource.university}
                </span>
                <span>•</span>
                <span>{resource.department}</span>
                <span>•</span>
                <span>{resource.semester}</span>
                <span>•</span>
                <span className="text-gray-200 font-medium">{resource.subjectName}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isDownloading}
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-all shadow-lg shadow-emerald-500/20"
              >
                {isDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Download
              </button>

              {canDelete && (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDelete}
                  title="Delete resource"
                  className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 transition-colors"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                aria-label="Close reader"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sub-toolbar: Zoom / Slide / Sheet Controls + Uploader Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center gap-2">
              {showZoomControls && fileBytes && (
                <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setZoom(z => Math.max(50, z - 25))}
                    className="p-1 text-gray-300 hover:text-white"
                    title="Zoom out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono text-gray-300 w-10 text-center">{zoom}%</span>
                  <button
                    type="button"
                    onClick={() => setZoom(z => Math.min(175, z + 25))}
                    className="p-1 text-gray-300 hover:text-white"
                    title="Zoom in"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {fileKind === 'pptx' && pptxSlides.length > 0 && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-xs">
                  <button
                    type="button"
                    disabled={activeSlideIdx === 0}
                    onClick={() => setActiveSlideIdx(i => Math.max(0, i - 1))}
                    className="p-0.5 text-gray-300 hover:text-white disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-bold text-white px-1">
                    Slide {activeSlideIdx + 1} / {pptxSlides.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeSlideIdx >= pptxSlides.length - 1}
                    onClick={() => setActiveSlideIdx(i => Math.min(pptxSlides.length - 1, i + 1))}
                    className="p-0.5 text-gray-300 hover:text-white disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {fileKind === 'excel' && excelSheets.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto max-w-md">
                  {excelSheets.map((sh, idx) => (
                    <button
                      key={sh.name}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                        idx === activeSheetIdx
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-white/[0.04] text-gray-400 hover:text-white border border-white/[0.08]'
                      }`}
                    >
                      {sh.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 text-[11px] text-gray-400">
              <span className="inline-flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-gray-500" />
                {resource.uploaderName}
              </span>
              <span>•</span>
              <span>{formatFileSize(resource.fileSize)}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-gray-300 font-semibold">
                <Download className="w-3 h-3 text-emerald-400" />
                {resource.downloads || 0} downloads
              </span>
            </div>
          </div>
        </div>

        {/* Main Document Canvas — Exact Original Visual Preview */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#050811] p-4 sm:p-6">
          {resource.description && (
            <div className="mb-4 max-w-4xl mx-auto p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] text-xs text-gray-300">
              <span className="text-[10px] uppercase tracking-wider font-bold text-gray-500 block mb-1">
                Document Overview
              </span>
              {resource.description}
            </div>
          )}

          {isLoadingFile ? (
            <div className="max-w-md mx-auto my-16 p-8 rounded-2xl bg-[#0b101f] border border-white/[0.08] text-center space-y-3">
              <Loader2 className="w-8 h-8 text-brand-blue animate-spin mx-auto" />
              <p className="text-sm font-bold text-white">Loading original document preview...</p>
              <div className="w-48 h-1.5 rounded-full bg-white/[0.08] mx-auto overflow-hidden">
                <div
                  className="h-full bg-brand-blue transition-all duration-300"
                  style={{ width: `${Math.max(15, loadProgress)}%` }}
                />
              </div>
              <p className="text-xs text-gray-400">{formatFileSize(resource.fileSize)}</p>
            </div>
          ) : loadError ? (
            <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-[#0b101f] border border-amber-500/25 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-sm font-bold text-white">{loadError}</p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
              >
                <Download className="w-3.5 h-3.5" />
                Download Original File
              </button>
            </div>
          ) : fileKind === 'pdf' && pdfDoc ? (
            <div className="space-y-5 pb-6">
              {Array.from({ length: pdfPageCount }, (_, i) => i + 1).map(pageNum => (
                <PdfPageCanvas
                  key={`${resource.id}-p-${pageNum}`}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  totalPages={pdfPageCount}
                  zoom={zoom}
                />
              ))}
            </div>
          ) : fileKind === 'image' && imageObjectUrl ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#070b16] p-4 overflow-auto min-h-[55vh]">
              <img
                src={imageObjectUrl}
                alt={resource.title}
                style={{ width: `${zoom}%` }}
                className="max-w-none rounded-lg shadow-2xl transition-all duration-200"
              />
              <div className="mt-3 text-[11px] font-bold text-brand-blue">GravityVerse</div>
            </div>
          ) : fileKind === 'docx' && fileBytes ? (
            <div className="max-w-4xl mx-auto rounded-xl overflow-hidden shadow-2xl border border-white/[0.12] bg-white text-slate-900">
              {docxFallbackHtml ? (
                <div
                  className="p-6 sm:p-10 prose prose-sm max-w-none text-slate-900"
                  dangerouslySetInnerHTML={{ __html: docxFallbackHtml }}
                />
              ) : (
                <div ref={docxContainerRef} className="overflow-x-auto bg-slate-100 p-2 sm:p-4 min-h-[60vh]" />
              )}
              <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-bold text-blue-700">GravityVerse</span>
                <span>Microsoft Word Document ({resource.fileName})</span>
              </div>
            </div>
          ) : fileKind === 'excel' && activeExcelSheet ? (
            <div className="max-w-full rounded-xl overflow-hidden shadow-2xl border border-white/[0.12] bg-white text-slate-900">
              <div className="overflow-auto max-h-[64vh]">
                <table className="w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-200 text-slate-700">
                    <tr>
                      <th className="w-10 px-2 py-1.5 border border-slate-300 text-center font-mono text-[10px] bg-slate-200">
                        #
                      </th>
                      {Array.from({ length: maxExcelCols }, (_, cIdx) => (
                        <th
                          key={cIdx}
                          className="px-3 py-1.5 border border-slate-300 text-center font-mono text-[11px] font-bold min-w-[110px]"
                        >
                          {excelColumnLetter(cIdx)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeExcelSheet.rows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? 'bg-blue-50/70 font-semibold' : 'odd:bg-white even:bg-slate-50/70'}>
                        <td className="px-2 py-1.5 border border-slate-200 text-center font-mono text-[10px] text-slate-500 bg-slate-100">
                          {rIdx + 1}
                        </td>
                        {Array.from({ length: maxExcelCols }, (_, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-3 py-1.5 border border-slate-200 text-slate-800 whitespace-pre-wrap break-words"
                          >
                            {row[cIdx] ?? ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-bold text-blue-700">GravityVerse</span>
                <span className="inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  Sheet: {activeExcelSheet.name} ({activeExcelSheet.rows.length} rows)
                </span>
              </div>
            </div>
          ) : fileKind === 'pptx' && activePptSlide ? (
            <div className="max-w-4xl mx-auto space-y-4">
              {/* Active 16:9 Slide Canvas */}
              <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden shadow-2xl border border-white/[0.15] bg-white text-slate-900 flex flex-col justify-between p-6 sm:p-10">
                <div className="space-y-4 overflow-y-auto pr-1">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <h3 className="text-lg sm:text-2xl font-black text-slate-900 leading-tight">
                      {activePptSlide.title}
                    </h3>
                    <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-bold shrink-0">
                      Slide {activePptSlide.slideNumber} / {pptxSlides.length}
                    </span>
                  </div>

                  {activePptSlide.images.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-2">
                      {activePptSlide.images.map((src, idx) => (
                        <img
                          key={idx}
                          src={src}
                          alt={`Slide ${activePptSlide.slideNumber} visual ${idx + 1}`}
                          className="max-h-56 w-auto mx-auto rounded-lg border border-slate-200 object-contain"
                        />
                      ))}
                    </div>
                  )}

                  {activePptSlide.bullets.length > 0 && (
                    <ul className="space-y-2 text-sm sm:text-base text-slate-700 list-disc pl-5">
                      {activePptSlide.bullets.map((line, i) => (
                        <li key={i} className="leading-relaxed">
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-bold text-blue-700">GravityVerse</span>
                  <span>{resource.fileName}</span>
                </div>
              </div>

              {/* Slide Thumbnail Strip */}
              {pptxSlides.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-2">
                  {pptxSlides.map((sl, idx) => (
                    <button
                      key={sl.slideNumber}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`shrink-0 w-36 p-2.5 rounded-xl border text-left transition-all ${
                        idx === activeSlideIdx
                          ? 'bg-brand-blue/20 border-brand-blue text-white'
                          : 'bg-[#0b101f] border-white/[0.08] text-gray-400 hover:text-white'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase text-brand-blue block">
                        Slide {sl.slideNumber}
                      </span>
                      <p className="text-[11px] font-semibold truncate mt-0.5">{sl.title}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : fileKind === 'txt' && (rawTxtContent || resource.extractedText) ? (
            <div className="max-w-4xl mx-auto rounded-xl overflow-hidden shadow-2xl border border-white/[0.12] bg-white text-slate-900">
              <pre className="p-6 sm:p-8 text-xs sm:text-sm font-mono whitespace-pre-wrap break-words leading-relaxed overflow-x-auto">
                {rawTxtContent || resource.extractedText}
              </pre>
              <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-bold text-blue-700">GravityVerse</span>
                <span>{resource.fileName}</span>
              </div>
            </div>
          ) : (fileKind === 'markdown' || resource.sourceType === 'ai_generated') &&
            (rawTxtContent || resource.extractedText) ? (
            <div className="max-w-3xl mx-auto rounded-2xl bg-[#0b101f] border border-white/[0.09] p-5 sm:p-8 shadow-xl">
              <div className="prose prose-invert prose-sm max-w-none prose-headings:text-white prose-headings:font-black prose-a:text-brand-blue prose-code:text-emerald-300 prose-pre:bg-[#050811] prose-pre:border prose-pre:border-white/[0.08]">
                <ReactMarkdown>{rawTxtContent || resource.extractedText || ''}</ReactMarkdown>
              </div>
            </div>
          ) : resource.fileUrl ? (
            <div className="max-w-xl mx-auto my-12 p-6 rounded-2xl bg-[#0b101f] border border-white/[0.1] text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-brand-blue/15 border border-brand-blue/30 flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6 text-brand-blue" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{resource.fileName || resource.title}</h3>
                <p className="text-xs text-gray-400 mt-1">
                  This resource points to an external link. Open it directly below.
                </p>
              </div>
              <a
                href={resource.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-blue hover:bg-blue-500 text-xs font-bold text-white transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open External Resource
              </a>
            </div>
          ) : (
            <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-[#0b101f] border border-white/[0.08] text-center space-y-2.5">
              <BookOpen className="w-8 h-8 text-gray-500 mx-auto" />
              <p className="text-sm font-bold text-white">Original file preview unavailable for this earlier upload</p>
              <p className="text-xs text-gray-400 leading-relaxed">
                This entry was uploaded before exact binary file storage was enabled. Delete and re-upload the file so every student can preview and download the exact original document.
              </p>
            </div>
          )}
        </div>

        {/* Studocu-Style Helpfulness Footer Bar */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-white/[0.08] bg-[#070b16] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-white">Was this document helpful?</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isVoting}
                onClick={() => handleVote('up')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                  userVote === 'up'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                    : 'bg-white/[0.04] text-gray-300 border-white/[0.1] hover:border-emerald-400/40 hover:text-emerald-300'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>{resource.helpfulUpvotes || 0}</span>
              </button>
              <button
                type="button"
                disabled={isVoting}
                onClick={() => handleVote('down')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                  userVote === 'down'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                    : 'bg-white/[0.04] text-gray-300 border-white/[0.1] hover:border-rose-400/40 hover:text-rose-300'
                }`}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>{resource.helpfulDownvotes || 0}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {ratingPercent !== null ? (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-bold">
                {ratingPercent}% helpful ({totalVotes} {totalVotes === 1 ? 'rating' : 'ratings'})
              </span>
            ) : (
              <span className="text-gray-500">Be the first student to rate this document</span>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
