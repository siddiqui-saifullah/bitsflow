import React from 'react';
import { Grid2x2, Home, Scan, Search } from 'lucide-react';
import { ToolId } from '../types/tools';
import { AppRoute } from './Footer';

interface AppBottomNavProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenTool: (toolId: ToolId) => void;
  onOpenSearch: () => void;
}

/**
 * Native-style bottom navigation bar rendered inside installed PWA app mode
 * on mobile/compact screens, replacing website headers/footers.
 */
export const AppBottomNav: React.FC<AppBottomNavProps> = ({
  route,
  onNavigate,
  onOpenTool,
  onOpenSearch,
}) => {
  const isHome = route.kind === 'home';
  const isTools =
    route.kind === 'directory' ||
    (route.kind === 'tool' && route.toolId !== 'document-scanner');
  const isScanner =
    route.kind === 'tool' && route.toolId === 'document-scanner';

  const tabClass = (active: boolean) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition active:scale-95 ${
      active
        ? 'text-[#5146E5] dark:text-[#A5B4FC]'
        : 'text-[#667085] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white'
    }`;

  return (
    <nav
      aria-label="App navigation"
      className="bf-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E7EB] bg-white md:hidden dark:border-[#23283B] dark:bg-[#0F131E]"
    >
      <div className="mx-auto flex h-14 max-w-lg items-center justify-around px-2">
        <button
          type="button"
          onClick={() => onNavigate({ kind: 'home' })}
          className={tabClass(isHome)}
        >
          <Home size={19} strokeWidth={isHome ? 2.25 : 1.75} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ kind: 'directory', filter: 'all' })}
          className={tabClass(isTools)}
        >
          <Grid2x2 size={19} strokeWidth={isTools ? 2.25 : 1.75} />
          <span>Tools</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTool('document-scanner')}
          className={tabClass(isScanner)}
        >
          <Scan size={19} strokeWidth={isScanner ? 2.25 : 1.75} />
          <span>Scanner</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className={tabClass(false)}
        >
          <Search size={19} strokeWidth={1.75} />
          <span>Search</span>
        </button>
      </div>
    </nav>
  );
};
