import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Eraser,
  Eye,
  Highlighter,
  ImagePlus,
  MousePointer2,
  Pen,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  X as XIcon,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validateImageFile, validatePdfFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import {
  buildDetectedTextRuns,
  DetectedTextRun,
  EditorTextAnnotation,
  exportEditedPdf,
  PdfEditorAnnotation,
  PdfEditorToolMode,
  PdfFontFamily,
  sampleBackdropHexFromRgba,
} from '../utils/pdfEditorUtils';
import {
  friendlyPdfError,
  getPdfJsDoc,
  renderPageToCanvas,
  renderPageToDataUrl,
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';

interface LoadedEditorPdf {
  name: string;
  size: number;
  bytes: ArrayBuffer;
  pageCount: number;
}

const TOOL_BUTTONS: {
  id: PdfEditorToolMode;
  label: string;
  hint: string;
}[] = [
  { id: 'edit-text', label: 'Edit Text', hint: 'Click existing PDF text to match-cover & edit inline' },
  { id: 'add-text', label: 'Add Text', hint: 'Click anywhere on page to place text' },
  { id: 'select', label: 'Select', hint: 'Select, drag, resize or duplicate items' },
  { id: 'whiteout', label: 'Whiteout', hint: 'Cover or redact text/numbers' },
  { id: 'highlight', label: 'Highlight', hint: 'Highlight passages' },
  { id: 'draw', label: 'Draw', hint: 'Freehand pen' },
  { id: 'rect', label: 'Box', hint: 'Rectangle border' },
  { id: 'ellipse', label: 'Circle', hint: 'Ellipse/circle mark' },
  { id: 'check', label: 'Check ✓', hint: 'Click anywhere to stamp ✓' },
  { id: 'cross', label: 'Cross ✕', hint: 'Click anywhere to stamp ✕' },
  { id: 'image', label: 'Image', hint: 'Insert PNG/JPG stamp or graphic' },
];

const INK_SWATCHES = ['#111827', '#5146E5', '#DC2626', '#15803D', '#0284C7', '#FFFFFF'];
const HIGHLIGHT_SWATCHES = ['#FDE047', '#86EFAC', '#F9A8D4', '#7DD3FC'];

export const PdfEditorTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [pdfFile, setPdfFile] = useState<LoadedEditorPdf | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.1);
  const [toolMode, setToolMode] = useState<PdfEditorToolMode>('edit-text');
  const [thumbs, setThumbs] = useState<{ page: number; url: string }[]>([]);

  const [annotations, setAnnotations] = useState<PdfEditorAnnotation[]>([]);
  const [undoStack, setUndoStack] = useState<PdfEditorAnnotation[][]>([]);
  const [redoStack, setRedoStack] = useState<PdfEditorAnnotation[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Active style defaults
  const [fontFamily, setFontFamily] = useState<PdfFontFamily>('helvetica');
  const [fontPt, setFontPt] = useState<number>(12);
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [inkColor, setInkColor] = useState('#111827');
  const [highlightColor, setHighlightColor] = useState('#FDE047');
  const [coverBgColor, setCoverBgColor] = useState('#FFFFFF');
  const [autoSampleCover, setAutoSampleCover] = useState(true);
  const [strokeWidthPt, setStrokeWidthPt] = useState(2);

  // Rendered page state
  const [pageSizePx, setPageSizePx] = useState<{ w: number; h: number }>({ w: 620, h: 842 });
  const [pagePtSize, setPagePtSize] = useState<{ w: number; h: number }>({ w: 595, h: 842 });
  const [detectedRuns, setDetectedRuns] = useState<DetectedTextRun[]>([]);
  const [renderingPage, setRenderingPage] = useState(false);

  // Interaction state
  const [draftBox, setDraftBox] = useState<{
    nx: number;
    ny: number;
    nw: number;
    nh: number;
  } | null>(null);
  const [draftDraw, setDraftDraw] = useState<{ nx: number; ny: number }[] | null>(null);

  const [outputName, setOutputName] = useState('');
  const [status, setStatus] = useState<StatusState | null>(null);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<{
    bytes: ArrayBuffer;
    name: string;
    size: number;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(null);

  const pdfProxyRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const annotationsRef = useRef(annotations);
  annotationsRef.current = annotations;

  const dragStateRef = useRef<
    | { mode: 'draw-box'; startNx: number; startNy: number }
    | { mode: 'freehand'; points: { nx: number; ny: number }[] }
    | {
        mode: 'move-ann';
        snapshotBefore: PdfEditorAnnotation[];
        annId: string;
        startNx: number;
        startNy: number;
        origNx: number;
        origNy: number;
        moved: boolean;
      }
    | {
        mode: 'resize-ann';
        snapshotBefore: PdfEditorAnnotation[];
        annId: string;
        startNx: number;
        startNy: number;
        origNw: number;
        origNh: number;
      }
    | null
  >(null);

  const commitAnnotations = useCallback(
    (updater: (prev: PdfEditorAnnotation[]) => PdfEditorAnnotation[]) => {
      setUndoStack((u) => [...u.slice(-39), annotationsRef.current]);
      setRedoStack([]);
      setAnnotations(updater);
      setLastExport(null);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setRedoStack((r) => [...r, annotationsRef.current]);
      setAnnotations(previous);
      setEditingTextId(null);
      setLastExport(null);
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const nextState = r[r.length - 1];
      setUndoStack((u) => [...u, annotationsRef.current]);
      setAnnotations(nextState);
      setEditingTextId(null);
      setLastExport(null);
      return r.slice(0, -1);
    });
  }, []);

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    commitAnnotations((prev) => prev.filter((a) => a.id !== selectedId));
    setSelectedId(null);
    setEditingTextId(null);
  }, [selectedId, commitAnnotations]);

  const duplicateSelected = useCallback(() => {
    const src = annotationsRef.current.find((a) => a.id === selectedId);
    if (!src || src.kind === 'draw') return;
    const copyId = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const copy: PdfEditorAnnotation = {
      ...src,
      id: copyId,
      nx: Math.min(0.95 - src.nw, src.nx + 0.025),
      ny: Math.min(0.95 - src.nh, src.ny + 0.025),
    };
    commitAnnotations((prev) => [...prev, copy]);
    setSelectedId(copyId);
  }, [selectedId, commitAnnotations]);

  // Global keyboard shortcuts when editor is open
  useEffect(() => {
    if (!pdfFile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      const typing = activeTag === 'input' || activeTag === 'textarea';
      if (e.key === 'Escape') {
        setEditingTextId(null);
        setSelectedId(null);
        return;
      }
      if (typing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedId) {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pdfFile, selectedId, handleUndo, handleRedo, deleteSelected, duplicateSelected]);

  useEffect(() => {
    return () => {
      if (pdfProxyRef.current) {
        void pdfProxyRef.current.destroy();
        pdfProxyRef.current = null;
      }
    };
  }, []);

  const loadPdfFromFile = async (file: File) => {
    const check = await validatePdfFile(file);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid PDF file.' });
      return;
    }

    try {
      setStatus({ type: 'info', message: `Opening "${file.name}" for local editing...` });
      const bytes = await file.arrayBuffer();
      if (pdfProxyRef.current) {
        await pdfProxyRef.current.destroy();
        pdfProxyRef.current = null;
      }
      const proxy = await getPdfJsDoc(bytes);
      pdfProxyRef.current = proxy;
      setPdfFile({
        name: file.name,
        size: file.size,
        bytes,
        pageCount: proxy.numPages,
      });
      setCurrentPage(1);
      setThumbs([]);
      setAnnotations([]);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedId(null);
      setEditingTextId(null);
      setLastExport(null);
      setOutputName(sanitizeBaseName(file.name) + '-edited');
      setStatus({
        type: 'success',
        message: `Loaded "${file.name}" (${proxy.numPages} page${proxy.numPages === 1 ? '' : 's'}). Click highlighted text to edit inline with automatic background matching.`,
      });
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  useStagedToolFiles('pdf-editor', (staged) => {
    if (staged[0]) void loadPdfFromFile(staged[0]);
  });

  // Render compact visual page thumbnails for quick jumping (up to first 40 pages)
  useEffect(() => {
    let cancelled = false;
    const proxy = pdfProxyRef.current;
    if (!pdfFile || !proxy || pdfFile.pageCount <= 1) return;

    const buildThumbs = async () => {
      const cap = Math.min(40, pdfFile.pageCount);
      for (let p = 1; p <= cap; p++) {
        if (cancelled) return;
        const url = await renderPageToDataUrl(proxy, p, 0.22, 'image/jpeg', 0.72);
        if (cancelled) return;
        setThumbs((prev) => (prev.some((t) => t.page === p) ? prev : [...prev, { page: p, url }]));
      }
    };
    void buildThumbs();
    return () => {
      cancelled = true;
    };
  }, [pdfFile]);

  // Render active PDF page + index selectable text runs whenever file/page/zoom changes
  useEffect(() => {
    let cancelled = false;
    const proxy = pdfProxyRef.current;
    if (!pdfFile || !proxy) return;

    const renderActivePage = async () => {
      setRenderingPage(true);
      try {
        const page = await proxy.getPage(currentPage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setPagePtSize({ w: baseViewport.width, h: baseViewport.height });

        const scaledW = Math.round(baseViewport.width * zoom);
        const scaledH = Math.round(baseViewport.height * zoom);
        setPageSizePx({ w: scaledW, h: scaledH });

        const offscreen = await renderPageToCanvas(proxy, currentPage, zoom);
        if (cancelled) return;

        const targetCanvas = stageCanvasRef.current;
        if (targetCanvas) {
          targetCanvas.width = offscreen.width;
          targetCanvas.height = offscreen.height;
          const ctx = targetCanvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
            ctx.drawImage(offscreen, 0, 0);
          }
        }

        const textContent = await page.getTextContent();
        if (cancelled) return;

        const rawRuns: {
          str: string;
          x: number;
          baselineY: number;
          width: number;
          fontPt: number;
          fontName?: string;
        }[] = [];

        for (const item of textContent.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const tx = pdfjsLib.Util.transform(baseViewport.transform, item.transform);
          const fontPt =
            Math.hypot(tx[2], tx[3]) || Math.hypot(item.transform[0], item.transform[1]) || 11;
          rawRuns.push({
            str: item.str,
            x: tx[4],
            baselineY: tx[5],
            width: Math.max(4, item.width),
            fontPt,
            fontName: item.fontName,
          });
        }

        setDetectedRuns(
          buildDetectedTextRuns(rawRuns, baseViewport.width, baseViewport.height),
        );
      } catch (err) {
        if (!cancelled) {
          setStatus({ type: 'error', message: friendlyPdfError(err) });
        }
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    };

    void renderActivePage();
    return () => {
      cancelled = true;
    };
  }, [pdfFile, currentPage, zoom]);

  const pageIndex = currentPage - 1;
  const pageAnnotations = annotations.filter((a) => a.pageIndex === pageIndex);
  const selectedAnnotation = annotations.find((a) => a.id === selectedId) || null;

  const updateSelectedAnnotation = (updater: (ann: PdfEditorAnnotation) => PdfEditorAnnotation) => {
    if (!selectedId) return;
    commitAnnotations((prev) => prev.map((a) => (a.id === selectedId ? updater(a) : a)));
  };

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = overlayRef.current;
    if (!el) return { nx: 0, ny: 0 };
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    return { nx, ny };
  };

  const sampleBackdropForRun = (run: { nx: number; ny: number; nw: number; nh: number }) => {
    if (!autoSampleCover || !stageCanvasRef.current) return coverBgColor || '#FFFFFF';
    const canvas = stageCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return coverBgColor || '#FFFFFF';
    try {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return sampleBackdropHexFromRgba(
        imgData.data,
        canvas.width,
        canvas.height,
        run.nx,
        run.ny,
        run.nw,
        run.nh,
      );
    } catch {
      return coverBgColor || '#FFFFFF';
    }
  };

  const handleCreateTextFromRun = (run: DetectedTextRun) => {
    const existing = pageAnnotations.find(
      (a) =>
        a.kind === 'text' &&
        Math.abs(a.nx - run.nx) < 0.008 &&
        Math.abs(a.ny - run.ny) < 0.008,
    );
    if (existing) {
      setSelectedId(existing.id);
      setEditingTextId(existing.id);
      return;
    }

    const sampledBg = sampleBackdropForRun(run);
    const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newAnn: EditorTextAnnotation = {
      id,
      kind: 'text',
      pageIndex,
      nx: run.nx,
      ny: run.ny,
      nw: Math.max(run.nw, 0.14),
      nh: run.nh,
      text: run.str,
      fontPt: run.fontPt,
      fontFamily,
      bold: run.bold,
      italic: run.italic,
      color: inkColor === '#FFFFFF' ? '#111827' : inkColor,
      coverBgColor: sampledBg,
    };
    commitAnnotations((prev) => [...prev, newAnn]);
    setSelectedId(id);
    setEditingTextId(id);
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pdfFile) return;
    const targetEl = e.target as HTMLElement;
    if (
      targetEl.closest('[data-ann-item]') ||
      targetEl.closest('[data-detected-run]') ||
      targetEl.closest('[data-resize-handle]')
    ) {
      return;
    }

    setEditingTextId(null);
    const { nx, ny } = getNormalizedCoords(e.clientX, e.clientY);

    if (toolMode === 'add-text') {
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const linePt = Math.max(8, fontPt);
      const nh = (linePt * 1.4) / Math.max(100, pagePtSize.h);
      const newAnn: EditorTextAnnotation = {
        id,
        kind: 'text',
        pageIndex,
        nx: Math.min(0.78, nx),
        ny: Math.min(0.92, ny),
        nw: 0.24,
        nh,
        text: 'Type here...',
        fontPt: linePt,
        fontFamily,
        bold,
        italic,
        color: inkColor,
      };
      commitAnnotations((prev) => [...prev, newAnn]);
      setSelectedId(id);
      setEditingTextId(id);
      return;
    }

    if (toolMode === 'check' || toolMode === 'cross') {
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const szW = 0.032;
      const szH = (szW * pagePtSize.w) / Math.max(100, pagePtSize.h);
      commitAnnotations((prev) => [
        ...prev,
        {
          id,
          kind: toolMode,
          pageIndex,
          nx: Math.max(0, Math.min(1 - szW, nx - szW / 2)),
          ny: Math.max(0, Math.min(1 - szH, ny - szH / 2)),
          nw: szW,
          nh: szH,
          color: inkColor === '#111827' && toolMode === 'check' ? '#15803D' : inkColor,
          strokeWidthPt: Math.max(1.8, strokeWidthPt),
        },
      ]);
      setSelectedId(id);
      return;
    }

    if (toolMode === 'select' || toolMode === 'edit-text') {
      setSelectedId(null);
      return;
    }

    if (toolMode === 'image') {
      imageInputRef.current?.click();
      return;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }

    if (toolMode === 'draw') {
      const pts = [{ nx, ny }];
      dragStateRef.current = { mode: 'freehand', points: pts };
      setDraftDraw(pts);
      return;
    }

    if (
      toolMode === 'whiteout' ||
      toolMode === 'highlight' ||
      toolMode === 'rect' ||
      toolMode === 'ellipse'
    ) {
      dragStateRef.current = { mode: 'draw-box', startNx: nx, startNy: ny };
      setDraftBox({ nx, ny, nw: 0.005, nh: 0.005 });
    }
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const { nx, ny } = getNormalizedCoords(e.clientX, e.clientY);

    if (drag.mode === 'freehand') {
      const last = drag.points[drag.points.length - 1];
      if (!last || Math.hypot(nx - last.nx, ny - last.ny) > 0.002) {
        drag.points.push({ nx, ny });
        setDraftDraw([...drag.points]);
      }
      return;
    }

    if (drag.mode === 'draw-box') {
      setDraftBox({
        nx: Math.min(drag.startNx, nx),
        ny: Math.min(drag.startNy, ny),
        nw: Math.abs(nx - drag.startNx),
        nh: Math.abs(ny - drag.startNy),
      });
      return;
    }

    if (drag.mode === 'move-ann') {
      const dx = nx - drag.startNx;
      const dy = ny - drag.startNy;
      if (Math.hypot(dx, dy) > 0.001) drag.moved = true;
      setAnnotations((prev) =>
        prev.map((a) => {
          if (a.id !== drag.annId || a.kind === 'draw') return a;
          return {
            ...a,
            nx: Math.max(0, Math.min(1 - a.nw, drag.origNx + dx)),
            ny: Math.max(0, Math.min(1 - a.nh, drag.origNy + dy)),
          };
        }),
      );
      return;
    }

    if (drag.mode === 'resize-ann') {
      const dx = nx - drag.startNx;
      const dy = ny - drag.startNy;
      setAnnotations((prev) =>
        prev.map((a) => {
          if (a.id !== drag.annId || a.kind === 'draw') return a;
          return {
            ...a,
            nw: Math.max(0.02, Math.min(1 - a.nx, drag.origNw + dx)),
            nh: Math.max(0.015, Math.min(1 - a.ny, drag.origNh + dy)),
          };
        }),
      );
    }
  };

  const handleOverlayPointerUp = () => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (!drag) return;

    if (drag.mode === 'freehand') {
      if (drag.points.length >= 2) {
        const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        commitAnnotations((prev) => [
          ...prev,
          {
            id,
            kind: 'draw',
            pageIndex,
            points: drag.points,
            color: inkColor,
            strokeWidthPt,
          },
        ]);
        setSelectedId(id);
      }
      setDraftDraw(null);
      return;
    }

    if (drag.mode === 'move-ann' || drag.mode === 'resize-ann') {
      if (drag.mode === 'resize-ann' || drag.moved) {
        setUndoStack((u) => [...u.slice(-39), drag.snapshotBefore]);
        setRedoStack([]);
        setLastExport(null);
      }
      return;
    }

    if (drag.mode === 'draw-box') {
      if (draftBox && draftBox.nw > 0.01 && draftBox.nh > 0.008) {
        const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const boxKind =
          toolMode === 'highlight'
            ? 'highlight'
            : toolMode === 'rect'
              ? 'rect'
              : toolMode === 'ellipse'
                ? 'ellipse'
                : 'whiteout';
        const whiteoutColor = autoSampleCover ? sampleBackdropForRun(draftBox) : coverBgColor || '#FFFFFF';
        commitAnnotations((prev) => [
          ...prev,
          {
            id,
            kind: boxKind,
            pageIndex,
            ...draftBox,
            color:
              boxKind === 'highlight'
                ? highlightColor
                : boxKind === 'whiteout'
                  ? whiteoutColor
                  : inkColor,
            strokeWidthPt,
            opacity: boxKind === 'highlight' ? 0.34 : 1,
          },
        ]);
        setSelectedId(id);
      }
      setDraftBox(null);
    }
  };

  const handleInsertImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const valid = await validateImageFile(file);
    if (!valid.valid) {
      setStatus({ type: 'error', message: valid.reason || 'Unsupported image.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 1400;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
        const mimeType: 'image/png' | 'image/jpeg' = isPng ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, 0.92);

        const targetNw = 0.24;
        const aspect = canvas.height / Math.max(1, canvas.width);
        const targetNh = Math.min(
          0.45,
          (targetNw * pagePtSize.w * aspect) / Math.max(100, pagePtSize.h),
        );

        const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        commitAnnotations((prev) => [
          ...prev,
          {
            id,
            kind: 'image',
            pageIndex,
            nx: 0.38,
            ny: 0.38,
            nw: targetNw,
            nh: targetNh,
            dataUrl,
            mimeType,
          },
        ]);
        setSelectedId(id);
        setToolMode('select');
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleExportPdf = async (previewOnly: boolean) => {
    if (!pdfFile) return;
    setExporting(true);
    setStatus({ type: 'info', message: 'Applying edits and writing clean PDF locally...' });
    try {
      const outBytes = await exportEditedPdf(pdfFile.bytes, annotations);
      const safeName = sanitizeOutputFilename(
        outputName || sanitizeBaseName(pdfFile.name) + '-edited',
        '.pdf',
      );
      const ab = outBytes.slice().buffer;
      setLastExport({ bytes: ab, name: safeName, size: outBytes.byteLength });

      if (previewOnly) {
        setPreviewTarget({
          name: safeName,
          bytes: ab,
          sizeBytes: outBytes.byteLength,
          initialPage: currentPage,
          onDownload: () => downloadBlob(new Blob([ab], { type: 'application/pdf' }), safeName),
        });
        setStatus({
          type: 'success',
          message: `Ready to inspect (${formatBytes(outBytes.byteLength)}).`,
        });
      } else {
        downloadBlob(new Blob([ab], { type: 'application/pdf' }), safeName);
        setStatus({
          type: 'success',
          message: `Downloaded "${safeName}" (${formatBytes(outBytes.byteLength)}) with ${annotations.length} edit${annotations.length === 1 ? '' : 's'}.`,
        });
      }
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      setExporting(false);
    }
  };

  const resetAll = () => {
    if (pdfProxyRef.current) {
      void pdfProxyRef.current.destroy();
      pdfProxyRef.current = null;
    }
    setPdfFile(null);
    setThumbs([]);
    setAnnotations([]);
    setUndoStack([]);
    setRedoStack([]);
    setDetectedRuns([]);
    setSelectedId(null);
    setEditingTextId(null);
    setLastExport(null);
    setStatus(null);
  };

  const iconForTool = (id: PdfEditorToolMode) => {
    switch (id) {
      case 'select':
        return <MousePointer2 size={14} />;
      case 'edit-text':
      case 'add-text':
        return <Type size={14} />;
      case 'whiteout':
        return <Eraser size={14} />;
      case 'highlight':
        return <Highlighter size={14} />;
      case 'draw':
        return <Pen size={14} />;
      case 'rect':
        return <Square size={14} />;
      case 'ellipse':
        return <Circle size={14} />;
      case 'check':
        return <Check size={14} />;
      case 'cross':
        return <XIcon size={14} />;
      case 'image':
        return <ImagePlus size={14} />;
    }
  };

  return (
    <div className="space-y-6">
      <ToolHeader
        toolId="pdf-editor"
        categoryLabel="PDF Tools"
        breadcrumbLabel="PDF Editor"
        title="PDF Editor"
        description="Click existing PDF text to auto-match paper color and edit inline, add text, stamp ✓/✕, whiteout, highlight, draw ink, resize boxes, or insert images locally."
        onBack={onBack}
        onReset={resetAll}
        hasContent={Boolean(pdfFile)}
      />

      {!pdfFile ? (
        <DropZone
          accept=".pdf,application/pdf"
          title="Drop a PDF to open in the visual editor"
          subtitle="Supports multi-page PDFs · Smart background color sampling, inline text replace, resize handles, Undo/Redo & keyboard shortcuts"
          buttonText="Choose PDF file"
          onFiles={(files) => {
            if (files[0]) void loadPdfFromFile(files[0]);
          }}
        />
      ) : (
        <div className="space-y-4">
          {/* Primary Toolbar */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 dark:border-[#23283B]">
              <div className="flex flex-wrap items-center gap-1.5">
                {TOOL_BUTTONS.map((btn) => {
                  const active = toolMode === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      title={btn.hint}
                      onClick={() => {
                        setToolMode(btn.id);
                        if (btn.id === 'image') {
                          imageInputRef.current?.click();
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition ${
                        active
                          ? 'border-[#5146E5] bg-[#5146E5] text-white shadow-xs dark:border-[#6366F1] dark:bg-[#6366F1]'
                          : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      {iconForTool(btn.id)}
                      {btn.label}
                    </button>
                  );
                })}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleInsertImageFile(e)}
                  className="hidden"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  title="Undo (Ctrl+Z)"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                >
                  <Undo2 size={14} /> Undo
                </button>
                <button
                  type="button"
                  title="Redo (Ctrl+Y)"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                >
                  <Redo2 size={14} /> Redo
                </button>
                {selectedAnnotation && selectedAnnotation.kind !== 'draw' && (
                  <button
                    type="button"
                    title="Duplicate selected (Ctrl+D)"
                    onClick={duplicateSelected}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                  >
                    <Copy size={14} /> Duplicate
                  </button>
                )}
                {selectedId && (
                  <button
                    type="button"
                    title="Delete selected (Del)"
                    onClick={deleteSelected}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1.5 text-[12px] font-medium text-[#DC2626] hover:bg-[#FEE2E2] dark:border-[#7F1D1D] dark:bg-[#450A0A]/40 dark:text-[#FCA5A5] dark:hover:bg-[#7F1D1D]/50"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                )}
              </div>
            </div>

            {/* Contextual Style Controls */}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px]">
              {(toolMode === 'edit-text' ||
                toolMode === 'add-text' ||
                selectedAnnotation?.kind === 'text') && (
                <>
                  <select
                    aria-label="Font family"
                    value={
                      selectedAnnotation?.kind === 'text'
                        ? selectedAnnotation.fontFamily
                        : fontFamily
                    }
                    onChange={(e) => {
                      const val = e.target.value as PdfFontFamily;
                      setFontFamily(val);
                      updateSelectedAnnotation((a) =>
                        a.kind === 'text' ? { ...a, fontFamily: val } : a,
                      );
                    }}
                    className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0]"
                  >
                    <option value="helvetica">Helvetica (Sans)</option>
                    <option value="times">Times Roman (Serif)</option>
                    <option value="courier">Courier (Mono)</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <span className="text-[#667085] dark:text-[#A1AAC0]">Size</span>
                    <input
                      type="number"
                      min={7}
                      max={72}
                      value={
                        selectedAnnotation?.kind === 'text'
                          ? Math.round(selectedAnnotation.fontPt)
                          : fontPt
                      }
                      onChange={(e) => {
                        const sz = Math.max(7, Math.min(72, Number(e.target.value) || 12));
                        setFontPt(sz);
                        updateSelectedAnnotation((a) =>
                          a.kind === 'text' ? { ...a, fontPt: sz } : a,
                        );
                      }}
                      className="w-14 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const nextBold =
                        selectedAnnotation?.kind === 'text' ? !selectedAnnotation.bold : !bold;
                      setBold(nextBold);
                      updateSelectedAnnotation((a) =>
                        a.kind === 'text' ? { ...a, bold: nextBold } : a,
                      );
                    }}
                    className={`rounded-md border px-2 py-1 font-bold ${
                      (selectedAnnotation?.kind === 'text' ? selectedAnnotation.bold : bold)
                        ? 'border-[#5146E5] bg-[#EEF2FF] text-[#5146E5] dark:border-[#6366F1] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]'
                        : 'border-[#E5E7EB] text-[#667085] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    B
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextItalic =
                        selectedAnnotation?.kind === 'text'
                          ? !selectedAnnotation.italic
                          : !italic;
                      setItalic(nextItalic);
                      updateSelectedAnnotation((a) =>
                        a.kind === 'text' ? { ...a, italic: nextItalic } : a,
                      );
                    }}
                    className={`rounded-md border px-2 py-1 italic ${
                      (selectedAnnotation?.kind === 'text' ? selectedAnnotation.italic : italic)
                        ? 'border-[#5146E5] bg-[#EEF2FF] text-[#5146E5] dark:border-[#6366F1] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]'
                        : 'border-[#E5E7EB] text-[#667085] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    I
                  </button>
                </>
              )}

              {/* Swatches */}
              <div className="flex items-center gap-1.5">
                <span className="text-[#667085] dark:text-[#A1AAC0]">
                  {toolMode === 'highlight' || selectedAnnotation?.kind === 'highlight'
                    ? 'Highlight:'
                    : 'Color:'}
                </span>
                {(toolMode === 'highlight' || selectedAnnotation?.kind === 'highlight'
                  ? HIGHLIGHT_SWATCHES
                  : INK_SWATCHES
                ).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() => {
                      if (
                        toolMode === 'highlight' ||
                        selectedAnnotation?.kind === 'highlight'
                      ) {
                        setHighlightColor(hex);
                        updateSelectedAnnotation((a) =>
                          a.kind === 'highlight' ? { ...a, color: hex } : a,
                        );
                      } else {
                        setInkColor(hex);
                        updateSelectedAnnotation((a) =>
                          a.kind !== 'highlight' && a.kind !== 'image' ? { ...a, color: hex } : a,
                        );
                      }
                    }}
                    className={`h-5 w-5 rounded-full border transition ${
                      (
                        toolMode === 'highlight' || selectedAnnotation?.kind === 'highlight'
                          ? highlightColor === hex
                          : inkColor === hex
                      )
                        ? 'scale-110 border-[#5146E5] ring-2 ring-[#5146E5]/30'
                        : 'border-[#CBD5E1] dark:border-[#475569]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              {(toolMode === 'draw' ||
                toolMode === 'rect' ||
                toolMode === 'ellipse' ||
                toolMode === 'check' ||
                toolMode === 'cross') && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[#667085] dark:text-[#A1AAC0]">Stroke</span>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={0.5}
                    value={strokeWidthPt}
                    onChange={(e) => setStrokeWidthPt(Number(e.target.value))}
                    className="w-20 accent-[#5146E5]"
                  />
                  <span className="w-8 text-[#172033] dark:text-[#E2E8F0]">{strokeWidthPt}pt</span>
                </div>
              )}

              {(toolMode === 'edit-text' || toolMode === 'whiteout') && (
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[#667085] dark:text-[#A1AAC0]">
                    <input
                      type="checkbox"
                      checked={autoSampleCover}
                      onChange={(e) => setAutoSampleCover(e.target.checked)}
                      className="rounded accent-[#5146E5]"
                    />
                    Auto-match PDF color
                  </label>
                  <input
                    type="color"
                    aria-label="Manual cover fill color"
                    value={
                      selectedAnnotation?.kind === 'text' && selectedAnnotation.coverBgColor
                        ? selectedAnnotation.coverBgColor
                        : coverBgColor
                    }
                    onChange={(e) => {
                      setAutoSampleCover(false);
                      setCoverBgColor(e.target.value);
                      updateSelectedAnnotation((a) =>
                        a.kind === 'text'
                          ? { ...a, coverBgColor: e.target.value }
                          : a.kind === 'whiteout'
                            ? { ...a, color: e.target.value }
                            : a,
                      );
                    }}
                    className="h-6 w-8 cursor-pointer rounded border border-[#E5E7EB] bg-transparent p-0 dark:border-[#23283B]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Page Navigation & Zoom Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[12px] dark:border-[#23283B] dark:bg-[#0D1017]">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#172033] dark:text-white">{pdfFile.name}</span>
              <span className="text-[#667085] dark:text-[#A1AAC0]">
                ({annotations.length} edit{annotations.length === 1 ? '' : 's'}) · Del removes · Ctrl+Z/Y undo/redo
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => {
                  setEditingTextId(null);
                  setSelectedId(null);
                  setCurrentPage((p) => Math.max(1, p - 1));
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#172033] hover:bg-[#F1F5F9] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E2E8F0] dark:hover:bg-[#1E2436]"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="min-w-[82px] text-center font-medium text-[#172033] dark:text-white">
                Page {currentPage} / {pdfFile.pageCount}
              </span>
              <button
                type="button"
                disabled={currentPage >= pdfFile.pageCount}
                onClick={() => {
                  setEditingTextId(null);
                  setSelectedId(null);
                  setCurrentPage((p) => Math.min(pdfFile.pageCount, p + 1));
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#172033] hover:bg-[#F1F5F9] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E2E8F0] dark:hover:bg-[#1E2436]"
              >
                <ChevronRight size={14} />
              </button>

              <span className="mx-1 h-4 w-px bg-[#E5E7EB] dark:bg-[#23283B]" />

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.15) * 100) / 100))}
                className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#172033] hover:bg-[#F1F5F9] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E2E8F0] dark:hover:bg-[#1E2436]"
              >
                <ZoomOut size={14} />
              </button>
              <span className="min-w-[44px] text-center font-mono text-[#172033] dark:text-white">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.15) * 100) / 100))}
                className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#172033] hover:bg-[#F1F5F9] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E2E8F0] dark:hover:bg-[#1E2436]"
              >
                <ZoomIn size={14} />
              </button>
            </div>
          </div>

          {/* Interactive Stage + Visual Page Strip */}
          <div className="flex flex-col gap-3 lg:flex-row">
            {thumbs.length > 0 && (
              <div className="flex shrink-0 gap-2 overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white p-2 lg:max-h-[680px] lg:w-28 lg:flex-col lg:overflow-y-auto dark:border-[#23283B] dark:bg-[#131620]">
                {thumbs.map((t) => {
                  const hasEdits = annotations.some((a) => a.pageIndex === t.page - 1);
                  const active = t.page === currentPage;
                  return (
                    <button
                      key={t.page}
                      type="button"
                      onClick={() => {
                        setEditingTextId(null);
                        setSelectedId(null);
                        setCurrentPage(t.page);
                      }}
                      className={`group relative shrink-0 overflow-hidden rounded-lg border p-1 text-center transition ${
                        active
                          ? 'border-[#5146E5] bg-[#EEF2FF] dark:border-[#6366F1] dark:bg-[#312E81]/50'
                          : 'border-[#E5E7EB] hover:border-[#5146E5]/50 dark:border-[#23283B] dark:hover:border-[#6366F1]/50'
                      }`}
                    >
                      <img
                        src={t.url}
                        alt={`Page ${t.page}`}
                        className="mx-auto h-16 w-auto rounded-xs object-contain bg-white"
                      />
                      <div className="mt-1 flex items-center justify-center gap-1 text-[10px] font-medium text-[#172033] dark:text-[#E2E8F0]">
                        <span>{t.page}</span>
                        {hasEdits && (
                          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#5146E5]" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex-1 overflow-auto rounded-xl border border-[#E5E7EB] bg-[#E8ECF3] p-4 dark:border-[#23283B] dark:bg-[#080A0F]">
              <div
                className="relative mx-auto select-none bg-white shadow-lg"
                style={{
                  width: `${pageSizePx.w}px`,
                  height: `${pageSizePx.h}px`,
                  touchAction: toolMode === 'draw' ? 'none' : 'pan-y',
                }}
              >
                <canvas
                  ref={stageCanvasRef}
                  className="block h-full w-full"
                  style={{ width: `${pageSizePx.w}px`, height: `${pageSizePx.h}px` }}
                />

                {renderingPage && (
                  <div className="pointer-events-none absolute right-3 top-3 rounded-md bg-[#172033] px-2 py-1 text-[11px] font-medium text-white">
                    Rendering page...
                  </div>
                )}

                <div
                  ref={overlayRef}
                  onPointerDown={handleOverlayPointerDown}
                  onPointerMove={handleOverlayPointerMove}
                  onPointerUp={handleOverlayPointerUp}
                  className="absolute inset-0"
                  style={{
                    cursor:
                      toolMode === 'add-text' || toolMode === 'edit-text'
                        ? 'text'
                        : toolMode === 'select'
                          ? 'default'
                          : 'crosshair',
                  }}
                >
                  {/* SVG Layer for Ink & Stamps */}
                  <svg
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    {pageAnnotations
                      .filter((a) => a.kind === 'draw')
                      .map((ann) => {
                        if (ann.kind !== 'draw') return null;
                        const d = ann.points
                          .map(
                            (pt, idx) =>
                              `${idx === 0 ? 'M' : 'L'} ${(pt.nx * 1000).toFixed(1)} ${(pt.ny * 1000).toFixed(1)}`,
                          )
                          .join(' ');
                        return (
                          <path
                            key={ann.id}
                            d={d}
                            fill="none"
                            stroke={ann.color}
                            strokeWidth={(ann.strokeWidthPt / Math.max(100, pagePtSize.w)) * 1000}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        );
                      })}
                    {draftDraw && draftDraw.length >= 2 && (
                      <path
                        d={draftDraw
                          .map(
                            (pt, idx) =>
                              `${idx === 0 ? 'M' : 'L'} ${(pt.nx * 1000).toFixed(1)} ${(pt.ny * 1000).toFixed(1)}`,
                          )
                          .join(' ')}
                        fill="none"
                        stroke={inkColor}
                        strokeWidth={(strokeWidthPt / Math.max(100, pagePtSize.w)) * 1000}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </svg>

                  {/* Detected Original PDF Text Hitboxes */}
                  {toolMode === 'edit-text' &&
                    detectedRuns.map((run) => (
                      <button
                        key={run.id}
                        type="button"
                        data-detected-run="true"
                        title={`Click to edit "${run.str}"`}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleCreateTextFromRun(run);
                        }}
                        style={{
                          left: `${run.nx * 100}%`,
                          top: `${run.ny * 100}%`,
                          width: `${run.nw * 100}%`,
                          height: `${run.nh * 100}%`,
                        }}
                        className="absolute rounded-[2px] border border-dashed border-[#5146E5]/35 bg-[#5146E5]/[0.03] text-left transition hover:border-[#5146E5] hover:bg-[#5146E5]/10"
                      />
                    ))}

                  {/* Placed Annotations */}
                  {pageAnnotations.map((ann) => {
                    if (ann.kind === 'draw') return null;
                    const isSelected = ann.id === selectedId;
                    const isEditing = ann.id === editingTextId;

                    const commonDragProps = {
                      'data-ann-item': 'true',
                      onPointerDown: (ev: React.PointerEvent<HTMLDivElement>) => {
                        ev.stopPropagation();
                        setSelectedId(ann.id);
                        if (isEditing) return;
                        const { nx, ny } = getNormalizedCoords(ev.clientX, ev.clientY);
                        dragStateRef.current = {
                          mode: 'move-ann',
                          snapshotBefore: annotationsRef.current,
                          annId: ann.id,
                          startNx: nx,
                          startNy: ny,
                          origNx: ann.nx,
                          origNy: ann.ny,
                          moved: false,
                        };
                        try {
                          overlayRef.current?.setPointerCapture(ev.pointerId);
                        } catch {
                          // ignore
                        }
                      },
                    };

                    const resizeHandle = isSelected && !isEditing && (
                      <div
                        data-resize-handle="true"
                        title="Drag to resize"
                        onPointerDown={(ev) => {
                          ev.stopPropagation();
                          const { nx, ny } = getNormalizedCoords(ev.clientX, ev.clientY);
                          dragStateRef.current = {
                            mode: 'resize-ann',
                            snapshotBefore: annotationsRef.current,
                            annId: ann.id,
                            startNx: nx,
                            startNy: ny,
                            origNw: ann.nw,
                            origNh: ann.nh,
                          };
                          try {
                            overlayRef.current?.setPointerCapture(ev.pointerId);
                          } catch {
                            // ignore
                          }
                        }}
                        className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-xs border-2 border-white bg-[#5146E5] shadow-xs"
                      />
                    );

                    if (
                      ann.kind === 'whiteout' ||
                      ann.kind === 'highlight' ||
                      ann.kind === 'rect' ||
                      ann.kind === 'ellipse' ||
                      ann.kind === 'check' ||
                      ann.kind === 'cross'
                    ) {
                      return (
                        <div
                          key={ann.id}
                          {...commonDragProps}
                          style={{
                            left: `${ann.nx * 100}%`,
                            top: `${ann.ny * 100}%`,
                            width: `${ann.nw * 100}%`,
                            height: `${ann.nh * 100}%`,
                            backgroundColor:
                              ann.kind === 'whiteout' || ann.kind === 'highlight'
                                ? ann.color
                                : 'transparent',
                            opacity: ann.kind === 'highlight' ? (ann.opacity ?? 0.34) : 1,
                            borderRadius: ann.kind === 'ellipse' ? '9999px' : undefined,
                            border:
                              ann.kind === 'rect' || ann.kind === 'ellipse'
                                ? `${Math.max(1, (ann.strokeWidthPt || 2) * zoom)}px solid ${ann.color}`
                                : undefined,
                          }}
                          className={`absolute cursor-move ${
                            isSelected ? 'ring-2 ring-[#5146E5]' : ''
                          }`}
                        >
                          {ann.kind === 'check' && (
                            <svg viewBox="0 0 100 100" className="h-full w-full">
                              <path
                                d="M16 54 L42 82 L86 20"
                                fill="none"
                                stroke={ann.color}
                                strokeWidth={Math.max(8, (ann.strokeWidthPt || 2.5) * 4)}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                          {ann.kind === 'cross' && (
                            <svg viewBox="0 0 100 100" className="h-full w-full">
                              <path
                                d="M18 18 L82 82 M82 18 L18 82"
                                fill="none"
                                stroke={ann.color}
                                strokeWidth={Math.max(8, (ann.strokeWidthPt || 2.5) * 4)}
                                strokeLinecap="round"
                              />
                            </svg>
                          )}
                          {resizeHandle}
                        </div>
                      );
                    }

                    if (ann.kind === 'image') {
                      return (
                        <div
                          key={ann.id}
                          {...commonDragProps}
                          style={{
                            left: `${ann.nx * 100}%`,
                            top: `${ann.ny * 100}%`,
                            width: `${ann.nw * 100}%`,
                            height: `${ann.nh * 100}%`,
                          }}
                          className={`absolute cursor-move ${
                            isSelected ? 'ring-2 ring-[#5146E5]' : 'hover:ring-1 hover:ring-[#5146E5]/60'
                          }`}
                        >
                          <img
                            src={ann.dataUrl}
                            alt="Inserted annotation"
                            draggable={false}
                            className="h-full w-full object-contain"
                          />
                          {resizeHandle}
                        </div>
                      );
                    }

                    if (ann.kind !== 'text') return null;

                    const fontCss =
                      ann.fontFamily === 'times'
                        ? 'Georgia, "Times New Roman", serif'
                        : ann.fontFamily === 'courier'
                          ? '"Courier New", monospace'
                          : 'Helvetica, Arial, sans-serif';
                    return (
                      <div
                        key={ann.id}
                        {...commonDragProps}
                        onDoubleClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedId(ann.id);
                          setEditingTextId(ann.id);
                        }}
                        style={{
                          left: `${ann.nx * 100}%`,
                          top: `${ann.ny * 100}%`,
                          minWidth: `${ann.nw * 100}%`,
                          minHeight: `${ann.nh * 100}%`,
                          backgroundColor: ann.coverBgColor || 'transparent',
                          fontFamily: fontCss,
                          fontSize: `${ann.fontPt * zoom}px`,
                          fontWeight: ann.bold ? 700 : 400,
                          fontStyle: ann.italic ? 'italic' : 'normal',
                          color: ann.color,
                          lineHeight: 1.18,
                        }}
                        className={`absolute cursor-move rounded-[2px] px-0.5 ${
                          isSelected
                            ? 'ring-2 ring-[#5146E5]'
                            : 'hover:ring-1 hover:ring-[#5146E5]/50'
                        }`}
                      >
                        {isEditing ? (
                          <textarea
                            autoFocus
                            value={ann.text}
                            rows={Math.max(1, ann.text.split('\n').length)}
                            onChange={(ev) => {
                              const val = ev.target.value;
                              setAnnotations((prev) =>
                                prev.map((a) =>
                                  a.id === ann.id && a.kind === 'text' ? { ...a, text: val } : a,
                                ),
                              );
                              setLastExport(null);
                            }}
                            onBlur={() => setEditingTextId(null)}
                            onPointerDown={(ev) => ev.stopPropagation()}
                            style={{
                              fontFamily: fontCss,
                              fontSize: `${ann.fontPt * zoom}px`,
                              fontWeight: ann.bold ? 700 : 400,
                              fontStyle: ann.italic ? 'italic' : 'normal',
                              color: ann.color,
                            }}
                            className="w-full min-w-[140px] resize border border-[#5146E5] bg-white/95 p-0.5 outline-none"
                          />
                        ) : (
                          <div
                            onClick={(ev) => {
                              if (toolMode === 'edit-text' || isSelected) {
                                ev.stopPropagation();
                                setSelectedId(ann.id);
                                setEditingTextId(ann.id);
                              }
                            }}
                            className="whitespace-pre"
                          >
                            {ann.text || ' '}
                          </div>
                        )}
                        {resizeHandle}
                      </div>
                    );
                  })}

                  {/* Active Drag Preview Box */}
                  {draftBox && (
                    <div
                      style={{
                        left: `${draftBox.nx * 100}%`,
                        top: `${draftBox.ny * 100}%`,
                        width: `${draftBox.nw * 100}%`,
                        height: `${draftBox.nh * 100}%`,
                        backgroundColor:
                          toolMode === 'highlight'
                            ? highlightColor
                            : toolMode === 'whiteout'
                              ? coverBgColor
                              : 'transparent',
                        opacity: toolMode === 'highlight' ? 0.4 : 0.9,
                        borderRadius: toolMode === 'ellipse' ? '9999px' : undefined,
                        border:
                          toolMode === 'rect' || toolMode === 'ellipse'
                            ? `2px solid ${inkColor}`
                            : '1.5px dashed #5146E5',
                      }}
                      className="pointer-events-none absolute"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex min-w-[220px] flex-1 items-center gap-2">
              <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                Output name
              </label>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full max-w-xs rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[13px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportPdf(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
              >
                <Eye size={15} /> Preview PDF
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportPdf(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#4338CA] disabled:opacity-50 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                <Download size={15} />
                {exporting ? 'Saving PDF...' : 'Apply & Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      <StatusBanner status={status} />

      {lastExport && (
        <ChainWorkflowBar
          sourceLabel="PDF Editor"
          buildFiles={() => [
            new File([lastExport.bytes], lastExport.name, {
              type: 'application/pdf',
            }),
          ]}
          actions={[
            { targetToolId: 'compress', label: 'Compress Edited PDF' },
            { targetToolId: 'watermark', label: 'Add Watermark' },
            { targetToolId: 'metadata', label: 'Flatten & Strip Metadata' },
          ]}
        />
      )}

      <PdfPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
