import React, { useMemo, useState } from 'react';
import { Check, Copy, EyeOff } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { redactSensitiveText } from '../utils/phase2Utils';

const SAMPLE_LOG = `User Asha Sharma (asha@example.in, +91-9876543210) logged in from 192.168.1.45.
Invoice ref: 4111 2222 3333 4444. Escalate to admin@grawity.in if needed.`;

export const TextRedactorTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [input, setInput] = useState(SAMPLE_LOG);
  const [emails, setEmails] = useState(true);
  const [phones, setPhones] = useState(true);
  const [ipv4, setIpv4] = useState(true);
  const [cardsOrIds, setCardsOrIds] = useState(true);
  const [customTerm, setCustomTerm] = useState('');
  const [copied, setCopied] = useState(false);

  const redacted = useMemo(
    () =>
      redactSensitiveText(input, {
        emails,
        phones,
        ipv4,
        cardsOrIds,
        customTerm,
      }),
    [input, emails, phones, ipv4, cardsOrIds, customTerm],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(redacted.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="text-redactor"
        categoryLabel="Security Tools"
        breadcrumbLabel="Text Redactor"
        title="Privacy Text Redactor"
        description="Mask emails, phone numbers, IPv4 addresses, card/ID digit groups, and custom secrets before sharing logs or snippets."
        onBack={onBack}
        onReset={() => {
          setInput('');
          setCustomTerm('');
        }}
        hasContent={input.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#253045] dark:bg-[#0B1120]">
          {[
            { label: 'Emails', checked: emails, set: setEmails },
            { label: 'Phone numbers', checked: phones, set: setPhones },
            { label: 'IPv4 addresses', checked: ipv4, set: setIpv4 },
            { label: 'Card / 12–19 digit IDs', checked: cardsOrIds, set: setCardsOrIds },
          ].map((item) => (
            <label
              key={item.label}
              className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#172033] dark:text-[#E5E7EB]"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.set(e.target.checked)}
                className="h-4 w-4 accent-[#5146E5]"
              />
              <span>{item.label}</span>
            </label>
          ))}
          <input
            type="text"
            value={customTerm}
            onChange={(e) => setCustomTerm(e.target.value)}
            placeholder="Custom word/secret..."
            aria-label="Custom term to redact"
            className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] text-[#172033] sm:ml-auto dark:border-[#253045] dark:bg-[#111827] dark:text-white"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
              Original text or log
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={10}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#172033] dark:text-white">
                <EyeOff size={13} /> Redacted preview ({redacted.replacements} masked)
              </span>
              <button
                type="button"
                disabled={!redacted.output}
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <textarea
              readOnly
              value={redacted.output}
              rows={10}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
