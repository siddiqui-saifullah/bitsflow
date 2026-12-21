import React, { useEffect, useRef, useState } from 'react';
import { Globe } from 'lucide-react';
import {
  formatMilestoneCount,
  readCachedVisitCount,
  refreshLatestVisitorCount,
  syncPublicVisitorCounter,
  VisitorCounterResult,
} from '../utils/visitorCounter';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export const AnimatedVisitorCounter: React.FC = () => {
  const initialCache = readCachedVisitCount();
  const prefersReducedMotion = usePrefersReducedMotion();

  const [state, setState] = useState<VisitorCounterResult | null>(
    initialCache !== null
      ? {
          visits: initialCache,
          previousVisits: initialCache,
          configured: true,
          incremented: false,
          fromCache: true,
        }
      : null,
  );
  const [displayCount, setDisplayCount] = useState<number>(initialCache ?? 0);
  const displayCountRef = useRef<number>(initialCache ?? 0);
  const latestVisitsRef = useRef<number | null>(initialCache);
  const lastRefreshAtRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    let rafId = 0;

    const updateDisplay = (value: number) => {
      displayCountRef.current = value;
      setDisplayCount(value);
    };

    const animateTo = (from: number, to: number) => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (prefersReducedMotion || from === to) {
        updateDisplay(to);
        return;
      }

      const durationMs = Math.abs(to - from) <= 3 ? 520 : 880;
      const startTime = performance.now();

      const tick = (now: number) => {
        if (!active) return;
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = Math.round(from + (to - from) * eased);
        updateDisplay(current);
        if (t < 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      rafId = window.requestAnimationFrame(tick);
    };

    const loadInitial = async () => {
      const res = await syncPublicVisitorCounter();
      if (!active) return;
      lastRefreshAtRef.current = Date.now();
      setState(res);

      if (res.visits !== null) {
        latestVisitsRef.current = res.visits;
        let startFrom: number;
        if (initialCache !== null && res.visits >= initialCache) {
          startFrom = initialCache;
        } else if (res.incremented && res.visits > 0) {
          startFrom = Math.max(0, res.previousVisits ?? res.visits - 1);
        } else if (res.visits >= 1_000_000) {
          startFrom = Math.max(
            0,
            res.visits - Math.min(res.visits, Math.max(3_000_000, Math.floor(res.visits * 0.35))),
          );
        } else if (res.visits >= 1000) {
          startFrom = Math.max(
            0,
            res.visits - Math.min(res.visits, Math.max(4000, Math.floor(res.visits * 0.35))),
          );
        } else {
          startFrom = Math.max(0, res.visits - Math.min(res.visits, 28));
        }

        animateTo(startFrom, res.visits);
      }
    };

    const pullLatest = async () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastRefreshAtRef.current < 4000) return;
      lastRefreshAtRef.current = now;

      const latest = await refreshLatestVisitorCount();
      if (!active || latest === null) return;
      if (latest !== latestVisitsRef.current) {
        const from = displayCountRef.current;
        latestVisitsRef.current = latest;
        setState((prev) => ({
          visits: latest,
          previousVisits: prev?.visits ?? from,
          configured: true,
          incremented: false,
          fromCache: false,
        }));
        animateTo(from, latest);
      }
    };

    void loadInitial();

    const onFocus = () => {
      void pullLatest();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullLatest();
      }
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    const pollTimer = window.setInterval(() => {
      void pullLatest();
    }, 25000);

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearInterval(pollTimer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefersReducedMotion]);

  const hasCount = state?.visits !== null && state?.visits !== undefined;
  const isLoading = state === null && !hasCount;
  const formattedMilestone = hasCount ? formatMilestoneCount(displayCount) : '';
  const finalMilestone = hasCount ? formatMilestoneCount(state!.visits!) : '';
  const milestoneChanged =
    initialCache !== null &&
    hasCount &&
    formatMilestoneCount(initialCache) !== finalMilestone;

  return (
    <section
      aria-label="BitsFlow growth and website visits"
      className="group relative mt-8 overflow-hidden rounded-2xl border border-[#1E2538] bg-[#0B0F1A] p-7 text-white shadow-[0_20px_50px_-18px_rgba(11,15,26,0.55)] transition-colors duration-300 hover:border-[#2DD4BF]/35 sm:p-10 dark:border-[#232A40] dark:bg-[#0D1220] dark:hover:border-[#2DD4BF]/40"
    >
      {/* Subtle blue & teal ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full opacity-35 transition-opacity duration-500 group-hover:opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(45,212,191,0.22) 0%, rgba(79,70,229,0.14) 45%, rgba(11,15,26,0) 75%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full opacity-25 transition-opacity duration-500 group-hover:opacity-40"
        style={{
          background:
            'radial-gradient(circle, rgba(99,102,241,0.22) 0%, rgba(11,15,26,0) 72%)',
        }}
      />

      <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        {/* Left editorial copy */}
        <div className="max-w-lg">
          <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#5EEAD4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" aria-hidden="true" />
            Growing Together
          </div>

          <h2 className="font-heading mt-3 text-[24px] font-bold tracking-tight text-white sm:text-[30px]">
            BitsFlow is growing.
          </h2>

          <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#94A3B8]">
            More visits. More possibilities. A simpler digital experience.
          </p>
        </div>

        {/* Right large social-proof count */}
        <div className="flex items-center gap-5 md:flex-col md:items-end md:text-right">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#1E293B] bg-[#111827] text-[#5EEAD4] transition-transform duration-300 group-hover:scale-105">
            <Globe size={22} strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div>
            {isLoading ? (
              <div
                aria-live="polite"
                className="font-heading tabular-meta text-[46px] font-extrabold leading-none tracking-tight text-[#475569] sm:text-[62px]"
              >
                ···
              </div>
            ) : hasCount ? (
              <div
                key={milestoneChanged ? finalMilestone : 'milestone-steady'}
                aria-label={`${finalMilestone} website visits so far`}
                className={`font-heading tabular-meta text-[48px] font-extrabold leading-none tracking-tight text-white sm:text-[64px] ${
                  milestoneChanged ? 'bf-pop-in' : ''
                }`}
              >
                {formattedMilestone}
              </div>
            ) : (
              <div className="font-heading text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[32px]">
                Open &amp; Free
              </div>
            )}

            <p className="mt-2.5 text-[14px] font-medium text-[#CBD5E1]">
              {hasCount ? 'Website visits so far' : 'Built for everyone'}
            </p>
            {hasCount && (
              <p className="mt-0.5 text-[12px] text-[#64748B]">Since launch</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
