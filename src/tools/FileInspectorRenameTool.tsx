import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { CopyCheck, Download, Files, Trash2 } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { shaHash } from '../utils/devTextUtils';
import { downloadBlob, formatBytes } from '../utils/format';
import { WORKSPACE_LIMITS } from '../utils/limits';
import { computeBatchRenames } from '../utils/phase3Utils';

interface InspectedFile {
  id: string;
  file: File;
  sha256: string;
}

export const FileInspectorRenameTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [items, setItems] = useState<InspectedFile[]>([]);
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [addSequence, setAddSequence] = useState(true);
  const [lowercase, setLowercase] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const resetWorkspace = () => {
    setItems([]);
    setStatus(null);
  };

  const handleFiles = async (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (items.length + incoming.length > WORKSPACE_LIMITS.MAX_BATCH_FILES) {
      setStatus({
        type: 'warning',
        message: `Queue is limited to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} files per batch.`,
      });
      return;
    }

    const added: InspectedFile[] = [];
    const skipped: string[] = [];
    let runningBytes = items.reduce((s, x) => s + x.file.size, 0);

    for (const file of incoming) {
      if (file.size > WORKSPACE_LIMITS.MAX_PDF_BYTES) {
        skipped.push(`"${file.name}" exceeds the 150 MB browser limit.`);
        continue;
      }
      if (runningBytes + file.size > WORKSPACE_LIMITS.MAX_PDF_BYTES) {
        skipped.push(`"${file.name}" skipped (total batch exceeds 150 MB memory limit).`);
        continue;
      }
      runningBytes += file.size;
      const hash = await shaHash(await file.arrayBuffer(), 'SHA-256');
      added.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        sha256: hash,
      });
    }
    if (added.length) setItems((prev) => [...prev, ...added]);
    setStatus(
      skipped.length
        ? { type: 'warning', message: skipped.join(' ') }
        : null,
    );
  };

  const duplicateHashes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) {
      counts.set(it.sha256, (counts.get(it.sha256) ?? 0) + 1);
    }
    return new Set(
      Array.from(counts.entries())
        .filter(([, c]) => c > 1)
        .map(([h]) => h),
    );
  }, [items]);

  const renamedList = useMemo(
    () =>
      computeBatchRenames(
        items.map((x) => x.file.name),
        {
          prefix,
          suffix,
          find: findText,
          replace: replaceText,
          addSequence,
          lowercase,
        },
      ),
    [items, prefix, suffix, findText, replaceText, addSequence, lowercase],
  );

  const removeDuplicates = () => {
    const seen = new Set<string>();
    setItems((prev) =>
      prev.filter((it) => {
        if (seen.has(it.sha256)) return false;
        seen.add(it.sha256);
        return true;
      }),
    );
    setStatus({
      type: 'success',
      message: 'Removed exact duplicate files based on SHA-256 checksums.',
    });
  };

  const exportRenamedZip = async () => {
    if (!items.length || busy) return;
    setBusy(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < items.length; i++) {
        zip.file(renamedList[i], await items[i].file.arrayBuffer());
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'renamed-files.zip');
      setStatus({
        type: 'success',
        message: `Downloaded renamed-files.zip with ${items.length} file(s) (${formatBytes(blob.size)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to package ZIP.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="file-inspector-rename"
        categoryLabel="File Tools"
        breadcrumbLabel="Inspect & Rename"
        title="File Inspector, Duplicate Finder & Batch Renamer"
        description="Inspect file MIME types and SHA-256 hashes, detect exact duplicate files, and batch-rename files into a clean ZIP."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={items.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <DropZone
          accept="*/*"
          multiple
          compact={items.length > 0}
          title="Drop multiple files to inspect, deduplicate, or batch rename"
          subtitle="SHA-256 checksums are computed locally via Web Crypto API"
          buttonText={items.length ? 'Add more files' : 'Select files'}
          onFiles={handleFiles}
        />

        {items.length > 0 && (
          <>
            <div className="mt-5 grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:grid-cols-4 dark:border-[#253045] dark:bg-[#0B1120]">
              <input
                type="text"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="Prefix (e.g. doc-)"
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
              <input
                type="text"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                placeholder="Suffix (e.g. -final)"
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
              <input
                type="text"
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                placeholder="Find in name..."
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
              <input
                type="text"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder="Replace with..."
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
              <div className="flex flex-wrap items-center gap-4 sm:col-span-4">
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={addSequence}
                    onChange={(e) => setAddSequence(e.target.checked)}
                    className="h-4 w-4 accent-[#5146E5]"
                  />
                  Add sequential numbers (-01, -02...)
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={lowercase}
                    onChange={(e) => setLowercase(e.target.checked)}
                    className="h-4 w-4 accent-[#5146E5]"
                  />
                  Lowercase filenames
                </label>
                {duplicateHashes.size > 0 && (
                  <button
                    type="button"
                    onClick={removeDuplicates}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-[12px] font-medium text-amber-900 transition hover:bg-amber-100 sm:ml-auto dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:bg-amber-950/50"
                  >
                    <CopyCheck size={13} /> Remove duplicates ({duplicateHashes.size} group)
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto">
              {items.map((it, idx) => {
                const isDup = duplicateHashes.has(it.sha256);
                return (
                  <div
                    key={it.id}
                    className={`flex flex-col justify-between gap-2 rounded-lg border p-3 sm:flex-row sm:items-center ${
                      isDup
                        ? 'border-amber-300 bg-amber-50/50 dark:border-amber-800/60 dark:bg-amber-950/20'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#0B1120]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="truncate font-medium text-[#667085] line-through dark:text-[#9CA3AF]">
                          {it.file.name}
                        </span>
                        <span className="font-semibold text-[#5146E5] dark:text-[#818CF8]">
                          → {renamedList[idx]}
                        </span>
                        {isDup && (
                          <span className="rounded bg-amber-200/70 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                            Duplicate hash
                          </span>
                        )}
                      </div>
                      <div className="tabular-meta mt-0.5 font-mono text-[11px] text-[#667085] dark:text-[#9CA3AF]">
                        {formatBytes(it.file.size)} · {it.file.type || 'unknown MIME'} ·{' '}
                        SHA-256: {it.sha256.slice(0, 16)}...
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => prev.filter((x) => x.id !== it.id))
                      }
                      aria-label={`Remove ${it.file.name}`}
                      className="self-start rounded p-1.5 text-rose-600 transition hover:bg-rose-100 sm:self-center dark:text-rose-300 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4 dark:border-[#253045]">
              <span className="inline-flex items-center gap-1.5 text-[13px] text-[#667085] dark:text-[#9CA3AF]">
                <Files size={15} /> {items.length} file(s) ready
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void exportRenamedZip()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:opacity-45"
              >
                <Download size={16} />
                {busy ? 'Packaging ZIP...' : 'Download Renamed ZIP'}
              </button>
            </div>
          </>
        )}

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
