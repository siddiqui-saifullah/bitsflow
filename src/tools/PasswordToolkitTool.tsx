import React, { useMemo, useState } from 'react';
import { Check, Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import {
  estimatePasswordStrength,
  generateSecurePassword,
  PasswordOptions,
} from '../utils/phase2Utils';

export const PasswordToolkitTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [opts, setOpts] = useState<PasswordOptions>({
    length: 18,
    upper: true,
    lower: true,
    numbers: true,
    symbols: true,
    excludeSimilar: false,
  });
  const [generated, setGenerated] = useState(() =>
    generateSecurePassword({
      length: 18,
      upper: true,
      lower: true,
      numbers: true,
      symbols: true,
    }),
  );
  const [checkInput, setCheckInput] = useState('');
  const [copied, setCopied] = useState(false);

  const regenerate = (nextOpts = opts) => {
    try {
      setGenerated(generateSecurePassword(nextOpts));
    } catch {
      // At least one character set must be checked
    }
  };

  const targetToScore = checkInput || generated;
  const strength = useMemo(
    () => estimatePasswordStrength(targetToScore),
    [targetToScore],
  );

  const strengthColor =
    strength.label === 'Very Strong'
      ? 'bg-emerald-500'
      : strength.label === 'Strong'
        ? 'bg-emerald-400'
        : strength.label === 'Fair'
          ? 'bg-amber-500'
          : 'bg-rose-500';

  const copyPw = async () => {
    try {
      await navigator.clipboard.writeText(generated);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const canUncheck = (key: 'upper' | 'lower' | 'numbers' | 'symbols') => {
    const activeCount = [opts.upper, opts.lower, opts.numbers, opts.symbols].filter(
      Boolean,
    ).length;
    return !opts[key] || activeCount > 1;
  };

  return (
    <div>
      <ToolHeader
        toolId="password-toolkit"
        categoryLabel="Security Tools"
        breadcrumbLabel="Password & Strength"
        title="Password Generator & Entropy Checker"
        description="Generate cryptographically random passwords using Web Crypto CSPRNG and estimate password entropy locally."
        onBack={onBack}
      />

      <div className="space-y-5 rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[12.5px] text-[#116E4F] dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" />
          <span>
            Generated and analyzed 100% locally via{' '}
            <code>crypto.getRandomValues()</code>. Passwords are never stored or
            transmitted.
          </span>
        </div>

        <div className="flex flex-col gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:flex-row sm:items-center dark:border-[#23283B] dark:bg-[#090B10]">
          <div className="flex-1 font-mono text-[16px] font-semibold break-all text-[#172033] dark:text-white">
            {generated}
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => regenerate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12.5px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
            >
              <RefreshCw size={14} /> Regenerate
            </button>
            <button
              type="button"
              onClick={() => void copyPw()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-3.5 py-2 text-[12.5px] font-medium text-white transition hover:bg-[#4338CA]"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
            <label className="block text-[12.5px] font-semibold text-[#172033] dark:text-white">
              Length: <span className="tabular-meta">{opts.length}</span> characters
              <input
                type="range"
                min={8}
                max={64}
                value={opts.length}
                onChange={(e) => {
                  const next = { ...opts, length: Number(e.target.value) };
                  setOpts(next);
                  regenerate(next);
                }}
                className="mt-2 w-full accent-[#5146E5]"
              />
            </label>

            <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] text-[#172033] dark:text-[#E5E7EB]">
              {(
                [
                  { key: 'upper', label: 'Uppercase (A–Z)' },
                  { key: 'lower', label: 'Lowercase (a–z)' },
                  { key: 'numbers', label: 'Numbers (0–9)' },
                  { key: 'symbols', label: 'Symbols (!@#...)' },
                ] as const
              ).map((item) => (
                <label key={item.key} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={opts[item.key]}
                    onChange={(e) => {
                      if (!e.target.checked && !canUncheck(item.key)) return;
                      const next = { ...opts, [item.key]: e.target.checked };
                      setOpts(next);
                      regenerate(next);
                    }}
                    className="h-4 w-4 accent-[#5146E5]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[12.5px] text-[#667085] dark:text-[#A1AAC0]">
              <input
                type="checkbox"
                checked={Boolean(opts.excludeSimilar)}
                onChange={(e) => {
                  const next = { ...opts, excludeSimilar: e.target.checked };
                  setOpts(next);
                  regenerate(next);
                }}
                className="h-4 w-4 accent-[#5146E5]"
              />
              Exclude ambiguous characters (I, O, l, o, 0, 1)
            </label>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="text-[12.5px] font-semibold text-[#172033] dark:text-white">
              Local Entropy Estimator
            </div>
            <input
              type="text"
              value={checkInput}
              onChange={(e) => setCheckInput(e.target.value)}
              placeholder="Optional: test any password locally..."
              className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-[12.5px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
            />
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-[#253045]">
              <div
                className={`h-full transition-all ${strengthColor}`}
                style={{ width: `${Math.min(100, Math.round((strength.entropyBits / 110) * 100))}%` }}
              />
            </div>
            <div className="tabular-meta mt-2 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#172033] dark:text-white">
                {strength.label}
              </span>
              <span className="text-[#667085] dark:text-[#A1AAC0]">
                ~{strength.entropyBits} bits entropy (pool: {strength.poolSize})
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
