import React, { useState } from 'react';
import { AlertTriangle, Download, KeyRound, Lock, Unlock } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { decryptBytesAesGcm, encryptBytesAesGcm } from '../utils/phase3Utils';

const MAX_CRYPTO_BYTES = 75 * 1024 * 1024;

export const AesFileVaultTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const resetWorkspace = () => {
    setFile(null);
    setPassword('');
    setConfirmPassword('');
    setStatus(null);
  };

  const handleFile = (list: FileList | File[]) => {
    const f = Array.from(list)[0];
    if (!f) return;
    if (f.size === 0) {
      setStatus({ type: 'error', message: 'Selected file is empty.' });
      return;
    }
    if (f.size > MAX_CRYPTO_BYTES) {
      setStatus({
        type: 'error',
        message: 'File exceeds the 75 MB browser Web Crypto memory limit.',
      });
      return;
    }
    setFile(f);
    if (f.name.toLowerCase().endsWith('.bfenc')) {
      setMode('decrypt');
    }
    setStatus(null);
  };

  const handleRun = async () => {
    if (!file || busy) return;
    if (!password) {
      setStatus({ type: 'error', message: 'Enter a passphrase.' });
      return;
    }
    if (mode === 'encrypt' && password !== confirmPassword) {
      setStatus({ type: 'error', message: 'Passphrases do not match.' });
      return;
    }

    setBusy(true);
    setStatus({
      type: 'info',
      message:
        mode === 'encrypt'
          ? 'Deriving AES-256-GCM key (PBKDF2 250k iterations) and encrypting locally...'
          : 'Deriving key and verifying AES-GCM authentication tag...',
    });

    try {
      const raw = new Uint8Array(await file.arrayBuffer());
      if (mode === 'encrypt') {
        const encrypted = await encryptBytesAesGcm(raw, password, {
          originalName: file.name,
          mimeType: file.type || 'application/octet-stream',
        });
        const outName = `${sanitizeBaseName(file.name)}.bfenc`;
        const blob = new Blob([new Uint8Array(encrypted)], {
          type: 'application/octet-stream',
        });
        downloadBlob(blob, outName);
        setStatus({
          type: 'success',
          message: `Encrypted and downloaded ${outName} (${formatBytes(blob.size)}).`,
        });
      } else {
        const { data, meta } = await decryptBytesAesGcm(raw, password);
        const rawLeaf =
          (meta.originalName || 'decrypted-file').split(/[\\/]/).pop() ||
          'decrypted-file';
        const dot = rawLeaf.lastIndexOf('.');
        const safeLeaf =
          dot > 0
            ? sanitizeOutputFilename(rawLeaf, rawLeaf.slice(dot + 1), 'decrypted')
            : sanitizeBaseName(rawLeaf, 'decrypted');
        const blob = new Blob([new Uint8Array(data)], {
          type: meta.mimeType || 'application/octet-stream',
        });
        downloadBlob(blob, safeLeaf);
        setStatus({
          type: 'success',
          message: `Decrypted and restored "${safeLeaf}" (${formatBytes(blob.size)}).`,
        });
      }
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Crypto operation failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="aes-file-vault"
        categoryLabel="Security Tools"
        breadcrumbLabel="AES-256 File Vault"
        title="AES-256-GCM File Encryptor & Decryptor"
        description="Encrypt any file locally with PBKDF2 (250,000 SHA-256 iterations) + authenticated AES-256-GCM, or decrypt .bfenc files."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file || password)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Recovery warning:</strong> Passphrases are never stored or
            transmitted. Lost passphrases cannot be recovered — keep a secure
            backup of your passphrase.
          </span>
        </div>

        <div className="mb-4 flex gap-2">
          {(
            [
              { id: 'encrypt', label: 'Encrypt File', icon: Lock },
              { id: 'decrypt', label: 'Decrypt .bfenc File', icon: Unlock },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setMode(t.id);
                  setStatus(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition ${
                  mode === t.id
                    ? 'bg-[#5146E5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                }`}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        <DropZone
          accept={mode === 'decrypt' ? '.bfenc' : '*/*'}
          compact={Boolean(file)}
          title={
            file
              ? `${file.name} (${formatBytes(file.size)})`
              : mode === 'encrypt'
                ? 'Drop any file to encrypt locally (up to 75 MB)'
                : 'Drop a .bfenc encrypted file to decrypt'
          }
          subtitle="Authenticated AES-256-GCM encryption via Web Crypto API"
          buttonText={file ? 'Replace file' : 'Select file'}
          onFiles={handleFile}
        />

        {file && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
              <span className="inline-flex items-center gap-1">
                <KeyRound size={13} /> Passphrase
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter strong passphrase..."
                className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
              />
            </label>

            {mode === 'encrypt' && (
              <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
                Confirm Passphrase
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter passphrase..."
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
                />
              </label>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {file
              ? `Ready to ${mode} "${file.name}".`
              : `Select a file above to ${mode}.`}
          </div>
          <button
            type="button"
            disabled={!file || !password || busy}
            onClick={handleRun}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download size={16} />
            {busy
              ? 'Processing...'
              : mode === 'encrypt'
                ? 'Encrypt & Download .bfenc'
                : 'Decrypt & Restore File'}
          </button>
        </div>

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
