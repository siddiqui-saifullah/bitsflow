import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { downloadBlob } from '../utils/format';
import { csvToJsonObjects, jsonArrayToCsv, parseCsv } from '../utils/phase2Utils';

const SAMPLE_CSV = `name,role,city,active
Asha,Engineer,Bengaluru,true
Ravi,Designer,Pune,true
Kabir,Analyst,Delhi,false`;

export const CsvJsonTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [mode, setMode] = useState<'csv-table' | 'csv-to-json' | 'json-to-csv'>(
    'csv-table',
  );
  const [input, setInput] = useState(SAMPLE_CSV);
  const [tableFilter, setTableFilter] = useState('');
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const tableRows = useMemo(() => {
    if (mode === 'json-to-csv') return [];
    return parseCsv(input);
  }, [input, mode]);

  const filteredBodyRows = useMemo(() => {
    if (tableRows.length <= 1) return [];
    const q = tableFilter.trim().toLowerCase();
    const body = tableRows.slice(1);
    if (!q) return body;
    return body.filter((r) => r.some((cell) => cell.toLowerCase().includes(q)));
  }, [tableRows, tableFilter]);

  const converted = useMemo(() => {
    if (mode === 'csv-table' || !input.trim()) return { ok: true as const, text: '' };
    try {
      if (mode === 'csv-to-json') {
        return {
          ok: true as const,
          text: JSON.stringify(csvToJsonObjects(input), null, 2),
        };
      }
      const parsed = JSON.parse(input);
      return { ok: true as const, text: jsonArrayToCsv(parsed) };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Conversion failed.',
      };
    }
  }, [input, mode]);

  const handleFile = async (list: FileList | File[]) => {
    const f = Array.from(list)[0];
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) {
      setStatus({
        type: 'error',
        message: `"${f.name}" exceeds the 25 MB browser CSV/JSON text limit.`,
      });
      return;
    }
    setStatus(null);
    const text = await f.text();
    setInput(text);
    if (f.name.toLowerCase().endsWith('.json')) {
      setMode('json-to-csv');
    } else {
      setMode('csv-table');
    }
  };

  const handleCopy = async () => {
    if (!converted.ok || !converted.text) return;
    try {
      await navigator.clipboard.writeText(converted.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="csv-json"
        categoryLabel="File Tools"
        breadcrumbLabel="CSV & JSON"
        title="CSV Table Viewer & CSV ↔ JSON"
        description="Preview CSV files as a searchable table or convert cleanly between CSV and JSON locally."
        onBack={onBack}
        onReset={() => {
          setInput('');
          setTableFilter('');
          setStatus(null);
        }}
        hasContent={input.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'csv-table', label: 'CSV Table Preview' },
                { id: 'csv-to-json', label: 'CSV → JSON' },
                { id: 'json-to-csv', label: 'JSON → CSV' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  mode === tab.id
                    ? 'bg-[#5146E5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setMode('csv-table');
              setInput(SAMPLE_CSV);
            }}
            className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
          >
            Load sample CSV
          </button>
        </div>

        <DropZone
          accept=".csv,.json,text/csv,application/json"
          compact
          title="Drop a .csv or .json file, or paste below"
          subtitle="Processed locally in browser · Supports quoted CSV fields"
          buttonText="Select file"
          onFiles={handleFile}
        />

        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
              Source ({mode === 'json-to-csv' ? 'JSON Array' : 'CSV'})
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={12}
              spellCheck={false}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
            />
          </div>

          <div className="lg:col-span-7">
            {mode === 'csv-table' ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="tabular-meta text-[12px] font-semibold text-[#172033] dark:text-white">
                    Table preview ({filteredBodyRows.length} rows)
                  </span>
                  <div className="relative">
                    <Search
                      size={13}
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#667085]"
                    />
                    <input
                      type="text"
                      value={tableFilter}
                      onChange={(e) => setTableFilter(e.target.value)}
                      placeholder="Filter rows..."
                      className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] py-1 pl-8 pr-2.5 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
                    />
                  </div>
                </div>

                <div className="max-h-[290px] overflow-auto rounded-lg border border-[#E5E7EB] dark:border-[#23283B]">
                  {tableRows.length > 0 ? (
                    <table className="w-full border-collapse text-left text-[12px]">
                      <thead className="sticky top-0 bg-[#F7F8FA] text-[#172033] dark:bg-[#090B10] dark:text-white">
                        <tr>
                          {tableRows[0].map((h, i) => (
                            <th
                              key={i}
                              className="border-b border-[#E5E7EB] px-3 py-2 font-semibold dark:border-[#23283B]"
                            >
                              {h || `Col ${i + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBodyRows.slice(0, 200).map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b border-[#E5E7EB]/60 last:border-b-0 hover:bg-[#F7F8FA] dark:border-[#23283B]/60 dark:hover:bg-[#1F2538]"
                          >
                            {tableRows[0].map((_, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3 py-1.5 text-[#172033] dark:text-[#E5E7EB]"
                              >
                                {row[cIdx] ?? ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="p-6 text-center text-[12.5px] text-[#667085] dark:text-[#A1AAC0]">
                      Paste or drop a CSV file to preview rows.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[#172033] dark:text-white">
                    {mode === 'csv-to-json' ? 'JSON Output' : 'CSV Output'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={!converted.ok || !converted.text}
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                    >
                      {copied ? <Check size={12} /> : <Copy size={12} />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      disabled={!converted.ok || !converted.text}
                      onClick={() => {
                        if (!converted.ok) return;
                        const isJson = mode === 'csv-to-json';
                        downloadBlob(
                          new Blob([converted.text], {
                            type: isJson
                              ? 'application/json;charset=utf-8'
                              : 'text/csv;charset=utf-8',
                          }),
                          isJson ? 'converted.json' : 'converted.csv',
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                    >
                      <Download size={12} /> Download
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  rows={12}
                  value={converted.ok ? converted.text : ''}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
                />
                {!converted.ok && (
                  <p className="mt-1.5 text-[12px] text-rose-600 dark:text-rose-400">
                    {converted.error}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
