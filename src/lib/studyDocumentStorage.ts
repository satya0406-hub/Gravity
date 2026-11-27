import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { db } from './firebase';
import type { StudyResourceDoc } from './universityCatalog';

// Configure PDF.js worker once cleanly for Vite
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

// 500 KB raw binary slice -> ~667 KB base64 string (well under Firestore's 1 MB document cap)
const RAW_CHUNK_SIZE_BYTES = 500 * 1024;
export const MAX_UPLOAD_FILE_BYTES = 25 * 1024 * 1024; // 25 MB (up to 50 chunks)

// In-memory binary cache so re-opening or downloading a viewed document is instant
const documentBytesCache = new Map<string, Uint8Array>();

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function dataUrlToUint8(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return base64ToUint8(b64);
}

/**
 * Fast page / sheet / slide counter WITHOUT extracting text.
 */
export async function detectFastPageCount(file: File): Promise<number> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  try {
    if (ext === 'pdf' || file.type === 'application/pdf') {
      const buf = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
      const pdf = await loadingTask.promise;
      const count = pdf.numPages || 1;
      await loadingTask.destroy();
      return count;
    }

    if (ext === 'pptx') {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const slides = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/i.test(name));
      return Math.max(1, slides.length);
    }

    if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      return Math.max(1, wb.SheetNames.length);
    }
  } catch (err) {
    console.warn('[studyDocumentStorage] Fast page count fallback:', err);
  }
  return 1;
}

/**
 * Stores the exact original binary file into Firestore `study_resources/{docId}/file_chunks`
 * so EVERY user (User 1, User 2, User 3, ...) can preview and download the exact original file.
 */
export async function uploadBinaryChunksToFirestore(
  docId: string,
  file: File,
  userId: string,
  onProgress?: (percent: number, label: string) => void,
): Promise<{ chunkCount: number }> {
  const buffer = await file.arrayBuffer();
  const fullBytes = new Uint8Array(buffer);
  const totalChunks = Math.max(1, Math.ceil(fullBytes.length / RAW_CHUNK_SIZE_BYTES));

  if (totalChunks > 55) {
    throw new Error('File is too large for chunked cloud storage (maximum 25 MB).');
  }

  // Cache immediately for the uploading user so opening right away is instant
  documentBytesCache.set(docId, fullBytes);

  // Upload chunks in parallel batches of 4 for speed and reliability
  const BATCH_SIZE = 4;
  let completed = 0;

  for (let start = 0; start < totalChunks; start += BATCH_SIZE) {
    const batchPromises: Promise<void>[] = [];
    const end = Math.min(start + BATCH_SIZE, totalChunks);

    for (let idx = start; idx < end; idx++) {
      const sliceStart = idx * RAW_CHUNK_SIZE_BYTES;
      const sliceEnd = Math.min(sliceStart + RAW_CHUNK_SIZE_BYTES, fullBytes.length);
      const chunkBytes = fullBytes.subarray(sliceStart, sliceEnd);
      const b64 = uint8ToBase64(chunkBytes);
      const chunkId = `chunk_${String(idx).padStart(4, '0')}`;

      batchPromises.push(
        setDoc(doc(db, 'study_resources', docId, 'file_chunks', chunkId), {
          index: idx,
          data: b64,
          uploaderId: userId,
        }).then(() => {
          completed += 1;
          const pct = Math.round((completed / totalChunks) * 100);
          onProgress?.(pct, `Uploading original file (${completed}/${totalChunks} parts)...`);
        }),
      );
    }

    await Promise.all(batchPromises);
  }

  return { chunkCount: totalChunks };
}

/**
 * Loads the exact original binary bytes of any uploaded study resource from:
 * 1. In-memory cache
 * 2. Firestore `file_chunks` subcollection
 * 3. Inline `fileDataUrl`
 * 4. External / Firebase Storage `fileUrl`
 */
export async function loadStudyDocumentBytes(
  resource: StudyResourceDoc,
  onProgress?: (percent: number) => void,
): Promise<Uint8Array | null> {
  if (documentBytesCache.has(resource.id)) {
    onProgress?.(100);
    return documentBytesCache.get(resource.id)!;
  }

  // 1. Firestore chunked binary storage (primary reliable multi-user storage)
  if (resource.storageMode === 'firestore_chunks' || (resource.chunkCount && resource.chunkCount > 0)) {
    onProgress?.(20);
    const snap = await getDocs(collection(db, 'study_resources', resource.id, 'file_chunks'));
    if (!snap.empty) {
      const chunks = snap.docs
        .map(d => d.data() as { index: number; data: string })
        .filter(c => typeof c.index === 'number' && typeof c.data === 'string')
        .sort((a, b) => a.index - b.index);

      onProgress?.(65);
      const decodedParts = chunks.map(c => base64ToUint8(c.data));
      const totalLen = decodedParts.reduce((acc, part) => acc + part.length, 0);
      const merged = new Uint8Array(totalLen);
      let offset = 0;
      for (const part of decodedParts) {
        merged.set(part, offset);
        offset += part.length;
      }

      documentBytesCache.set(resource.id, merged);
      onProgress?.(100);
      return merged;
    }
  }

  // 2. Inline Data URL fallback
  if (resource.fileDataUrl) {
    onProgress?.(50);
    const bytes = dataUrlToUint8(resource.fileDataUrl);
    documentBytesCache.set(resource.id, bytes);
    onProgress?.(100);
    return bytes;
  }

  // 3. Direct URL (Firebase Storage / public file URL)
  if (resource.fileUrl) {
    try {
      onProgress?.(35);
      const res = await fetch(resource.fileUrl);
      if (res.ok) {
        const bytes = new Uint8Array(await res.arrayBuffer());
        documentBytesCache.set(resource.id, bytes);
        onProgress?.(100);
        return bytes;
      }
    } catch (err) {
      console.warn('[studyDocumentStorage] Direct fileUrl fetch failed:', err);
    }
  }

  return null;
}

/**
 * Deletes all binary chunks belonging to a study resource when the document is deleted.
 */
export async function deleteStudyDocumentChunks(docId: string): Promise<void> {
  documentBytesCache.delete(docId);
  try {
    const snap = await getDocs(collection(db, 'study_resources', docId, 'file_chunks'));
    if (!snap.empty) {
      await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    }
  } catch (err) {
    console.warn('[studyDocumentStorage] Chunk cleanup skipped:', err);
  }
}

/**
 * Stamps "GravityVerse" cleanly at the bottom of downloaded pages wherever supported:
 * - PDF (.pdf): Stamps "GravityVerse • gravityverse.in" + Page X of Y at the bottom of EVERY page using pdf-lib
 * - Images (.png, .jpg, .jpeg, .webp): Appends a clean bottom GravityVerse footer bar
 * - Text / Markdown (.txt, .md): Appends a clean bottom GravityVerse footer line
 * - Word / Excel / PowerPoint (.docx, .xlsx, .xls, .csv, .pptx): Preserves exact lossless original binary file
 */
export async function buildBrandedDownloadBlob(
  bytes: Uint8Array,
  fileExt: string,
  mimeType: string,
): Promise<{ blob: Blob; stamped: boolean }> {
  const ext = fileExt.toLowerCase();

  // 1. PDF — stamp "GravityVerse" at the bottom of every single page
  if (ext === 'pdf' || mimeType.includes('pdf')) {
    try {
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const pages = pdfDoc.getPages();
      const totalPages = pages.length;

      pages.forEach((page, idx) => {
        const { width } = page.getSize();
        const footerHeight = 20;

        // Subtle crisp white/light pill bar at very bottom edge so text is always readable even on scanned exam papers
        page.drawRectangle({
          x: 0,
          y: 0,
          width,
          height: footerHeight,
          color: rgb(0.97, 0.98, 1),
          opacity: 0.92,
        });

        // Subtle top border line for the footer strip
        page.drawLine({
          start: { x: 24, y: footerHeight },
          end: { x: width - 24, y: footerHeight },
          thickness: 0.6,
          color: rgb(0.75, 0.82, 0.92),
          opacity: 0.85,
        });

        const brandText = 'GravityVerse';
        const subText = '  •  gravityverse.in';
        const pageLabel = `Page ${idx + 1} / ${totalPages}`;
        const fontSize = 8.5;

        const brandWidth = fontBold.widthOfTextAtSize(brandText, fontSize);
        const subWidth = fontRegular.widthOfTextAtSize(subText, fontSize);
        const totalBrandWidth = brandWidth + subWidth;
        const centerX = Math.max(24, (width - totalBrandWidth) / 2);

        page.drawText(brandText, {
          x: centerX,
          y: 6.5,
          size: fontSize,
          font: fontBold,
          color: rgb(0.05, 0.38, 0.85),
        });

        page.drawText(subText, {
          x: centerX + brandWidth,
          y: 6.5,
          size: fontSize,
          font: fontRegular,
          color: rgb(0.32, 0.38, 0.48),
        });

        const pageLabelWidth = fontRegular.widthOfTextAtSize(pageLabel, 7.5);
        if (width - pageLabelWidth - 24 > centerX + totalBrandWidth + 12) {
          page.drawText(pageLabel, {
            x: width - pageLabelWidth - 24,
            y: 6.8,
            size: 7.5,
            font: fontRegular,
            color: rgb(0.42, 0.47, 0.55),
          });
        }
      });

      const stampedBytes = await pdfDoc.save();
      return {
        blob: new Blob([new Uint8Array(stampedBytes)], { type: 'application/pdf' }),
        stamped: true,
      };
    } catch (err) {
      console.warn('[studyDocumentStorage] PDF footer stamp fallback to original bytes:', err);
      return {
        blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        stamped: false,
      };
    }
  }

  // 2. Images — append crisp bottom GravityVerse footer bar
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext) || mimeType.startsWith('image/')) {
    try {
      const srcBlob = new Blob([new Uint8Array(bytes)], { type: mimeType || `image/${ext}` });
      const imgUrl = URL.createObjectURL(srcBlob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });
      URL.revokeObjectURL(imgUrl);

      const footerHeight = Math.max(36, Math.round(img.naturalHeight * 0.045));
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight + footerHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        ctx.fillStyle = '#070b16';
        ctx.fillRect(0, img.naturalHeight, canvas.width, footerHeight);

        const fontSize = Math.max(14, Math.round(footerHeight * 0.44));
        ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('GravityVerse  •  gravityverse.in', canvas.width / 2, img.naturalHeight + footerHeight / 2);

        const outMime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
        const outBlob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, outMime, 0.94));
        if (outBlob) {
          return { blob: outBlob, stamped: true };
        }
      }
    } catch (err) {
      console.warn('[studyDocumentStorage] Image footer stamp fallback:', err);
    }
  }

  // 3. TXT / MD — append clean bottom footer line
  if (ext === 'txt' || ext === 'md' || mimeType.startsWith('text/')) {
    try {
      const decoder = new TextDecoder('utf-8');
      const text = decoder.decode(bytes);
      const footer = '\n\n──────────────────────────────────────────────────\nGravityVerse  •  gravityverse.in\n';
      return {
        blob: new Blob([text + footer], { type: mimeType || 'text/plain;charset=utf-8' }),
        stamped: true,
      };
    } catch {
      // fall through
    }
  }

  // 4. Word / Excel / PowerPoint — lossless original file bytes
  return {
    blob: new Blob([new Uint8Array(bytes)], { type: mimeType || 'application/octet-stream' }),
    stamped: false,
  };
}

/**
 * Extracts PowerPoint (.pptx) slides visually: slide title/text blocks AND any embedded slide images
 * so PPTX previews look like actual presentation slides rather than raw dumped text.
 */
export interface PptxSlideVisual {
  slideNumber: number;
  title: string;
  bullets: string[];
  images: string[];
}

export async function parsePptxVisualSlides(bytes: Uint8Array): Promise<PptxSlideVisual[]> {
  const zip = await JSZip.loadAsync(bytes);
  const slidePaths = Object.keys(zip.files)
    .filter(name => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      return na - nb;
    });

  const mediaUrlCache = new Map<string, string>();
  const getMediaDataUrl = async (mediaPath: string): Promise<string | null> => {
    const cleanPath = mediaPath.replace(/^\.\.\//, 'ppt/');
    if (mediaUrlCache.has(cleanPath)) return mediaUrlCache.get(cleanPath)!;
    const entry = zip.file(cleanPath);
    if (!entry) return null;
    const ext = cleanPath.split('.').pop()?.toLowerCase() || 'png';
    if (!['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return null;
    const b64 = await entry.async('base64');
    const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
    const url = `data:${mime};base64,${b64}`;
    mediaUrlCache.set(cleanPath, url);
    return url;
  };

  const slides: PptxSlideVisual[] = [];
  const parser = new DOMParser();

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const xmlStr = await zip.file(slidePath)!.async('string');
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');

    // Collect paragraphs cleanly
    const paragraphs: string[] = [];
    const pNodes = Array.from(xmlDoc.getElementsByTagName('a:p'));
    for (const pNode of pNodes) {
      const tNodes = Array.from(pNode.getElementsByTagName('a:t'));
      const line = tNodes
        .map(t => t.textContent || '')
        .join('')
        .trim();
      if (line) paragraphs.push(line);
    }

    // Resolve embedded images via slide .rels file
    const slideFileName = slidePath.split('/').pop() || '';
    const relsPath = `ppt/slides/_rels/${slideFileName}.rels`;
    const images: string[] = [];
    const relsFile = zip.file(relsPath);
    if (relsFile) {
      const relsXml = await relsFile.async('string');
      const relsDoc = parser.parseFromString(relsXml, 'application/xml');
      const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));
      for (const rel of relNodes) {
        const target = rel.getAttribute('Target') || '';
        if (target.includes('../media/')) {
          const imgUrl = await getMediaDataUrl(target);
          if (imgUrl && !images.includes(imgUrl)) {
            images.push(imgUrl);
          }
        }
      }
    }

    slides.push({
      slideNumber: i + 1,
      title: paragraphs[0] || `Slide ${i + 1}`,
      bullets: paragraphs.slice(1),
      images,
    });
  }

  return slides;
}

export interface ExcelSheetPreview {
  name: string;
  rows: string[][];
}

export function parseExcelVisualSheets(bytes: Uint8Array): ExcelSheetPreview[] {
  const wb = XLSX.read(bytes, { type: 'array' });
  return wb.SheetNames.map(name => {
    const sheet = wb.Sheets[name];
    const rawRows = XLSX.utils.sheet_to_json<any[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });
    const rows = rawRows.slice(0, 500).map(r => (Array.isArray(r) ? r.map(c => String(c ?? '')) : []));
    return { name, rows };
  });
}
