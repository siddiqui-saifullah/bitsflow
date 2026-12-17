import React, { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { shaHash } from '../utils/devTextUtils';
import { formatBytes } from '../utils/format';
import { WORKSPACE_LIMITS } from '../utils/limits';

export const HashUuidTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [uuidCount, setUuidCount] = useState(5);
  const [uuids, setUuids] = useState<string[]>(() =>
    Array.from({ length: 5 }, () => crypto.randomUUID()),
  );
  const [hashInput, setHashInput] = useState('BitsFlow local Web Crypto hashing');
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [hashes, setHashes] = useState<{ sha256: string; sha512: string; sha1: string }>({
    sha256: '',
    sha512: '',
    sha1: '',
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);

  const regenerateUuids = (count = uuidCount) => {
    const safe = Math.max(1, Math.min(50, count || 1));
    setUuids(Array.from({ length: safe }, () => crypto.randomUUID()));
  };

  useEffect(() => {
    let active = true;
    if (fileInfo) return;
    const compute = async () => {
      const [sha256, sha512, sha1] = await Promise.all([
        shaHash(hashInput, 'SHA-256'),
        shaHash(hashInput, 'SHA-512'),
        shaHash(hashInput, 'SHA-1'),
      ]);
      if (active) setHashes({ sha256, sha512, sha1 });
    };
    void compute();
    return () => {
      active = false;
    };
  }, [hashInput, fileInfo]);

  const handleFile = async (fileList: FileList | File[]) => {
    const file = Array.from(fileList)[0];
    if (!file) return;
    if (file.size > WORKSPACE_LIMITS.MAX_PDF_BYTES) {
      setStatus({
        type: 'error',
        message: `"${file.name}" exceeds the ${Math.round(WORKSPACE_LIMITS.MAX_PDF_BYTES / (1024 * 1024))} MB browser hashing limit.`,
      });
      return;
    }
    setStatus(null);
    const buf = await file.arrayBuffer();
    const [sha256, sha512, sha1] = await Promise.all([
      shaHash(buf, 'SHA-256'),
      shaHash(buf, 'SHA-512'),
      shaHash(buf, 'SHA-1'),
    ]);
    setFileInfo({ name: file.name, size: file.size });
    setHashes({ sha256, sha512, sha1 });
  };

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="hash-uuid"
        categoryLabel="Developer Tools"
        breadcrumbLabel="UUID & Hash"
        title="UUID v4 & Web Crypto Hash Generator"
        description="Generate cryptographically random UUIDs and compute SHA-256, SHA-512, and SHA-1 digests for text or local files."
        onBack={onBack}
        onReset={() => {
          setFileInfo(null);
          setHashInput('');
          setStatus(null);
          regenerateUuids(5);
        }}
        hasContent={Boolean(hashInput || fileInfo)}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-5 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-[16px] font-semibold text-[#172033] dark:text-white">
              UUID v4 Generator
            </h2>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={50}
                value={uuidCount}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                  setUuidCount(n);
                  regenerateUuids(n);
                }}
                aria-label="Number of UUIDs"
                className="tabular-meta w-16 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
              />
              <button
                type="button"
                onClick={() => regenerateUuids()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#5146E5] px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#4338CA]"
              >
                <RefreshCw size={13} /> Generate
              </button>
            </div>
          </div>

          <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto">
            {uuids.map((id, i) => (
              <div
                key={`${id}-${i}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 font-mono text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB]"
              >
                <span className="truncate">{id}</span>
                <button
                  type="button"
                  onClick={() => void copyText(`uuid-${i}`, id)}
                  aria-label="Copy UUID"
                  className="shrink-0 rounded p-1 text-[#667085] transition hover:bg-white hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                >
                  {copiedKey === `uuid-${i}` ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void copyText('all-uuids', uuids.join('\n'))}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
          >
            {copiedKey === 'all-uuids' ? <Check size={14} /> : <Copy size={14} />}
            {copiedKey === 'all-uuids' ? 'Copied all UUIDs' : 'Copy all UUIDs'}
          </button>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-7 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-[16px] font-semibold text-[#172033] dark:text-white">
              SHA-256 / SHA-512 Checksum
            </h2>
            {fileInfo && (
              <button
                type="button"
                onClick={() => setFileInfo(null)}
                className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
              >
                Switch to text mode
              </button>
            )}
          </div>

          {!fileInfo ? (
            <>
              <textarea
                value={hashInput}
                onChange={(e) => setHashInput(e.target.value)}
                rows={3}
                placeholder="Type or paste text to hash locally..."
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
              />
              <div className="mt-3">
                <DropZone
                  accept="*/*"
                  compact
                  title="Or drop any file to compute its local checksum"
                  subtitle="Computed using browser Web Crypto API · Zero uploads"
                  buttonText="Select file to hash"
                  onFiles={handleFile}
                />
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 text-[13px] dark:border-[#23283B] dark:bg-[#090B10]">
              <strong className="text-[#172033] dark:text-white">{fileInfo.name}</strong>{' '}
              <span className="tabular-meta text-[#667085] dark:text-[#A1AAC0]">
                ({formatBytes(fileInfo.size)})
              </span>
            </div>
          )}

          <div className="mt-4 space-y-2.5">
            {(
              [
                { label: 'SHA-256', value: hashes.sha256 },
                { label: 'SHA-512', value: hashes.sha512 },
                { label: 'SHA-1 (legacy)', value: hashes.sha1 },
              ] as const
            ).map((row) => (
              <div
                key={row.label}
                className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]"
              >
                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#667085] dark:text-[#A1AAC0]">
                  <span>{row.label}</span>
                  <button
                    type="button"
                    onClick={() => void copyText(row.label, row.value)}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[#172033] transition hover:bg-white dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                  >
                    {copiedKey === row.label ? <Check size={12} /> : <Copy size={12} />}
                    {copiedKey === row.label ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="font-mono text-[12px] break-all text-[#172033] dark:text-white">
                  {row.value || 'Computing...'}
                </div>
              </div>
            ))}
          </div>

          <StatusBanner status={status} />
        </div>
      </div>
    </div>
  );
};
