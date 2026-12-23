import React from 'react';
import { Grid2x2, Home } from 'lucide-react';
import { TOOL_CATALOG, ToolDefinition, ToolId } from '../types/tools';
import { AppRoute } from './Footer';
import { ToolIcon } from './ToolIcon';

interface AppBottomNavProps {
  route: AppRoute;
  mostUsedTools: ToolId[];
  onNavigate: (route: AppRoute) => void;
  onOpenTool: (toolId: ToolId) => void;
}

const COMPACT_NAV_LABELS: Partial<Record<ToolId, string>> = {
  'document-scanner': 'Scanner',
  'exact-kb-image': 'Exact KB',
  'create-pdf': 'Create PDF',
  'json-toolkit': 'JSON',
  'qr-toolkit': 'QR Tools',
  'finance-calc': 'GST / EMI',
  'utility-calc': 'Calc',
  'invoice-generator': 'Invoice',
  'image-studio': 'Img Studio',
  'image-cropper': 'Crop',
  'bg-remover': 'BG Remove',
  'watermark-remover': 'Clean Mark',
  'image-ocr': 'Image OCR',
  'zip-toolkit': 'ZIP',
};

function getCompactToolLabel(tool: ToolDefinition): string {
  return COMPACT_NAV_LABELS[tool.id] || tool.breadcrumbLabel;
}

/**
 * Mobile bottom navigation bar: keeps Home & All Tools anchored while surfacing
 * each user's 3 most frequently used tools dynamically for one-tap access.
 */
export const AppBottomNav: React.FC<AppBottomNavProps> = ({
  route,
  mostUsedTools,
  onNavigate,
  onOpenTool,
}) => {
  const quickTools = mostUsedTools
    .map((id) => TOOL_CATALOG.find((t) => t.id === id))
    .filter((t): t is ToolDefinition => Boolean(t))
    .slice(0, 3);

  const quickToolIds = new Set(quickTools.map((t) => t.id));
  const isHome = route.kind === 'home';
  const isTools =
    route.kind === 'directory' ||
    (route.kind === 'tool' && !quickToolIds.has(route.toolId));

  const tabClass = (active: boolean) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[10.5px] font-medium transition active:scale-95 ${
      active
        ? 'text-[#5146E5] dark:text-[#A5B4FC]'
        : 'text-[#667085] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white'
    }`;

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="bf-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E7EB] bg-white md:hidden dark:border-[#23283B] dark:bg-[#0F131E]"
    >
      <div className="mx-auto flex h-14 max-w-lg items-center justify-around px-1">
        <button
          type="button"
          onClick={() => onNavigate({ kind: 'home' })}
          className={tabClass(isHome)}
        >
          <Home size={18} strokeWidth={isHome ? 2.25 : 1.75} />
          <span className="truncate">Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ kind: 'directory', filter: 'all' })}
          className={tabClass(isTools)}
        >
          <Grid2x2 size={18} strokeWidth={isTools ? 2.25 : 1.75} />
          <span className="truncate">All Tools</span>
        </button>

        {quickTools.map((tool) => {
          const active = route.kind === 'tool' && route.toolId === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onOpenTool(tool.id)}
              title={tool.name}
              className={tabClass(active)}
            >
              <ToolIcon toolId={tool.id} size={18} />
              <span className="max-w-full truncate">
                {getCompactToolLabel(tool)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
