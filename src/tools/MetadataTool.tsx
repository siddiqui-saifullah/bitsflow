import React, { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { MetadataFormSchema, validatePdfFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import {
  friendlyPdfError,
  getPdfJsDoc,
  loadPdfLibDoc,
  renderPageToDataUrl,
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';

export const MetadataTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [creator, setCreator] = useState('');
  const [producer, setProducer] = useState('');
  const [flattenForms, setFlattenForms] = useState(false);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const resetWorkspace = () => {
    setFile(null);
    setBytes(null);
    setPageCount(0);
    setThumbUrl(null);
    setTitle('');
    setAuthor('');
    setSubject('');
    setKeywords('');
    setCreator('');
    setProducer('');
    setFlattenForms(false);
    setStatus(null);
  };

  const loadFile = async (files: FileList | File[]) => {
    const f = files[0];
    if (!f) return;
    const check = await validatePdfFile(f);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid PDF file.' });
      return;
    }

    try {
      const buf = await f.arrayBuffer();
      const doc = await loadPdfLibDoc(buf);
      setFile(f);
      setBytes(buf);
      setPageCount(doc.getPageCount());
      setThumbUrl(null);
      setTitle(doc.getTitle() || '');
      setAuthor(doc.getAuthor() || '');
      setSubject(doc.getSubject() || '');
      setKeywords(doc.getKeywords() || '');
      setCreator(doc.getCreator() || '');
      setProducer(doc.getProducer() || '');
      setStatus({
        type: 'success',
        message: `Inspected "${f.name}" (${doc.getPageCount()} pages).`,
      });
      getPdfJsDoc(buf)
        .then(async (proxy) => {
          try {
            const url = await renderPageToDataUrl(proxy, 1, 0.45, 'image/jpeg', 0.8);
            setThumbUrl(url);
          } finally {
            await proxy.destroy().catch(() => {});
          }
        })
        .catch(() => {});
    } catch (err) {
      resetWorkspace();
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  useStagedToolFiles('metadata', (incoming) => {
    void loadFile(incoming);
  });

  const stripAll = () => {
    setTitle('');
    setAuthor('');
    setSubject('');
    setKeywords('');
    setCreator('');
    setProducer('');
    setStatus({
      type: 'info',
      message: 'All metadata fields cleared. Save the updated PDF to export.',
    });
  };

  const handleSave = async () => {
    if (!bytes || !file) return;
    const parsed = MetadataFormSchema.safeParse({
      title,
      author,
      subject,
      keywords,
      creator,
      producer,
    });
    if (!parsed.success) {
      setStatus({
        type: 'error',
        message: 'Metadata fields exceed supported length limits.',
      });
      return;
    }

    setBusy(true);
    setStatus({ type: 'info', message: 'Updating PDF properties...' });
    try {
      const doc = await loadPdfLibDoc(bytes);
      doc.setTitle(parsed.data.title);
      doc.setAuthor(parsed.data.author);
      doc.setSubject(parsed.data.subject);
      doc.setKeywords(
        parsed.data.keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
      );
      doc.setCreator(parsed.data.creator);
      doc.setProducer(parsed.data.producer);

      if (flattenForms) {
        try {
          doc.getForm().flatten();
        } catch {
          // Document may have no AcroForm fields
        }
      }

      const outBytes = await doc.save();
      const outName = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-clean`,
        'pdf',
      );
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      downloadBlob(blob, outName);
      setStatus({
        type: 'success',
        message: `Downloaded ${outName} (${formatBytes(blob.size)}).`,
      });
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="metadata"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Metadata"
        title="Metadata & Form Flattener"
        description="Inspect or edit PDF Title, Author, and Keywords, explicitly strip hidden metadata, and flatten interactive form fields."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="application/pdf,.pdf"
          compact={Boolean(file)}
          title={file ? file.name : 'Drop your PDF here'}
          subtitle={
            file
              ? `${pageCount} pages · ${formatBytes(file.size)}`
              : 'or browse files · PDF only · Inspect, edit, or strip document properties'
          }
          buttonText={file ? 'Replace PDF' : 'Browse PDF file'}
          onFiles={loadFile}
        />

        {file && (
          <>
            {thumbUrl && (
              <div className="mt-4 flex items-center gap-3.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                <img
                  src={thumbUrl}
                  alt={`${file.name} Page 1 preview`}
                  className="h-20 w-16 shrink-0 rounded border border-[#E5E7EB] bg-white object-contain dark:border-[#23283B]"
                />
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold text-[#172033] dark:text-white">
                    {file.name}
                  </div>
                  <div className="tabular-meta mt-0.5 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    {pageCount} page(s) · {formatBytes(file.size)} · Ready to edit or strip metadata
                  </div>
                </div>
              </div>
            )}
            <div className="mt-5 flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#172033] dark:text-white">
                Document properties
              </span>
              <button
                type="button"
                onClick={stripAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[12px] font-medium text-amber-900 transition hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:border-amber-800/80 dark:hover:bg-amber-950/60"
              >
                <Trash2 size={13} />
                Strip all metadata fields
              </button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {[
                { label: 'Title', value: title, set: setTitle },
                { label: 'Author', value: author, set: setAuthor },
                { label: 'Subject', value: subject, set: setSubject },
                {
                  label: 'Keywords (comma-separated)',
                  value: keywords,
                  set: setKeywords,
                },
                { label: 'Creator application', value: creator, set: setCreator },
                { label: 'PDF producer', value: producer, set: setProducer },
              ].map((field) => (
                <label
                  key={field.label}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]"
                >
                  <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                    {field.label}
                  </span>
                  <input
                    type="text"
                    value={field.value}
                    onChange={(e) => field.set(e.target.value)}
                    placeholder="(empty)"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] placeholder:text-[#9CA3AF] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                  />
                </label>
              ))}
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <input
                type="checkbox"
                checked={flattenForms}
                onChange={(e) => setFlattenForms(e.target.checked)}
                className="h-4 w-4 accent-[#5146E5]"
              />
              <div>
                <span className="block text-[13px] font-semibold text-[#172033] dark:text-white">
                  Flatten interactive form fields
                </span>
                <span className="block text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  Converts editable inputs, checkboxes, and dropdowns into static
                  page content
                </span>
              </div>
            </label>
          </>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {file
              ? 'Save changes to download the updated PDF.'
              : 'Select a PDF file above to inspect metadata.'}
          </div>
          <button
            type="button"
            disabled={!file || busy}
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ShieldCheck size={16} />
            {busy ? 'Saving...' : 'Save Updated PDF'}
          </button>
        </div>

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
