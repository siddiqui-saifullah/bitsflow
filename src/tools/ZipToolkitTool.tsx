import React, { useState } from 'react';
import JSZip from 'jszip';
import { Archive, Download, Eye, FolderOpen, ShieldAlert, Trash2, X } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { isSafeZipEntryPath, ZIP_SAFETY_LIMITS } from '../utils/phase2Utils';
import { useStagedToolFiles } from '../utils/toolChain';

interface ArchiveEntryView {
  name: string;
  size: number;
  isText: boolean;
  entry: JSZip.JSZipObject;
}

export const ZipToolkitTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [tab, setTab] = useState<'create' | 'extract'>('create');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [zipName, setZipName] = useState('bitsflow-bundle.zip');
  const [archiveEntries, setArchiveEntries] = useState<ArchiveEntryView[]>([]);
  const [archiveTitle, setArchiveTitle] = useState('');
  const [blockedCount, setBlockedCount] = useState(0);
  const [previewEntry, setPreviewEntry] = useState<{
    name: string;
    content: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const resetWorkspace = () => {
    setQueuedFiles([]);
    setArchiveEntries([]);
    setArchiveTitle('');
    setBlockedCount(0);
    setPreviewEntry(null);
    setStatus(null);
  };

  const handleCreateFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (queuedFiles.length + incoming.length > ZIP_SAFETY_LIMITS.MAX_ENTRIES) {
      setStatus({
        type: 'warning',
        message: `Archive creation is limited to ${ZIP_SAFETY_LIMITS.MAX_ENTRIES} files.`,
      });
      return;
    }
    const existingBytes = queuedFiles.reduce((sum, f) => sum + f.size, 0);
    const incomingBytes = incoming.reduce((sum, f) => sum + f.size, 0);
    if (existingBytes + incomingBytes > ZIP_SAFETY_LIMITS.MAX_UNCOMPRESSED_BYTES) {
      setStatus({
        type: 'warning',
        message: 'Total uncompressed size is limited to 150 MB in the browser.',
      });
      return;
    }
    setQueuedFiles((prev) => [...prev, ...incoming]);
    setStatus(null);
  };

  useStagedToolFiles('zip-toolkit', (incoming, sourceLabel) => {
    setTab('create');
    handleCreateFiles(incoming);
    setStatus({
      type: 'info',
      message: `Staged ${incoming.length} file(s) from ${sourceLabel}. Ready to build ZIP.`,
    });
  });

  const handleBuildZip = async () => {
    if (!queuedFiles.length || busy) return;
    setBusy(true);
    setStatus({ type: 'info', message: 'Compressing files into ZIP locally...' });
    try {
      const zip = new JSZip();
      for (const f of queuedFiles) {
        zip.file(f.name, await f.arrayBuffer());
      }
      const blob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });
      const safeName = sanitizeOutputFilename(zipName, 'zip', 'bitsflow-bundle');
      downloadBlob(blob, safeName);
      setStatus({
        type: 'success',
        message: `Downloaded ${safeName} (${queuedFiles.length} file(s) · ${formatBytes(blob.size)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to create ZIP archive.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenZip = async (fileList: FileList | File[]) => {
    const f = Array.from(fileList)[0];
    if (!f) return;
    if (f.size > ZIP_SAFETY_LIMITS.MAX_UNCOMPRESSED_BYTES) {
      setStatus({
        type: 'error',
        message: 'ZIP file exceeds the 150 MB browser safety limit.',
      });
      return;
    }

    setBusy(true);
    setPreviewEntry(null);
    setStatus({ type: 'info', message: `Inspecting ${f.name} safely...` });
    try {
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const entries: ArchiveEntryView[] = [];
      let blocked = 0;

      const allObjects = Object.values(zip.files);
      if (allObjects.length > ZIP_SAFETY_LIMITS.MAX_ENTRIES) {
        throw new Error(
          `Archive contains ${allObjects.length} entries, exceeding the ${ZIP_SAFETY_LIMITS.MAX_ENTRIES}-entry safety limit.`,
        );
      }

      let cumulativeDeclaredSize = 0;
      for (const obj of allObjects) {
        if (obj.dir) continue;
        if (!isSafeZipEntryPath(obj.name)) {
          blocked++;
          continue;
        }
        const uncompressed =
          (obj as unknown as { _data?: { uncompressedSize?: number } })._data
            ?.uncompressedSize ?? 0;
        cumulativeDeclaredSize += uncompressed;
        if (cumulativeDeclaredSize > ZIP_SAFETY_LIMITS.MAX_UNCOMPRESSED_BYTES) {
          throw new Error(
            'Archive exceeds the 150 MB cumulative expansion safety limit.',
          );
        }
        const isText = /\.(txt|md|json|csv|ts|tsx|js|css|html|xml|yml|yaml|log)$/i.test(
          obj.name,
        );
        entries.push({ name: obj.name, size: uncompressed, isText, entry: obj });
      }

      setArchiveTitle(f.name);
      setArchiveEntries(entries);
      setBlockedCount(blocked);
      setStatus({
        type: blocked > 0 ? 'warning' : 'success',
        message:
          blocked > 0
            ? `Loaded ${entries.length} safe file(s). Blocked ${blocked} unsafe path traversal entry(s).`
            : `Loaded ${entries.length} file(s) from ${f.name}.`,
      });
    } catch (err) {
      setArchiveEntries([]);
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to read ZIP archive.',
      });
    } finally {
      setBusy(false);
    }
  };

  const downloadEntry = async (item: ArchiveEntryView) => {
    if (item.size > ZIP_SAFETY_LIMITS.MAX_UNCOMPRESSED_BYTES) {
      setStatus({
        type: 'error',
        message: `"${item.name}" exceeds the 150 MB extraction limit.`,
      });
      return;
    }
    const u8 = await item.entry.async('uint8array');
    if (u8.byteLength > ZIP_SAFETY_LIMITS.MAX_UNCOMPRESSED_BYTES) {
      setStatus({
        type: 'error',
        message: `"${item.name}" exceeds the 150 MB extraction limit.`,
      });
      return;
    }
    const rawLeaf = item.name.split('/').pop() || 'file';
    const dot = rawLeaf.lastIndexOf('.');
    const safeName =
      dot > 0
        ? sanitizeOutputFilename(rawLeaf, rawLeaf.slice(dot + 1), 'extracted')
        : sanitizeBaseName(rawLeaf, 'extracted');
    downloadBlob(new Blob([new Uint8Array(u8)]), safeName);
  };

  const previewTextEntry = async (item: ArchiveEntryView) => {
    if (item.size > ZIP_SAFETY_LIMITS.MAX_ENTRY_PREVIEW_BYTES) {
      setStatus({
        type: 'warning',
        message: `"${item.name}" is larger than 5 MB; extract it directly instead of inline preview.`,
      });
      return;
    }
    const u8 = await item.entry.async('uint8array');
    if (u8.byteLength > ZIP_SAFETY_LIMITS.MAX_ENTRY_PREVIEW_BYTES) {
      setStatus({
        type: 'warning',
        message: `"${item.name}" exceeds the 5 MB inline preview cap.`,
      });
      return;
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(u8);
    setPreviewEntry({
      name: item.name,
      content: text.slice(0, 40_000) + (text.length > 40_000 ? '\n\n... (truncated preview)' : ''),
    });
  };

  return (
    <div>
      <ToolHeader
        toolId="zip-toolkit"
        categoryLabel="File Tools"
        breadcrumbLabel="ZIP Toolkit"
        title="ZIP Creator & Safe Extractor"
        description="Bundle files into compressed ZIP archives or inspect and extract ZIP contents locally with Zip-Slip path protection."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={queuedFiles.length > 0 || archiveEntries.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              { id: 'create', label: 'Create ZIP Archive', icon: Archive },
              { id: 'extract', label: 'Inspect & Extract ZIP', icon: FolderOpen },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setStatus(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition ${
                  tab === t.id
                    ? 'bg-[#5146E5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                }`}
              >
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'create' ? (
          <>
            <DropZone
              accept="*/*"
              multiple
              compact={queuedFiles.length > 0}
              title="Drop files to package into a ZIP"
              subtitle={`Up to ${ZIP_SAFETY_LIMITS.MAX_ENTRIES} files · Compressed locally in browser`}
              buttonText={queuedFiles.length ? 'Add more files' : 'Select files'}
              onFiles={handleCreateFiles}
            />

            {queuedFiles.length > 0 && (
              <>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular-meta text-[13px] font-semibold text-[#172033] dark:text-white">
                    {queuedFiles.length} file(s) ·{' '}
                    {formatBytes(queuedFiles.reduce((s, f) => s + f.size, 0))}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQueuedFiles([])}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[12px] font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
                  >
                    <Trash2 size={13} /> Clear
                  </button>
                </div>

                <div className="mt-2.5 max-h-64 space-y-1.5 overflow-y-auto">
                  {queuedFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] dark:border-[#23283B] dark:bg-[#090B10]"
                    >
                      <span className="truncate font-medium text-[#172033] dark:text-white">
                        {f.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="tabular-meta text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                          {formatBytes(f.size)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove ${f.name}`}
                          className="rounded p-1 text-rose-600 transition hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-950/50"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-col gap-3 border-t border-[#E5E7EB] pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#23283B]">
                  <input
                    type="text"
                    value={zipName}
                    onChange={(e) => setZipName(e.target.value)}
                    aria-label="Output ZIP filename"
                    className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] text-[#172033] sm:w-64 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleBuildZip}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:opacity-45"
                  >
                    <Download size={16} />
                    {busy ? 'Creating ZIP...' : 'Create & Download ZIP'}
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <DropZone
              accept=".zip,application/zip"
              compact={archiveEntries.length > 0}
              title="Drop a .zip archive to inspect and extract safely"
              subtitle="Path-traversal (Zip Slip) & 150 MB expansion limits enforced locally"
              buttonText={archiveEntries.length ? 'Open another ZIP' : 'Select ZIP file'}
              onFiles={handleOpenZip}
            />

            {blockedCount > 0 && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-[12.5px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <ShieldAlert size={15} />
                Blocked {blockedCount} suspicious path traversal entry(s).
              </div>
            )}

            {archiveEntries.length > 0 && (
              <div className="mt-4">
                <div className="mb-2 text-[13px] font-semibold text-[#172033] dark:text-white">
                  {archiveTitle} ({archiveEntries.length} files)
                </div>
                <div className="max-h-72 space-y-1.5 overflow-y-auto">
                  {archiveEntries.map((item) => (
                    <div
                      key={item.name}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[12.5px] dark:border-[#23283B] dark:bg-[#090B10]"
                    >
                      <span className="truncate font-mono text-[#172033] dark:text-[#E5E7EB]">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.size > 0 && (
                          <span className="tabular-meta text-[#667085] dark:text-[#A1AAC0]">
                            {formatBytes(item.size)}
                          </span>
                        )}
                        {item.isText && (
                          <button
                            type="button"
                            onClick={() => void previewTextEntry(item)}
                            className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                          >
                            <Eye size={12} /> Preview
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void downloadEntry(item)}
                          className="inline-flex items-center gap-1 rounded bg-[#5146E5] px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-[#4338CA]"
                        >
                          <Download size={12} /> Extract
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewEntry && (
              <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[12px] font-semibold text-[#172033] dark:text-white">
                    Preview: {previewEntry.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewEntry(null)}
                    className="rounded p-1 text-[#667085] transition hover:bg-white hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                  >
                    <X size={14} />
                  </button>
                </div>
                <pre className="max-h-60 overflow-auto rounded border border-[#E5E7EB] bg-white p-3 font-mono text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB]">
                  {previewEntry.content}
                </pre>
              </div>
            )}
          </>
        )}

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
