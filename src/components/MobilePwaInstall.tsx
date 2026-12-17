import React, { useCallback, useEffect, useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import {
  checkRelatedInstalledApps,
  isIosPhoneDevice,
  isPhoneOnlyDevice,
  readDeviceEnv,
} from '../utils/pwa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'bitsflow-pwa-banner-dismissed-at';
const INSTALLED_KEY = 'bitsflow-pwa-installed';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function wasRecentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function readPersistedInstalled(): boolean {
  try {
    return window.localStorage.getItem(INSTALLED_KEY) === '1';
  } catch {
    return false;
  }
}

function writePersistedInstalled(installed: boolean): void {
  try {
    if (installed) {
      window.localStorage.setItem(INSTALLED_KEY, '1');
    } else {
      window.localStorage.removeItem(INSTALLED_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface MobilePwaState {
  isPhone: boolean;
  isIosPhone: boolean;
  isStandalone: boolean;
  isInstalled: boolean;
  canNativeInstall: boolean;
  showMenuInstallOption: boolean;
  showFloatingBanner: boolean;
  guideOpen: boolean;
  triggerInstall: () => Promise<void>;
  dismissBanner: () => void;
  markAlreadyInstalled: () => void;
  closeGuide: () => void;
}

export function useMobilePwaInstall(): MobilePwaState {
  const [env, setEnv] = useState(() => readDeviceEnv());
  const [persistedInstalled, setPersistedInstalled] = useState(() =>
    readPersistedInstalled(),
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(() =>
    wasRecentlyDismissed(),
  );
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const next = readDeviceEnv();
      setEnv(next);
      if (next.isStandalone) {
        writePersistedInstalled(true);
        setPersistedInstalled(true);
      }
    };

    refresh();

    let cancelled = false;
    void checkRelatedInstalledApps().then((installed) => {
      if (!cancelled && installed) {
        writePersistedInstalled(true);
        setPersistedInstalled(true);
      }
    });

    const standaloneMedia = window.matchMedia?.('(display-mode: standalone)');
    standaloneMedia?.addEventListener?.('change', refresh);
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);

    const onBeforeInstallPrompt = (event: Event) => {
      // Suppress automatic desktop browser install prompts; firing also means not currently installed
      event.preventDefault();
      writePersistedInstalled(false);
      setPersistedInstalled(false);
      const current = readDeviceEnv();
      if (isPhoneOnlyDevice({ ...current, isInstalled: false })) {
        setDeferredPrompt(event as BeforeInstallPromptEvent);
      }
    };

    const onAppInstalled = () => {
      writePersistedInstalled(true);
      setPersistedInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
      setBannerDismissed(true);
      refresh();
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      cancelled = true;
      standaloneMedia?.removeEventListener?.('change', refresh);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const isStandalone = Boolean(env.isStandalone);
  const isInstalled = isStandalone || persistedInstalled;
  const isPhone = isPhoneOnlyDevice({ ...env, isInstalled });
  const isIosPhone = isPhone && isIosPhoneDevice(env);
  const canNativeInstall = Boolean(isPhone && !isInstalled && deferredPrompt);
  const isAndroidChromium =
    isPhone &&
    !isIosPhone &&
    /Chrome|EdgA|SamsungBrowser|OPR|Brave/i.test(env.userAgent);

  // On Android Chromium browsers, Chrome withholds beforeinstallprompt whenever already installed,
  // so require native prompt readiness instead of showing a stale menu install button.
  const showMenuInstallOption =
    isPhone &&
    !isInstalled &&
    (isIosPhone || canNativeInstall || !isAndroidChromium);
  const showFloatingBanner =
    isPhone && !isInstalled && !bannerDismissed && (canNativeInstall || isIosPhone);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, []);

  const markAlreadyInstalled = useCallback(() => {
    writePersistedInstalled(true);
    setPersistedInstalled(true);
    setDeferredPrompt(null);
    setBannerDismissed(true);
    setGuideOpen(false);
  }, []);

  const triggerInstall = useCallback(async () => {
    if (!isPhone || isInstalled) return;
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        writePersistedInstalled(true);
        setPersistedInstalled(true);
        setDeferredPrompt(null);
        setBannerDismissed(true);
      }
      return;
    }
    setGuideOpen(true);
  }, [deferredPrompt, isInstalled, isPhone]);

  const closeGuide = useCallback(() => setGuideOpen(false), []);

  return {
    isPhone,
    isIosPhone,
    isStandalone,
    isInstalled,
    canNativeInstall,
    showMenuInstallOption,
    showFloatingBanner,
    guideOpen,
    triggerInstall,
    dismissBanner,
    markAlreadyInstalled,
    closeGuide,
  };
}

interface MobilePwaInstallUiProps {
  pwa: MobilePwaState;
}

export const MobilePwaInstallUi: React.FC<MobilePwaInstallUiProps> = ({ pwa }) => {
  if (!pwa.isPhone || pwa.isInstalled) return null;

  return (
    <>
      {pwa.showFloatingBanner && (
        <div
          role="region"
          aria-label="Install BitsFlow mobile app"
          className="fixed inset-x-3 bottom-3 z-40 rounded-2xl border border-[#E5E7EB] bg-white/95 p-3 shadow-xl backdrop-blur-md md:hidden dark:border-[#253045] dark:bg-[#111827]/95"
        >
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="BitsFlow"
              className="h-10 w-10 shrink-0 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-1 object-contain dark:border-[#253045] dark:bg-[#0B1120]"
            />
            <div className="min-w-0 flex-1">
              <div className="font-heading truncate text-[13.5px] font-bold text-[#172033] dark:text-white">
                Get BitsFlow App
              </div>
              <div className="truncate text-[11.5px] text-[#667085] dark:text-[#9CA3AF]">
                Use PDF &amp; tools offline from your home screen
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void pwa.triggerInstall();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#5146E5] px-3 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4338CA]"
            >
              <Download size={14} />
              Install
            </button>
            <button
              type="button"
              onClick={pwa.dismissBanner}
              aria-label="Dismiss install prompt"
              className="rounded-lg p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#9CA3AF] dark:hover:bg-[#1A2234] dark:hover:text-white"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {pwa.guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install BitsFlow on your phone"
          onClick={pwa.closeGuide}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/60 p-3 backdrop-blur-[2px] md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl dark:border-[#253045] dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.png"
                  alt="BitsFlow"
                  className="h-10 w-10 shrink-0 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-1 object-contain dark:border-[#253045] dark:bg-[#0B1120]"
                />
                <div>
                  <h2 className="font-heading text-[16px] font-bold text-[#172033] dark:text-white">
                    Install BitsFlow App
                  </h2>
                  <p className="text-[12px] text-[#667085] dark:text-[#9CA3AF]">
                    Add BitsFlow to your phone&apos;s home screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={pwa.closeGuide}
                aria-label="Close install instructions"
                className="rounded-lg p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#9CA3AF] dark:hover:bg-[#1A2234] dark:hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {pwa.isIosPhone ? (
              <ol className="mt-4 space-y-2.5 text-[13px] text-[#172033] dark:text-[#E5E7EB]">
                <li className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 dark:border-[#253045] dark:bg-[#0B1120]">
                  <Share size={17} className="shrink-0 text-[#5146E5] dark:text-[#818CF8]" />
                  <span>
                    1. Tap the <strong>Share</strong> icon in your browser toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 dark:border-[#253045] dark:bg-[#0B1120]">
                  <PlusSquare
                    size={17}
                    className="shrink-0 text-[#5146E5] dark:text-[#818CF8]"
                  />
                  <span>
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-[13px] text-[#172033] dark:text-[#E5E7EB]">
                <li className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 dark:border-[#253045] dark:bg-[#0B1120]">
                  <MoreVertical
                    size={17}
                    className="shrink-0 text-[#5146E5] dark:text-[#818CF8]"
                  />
                  <span>
                    1. Tap your browser menu icon in the top-right corner.
                  </span>
                </li>
                <li className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 dark:border-[#253045] dark:bg-[#0B1120]">
                  <Smartphone
                    size={17}
                    className="shrink-0 text-[#5146E5] dark:text-[#818CF8]"
                  />
                  <span>
                    2. Select <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={pwa.closeGuide}
                className="w-full rounded-lg bg-[#5146E5] py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#4338CA]"
              >
                Got it
              </button>
              <button
                type="button"
                onClick={pwa.markAlreadyInstalled}
                className="w-full rounded-lg border border-[#E5E7EB] py-2 text-[12.5px] font-medium text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#253045] dark:text-[#9CA3AF] dark:hover:bg-[#1A2234] dark:hover:text-white"
              >
                Already downloaded — don&apos;t show again
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
