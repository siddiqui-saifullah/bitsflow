import React, { useEffect } from 'react';
import {
  Grid2x2,
  Home,
  Info,
  Lock,
  Moon,
  Search,
  Shield,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { CATEGORY_SECTIONS, ToolCategory } from '../types/tools';
import { AppRoute } from './Footer';
import { MobilePwaState } from './MobilePwaInstall';
import { CategoryBadgeIcon } from './ToolIcon';

interface MobileSidebarDrawerProps {
  open: boolean;
  onClose: () => void;
  route: AppRoute;
  dirFilter: ToolCategory;
  categoryCounts: Record<ToolCategory, number>;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNavigate: (route: AppRoute) => void;
  pwa: MobilePwaState;
  isAppMode?: boolean;
}

/**
 * Animated right-edge slide-in navigation drawer rendered for small/mobile screens.
 */
export const MobileSidebarDrawer: React.FC<MobileSidebarDrawerProps> = ({
  open,
  onClose,
  route,
  dirFilter,
  categoryCounts,
  theme,
  onToggleTheme,
  onOpenSearch,
  onNavigate,
  pwa,
  isAppMode = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const navigateAndClose = (nextRoute: AppRoute) => {
    onNavigate(nextRoute);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
      aria-hidden={!open}
      className={`fixed inset-0 z-50 md:hidden transition-[visibility] duration-200 ${
        open
          ? 'visible pointer-events-auto'
          : 'invisible pointer-events-none'
      }`}
    >
      {/* Dimmed backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-[#090B10]/65 transition-opacity duration-200 ease-out ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Sliding right sidebar panel */}
      <aside
        className={`will-change-transform absolute inset-y-0 right-0 flex w-[min(86vw,320px)] flex-col border-l border-[#E5E7EB] bg-white shadow-2xl transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] dark:border-[#23283B] dark:bg-[#131620] ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E5E7EB] px-4 dark:border-[#23283B]">
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={() => navigateAndClose({ kind: 'home' })}
            className="flex items-center gap-2.5 text-left"
          >
            <img
              src="/logo.png"
              alt="BitsFlow"
              className="h-8 w-8 shrink-0 object-contain"
            />
            <div>
              <div className="font-heading text-[16px] font-bold leading-tight text-[#172033] dark:text-white">
                BitsFlow
              </div>
              <div className="text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                {isAppMode ? 'Installed App · Offline Ready' : 'by Grawity · 100% Local'}
              </div>
            </div>
          </button>

          <button
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={onClose}
            aria-label="Close navigation menu"
            className="grid h-9 w-9 place-items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] transition hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
          >
            <X size={17} />
          </button>
        </div>

        {/* Quick Search Trigger */}
        <div className="border-b border-[#E5E7EB] px-4 py-3 dark:border-[#23283B]">
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={() => {
              onClose();
              onOpenSearch();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2.5 text-left text-[13px] text-[#667085] transition hover:border-[#5146E5] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538] dark:hover:text-white"
          >
            <Search size={15} className="shrink-0" />
            <span className="flex-1 truncate">Search all {categoryCounts.all} tools...</span>
          </button>
        </div>

        {/* Scrollable Navigation Links */}
        <nav
          aria-label="Sidebar categories"
          className="flex-1 overflow-y-auto px-3 py-3"
        >
          <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#A1AAC0]">
            Workspace
          </div>
          <div className="space-y-1">
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => navigateAndClose({ kind: 'home' })}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition ${
                route.kind === 'home'
                  ? 'bg-[#5146E5]/10 font-semibold text-[#5146E5] dark:bg-[#6366F1]/20 dark:text-[#818CF8]'
                  : 'text-[#172033] hover:bg-[#F7F8FA] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Home size={16} />
                Home
              </span>
            </button>

            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() =>
                navigateAndClose({ kind: 'directory', filter: 'all' })
              }
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition ${
                route.kind === 'directory' && dirFilter === 'all'
                  ? 'bg-[#5146E5]/10 font-semibold text-[#5146E5] dark:bg-[#6366F1]/20 dark:text-[#818CF8]'
                  : 'text-[#172033] hover:bg-[#F7F8FA] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Grid2x2 size={16} />
                All Tools
              </span>
              <span className="tabular-meta rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-0.5 text-[11px] text-[#667085] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0]">
                {categoryCounts.all}
              </span>
            </button>
          </div>

          <div className="mt-4 px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#A1AAC0]">
            Categories
          </div>
          <div className="space-y-1">
            {CATEGORY_SECTIONS.map((sec) => {
              const active =
                route.kind === 'directory' && dirFilter === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() =>
                    navigateAndClose({ kind: 'directory', filter: sec.id })
                  }
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors duration-150 active:scale-[0.98] ${
                    active
                      ? 'bg-[#5146E5]/10 font-semibold text-[#5146E5] dark:bg-[#6366F1]/20 dark:text-[#818CF8]'
                      : 'text-[#172033] hover:bg-[#F7F8FA] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <CategoryBadgeIcon
                      categoryId={sec.id}
                      size={16}
                      className={
                        active
                          ? 'text-[#5146E5] dark:text-[#818CF8]'
                          : 'text-[#667085] dark:text-[#A1AAC0]'
                      }
                    />
                    {sec.label}
                  </span>
                  <span className="tabular-meta rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-0.5 text-[11px] text-[#667085] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0]">
                    {categoryCounts[sec.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Drawer Footer */}
        <div className="shrink-0 space-y-2.5 border-t border-[#E5E7EB] bg-[#F7F8FA]/60 px-4 py-3.5 dark:border-[#23283B] dark:bg-[#090B10]/60">
          {!isAppMode ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => navigateAndClose({ kind: 'privacy' })}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-[12.5px] font-medium transition ${
                  route.kind === 'privacy'
                    ? 'border-[#5146E5] bg-[#5146E5]/10 text-[#5146E5] dark:border-[#818CF8] dark:text-[#818CF8]'
                    : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                }`}
              >
                <Shield size={14} />
                Privacy
              </button>
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => navigateAndClose({ kind: 'about' })}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-[12.5px] font-medium transition ${
                  route.kind === 'about'
                    ? 'border-[#5146E5] bg-[#5146E5]/10 text-[#5146E5] dark:border-[#818CF8] dark:text-[#818CF8]'
                    : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                }`}
              >
                <Info size={14} />
                About
              </button>
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#E5E7EB] bg-white text-[#667085] transition hover:text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
              >
                {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
              </button>
            </div>
          ) : (
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={onToggleTheme}
              className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12.5px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
            >
              <span>Appearance</span>
              <span className="inline-flex items-center gap-1.5 text-[#667085] dark:text-[#A1AAC0]">
                {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                {theme === 'light' ? 'Light' : 'Dark'}
              </span>
            </button>
          )}

          {pwa.showMenuInstallOption && (
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => {
                onClose();
                void pwa.triggerInstall();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-3 py-2.5 text-[13px] font-semibold text-white transition-all duration-150 hover:bg-[#4338CA] active:scale-[0.98]"
            >
              <Smartphone size={15} />
              Install BitsFlow App
            </button>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#15966A] dark:text-[#34D399]">
            <Lock size={11} />
            <span>Processed locally in your browser</span>
          </div>
        </div>
      </aside>
    </div>
  );
};
