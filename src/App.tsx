import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Lock,
  Menu,
  Moon,
  Search,
  Sparkles,
  Star,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { AppBottomNav } from './components/AppBottomNav';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppRoute, Footer } from './components/Footer';
import { AnimatedVisitorCounter } from './components/AnimatedVisitorCounter';
import {
  MobilePwaInstallUi,
  useMobilePwaInstall,
} from './components/MobilePwaInstall';
import { MobileSidebarDrawer } from './components/MobileSidebarDrawer';
import {
  CategoryBadgeIcon,
  ToolIcon,
  getCategoryIconBoxClass,
  getToolIconBoxClass,
} from './components/ToolIcon';
import { ToolSeoSection } from './components/ToolSeoSection';
import { useOnlineStatus } from './utils/offlineStatus';
import { trackToolEvent } from './utils/toolAnalytics';
import { AboutPage } from './pages/AboutPage';
import {
  ContactPage,
  FounderPage,
  GrawityPage,
  GuidesPage,
  SecurityPage,
  TermsPage,
} from './pages/EntityAndTrustPages';
import { PrivacyPage } from './pages/PrivacyPage';
import { Seo } from './seo/Seo';
import {
  CHAIN_OPEN_EVENT,
} from './utils/toolChain';
import {
  onSpaAnchorClick,
  parsePathToRoute,
  routeToPath,
  routeToSeoKey,
} from './seo/routes';
import {
  CATEGORY_SECTIONS,
  TOOL_CATALOG,
  ToolCategory,
  ToolDefinition,
  ToolId,
} from './types/tools';

const MergePdfTool = lazy(() =>
  import('./tools/MergePdfTool').then((m) => ({ default: m.MergePdfTool })),
);
const SplitPdfTool = lazy(() =>
  import('./tools/SplitPdfTool').then((m) => ({ default: m.SplitPdfTool })),
);
const CompressPdfTool = lazy(() =>
  import('./tools/CompressPdfTool').then((m) => ({ default: m.CompressPdfTool })),
);
const OrganizePdfTool = lazy(() =>
  import('./tools/OrganizePdfTool').then((m) => ({ default: m.OrganizePdfTool })),
);
const PdfToImageTool = lazy(() =>
  import('./tools/PdfToImageTool').then((m) => ({ default: m.PdfToImageTool })),
);
const ImagesToPdfTool = lazy(() =>
  import('./tools/ImagesToPdfTool').then((m) => ({ default: m.ImagesToPdfTool })),
);
const SignPdfTool = lazy(() =>
  import('./tools/SignPdfTool').then((m) => ({ default: m.SignPdfTool })),
);
const WatermarkTool = lazy(() =>
  import('./tools/WatermarkTool').then((m) => ({ default: m.WatermarkTool })),
);
const MetadataTool = lazy(() =>
  import('./tools/MetadataTool').then((m) => ({ default: m.MetadataTool })),
);
const DocumentScannerTool = lazy(() =>
  import('./tools/DocumentScannerTool').then((m) => ({
    default: m.DocumentScannerTool,
  })),
);
const CreatePdfTool = lazy(() =>
  import('./tools/CreatePdfTool').then((m) => ({
    default: m.CreatePdfTool,
  })),
);
const PdfEditorTool = lazy(() =>
  import('./tools/PdfEditorTool').then((m) => ({
    default: m.PdfEditorTool,
  })),
);
const PdfToExcelTool = lazy(() =>
  import('./tools/PdfToExcelTool').then((m) => ({
    default: m.PdfToExcelTool,
  })),
);
const ExcelToPdfTool = lazy(() =>
  import('./tools/ExcelToPdfTool').then((m) => ({
    default: m.ExcelToPdfTool,
  })),
);
const PdfToWordTool = lazy(() =>
  import('./tools/PdfToWordTool').then((m) => ({
    default: m.PdfToWordTool,
  })),
);
const WordToPdfTool = lazy(() =>
  import('./tools/WordToPdfTool').then((m) => ({
    default: m.WordToPdfTool,
  })),
);
const BgRemoverTool = lazy(() =>
  import('./tools/BgRemoverTool').then((m) => ({
    default: m.BgRemoverTool,
  })),
);
const WatermarkRemoverTool = lazy(() =>
  import('./tools/WatermarkRemoverTool').then((m) => ({
    default: m.WatermarkRemoverTool,
  })),
);
const ImageOcrTool = lazy(() =>
  import('./tools/ImageOcrTool').then((m) => ({
    default: m.ImageOcrTool,
  })),
);
const ImageStudioTool = lazy(() =>
  import('./tools/ImageStudioTool').then((m) => ({ default: m.ImageStudioTool })),
);
const ExactKbImageTool = lazy(() =>
  import('./tools/ExactKbImageTool').then((m) => ({ default: m.ExactKbImageTool })),
);
const ImageCropperTool = lazy(() =>
  import('./tools/ImageCropperTool').then((m) => ({ default: m.ImageCropperTool })),
);
const ImageExifCleanerTool = lazy(() =>
  import('./tools/ImageExifCleanerTool').then((m) => ({
    default: m.ImageExifCleanerTool,
  })),
);
const ImageBase64ColorTool = lazy(() =>
  import('./tools/ImageBase64ColorTool').then((m) => ({
    default: m.ImageBase64ColorTool,
  })),
);
const JsonToolkitTool = lazy(() =>
  import('./tools/JsonToolkitTool').then((m) => ({ default: m.JsonToolkitTool })),
);
const JwtDecoderTool = lazy(() =>
  import('./tools/JwtDecoderTool').then((m) => ({ default: m.JwtDecoderTool })),
);
const Base64UrlTool = lazy(() =>
  import('./tools/Base64UrlTool').then((m) => ({ default: m.Base64UrlTool })),
);
const RegexTesterTool = lazy(() =>
  import('./tools/RegexTesterTool').then((m) => ({ default: m.RegexTesterTool })),
);
const TextDiffTool = lazy(() =>
  import('./tools/TextDiffTool').then((m) => ({ default: m.TextDiffTool })),
);
const HashUuidTool = lazy(() =>
  import('./tools/HashUuidTool').then((m) => ({ default: m.HashUuidTool })),
);
const TimestampConverterTool = lazy(() =>
  import('./tools/TimestampConverterTool').then((m) => ({
    default: m.TimestampConverterTool,
  })),
);
const CodeFormatterTool = lazy(() =>
  import('./tools/CodeFormatterTool').then((m) => ({
    default: m.CodeFormatterTool,
  })),
);
const WordCounterTool = lazy(() =>
  import('./tools/WordCounterTool').then((m) => ({ default: m.WordCounterTool })),
);
const CaseSlugTool = lazy(() =>
  import('./tools/CaseSlugTool').then((m) => ({ default: m.CaseSlugTool })),
);
const TextCleanerTool = lazy(() =>
  import('./tools/TextCleanerTool').then((m) => ({ default: m.TextCleanerTool })),
);
const MarkdownPreviewTool = lazy(() =>
  import('./tools/MarkdownPreviewTool').then((m) => ({
    default: m.MarkdownPreviewTool,
  })),
);
const ZipToolkitTool = lazy(() =>
  import('./tools/ZipToolkitTool').then((m) => ({ default: m.ZipToolkitTool })),
);
const CsvJsonTool = lazy(() =>
  import('./tools/CsvJsonTool').then((m) => ({ default: m.CsvJsonTool })),
);
const PasswordToolkitTool = lazy(() =>
  import('./tools/PasswordToolkitTool').then((m) => ({
    default: m.PasswordToolkitTool,
  })),
);
const TextRedactorTool = lazy(() =>
  import('./tools/TextRedactorTool').then((m) => ({
    default: m.TextRedactorTool,
  })),
);
const FinanceCalcTool = lazy(() =>
  import('./tools/FinanceCalcTool').then((m) => ({
    default: m.FinanceCalcTool,
  })),
);
const UtilityCalcTool = lazy(() =>
  import('./tools/UtilityCalcTool').then((m) => ({
    default: m.UtilityCalcTool,
  })),
);
const ImageWatermarkBlurTool = lazy(() =>
  import('./tools/ImageWatermarkBlurTool').then((m) => ({
    default: m.ImageWatermarkBlurTool,
  })),
);
const FileInspectorRenameTool = lazy(() =>
  import('./tools/FileInspectorRenameTool').then((m) => ({
    default: m.FileInspectorRenameTool,
  })),
);
const AesFileVaultTool = lazy(() =>
  import('./tools/AesFileVaultTool').then((m) => ({
    default: m.AesFileVaultTool,
  })),
);
const QrToolkitTool = lazy(() =>
  import('./tools/QrToolkitTool').then((m) => ({
    default: m.QrToolkitTool,
  })),
);
const InvoiceGeneratorTool = lazy(() =>
  import('./tools/InvoiceGeneratorTool').then((m) => ({
    default: m.InvoiceGeneratorTool,
  })),
);
const PomodoroNotesTool = lazy(() =>
  import('./tools/PomodoroNotesTool').then((m) => ({
    default: m.PomodoroNotesTool,
  })),
);
const ExpenseSplitterTool = lazy(() =>
  import('./tools/ExpenseSplitterTool').then((m) => ({
    default: m.ExpenseSplitterTool,
  })),
);

const THEME_KEY = 'bitsflow-theme';
const RECENT_TOOLS_KEY = 'bitsflow-recent-tools';
const FAVORITE_TOOLS_KEY = 'bitsflow-favorite-tools';
const TOOL_USAGE_KEY = 'bitsflow-tool-usage';
const DEFAULT_BOTTOM_TOOLS: ToolId[] = [
  'document-scanner',
  'merge',
  'exact-kb-image',
  'compress',
  'create-pdf',
];

const POPULAR_TOOL_ORDER: ToolId[] = [
  'pdf-to-word',
  'merge',
  'compress',
  'split',
  'image-studio',
  'exact-kb-image',
  'image-cropper',
  'qr-toolkit',
  'finance-calc',
  'invoice-generator',
  'bg-remover',
  'json-toolkit',
];

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function loadStoredToolIds(storageKey: string, limit: number): ToolId[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(TOOL_CATALOG.map((t) => t.id));
    return parsed.filter((id): id is ToolId => validIds.has(id)).slice(0, limit);
  } catch {
    return [];
  }
}

function loadToolUsageCounts(): Partial<Record<ToolId, number>> {
  try {
    const raw = localStorage.getItem(TOOL_USAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const validIds = new Set(TOOL_CATALOG.map((t) => t.id));
    const cleaned: Partial<Record<ToolId, number>> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (validIds.has(k as ToolId) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        cleaned[k as ToolId] = Math.floor(v);
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

export function App() {
  const pwa = useMobilePwaInstall();
  const isOnline = useOnlineStatus();
  const [appPreviewOverride] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('app') === '1') {
      try {
        sessionStorage.setItem('bitsflow-app-mode', '1');
      } catch {
        // Ignore storage errors
      }
      return true;
    }
    if (params.get('app') === '0') {
      try {
        sessionStorage.removeItem('bitsflow-app-mode');
      } catch {
        // Ignore storage errors
      }
      return false;
    }
    try {
      return sessionStorage.getItem('bitsflow-app-mode') === '1';
    } catch {
      return false;
    }
  });
  const isAppMode = pwa.isStandalone || appPreviewOverride;

  const [route, setRouteState] = useState<AppRoute>(() =>
    parsePathToRoute(window.location.pathname),
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [homeQuery, setHomeQuery] = useState('');
  const [dirQuery, setDirQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [recentIds, setRecentIds] = useState<ToolId[]>(() =>
    loadStoredToolIds(RECENT_TOOLS_KEY, 4),
  );
  const [favoriteIds, setFavoriteIds] = useState<ToolId[]>(() =>
    loadStoredToolIds(FAVORITE_TOOLS_KEY, 12),
  );
  const [usageCounts, setUsageCounts] = useState<Partial<Record<ToolId, number>>>(
    () => loadToolUsageCounts(),
  );
  const lastTrackedToolRef = useRef<string | null>(null);

  const navigate = (nextRoute: AppRoute, options?: { replace?: boolean }) => {
    setRouteState(nextRoute);
    setCategoriesOpen(false);
    setMobileMenuOpen(false);
    if (nextRoute.kind === 'directory') {
      setDirQuery('');
    }
    const targetPath = routeToPath(nextRoute);
    if (window.location.pathname !== targetPath) {
      if (options?.replace) {
        window.history.replaceState(null, '', targetPath);
      } else {
        window.history.pushState(null, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPopState = () => {
      setRouteState(parsePathToRoute(window.location.pathname));
      setCategoriesOpen(false);
      setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Storage may be disabled in private browsing
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('bf-app-mode', isAppMode);
  }, [isAppMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCategoriesOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setCategoriesOpen(false);
      }
    };
    const onChainOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ targetToolId: ToolId }>).detail;
      if (detail?.targetToolId) {
        openTool(detail.targetToolId);
      }
    };
    window.addEventListener(CHAIN_OPEN_EVENT, onChainOpen);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener(CHAIN_OPEN_EVENT, onChainOpen);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  useEffect(() => {
    if (route.kind !== 'tool') {
      lastTrackedToolRef.current = null;
      return;
    }
    if (lastTrackedToolRef.current === route.toolId) return;
    lastTrackedToolRef.current = route.toolId;

    const currentToolId = route.toolId;
    trackToolEvent('tool_open', currentToolId);
    setUsageCounts((prev) => {
      const next = { ...prev, [currentToolId]: (prev[currentToolId] ?? 0) + 1 };
      try {
        localStorage.setItem(TOOL_USAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [route]);

  const mostUsedBottomTools = useMemo<ToolId[]>(() => {
    const ranked = (Object.entries(usageCounts) as [ToolId, number][])
      .filter(([, count]) => count > 0)
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        const idxA = recentIds.indexOf(a[0]);
        const idxB = recentIds.indexOf(b[0]);
        if (idxA === -1 && idxB === -1) return 0;
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      })
      .map(([id]) => id);

    const out: ToolId[] = [];
    for (const id of [...ranked, ...DEFAULT_BOTTOM_TOOLS]) {
      if (!out.includes(id)) out.push(id);
      if (out.length >= 3) break;
    }
    return out;
  }, [usageCounts, recentIds]);

  const openTool = (toolId: ToolId) => {
    navigate({ kind: 'tool', toolId });
    setRecentIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 4);
      try {
        localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const toggleFavorite = (toolId: ToolId) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(toolId)
        ? prev.filter((id) => id !== toolId)
        : [toolId, ...prev].slice(0, 12);
      try {
        localStorage.setItem(FAVORITE_TOOLS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<ToolCategory, number> = {
      all: TOOL_CATALOG.length,
      pdf: 0,
      image: 0,
      developer: 0,
      text: 0,
      files: 0,
      security: 0,
      calculators: 0,
      productivity: 0,
    };
    for (const tool of TOOL_CATALOG) {
      counts[tool.category]++;
    }
    return counts;
  }, []);

  const filterTools = (list: ToolDefinition[], qRaw: string) => {
    const q = qRaw.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (tool) =>
        tool.name.toLowerCase().includes(q) ||
        tool.shortDesc.toLowerCase().includes(q) ||
        tool.metaTag.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.includes(q)),
    );
  };

  const homeMatches = useMemo(
    () => (homeQuery.trim() ? filterTools(TOOL_CATALOG, homeQuery) : []),
    [homeQuery],
  );

  const dirFilter: ToolCategory =
    route.kind === 'directory' ? route.filter : 'all';

  const dirTools = useMemo(() => {
    const scoped =
      dirFilter === 'all'
        ? TOOL_CATALOG
        : TOOL_CATALOG.filter((t) => t.category === dirFilter);
    return filterTools(scoped, dirQuery);
  }, [dirFilter, dirQuery]);

  const popularTools = useMemo(() => {
    const orderIndex = new Map(POPULAR_TOOL_ORDER.map((id, i) => [id, i]));
    return TOOL_CATALOG.filter((t) => t.popular).sort(
      (a, b) =>
        (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  }, []);

  const favoriteTools = useMemo(
    () =>
      favoriteIds
        .map((id) => TOOL_CATALOG.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [favoriteIds],
  );

  const recentTools = useMemo(
    () =>
      recentIds
        .map((id) => TOOL_CATALOG.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [recentIds],
  );

  const renderToolCard = (tool: ToolDefinition) => {
    const isFav = favoriteIds.includes(tool.id);
    const toolRoute: AppRoute = { kind: 'tool', toolId: tool.id };
    const toolHref = routeToPath(toolRoute);
    return (
      <article
        key={tool.id}
        className="group relative flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-5 text-left transition-[transform,border-color,background-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#5146E5]/70 active:translate-y-0 active:scale-[0.99] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]/75 dark:hover:bg-[#181C2B]"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div
              className={`grid h-10 w-10 place-items-center rounded-lg border transition-transform duration-200 group-hover:scale-105 ${getToolIconBoxClass(tool.id)}`}
            >
              <ToolIcon toolId={tool.id} size={20} />
            </div>
            <div className="relative z-10 flex items-center gap-1.5">
              <span className="text-[11.5px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                {tool.metaTag}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(tool.id);
                }}
                title={isFav ? 'Remove from favorites' : 'Pin to favorites'}
                aria-label={isFav ? `Unpin ${tool.name}` : `Pin ${tool.name}`}
                className={`rounded-md p-1 transition ${
                  isFav
                    ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                    : 'text-[#9CA3AF] opacity-70 hover:bg-[#F7F8FA] hover:text-[#172033] group-hover:opacity-100 dark:hover:bg-[#1B2030] dark:hover:text-white'
                }`}
              >
                <Star size={14} className={isFav ? 'fill-current' : ''} />
              </button>
            </div>
          </div>

          <h3 className="font-heading mt-4 flex items-center gap-2 text-[16px] font-semibold text-[#172033] group-hover:text-[#5146E5] dark:text-white dark:group-hover:text-[#818CF8]">
            <a
              href={toolHref}
              onClick={(e) => onSpaAnchorClick(e, toolRoute, navigate)}
              className="after:absolute after:inset-0 after:content-[''] focus:outline-none"
            >
              {tool.name}
            </a>
            {tool.beta && (
              <span className="relative z-10 shrink-0 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                Beta
              </span>
            )}
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
            {tool.shortDesc}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-[13px] font-medium text-[#5146E5] dark:border-[#23283B] dark:text-[#818CF8]">
          <span>Open tool</span>
          <ArrowRight
            size={15}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </div>
      </article>
    );
  };

  const renderToolWorkspace = (toolId: ToolId) => {
    const toolMeta = TOOL_CATALOG.find((t) => t.id === toolId);
    const goBackToCategory = () =>
      navigate({ kind: 'directory', filter: toolMeta?.category ?? 'all' });
    const isFav = favoriteIds.includes(toolId);

    const renderComponent = () => {
      switch (toolId) {
        case 'merge':
          return <MergePdfTool onBack={goBackToCategory} />;
        case 'split':
          return <SplitPdfTool onBack={goBackToCategory} />;
        case 'compress':
          return <CompressPdfTool onBack={goBackToCategory} />;
        case 'organize':
          return <OrganizePdfTool onBack={goBackToCategory} />;
        case 'pdf-to-img':
          return <PdfToImageTool onBack={goBackToCategory} />;
        case 'img-to-pdf':
          return <ImagesToPdfTool onBack={goBackToCategory} />;
        case 'sign':
          return <SignPdfTool onBack={goBackToCategory} />;
        case 'watermark':
          return <WatermarkTool onBack={goBackToCategory} />;
        case 'metadata':
          return <MetadataTool onBack={goBackToCategory} />;
        case 'document-scanner':
          return <DocumentScannerTool onBack={goBackToCategory} />;
        case 'create-pdf':
          return <CreatePdfTool onBack={goBackToCategory} />;
        case 'pdf-editor':
          return <PdfEditorTool onBack={goBackToCategory} />;
        case 'pdf-to-excel':
          return <PdfToExcelTool onBack={goBackToCategory} />;
        case 'excel-to-pdf':
          return <ExcelToPdfTool onBack={goBackToCategory} />;
        case 'pdf-to-word':
          return <PdfToWordTool onBack={goBackToCategory} />;
        case 'word-to-pdf':
          return <WordToPdfTool onBack={goBackToCategory} />;
        case 'bg-remover':
          return <BgRemoverTool onBack={goBackToCategory} />;
        case 'watermark-remover':
          return <WatermarkRemoverTool onBack={goBackToCategory} />;
        case 'image-ocr':
          return <ImageOcrTool onBack={goBackToCategory} />;
        case 'image-studio':
          return <ImageStudioTool onBack={goBackToCategory} />;
        case 'exact-kb-image':
          return <ExactKbImageTool onBack={goBackToCategory} />;
        case 'image-cropper':
          return <ImageCropperTool onBack={goBackToCategory} />;
        case 'image-exif-cleaner':
          return <ImageExifCleanerTool onBack={goBackToCategory} />;
        case 'image-to-base64':
          return <ImageBase64ColorTool onBack={goBackToCategory} />;
        case 'json-toolkit':
          return <JsonToolkitTool onBack={goBackToCategory} />;
        case 'jwt-decoder':
          return <JwtDecoderTool onBack={goBackToCategory} />;
        case 'base64-url':
          return <Base64UrlTool onBack={goBackToCategory} />;
        case 'regex-tester':
          return <RegexTesterTool onBack={goBackToCategory} />;
        case 'text-diff':
          return <TextDiffTool onBack={goBackToCategory} />;
        case 'hash-uuid':
          return <HashUuidTool onBack={goBackToCategory} />;
        case 'timestamp-converter':
          return <TimestampConverterTool onBack={goBackToCategory} />;
        case 'code-formatter':
          return <CodeFormatterTool onBack={goBackToCategory} />;
        case 'word-counter':
          return <WordCounterTool onBack={goBackToCategory} />;
        case 'case-slug':
          return <CaseSlugTool onBack={goBackToCategory} />;
        case 'text-cleaner':
          return <TextCleanerTool onBack={goBackToCategory} />;
        case 'markdown-preview':
          return <MarkdownPreviewTool onBack={goBackToCategory} />;
        case 'zip-toolkit':
          return <ZipToolkitTool onBack={goBackToCategory} />;
        case 'csv-json':
          return <CsvJsonTool onBack={goBackToCategory} />;
        case 'password-toolkit':
          return <PasswordToolkitTool onBack={goBackToCategory} />;
        case 'text-redactor':
          return <TextRedactorTool onBack={goBackToCategory} />;
        case 'finance-calc':
          return <FinanceCalcTool onBack={goBackToCategory} />;
        case 'utility-calc':
          return <UtilityCalcTool onBack={goBackToCategory} />;
        case 'image-watermark-blur':
          return <ImageWatermarkBlurTool onBack={goBackToCategory} />;
        case 'file-inspector-rename':
          return <FileInspectorRenameTool onBack={goBackToCategory} />;
        case 'aes-file-vault':
          return <AesFileVaultTool onBack={goBackToCategory} />;
        case 'qr-toolkit':
          return <QrToolkitTool onBack={goBackToCategory} />;
        case 'invoice-generator':
          return <InvoiceGeneratorTool onBack={goBackToCategory} />;
        case 'pomodoro-notes':
          return <PomodoroNotesTool onBack={goBackToCategory} />;
        case 'expense-splitter':
          return <ExpenseSplitterTool onBack={goBackToCategory} />;
        default:
          return null;
      }
    };

    return (
      <div>
        {!isAppMode && (
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => toggleFavorite(toolId)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[12px] font-medium transition ${
                isFav
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50'
                  : 'border-[#E5E7EB] bg-white text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
              }`}
            >
              <Star size={13} className={isFav ? 'fill-current' : ''} />
              {isFav ? 'Pinned to favorites' : 'Pin tool'}
            </button>
          </div>
        )}
        <ErrorBoundary
          resetKey={toolId}
          onResetHome={() => navigate({ kind: 'home' })}
        >
          <Suspense
            fallback={
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-10 text-center text-[13px] text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]">
                Loading workspace...
              </div>
            }
          >
            {renderComponent()}
          </Suspense>
        </ErrorBoundary>
        {!isAppMode && toolMeta && (
          <ToolSeoSection tool={toolMeta} onNavigate={navigate} />
        )}
      </div>
    );
  };

  const activeCategoryMeta =
    dirFilter !== 'all'
      ? CATEGORY_SECTIONS.find((c) => c.id === dirFilter)
      : null;

  const activeToolMeta =
    route.kind === 'tool'
      ? TOOL_CATALOG.find((t) => t.id === route.toolId)
      : null;

  const appQuickTools = useMemo(() => {
    const ids: ToolId[] = [
      'document-scanner',
      'merge',
      'exact-kb-image',
      'qr-toolkit',
    ];
    return ids
      .map((id) => TOOL_CATALOG.find((t) => t.id === id))
      .filter((t): t is ToolDefinition => Boolean(t));
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <Seo pageKey={routeToSeoKey(route)} />
      {/* Top Bar: Website Header in browser, Compact Native App Bar when installed */}
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/98 dark:border-[#1E2232] dark:bg-[#090B10]/98">
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 ${
            isAppMode ? 'h-14' : 'h-16'
          }`}
        >
          <div className="flex min-w-0 items-center gap-4 md:gap-6">
            {isAppMode && route.kind !== 'home' ? (
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Back to home"
                  onClick={() =>
                    navigate(
                      route.kind === 'tool' && activeToolMeta
                        ? { kind: 'directory', filter: activeToolMeta.category }
                        : { kind: 'home' },
                    )
                  }
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] transition hover:bg-[#EEF2FF] active:scale-95 dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
                >
                  <ArrowLeft size={17} />
                </button>
                <div className="flex min-w-0 items-center gap-2">
                  {activeToolMeta && (
                    <ToolIcon toolId={activeToolMeta.id} size={18} />
                  )}
                  <span className="font-heading truncate text-[16px] font-bold tracking-tight text-[#172033] dark:text-white">
                    {activeToolMeta
                      ? activeToolMeta.breadcrumbLabel
                      : activeCategoryMeta
                        ? activeCategoryMeta.label
                        : route.kind === 'directory'
                          ? 'All Tools'
                          : 'BitsFlow'}
                  </span>
                  {activeToolMeta?.beta && (
                    <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase leading-none text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                      Beta
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <a
                href="/"
                onClick={(e) => onSpaAnchorClick(e, { kind: 'home' }, navigate)}
                className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap"
              >
                <img
                  src="/logo.png"
                  alt="BitsFlow"
                  className={`${isAppMode ? 'h-8 w-8' : 'h-9 w-9'} shrink-0 object-contain`}
                />
                <div className="flex items-baseline gap-2">
                  <span className="font-heading text-[18px] font-bold tracking-tight text-[#172033] dark:text-white">
                    BitsFlow
                  </span>
                  {!isAppMode && (
                    <span className="hidden text-[12px] font-medium text-[#667085] xl:inline dark:text-[#A1AAC0]">
                      by Grawity
                    </span>
                  )}
                </div>
              </a>
            )}

            <nav
              aria-label="Primary navigation"
              className="hidden shrink-0 items-center gap-1 whitespace-nowrap md:flex"
            >
              <a
                href="/tools"
                onClick={(e) =>
                  onSpaAnchorClick(
                    e,
                    { kind: 'directory', filter: 'all' },
                    navigate,
                  )
                }
                className={`rounded-lg px-3 py-1.5 text-[14px] font-medium transition ${
                  route.kind === 'directory' && dirFilter === 'all'
                    ? 'bg-[#F7F8FA] text-[#5146E5] dark:bg-[#1B2030] dark:text-[#818CF8]'
                    : 'text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
                }`}
              >
                All Tools
              </a>

              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  aria-expanded={categoriesOpen}
                  aria-haspopup="menu"
                  onClick={() => setCategoriesOpen((o) => !o)}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[14px] font-medium transition ${
                    (route.kind === 'directory' && dirFilter !== 'all') ||
                    categoriesOpen
                      ? 'bg-[#F7F8FA] text-[#5146E5] dark:bg-[#1B2030] dark:text-[#818CF8]'
                      : 'text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
                  }`}
                >
                  <span>
                    {activeCategoryMeta
                      ? activeCategoryMeta.label
                      : 'Categories'}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${categoriesOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {categoriesOpen && (
                  <div
                    role="menu"
                    className="bf-pop-in absolute left-0 mt-2 w-72 rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-xl dark:border-[#23283B] dark:bg-[#131620]"
                  >
                    {CATEGORY_SECTIONS.map((sec) => {
                      const active =
                        route.kind === 'directory' && dirFilter === sec.id;
                      const catRoute: AppRoute = {
                        kind: 'directory',
                        filter: sec.id,
                      };
                      return (
                        <a
                          key={sec.id}
                          role="menuitem"
                          href={routeToPath(catRoute)}
                          onClick={(e) =>
                            onSpaAnchorClick(e, catRoute, navigate)
                          }
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] transition ${
                            active
                              ? 'bg-[#5146E5]/10 font-semibold text-[#5146E5] dark:bg-[#6366F1]/20 dark:text-[#818CF8]'
                              : 'font-medium text-[#172033] hover:bg-[#F7F8FA] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                          }`}
                        >
                          <span>{sec.label}</span>
                          <span className="tabular-meta rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-1.5 py-0.5 text-[11px] text-[#667085] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0]">
                            {categoryCounts[sec.id]}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>

              {!isAppMode && (
                <>
                  <a
                    href="/guides"
                    onClick={(e) =>
                      onSpaAnchorClick(e, { kind: 'guides' }, navigate)
                    }
                    className={`rounded-lg px-3 py-1.5 text-[14px] font-medium transition ${
                      route.kind === 'guides'
                        ? 'bg-[#F7F8FA] text-[#5146E5] dark:bg-[#1B2030] dark:text-[#818CF8]'
                        : 'text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
                    }`}
                  >
                    Guides
                  </a>

                  <a
                    href="/privacy"
                    onClick={(e) =>
                      onSpaAnchorClick(e, { kind: 'privacy' }, navigate)
                    }
                    className={`rounded-lg px-3 py-1.5 text-[14px] font-medium transition ${
                      route.kind === 'privacy'
                        ? 'bg-[#F7F8FA] text-[#5146E5] dark:bg-[#1B2030] dark:text-[#818CF8]'
                        : 'text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
                    }`}
                  >
                    Privacy
                  </a>

                  <a
                    href="/about"
                    onClick={(e) =>
                      onSpaAnchorClick(e, { kind: 'about' }, navigate)
                    }
                    className={`rounded-lg px-3 py-1.5 text-[14px] font-medium transition ${
                      route.kind === 'about'
                        ? 'bg-[#F7F8FA] text-[#5146E5] dark:bg-[#1B2030] dark:text-[#818CF8]'
                        : 'text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
                    }`}
                  >
                    About
                  </a>
                </>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            {isAppMode && route.kind === 'tool' && activeToolMeta && (
              <button
                type="button"
                onClick={() => toggleFavorite(activeToolMeta.id)}
                aria-label={
                  favoriteIds.includes(activeToolMeta.id)
                    ? `Unpin ${activeToolMeta.name}`
                    : `Pin ${activeToolMeta.name}`
                }
                title={
                  favoriteIds.includes(activeToolMeta.id)
                    ? 'Pinned to favorites'
                    : 'Pin tool'
                }
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition ${
                  favoriteIds.includes(activeToolMeta.id)
                    ? 'border-amber-300 bg-amber-50 text-amber-600 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50'
                    : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] hover:border-[#9CA3AF] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569] dark:hover:bg-[#1F2538] dark:hover:text-white'
                }`}
              >
                <Star
                  size={16}
                  className={
                    favoriteIds.includes(activeToolMeta.id) ? 'fill-current' : ''
                  }
                />
              </button>
            )}
            {route.kind !== 'home' && route.kind !== 'directory' && (
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Search tools (Ctrl+K)"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] transition hover:border-[#9CA3AF] hover:text-[#172033] sm:hidden dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569] dark:hover:bg-[#1F2538] dark:hover:text-white"
              >
                <Search size={16} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open tool search (Ctrl+K)"
              className="hidden h-9 shrink-0 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-[13px] whitespace-nowrap text-[#667085] transition hover:border-[#9CA3AF] hover:text-[#172033] sm:inline-flex dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569] dark:hover:bg-[#1F2538] dark:hover:text-white"
            >
              <Search size={14} className="shrink-0" />
              <span>Search</span>
              <kbd className="rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#E5E7EB] bg-white text-[#667085] transition-all duration-150 hover:text-[#172033] active:scale-90 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569] dark:hover:bg-[#1F2538] dark:hover:text-white"
            >
              <span className="transition-transform duration-200">
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </span>
            </button>

            <div
              className={`hidden h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium whitespace-nowrap lg:inline-flex ${
                !isOnline
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200'
                  : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#15966A] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
              }`}
            >
              {!isOnline ? (
                <>
                  <WifiOff size={13} className="shrink-0" />
                  <span>Offline Ready</span>
                </>
              ) : (
                <>
                  <Lock size={13} className="shrink-0" />
                  <span>{isAppMode ? 'App Ready' : '100% Local'}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#E5E7EB] bg-white text-[#667085] transition hover:text-[#172033] md:hidden dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569] dark:hover:bg-[#1F2538] dark:hover:text-white"
            >
              <Menu size={18} />
            </button>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 ${
          isAppMode ? 'pt-5 pb-24 md:pb-10' : 'pt-8 pb-20 md:pb-0'
        }`}
      >
        <div key={routeToPath(route)} className="bf-slide-up-fade">
          {route.kind === 'tool' ? (
          renderToolWorkspace(route.toolId)
        ) : route.kind === 'privacy' ? (
          <PrivacyPage onBack={() => navigate({ kind: 'home' })} />
        ) : route.kind === 'about' ? (
          <AboutPage
            onBack={() => navigate({ kind: 'home' })}
            onOpenPrivacy={() => navigate({ kind: 'privacy' })}
            onNavigate={(nextRoute) => navigate(nextRoute)}
          />
        ) : route.kind === 'about-grawity' ? (
          <GrawityPage onNavigate={(nextRoute) => navigate(nextRoute)} />
        ) : route.kind === 'founder' ? (
          <FounderPage onNavigate={(nextRoute) => navigate(nextRoute)} />
        ) : route.kind === 'security' ? (
          <SecurityPage onNavigate={(nextRoute) => navigate(nextRoute)} />
        ) : route.kind === 'terms' ? (
          <TermsPage onNavigate={(nextRoute) => navigate(nextRoute)} />
        ) : route.kind === 'contact' ? (
          <ContactPage onNavigate={(nextRoute) => navigate(nextRoute)} />
        ) : route.kind === 'guides' ? (
          <GuidesPage onNavigate={(nextRoute) => navigate(nextRoute)} />
        ) : route.kind === 'directory' ? (
          /* Dedicated Category Page (/tools/<slug>) OR Full All Tools Directory (/tools) */
          <>
            {!isAppMode && (
              <nav
                aria-label="Breadcrumb"
                className="mb-4 flex flex-wrap items-center gap-1.5 text-[13px] text-[#667085] dark:text-[#A1AAC0]"
              >
                <a
                  href="/"
                  onClick={(e) => onSpaAnchorClick(e, { kind: 'home' }, navigate)}
                  className="font-medium text-[#172033] transition hover:text-[#5146E5] dark:text-[#E5E7EB] dark:hover:text-[#818CF8]"
                >
                  All categories
                </a>
                <ChevronRight size={14} aria-hidden="true" />
                <span className="font-medium text-[#5146E5] dark:text-[#818CF8]">
                  {activeCategoryMeta ? activeCategoryMeta.label : 'All Tools'}
                </span>
              </nav>
            )}

            <section className="mb-7 rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <h1 className="font-heading text-[24px] font-bold tracking-tight text-[#172033] sm:text-[30px] dark:text-white">
                    {activeCategoryMeta
                      ? activeCategoryMeta.title
                      : `All Tools (${TOOL_CATALOG.length})`}
                  </h1>
                  {!isAppMode && (
                    <p className="mt-1.5 max-w-2xl text-[14px] text-[#667085] dark:text-[#A1AAC0]">
                      {activeCategoryMeta
                        ? activeCategoryMeta.subtitle
                        : 'Browse every local-processing PDF, image, developer, text, file, security, calculator, and productivity tool.'}
                    </p>
                  )}
                </div>

                <div className="relative w-full lg:max-w-sm">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#667085] dark:text-[#A1AAC0]"
                  />
                  <input
                    type="text"
                    value={dirQuery}
                    onChange={(e) => setDirQuery(e.target.value)}
                    placeholder={
                      activeCategoryMeta
                        ? `Search ${activeCategoryMeta.label.toLowerCase()}...`
                        : 'Search all tools...'
                    }
                    aria-label="Filter tools in directory"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] py-2.5 pl-10 pr-4 text-[14px] text-[#172033] placeholder:text-[#667085] focus:border-[#5146E5] focus:bg-white focus:ring-2 focus:ring-[#5146E5]/20 focus:outline-none focus-visible:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:placeholder:text-[#A1AAC0] dark:focus:border-[#818CF8] dark:focus:bg-[#090B10] dark:focus:ring-[#818CF8]/25"
                  />
                </div>
              </div>

              {/* Filter pills work in-place on /tools without forcing navigation */}
              <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-4 dark:border-[#23283B]">
                <button
                  type="button"
                  onClick={() =>
                    navigate({ kind: 'directory', filter: 'all' })
                  }
                  className={`tabular-meta rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                    dirFilter === 'all'
                      ? 'bg-[#111827] text-white dark:bg-[#5146E5]'
                      : 'border border-[#E5E7EB] bg-white text-[#667085] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569] dark:hover:bg-[#1F2538] dark:hover:text-white'
                  }`}
                >
                  All ({categoryCounts.all})
                </button>
                {CATEGORY_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() =>
                      navigate({ kind: 'directory', filter: sec.id })
                    }
                    className={`tabular-meta rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                      dirFilter === sec.id
                        ? 'bg-[#111827] text-white dark:bg-[#5146E5]'
                        : 'border border-[#E5E7EB] bg-white text-[#667085] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569] dark:hover:bg-[#1F2538] dark:hover:text-white'
                    }`}
                  >
                    {sec.label} ({categoryCounts[sec.id]})
                  </button>
                ))}
              </div>
            </section>

            {dirTools.length === 0 ? (
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-10 text-center dark:border-[#23283B] dark:bg-[#131620]">
                <p className="text-[14px] font-medium text-[#172033] dark:text-white">
                  No tools match &ldquo;{dirQuery}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => setDirQuery('')}
                  className="mt-3 rounded-lg border border-[#E5E7EB] px-3.5 py-1.5 text-[13px] font-medium text-[#5146E5] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:text-[#818CF8] dark:hover:bg-[#1B2030]"
                >
                  Clear search
                </button>
              </div>
            ) : dirFilter !== 'all' ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {dirTools.map(renderToolCard)}
              </div>
            ) : (
              <div className="space-y-9">
                {CATEGORY_SECTIONS.map((section) => {
                  const sectionTools = dirTools.filter(
                    (t) => t.category === section.id,
                  );
                  if (!sectionTools.length) return null;
                  return (
                    <section key={section.id}>
                      <div className="mb-3.5 flex items-baseline justify-between gap-2">
                        <div>
                          <h2 className="font-heading text-[18px] font-semibold text-[#172033] dark:text-white">
                            {section.title}
                          </h2>
                          <p className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                            {section.subtitle}
                          </p>
                        </div>
                        <span className="tabular-meta hidden text-[12px] font-medium text-[#667085] sm:inline dark:text-[#A1AAC0]">
                          {sectionTools.length} tools
                        </span>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {sectionTools.map(renderToolCard)}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        ) : isAppMode ? (
          /* Streamlined Native-Style App Launcher (No marketing hero or web clutter) */
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#667085] dark:text-[#A1AAC0]"
                />
                <input
                  type="text"
                  value={homeQuery}
                  onChange={(e) => setHomeQuery(e.target.value)}
                  placeholder={`Search ${TOOL_CATALOG.length} offline tools...`}
                  aria-label="Search app tools"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white py-3 pl-10 pr-10 text-[14px] text-[#172033] placeholder:text-[#667085] focus:border-[#5146E5] focus:ring-2 focus:ring-[#5146E5]/20 focus:outline-none dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:placeholder:text-[#A1AAC0] dark:focus:border-[#818CF8]"
                />
                {homeQuery && (
                  <button
                    type="button"
                    onClick={() => setHomeQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#667085] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              {!isOnline && (
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <WifiOff size={14} />
                  <span>Offline Mode</span>
                </div>
              )}
            </div>

            {homeQuery.trim() ? (
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-heading text-[15px] font-semibold text-[#172033] dark:text-white">
                    Results ({homeMatches.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setHomeQuery('')}
                    className="text-[12.5px] font-medium text-[#5146E5] hover:underline dark:text-[#818CF8]"
                  >
                    Clear
                  </button>
                </div>
                {homeMatches.length === 0 ? (
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-[13px] text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]">
                    No tools match &ldquo;{homeQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {homeMatches.map(renderToolCard)}
                  </div>
                )}
              </section>
            ) : (
              <>
                {(favoriteTools.length > 0 || recentTools.length > 0) && (
                  <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
                    <div className="space-y-2.5">
                      {favoriteTools.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#172033] dark:text-white">
                            <Star size={12} className="fill-amber-400 text-amber-500" />
                            Pinned:
                          </span>
                          {favoriteTools.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => openTool(t.id)}
                              className="rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 font-medium text-amber-900 transition hover:border-amber-400 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:border-amber-700"
                            >
                              {t.breadcrumbLabel}
                            </button>
                          ))}
                        </div>
                      )}
                      {recentTools.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#667085] dark:text-[#A1AAC0]">
                            <Clock size={12} />
                            Recent:
                          </span>
                          {recentTools.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => openTool(t.id)}
                              className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 font-medium text-[#172033] transition hover:border-[#5146E5] hover:text-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1B2030] dark:hover:text-[#A5B4FC]"
                            >
                              {t.breadcrumbLabel}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}

                <section>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="font-heading text-[14px] font-semibold text-[#172033] dark:text-white">
                      Quick Launch
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate({ kind: 'directory', filter: 'all' })}
                      className="text-[12px] font-medium text-[#5146E5] hover:underline dark:text-[#818CF8]"
                    >
                      All {TOOL_CATALOG.length} tools →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {appQuickTools.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => openTool(tool.id)}
                        className="group flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-left transition hover:border-[#5146E5]/70 active:scale-[0.98] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]/75 dark:hover:bg-[#181C2B]"
                      >
                        <div
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${getToolIconBoxClass(tool.id)}`}
                        >
                          <ToolIcon toolId={tool.id} size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[13px] font-semibold text-[#172033] dark:text-white">
                              {tool.breadcrumbLabel}
                            </span>
                            {tool.beta && (
                              <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1 py-0.5 text-[9px] font-semibold uppercase leading-none text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                                Beta
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-[#667085] dark:text-[#A1AAC0]">
                            {tool.categoryLabel}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <h2 className="font-heading mb-2.5 text-[14px] font-semibold text-[#172033] dark:text-white">
                    Categories
                  </h2>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {CATEGORY_SECTIONS.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          navigate({ kind: 'directory', filter: cat.id })
                        }
                        className="group flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-left transition hover:border-[#5146E5]/70 active:scale-[0.98] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]/75 dark:hover:bg-[#181C2B]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${getCategoryIconBoxClass(cat.id)}`}
                          >
                            <CategoryBadgeIcon categoryId={cat.id} size={17} />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold text-[#172033] dark:text-white">
                              {cat.label}
                            </div>
                            <div className="tabular-meta text-[11px] text-[#667085] dark:text-[#A1AAC0]">
                              {categoryCounts[cat.id]} tools
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        ) : (
          /* Clean, Short Category-First Discovery Homepage (/) */
          <>
            {/* 1. Compact Hero with Universal Search */}
            <section className="mb-8 rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#282E45] dark:bg-gradient-to-b dark:from-[#171B2A] dark:to-[#12151F] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_16px_38px_-14px_rgba(0,0,0,0.65)]">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#A5B4FC]">
                    BitsFlow · Free Browser Utilities
                  </div>
                  <h1 className="font-heading mt-2 text-[28px] font-bold leading-tight tracking-tight text-[#172033] sm:text-[36px] dark:text-white">
                    What do you want to do today?
                  </h1>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
                    Find the right tool for your task. Free, fast, and private
                    — your files stay on your device.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-[12px] font-medium text-[#667085] dark:text-[#C7D0E4]">
                  <span className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 dark:border-[#2B324A] dark:bg-[#1B2030]">
                    {TOOL_CATALOG.length} tools
                  </span>
                  <span className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 dark:border-[#2B324A] dark:bg-[#1B2030]">
                    100% client-side
                  </span>
                  <span className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 dark:border-[#2B324A] dark:bg-[#1B2030]">
                    No sign-up
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#23283B]">
                <div className="relative flex-1 sm:max-w-lg">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#667085] dark:text-[#A1AAC0]"
                  />
                  <input
                    type="text"
                    value={homeQuery}
                    onChange={(e) => setHomeQuery(e.target.value)}
                    placeholder="Search for a tool (Merge PDF, JSON, Exact KB, GST)..."
                    aria-label="Search for a tool"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] py-2.5 pl-10 pr-16 text-[14px] text-[#172033] placeholder:text-[#667085] focus:border-[#5146E5] focus:bg-white focus:ring-2 focus:ring-[#5146E5]/20 focus:outline-none focus-visible:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:placeholder:text-[#A1AAC0] dark:focus:border-[#818CF8] dark:focus:bg-[#090B10] dark:focus:ring-[#818CF8]/25"
                  />
                  {homeQuery ? (
                    <button
                      type="button"
                      onClick={() => setHomeQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#667085] transition hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPaletteOpen(true)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#667085] transition hover:text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:text-white"
                    >
                      Ctrl K
                    </button>
                  )}
                </div>

                <a
                  href="/tools"
                  onClick={(e) =>
                    onSpaAnchorClick(
                      e,
                      { kind: 'directory', filter: 'all' },
                      navigate,
                    )
                  }
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-4 py-2.5 text-[13px] font-semibold text-[#172033] transition hover:border-[#5146E5] hover:text-[#5146E5] active:scale-[0.98] dark:border-[#2F364E] dark:bg-[#1B2030] dark:text-white dark:hover:border-[#818CF8] dark:hover:bg-[#23293D] dark:hover:text-[#A5B4FC]"
                >
                  Browse all {TOOL_CATALOG.length} tools
                  <ArrowRight size={14} />
                </a>
              </div>
            </section>

            {/* Instant Search Results when user types in hero search */}
            {homeQuery.trim() ? (
              <section className="mb-10">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-heading text-[17px] font-semibold text-[#172033] dark:text-white">
                    Search results ({homeMatches.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setHomeQuery('')}
                    className="text-[12.5px] font-medium text-[#5146E5] hover:underline dark:text-[#818CF8]"
                  >
                    Back to categories
                  </button>
                </div>
                {homeMatches.length === 0 ? (
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-[13px] text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]">
                    No tools match &ldquo;{homeQuery}&rdquo;. Try searching by
                    task like &ldquo;merge&rdquo;, &ldquo;compress&rdquo;, or
                    &ldquo;json&rdquo;.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {homeMatches.map(renderToolCard)}
                  </div>
                )}
              </section>
            ) : (
              <>
                {/* 2. Explore by Category Grid */}
                <section className="mb-9">
                  <div className="mb-3.5 flex items-baseline justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-[18px] font-semibold text-[#172033] dark:text-white">
                        Explore by category
                      </h2>
                      <p className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                        Choose a category to view focused tools for your task.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    {CATEGORY_SECTIONS.map((cat) => {
                      const catRoute: AppRoute = {
                        kind: 'directory',
                        filter: cat.id,
                      };
                      return (
                        <a
                          key={cat.id}
                          href={routeToPath(catRoute)}
                          onClick={(e) =>
                            onSpaAnchorClick(e, catRoute, navigate)
                          }
                          className="group flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-5 text-left transition-[transform,border-color,background-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#5146E5]/70 active:translate-y-0 active:scale-[0.99] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]/75 dark:hover:bg-[#181C2B]"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <div
                                className={`grid h-10 w-10 place-items-center rounded-lg border transition-transform duration-200 group-hover:scale-105 ${getCategoryIconBoxClass(cat.id)}`}
                              >
                                <CategoryBadgeIcon categoryId={cat.id} />
                              </div>
                              <span className="tabular-meta rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-0.5 text-[11.5px] font-medium text-[#667085] dark:border-[#2B324A] dark:bg-[#1B2030] dark:text-[#B4BCD0]">
                                {categoryCounts[cat.id]} tools
                              </span>
                            </div>
                            <h3 className="font-heading mt-3.5 text-[16px] font-semibold text-[#172033] group-hover:text-[#5146E5] dark:text-white dark:group-hover:text-[#A5B4FC]">
                              {cat.label}
                            </h3>
                            <p className="mt-1 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                              {cat.shortSummary}
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-[12.5px] font-medium text-[#5146E5] dark:border-[#23283B] dark:text-[#A5B4FC]">
                            <span>Explore tools</span>
                            <ArrowRight
                              size={14}
                              className="transition-transform group-hover:translate-x-0.5"
                            />
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </section>

                {/* 3. Popular Tools */}
                <section className="mb-8">
                  <div className="mb-3 flex items-center gap-2">
                    <Sparkles
                      size={16}
                      className="text-[#5146E5] dark:text-[#818CF8]"
                    />
                    <h2 className="font-heading text-[17px] font-semibold text-[#172033] dark:text-white">
                      Popular tools
                    </h2>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    {popularTools.map((tool) => {
                      const toolRoute: AppRoute = {
                        kind: 'tool',
                        toolId: tool.id,
                      };
                      return (
                        <a
                          key={tool.id}
                          href={routeToPath(toolRoute)}
                          onClick={(e) =>
                            onSpaAnchorClick(e, toolRoute, navigate)
                          }
                          className="group flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-left transition-[transform,border-color,background-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#5146E5]/70 active:translate-y-0 active:scale-[0.99] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]/75 dark:hover:bg-[#181C2B]"
                        >
                          <div
                            className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition-transform duration-200 group-hover:scale-105 ${getToolIconBoxClass(tool.id)}`}
                          >
                            <ToolIcon toolId={tool.id} size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[13.5px] font-semibold text-[#172033] group-hover:text-[#5146E5] dark:text-white dark:group-hover:text-[#818CF8]">
                                {tool.name}
                              </span>
                              {tool.beta && (
                                <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase leading-none tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                                  Beta
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
                              {tool.categoryLabel}
                            </div>
                          </div>
                          <ArrowRight
                            size={14}
                            className="shrink-0 text-[#9CA3AF] transition-transform group-hover:translate-x-0.5 group-hover:text-[#5146E5] dark:group-hover:text-[#818CF8]"
                          />
                        </a>
                      );
                    })}
                  </div>
                </section>

                {/* 4. Favorites & Recently Used (only when available) */}
                {(favoriteTools.length > 0 || recentTools.length > 0) && (
                  <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 dark:border-[#23283B] dark:bg-[#131620]">
                    <div className="space-y-3">
                      {favoriteTools.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#172033] dark:text-white">
                            <Star
                              size={13}
                              className="fill-amber-400 text-amber-500"
                            />
                            Favorites:
                          </span>
                          {favoriteTools.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => openTool(t.id)}
                              className="rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1 font-medium text-amber-900 transition hover:border-amber-400 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:border-amber-700"
                            >
                              {t.name}
                            </button>
                          ))}
                        </div>
                      )}

                      {recentTools.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#667085] dark:text-[#A1AAC0]">
                            <Clock size={13} />
                            Recently used:
                          </span>
                          {recentTools.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => openTool(t.id)}
                              className="rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 font-medium text-[#172033] transition hover:border-[#5146E5] hover:text-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538] dark:hover:text-[#818CF8]"
                            >
                              {t.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}
                {/* 5. Large Public Visitor Counter Right Above Footer */}
                <AnimatedVisitorCounter />
              </>
            )}
          </>
        )}
        </div>
      </main>

      {!isAppMode && <Footer onNavigate={(nextRoute) => navigate(nextRoute)} />}

      <AppBottomNav
        route={route}
        mostUsedTools={mostUsedBottomTools}
        onNavigate={(nextRoute) => navigate(nextRoute)}
        onOpenTool={openTool}
      />

      <MobileSidebarDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        route={route}
        dirFilter={dirFilter}
        categoryCounts={categoryCounts}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenSearch={() => setPaletteOpen(true)}
        onNavigate={(nextRoute) => navigate(nextRoute)}
        pwa={pwa}
        isAppMode={isAppMode}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectTool={openTool}
      />

      <MobilePwaInstallUi pwa={pwa} />
    </div>
  );
}

export default App;
