import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { decodeJwt } from '../utils/devTextUtils';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEyMyIsIm5hbWUiOiJCaXRzRmxvdyBEZXYiLCJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3MzU2ODk2MDB9.signature_placeholder_not_verified';

export const JwtDecoderTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [token, setToken] = useState(SAMPLE_JWT);
  const [copiedPart, setCopiedPart] = useState<string | null>(null);

  const decoded = useMemo(() => {
    if (!token.trim()) return { ok: false as const, error: null };
    try {
      return { ok: true as const, data: decodeJwt(token) };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Unable to decode JWT.',
      };
    }
  }, [token]);

  const copyJson = async (key: string, obj: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(obj, null, 2));
      setCopiedPart(key);
      setTimeout(() => setCopiedPart(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="jwt-decoder"
        categoryLabel="Developer Tools"
        breadcrumbLabel="JWT Decoder"
        title="JWT Decoder"
        description="Inspect JSON Web Token headers, payload claims, and expiration timestamps completely locally in your browser."
        onBack={onBack}
        onReset={() => setToken('')}
        hasContent={token.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Security notice:</strong> Decoding inspects Base64URL claims
            locally without sending tokens anywhere, and it{' '}
            <strong>does not verify</strong> the cryptographic signature or
            token authenticity.
          </span>
        </div>

        <label className="block">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-[#172033] dark:text-white">
              Encoded JWT (with or without Bearer prefix)
            </span>
            <button
              type="button"
              onClick={() => setToken(SAMPLE_JWT)}
              className="rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
            >
              Load sample
            </button>
          </div>
          <textarea
            value={token}
            onChange={(e) => setToken(e.target.value)}
            rows={4}
            spellCheck={false}
            placeholder="eyJhbGciOi..."
            className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] break-all text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
          />
        </label>

        {decoded.error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-[12.5px] text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            {decoded.error}
          </div>
        )}

        {decoded.ok && (
          <>
            <div className="mt-4 flex flex-wrap gap-2 text-[12px]">
              {decoded.data.isExpired !== null && (
                <span
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    decoded.data.isExpired
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                      : 'bg-emerald-100 text-[#116E4F] dark:bg-emerald-950/50 dark:text-emerald-300'
                  }`}
                >
                  {decoded.data.isExpired ? 'Expired token' : 'Not expired'}
                </span>
              )}
              {decoded.data.issuedAt && (
                <span className="tabular-meta rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[#667085] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0]">
                  iat: {decoded.data.issuedAt}
                </span>
              )}
              {decoded.data.expiresAt && (
                <span className="tabular-meta rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[#667085] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0]">
                  exp: {decoded.data.expiresAt}
                </span>
              )}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {[
                { key: 'header', title: 'Header', data: decoded.data.header },
                { key: 'payload', title: 'Payload', data: decoded.data.payload },
              ].map((panel) => (
                <div
                  key={panel.key}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-white">
                      {panel.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyJson(panel.key, panel.data)}
                      className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                    >
                      {copiedPart === panel.key ? <Check size={12} /> : <Copy size={12} />}
                      {copiedPart === panel.key ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="max-h-64 overflow-auto font-mono text-[12px] text-[#172033] dark:text-[#E5E7EB]">
                    {JSON.stringify(panel.data, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
