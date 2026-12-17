export interface DeviceEnvInput {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
  innerWidth: number;
  innerHeight: number;
  hasCoarsePointer: boolean;
  hasFinePointer?: boolean;
  userAgentDataMobile?: boolean;
  isStandalone?: boolean;
  isInstalled?: boolean;
}

const EXCLUDED_TABLET_RE = /iPad|Tablet|PlayBook|Silk/i;
const DESKTOP_OS_RE = /Windows NT|X11;\s*(?:Linux|Ubuntu)|CrOS/i;
const PHONE_UA_RE = /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Mobile Safari/i;
const ANDROID_TABLET_RE = /Android(?!.*Mobile)/i;

/**
 * Returns true strictly for handheld mobile phones (Android phones / iPhone / iPod)
 * and explicitly excludes desktops, laptops (including touch laptops), iPads, and Android tablets.
 */
export function isPhoneOnlyDevice(env: DeviceEnvInput): boolean {
  if (env.isStandalone || env.isInstalled) return false;

  const ua = env.userAgent || '';
  const shortestSide = Math.min(env.innerWidth, env.innerHeight);

  if (EXCLUDED_TABLET_RE.test(ua)) return false;

  // iPadOS Safari reports Macintosh UA with touch points and tablet viewport
  if (/Macintosh/i.test(ua) && !/iPhone|iPod/i.test(ua)) {
    return false;
  }

  // Android UA without "Mobile" represents tablets unless explicitly a narrow phone
  if (ANDROID_TABLET_RE.test(ua) && !env.userAgentDataMobile) {
    return false;
  }

  // Desktop/laptop browsers (even resized narrow or with a laptop touchscreen)
  if (DESKTOP_OS_RE.test(ua) && !PHONE_UA_RE.test(ua)) {
    return false;
  }

  const hasPhoneSignal =
    env.userAgentDataMobile === true ||
    PHONE_UA_RE.test(ua) ||
    (env.hasCoarsePointer && !env.hasFinePointer && shortestSide <= 540);

  if (!hasPhoneSignal) return false;

  // Keep landscape phones eligible while rejecting large tablet screens
  return shortestSide <= 600;
}

export function isIosPhoneDevice(env: Pick<DeviceEnvInput, 'userAgent'>): boolean {
  return /iPhone|iPod/i.test(env.userAgent || '');
}

export function readDeviceEnv(): DeviceEnvInput {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      innerWidth: 1280,
      innerHeight: 800,
      hasCoarsePointer: false,
      hasFinePointer: true,
      isStandalone: false,
    };
  }

  const nav = navigator as Navigator & {
    standalone?: boolean;
    userAgentData?: { mobile?: boolean };
  };

  const isStandalone =
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: minimal-ui)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: window-controls-overlay)').matches) ||
    nav.standalone === true;

  return {
    userAgent: nav.userAgent || '',
    platform: nav.platform || '',
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    hasCoarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    hasFinePointer: window.matchMedia?.('(pointer: fine)').matches ?? false,
    userAgentDataMobile: nav.userAgentData?.mobile,
    isStandalone,
  };
}

export async function checkRelatedInstalledApps(): Promise<boolean> {
  try {
    const nav = navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; url?: string }>>;
    };
    if (typeof nav.getInstalledRelatedApps !== 'function') return false;
    const apps = await nav.getInstalledRelatedApps();
    return Array.isArray(apps) && apps.length > 0;
  } catch {
    return false;
  }
}
