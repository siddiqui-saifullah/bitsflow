import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { downloadBlob } from '../utils/format';

interface TaskItem {
  id: string;
  text: string;
  done: boolean;
}

const NOTES_KEY = 'bitsflow-notes-pad';
const TASKS_KEY = 'bitsflow-todo-list';

function playCompletionBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Audio playback may require user gesture
  }
}

export const PomodoroNotesTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [mode, setMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const raw = localStorage.getItem(TASKS_KEY);
      if (!raw) {
        return [
          { id: '1', text: 'Merge project PDFs', done: true },
          { id: '2', text: 'Review exported files', done: false },
        ];
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is TaskItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as TaskItem).id === 'string' &&
          typeof (item as TaskItem).text === 'string' &&
          typeof (item as TaskItem).done === 'boolean',
      );
    } catch {
      return [];
    }
  });
  const [newTask, setNewTask] = useState('');
  const [notes, setNotes] = useState(() => {
    try {
      return (
        localStorage.getItem(NOTES_KEY) ??
        'Quick scratchpad — autosaved locally in your browser.'
      );
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota/private mode errors
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, notes);
    } catch {
      // Ignore storage quota/private mode errors
    }
  }, [notes]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playCompletionBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const switchTimer = (next: 'focus' | 'short' | 'long') => {
    setMode(next);
    setRunning(false);
    setSecondsLeft(next === 'focus' ? 25 * 60 : next === 'short' ? 5 * 60 : 15 * 60);
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTask.trim();
    if (!trimmed) return;
    setTasks((prev) => [
      ...prev,
      { id: String(Date.now()), text: trimmed, done: false },
    ]);
    setNewTask('');
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div>
      <ToolHeader
        toolId="pomodoro-notes"
        categoryLabel="Productivity"
        breadcrumbLabel="Pomodoro & Notes"
        title="Pomodoro Timer, Checklist & Notes Pad"
        description="Stay focused with a 25/5/15 Pomodoro timer, task checklist, and local autosaving notes with one-click export."
        onBack={onBack}
      />

      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-[12px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        Notes and tasks are saved in local browser storage only (not cloud
        storage). Export regularly if you clear browser data.
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Pomodoro */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-4 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="flex gap-1.5">
            {(
              [
                { id: 'focus', label: 'Focus 25m' },
                { id: 'short', label: 'Break 5m' },
                { id: 'long', label: 'Long 15m' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTimer(t.id)}
                className={`flex-1 rounded-lg py-1.5 text-[12px] font-medium transition ${
                  mode === t.id
                    ? 'bg-[#5146E5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="tabular-meta my-8 text-center font-mono text-[52px] font-bold tracking-tight text-[#172033] dark:text-white">
            {mins}:{secs}
          </div>

          <div className="flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#4338CA]"
            >
              {running ? <Pause size={15} /> : <Play size={15} />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => switchTimer(mode)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:bg-[#1B2030]"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>

        {/* Checklist */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-4 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-[15px] font-semibold text-[#172033] dark:text-white">
              Tasks ({tasks.filter((t) => !t.done).length} open)
            </h2>
            {tasks.some((t) => t.done) && (
              <button
                type="button"
                onClick={() => setTasks((prev) => prev.filter((t) => !t.done))}
                className="text-[11.5px] font-medium text-[#667085] transition hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white"
              >
                Clear done
              </button>
            )}
          </div>

          <form onSubmit={addTask} className="mb-3 flex gap-1.5">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add a task..."
              className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
            />
            <button
              type="submit"
              aria-label="Add task"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#5146E5] text-white transition hover:bg-[#4338CA]"
            >
              <Plus size={16} />
            </button>
          </form>

          <div className="max-h-60 space-y-1.5 overflow-y-auto">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-2 text-[13px] dark:border-[#23283B] dark:bg-[#090B10]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setTasks((prev) =>
                      prev.map((x) =>
                        x.id === t.id ? { ...x, done: !x.done } : x,
                      ),
                    )
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  {t.done ? (
                    <CheckCircle2 size={16} className="shrink-0 text-[#15966A]" />
                  ) : (
                    <Circle size={16} className="shrink-0 text-[#9CA3AF]" />
                  )}
                  <span
                    className={`truncate ${
                      t.done
                        ? 'text-[#9CA3AF] line-through'
                        : 'text-[#172033] dark:text-[#E5E7EB]'
                    }`}
                  >
                    {t.text}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTasks((prev) => prev.filter((x) => x.id !== t.id))
                  }
                  aria-label="Delete task"
                  className="rounded p-1 text-[#9CA3AF] transition hover:text-rose-600 dark:hover:text-rose-400"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Notes Pad */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-4 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-[15px] font-semibold text-[#172033] dark:text-white">
              Local Notes Pad
            </h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([notes], { type: 'text/markdown;charset=utf-8' }),
                    'bitsflow-notes.md',
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
              >
                <Download size={12} /> .md
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([JSON.stringify({ tasks, notes }, null, 2)], {
                      type: 'application/json;charset=utf-8',
                    }),
                    'bitsflow-workspace.json',
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
              >
                <Download size={12} /> .json
              </button>
            </div>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={11}
            placeholder="Write meeting notes or quick snippets..."
            className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-[13px] leading-relaxed text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
          />
        </div>
      </div>
    </div>
  );
};
