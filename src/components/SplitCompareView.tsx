import React, { useRef, useState } from 'react';

interface SplitCompareViewProps {
  leftSrc: string;
  leftAlt: string;
  leftLabel: string;
  rightSrc: string;
  rightAlt: string;
  rightLabel: string;
  maxHeightClass?: string;
  checkerboard?: boolean;
}

/**
 * Pixel-aligned split comparison slider using CSS clip-path on identical
 * image boxes so neither layer stretches or shifts while dragging.
 */
export const SplitCompareView: React.FC<SplitCompareViewProps> = ({
  leftSrc,
  leftAlt,
  leftLabel,
  rightSrc,
  rightAlt,
  rightLabel,
  maxHeightClass = 'max-h-72',
  checkerboard = false,
}) => {
  const [splitPos, setSplitPos] = useState(50);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPos(Math.max(4, Math.min(96, Math.round(pct * 10) / 10)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-white p-2 dark:border-[#23283B] dark:bg-[#131620]">
        <div
          ref={boxRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic capture failures
            }
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) {
              updateFromClientX(e.clientX);
            }
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="relative inline-block max-w-full cursor-ew-resize touch-none select-none overflow-hidden rounded"
          style={
            checkerboard
              ? {
                  backgroundImage:
                    'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                }
              : undefined
          }
        >
          <img
            src={rightSrc}
            alt={rightAlt}
            draggable={false}
            className={`block ${maxHeightClass} w-auto max-w-full object-contain`}
          />
          <img
            src={leftSrc}
            alt={leftAlt}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-[#5146E5] dark:bg-[#6366F1]"
            style={{ left: `${splitPos}%` }}
          >
            <span className="absolute left-1/2 top-1/2 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[#5146E5] text-[11px] font-bold text-white shadow-md dark:border-[#090B10] dark:bg-[#6366F1]">
              ↔
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 text-[11.5px]">
        <span className="tabular-meta font-medium text-[#667085] dark:text-[#A1AAC0]">
          {leftLabel}
        </span>
        <input
          type="range"
          min={4}
          max={96}
          value={Math.round(splitPos)}
          onChange={(e) => setSplitPos(Number(e.target.value))}
          aria-label="Before and after split position"
          className="flex-1 accent-[#5146E5]"
        />
        <span className="tabular-meta font-semibold text-[#15966A] dark:text-emerald-300">
          {rightLabel}
        </span>
      </div>
    </div>
  );
};
