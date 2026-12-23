import React, { useMemo, useState } from 'react';
import { ToolHeader } from '../components/ToolHeader';
import { computeTextStats } from '../utils/devTextUtils';

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0s';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem ? `${mins}m ${rem}s` : `${mins}m`;
}

export const WordCounterTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [text, setText] = useState(
    'BitsFlow keeps your documents, images, and text on your own device.\n\nPaste an essay, blog post, or notes here to measure word count, reading time, and repeated keywords locally.',
  );

  const stats = useMemo(() => computeTextStats(text), [text]);

  return (
    <div>
      <ToolHeader
        toolId="word-counter"
        categoryLabel="Text Tools"
        breadcrumbLabel="Word Counter"
        title="Word, Character & Readability Checker"
        description="Measure words, exact characters, social/SEO limits, Flesch readability ease, reading/speaking time, and top repeated keywords locally."
        onBack={onBack}
        onReset={() => setText('')}
        hasContent={text.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Words', val: stats.words },
            { label: 'Characters', val: stats.characters },
            { label: 'No spaces', val: stats.charactersNoSpaces },
            { label: 'Sentences', val: stats.sentences },
            { label: 'Paragraphs', val: stats.paragraphs },
            { label: 'Reading time', val: formatDuration(stats.readingTimeSec) },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-center dark:border-[#23283B] dark:bg-[#090B10]"
            >
              <div className="tabular-meta text-[20px] font-bold text-[#172033] dark:text-white">
                {card.val}
              </div>
              <div className="text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                {card.label}
              </div>
            </div>
          ))}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          placeholder="Type or paste your text here..."
          className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 text-[14px] leading-relaxed text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#172033] dark:text-white">
                Flesch Readability Check
              </span>
              <span className="tabular-meta font-bold text-[#5146E5] dark:text-[#A5B4FC]">
                {stats.readabilityScore !== null
                  ? `${stats.readabilityScore}/100`
                  : '—'}
              </span>
            </div>
            <div className="mt-1 text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
              {stats.readabilityLabel} · Avg {stats.avgWordsPerSentence}{' '}
              words/sentence
            </div>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="text-[12px] font-semibold text-[#172033] dark:text-white">
              Character Limit Targets
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
              {[
                { label: 'SEO Title', limit: 60 },
                { label: 'Meta Desc', limit: 160 },
                { label: 'X / Post', limit: 280 },
                { label: 'LinkedIn', limit: 3000 },
              ].map((target) => {
                const over = stats.characters > target.limit;
                return (
                  <span
                    key={target.label}
                    className={`tabular-meta rounded border px-2 py-0.5 font-medium ${
                      over
                        ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300'
                        : 'border-[#E5E7EB] bg-white text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]'
                    }`}
                  >
                    {target.label}: {stats.characters}/{target.limit}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
          <span className="tabular-meta">
            Lines: {stats.lines} · Speaking time (~135 wpm):{' '}
            {formatDuration(stats.speakingTimeSec)}
          </span>
          {stats.topWords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[#172033] dark:text-white">
                Top words:
              </span>
              {stats.topWords.map((w) => (
                <span
                  key={w.word}
                  className="tabular-meta rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-0.5 text-[11px] dark:border-[#23283B] dark:bg-[#090B10]"
                >
                  {w.word} ({w.count})
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
