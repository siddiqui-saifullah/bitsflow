import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  ScanLine,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { loadImageFromFile } from '../utils/imageUtils';
import {
  buildUpiQrPayload,
  buildVCardQrPayload,
  buildWifiQrPayload,
  QrMode,
  safeExternalHttpUrl,
} from '../utils/qrUtils';

const MODE_OPTIONS: { id: QrMode; label: string }[] = [
  { id: 'text', label: 'URL / Text' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'upi', label: 'UPI Payment' },
  { id: 'vcard', label: 'Contact Card' },
];

export const QrToolkitTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [tab, setTab] = useState<'generate' | 'scan'>('generate');

  // Generator state
  const [mode, setMode] = useState<QrMode>('text');
  const [plainText, setPlainText] = useState('https://bitsflow.in');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiEncryption, setWifiEncryption] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiHidden, setWifiHidden] = useState(false);
  const [upiVpa, setUpiVpa] = useState('');
  const [upiName, setUpiName] = useState('');
  const [upiAmount, setUpiAmount] = useState('');
  const [upiNote, setUpiNote] = useState('');
  const [vcName, setVcName] = useState('');
  const [vcOrg, setVcOrg] = useState('');
  const [vcPhone, setVcPhone] = useState('');
  const [vcEmail, setVcEmail] = useState('');
  const [vcWebsite, setVcWebsite] = useState('');

  const [fgColor, setFgColor] = useState('#111827');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [ecc, setEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [sizePx, setSizePx] = useState<number>(384);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Scanner state
  const [scannedText, setScannedText] = useState('');
  const [scannedSource, setScannedSource] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [copiedScan, setCopiedScan] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const payload = useMemo(() => {
    switch (mode) {
      case 'text':
        return plainText.trim();
      case 'wifi':
        return buildWifiQrPayload({
          ssid: wifiSsid,
          encryption: wifiEncryption,
          password: wifiPassword,
          hidden: wifiHidden,
        });
      case 'upi':
        return buildUpiQrPayload({
          vpa: upiVpa,
          name: upiName,
          amount: upiAmount,
          note: upiNote,
        });
      case 'vcard':
        return buildVCardQrPayload({
          fullName: vcName,
          org: vcOrg,
          phone: vcPhone,
          email: vcEmail,
          website: vcWebsite,
        });
    }
  }, [
    mode,
    plainText,
    wifiSsid,
    wifiEncryption,
    wifiPassword,
    wifiHidden,
    upiVpa,
    upiName,
    upiAmount,
    upiNote,
    vcName,
    vcOrg,
    vcPhone,
    vcEmail,
    vcWebsite,
  ]);

  // Generate QR preview reactively
  useEffect(() => {
    let cancelled = false;
    if (!payload) {
      setQrDataUrl('');
      setQrSvg('');
      return;
    }

    const opts = {
      errorCorrectionLevel: ecc,
      width: sizePx,
      margin: 2,
      color: {
        dark: fgColor,
        light: bgColor,
      },
    } as const;

    void Promise.all([
      QRCode.toDataURL(payload, opts),
      QRCode.toString(payload, { type: 'svg', ...opts }),
    ])
      .then(([pngUrl, svgStr]) => {
        if (!cancelled) {
          setQrDataUrl(pngUrl);
          setQrSvg(svgStr);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus({
            type: 'error',
            message:
              err instanceof Error ? err.message : 'Unable to encode QR payload.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [payload, fgColor, bgColor, ecc, sizePx]);

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (tab !== 'scan') {
      stopCamera();
    }
  }, [tab]);

  const resetWorkspace = () => {
    stopCamera();
    setScannedText('');
    setScannedSource('');
    setStatus(null);
  };

  const getPngBlob = async (): Promise<Blob | null> => {
    if (!qrDataUrl) return null;
    const commaIdx = qrDataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const b64 = qrDataUrl.slice(commaIdx + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: 'image/png' });
  };

  const handleDownloadPng = async () => {
    const blob = await getPngBlob();
    if (!blob) return;
    const filename = sanitizeOutputFilename(`bitsflow-qr-${mode}`, 'png');
    downloadBlob(blob, filename);
    setStatus({ type: 'success', message: `Downloaded ${filename}.` });
  };

  const handleDownloadSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const filename = sanitizeOutputFilename(`bitsflow-qr-${mode}`, 'svg');
    downloadBlob(blob, filename);
    setStatus({ type: 'success', message: `Downloaded ${filename}.` });
  };

  const handleCopyPayload = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 1600);
    } catch {
      setStatus({ type: 'error', message: 'Clipboard access unavailable.' });
    }
  };

  const handleScanImageFiles = async (fileList: FileList | File[]) => {
    const f = Array.from(fileList)[0];
    if (!f) return;
    const check = await validateImageFile(f);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid image.' });
      return;
    }

    let loadedUrl: string | null = null;
    try {
      const loaded = await loadImageFromFile(f);
      loadedUrl = loaded.url;
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(1, loaded.width, loaded.height));
      const w = Math.max(1, Math.round(loaded.width * scale));
      const h = Math.max(1, Math.round(loaded.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');
      ctx.drawImage(loaded.img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, w, h, {
        inversionAttempts: 'attemptBoth',
      });
      if (!decoded) {
        setScannedText('');
        setStatus({
          type: 'warning',
          message: `No QR code detected inside "${f.name}". Try a sharper or higher-contrast crop.`,
        });
        return;
      }
      setScannedText(decoded.data);
      setScannedSource(sanitizeBaseName(f.name));
      setStatus({
        type: 'success',
        message: `Decoded QR code locally from "${f.name}".`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to scan image.',
      });
    } finally {
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    }
  };

  const handleStartCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus({
        type: 'error',
        message:
          'Live camera scanning requires HTTPS or localhost with MediaDevices support.',
      });
      return;
    }

    stopCamera();
    setStatus({ type: 'info', message: 'Requesting local camera access...' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setStatus({
        type: 'info',
        message: 'Point a QR code inside the camera frame to decode locally.',
      });

      window.requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => {});
      });

      const canvas = document.createElement('canvas');
      scanTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
          return;
        }
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(frame.data, canvas.width, canvas.height, {
          inversionAttempts: 'dontInvert',
        });
        if (decoded?.data) {
          setScannedText(decoded.data);
          setScannedSource('Live camera frame');
          setStatus({
            type: 'success',
            message: 'Decoded QR code from camera frame. Camera stopped automatically.',
          });
          stopCamera();
        }
      }, 180);
    } catch (err) {
      stopCamera();
      setStatus({
        type: 'error',
        message:
          err instanceof Error
            ? `Camera unavailable: ${err.message}`
            : 'Camera permission was denied or no camera was detected.',
      });
    }
  };

  const handleCopyScanned = async () => {
    if (!scannedText) return;
    try {
      await navigator.clipboard.writeText(scannedText);
      setCopiedScan(true);
      setTimeout(() => setCopiedScan(false), 1600);
    } catch {
      setStatus({ type: 'error', message: 'Clipboard access unavailable.' });
    }
  };

  const verifiedHttpHref = useMemo(
    () => (scannedText ? safeExternalHttpUrl(scannedText) : null),
    [scannedText],
  );

  const inputClass =
    'mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] outline-none transition focus:border-[#5146E5] dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:focus:border-[#818CF8]';

  return (
    <div>
      <ToolHeader
        toolId="qr-toolkit"
        categoryLabel="Security Tools"
        breadcrumbLabel="QR Generator & Scanner"
        title="QR Code Generator & Scanner"
        description="Create customizable QR codes for URLs, Wi-Fi, UPI payments, and vCards, or decode QR codes from images and your camera offline."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(scannedText || cameraActive)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-5 flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-4 dark:border-[#23283B]">
          <button
            type="button"
            onClick={() => setTab('generate')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition ${
              tab === 'generate'
                ? 'bg-[#5146E5] text-white'
                : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
            }`}
          >
            <QrCode size={15} />
            Generate QR Code
          </button>
          <button
            type="button"
            onClick={() => setTab('scan')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition ${
              tab === 'scan'
                ? 'bg-[#5146E5] text-white'
                : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
            }`}
          >
            <ScanLine size={15} />
            Scan QR Image / Camera
          </button>
        </div>

        {tab === 'generate' ? (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.9fr]">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition ${
                      mode === opt.id
                        ? 'border-[#5146E5] bg-[#EEF2FF] text-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] hover:bg-white hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {mode === 'text' && (
                <label className="block rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                  <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                    Website URL or plain text
                  </span>
                  <textarea
                    rows={4}
                    value={plainText}
                    onChange={(e) => setPlainText(e.target.value)}
                    placeholder="https://example.com or any text snippet"
                    className={inputClass}
                  />
                </label>
              )}

              {mode === 'wifi' && (
                <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:grid-cols-2 dark:border-[#23283B] dark:bg-[#090B10]">
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Network name (SSID)
                    </span>
                    <input
                      type="text"
                      value={wifiSsid}
                      onChange={(e) => setWifiSsid(e.target.value)}
                      placeholder="MyOfficeWiFi"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Security
                    </span>
                    <select
                      value={wifiEncryption}
                      onChange={(e) =>
                        setWifiEncryption(e.target.value as 'WPA' | 'WEP' | 'nopass')
                      }
                      className={inputClass}
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Open (No password)</option>
                    </select>
                  </label>
                  {wifiEncryption !== 'nopass' && (
                    <label className="block sm:col-span-2">
                      <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                        Wi-Fi password
                      </span>
                      <input
                        type="text"
                        value={wifiPassword}
                        onChange={(e) => setWifiPassword(e.target.value)}
                        placeholder="Network password"
                        className={inputClass}
                      />
                    </label>
                  )}
                  <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#172033] sm:col-span-2 dark:text-[#E5E7EB]">
                    <input
                      type="checkbox"
                      checked={wifiHidden}
                      onChange={(e) => setWifiHidden(e.target.checked)}
                      className="h-4 w-4 accent-[#5146E5]"
                    />
                    Hidden SSID network
                  </label>
                </div>
              )}

              {mode === 'upi' && (
                <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:grid-cols-2 dark:border-[#23283B] dark:bg-[#090B10]">
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      UPI ID / VPA
                    </span>
                    <input
                      type="text"
                      value={upiVpa}
                      onChange={(e) => setUpiVpa(e.target.value)}
                      placeholder="merchant@okicici"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Payee Name
                    </span>
                    <input
                      type="text"
                      value={upiName}
                      onChange={(e) => setUpiName(e.target.value)}
                      placeholder="Grawity Studio"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Amount (INR, optional)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={upiAmount}
                      onChange={(e) => setUpiAmount(e.target.value)}
                      placeholder="499.00"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Note (optional)
                    </span>
                    <input
                      type="text"
                      value={upiNote}
                      onChange={(e) => setUpiNote(e.target.value)}
                      placeholder="Invoice #104"
                      className={inputClass}
                    />
                  </label>
                </div>
              )}

              {mode === 'vcard' && (
                <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:grid-cols-2 dark:border-[#23283B] dark:bg-[#090B10]">
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Full Name
                    </span>
                    <input
                      type="text"
                      value={vcName}
                      onChange={(e) => setVcName(e.target.value)}
                      placeholder="Aarav Verma"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Organization (optional)
                    </span>
                    <input
                      type="text"
                      value={vcOrg}
                      onChange={(e) => setVcOrg(e.target.value)}
                      placeholder="Company or Studio"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Phone
                    </span>
                    <input
                      type="tel"
                      value={vcPhone}
                      onChange={(e) => setVcPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Email
                    </span>
                    <input
                      type="email"
                      value={vcEmail}
                      onChange={(e) => setVcEmail(e.target.value)}
                      placeholder="contact@example.com"
                      className={inputClass}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Website (optional)
                    </span>
                    <input
                      type="url"
                      value={vcWebsite}
                      onChange={(e) => setVcWebsite(e.target.value)}
                      placeholder="https://example.com"
                      className={inputClass}
                    />
                  </label>
                </div>
              )}

              <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:grid-cols-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <label className="block">
                  <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                    Foreground
                  </span>
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="mt-1.5 h-9 w-full cursor-pointer rounded border border-[#E5E7EB] bg-white p-0.5 dark:border-[#23283B] dark:bg-[#131620]"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                    Background
                  </span>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="mt-1.5 h-9 w-full cursor-pointer rounded border border-[#E5E7EB] bg-white p-0.5 dark:border-[#23283B] dark:bg-[#131620]"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                    Error Correction
                  </span>
                  <select
                    value={ecc}
                    onChange={(e) => setEcc(e.target.value as 'L' | 'M' | 'Q' | 'H')}
                    className={inputClass}
                  >
                    <option value="L">L (7%)</option>
                    <option value="M">M (15%)</option>
                    <option value="Q">Q (25%)</option>
                    <option value="H">H (30%)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                    PNG Size
                  </span>
                  <select
                    value={sizePx}
                    onChange={(e) => setSizePx(Number(e.target.value))}
                    className={inputClass}
                  >
                    <option value={256}>256 px</option>
                    <option value={384}>384 px</option>
                    <option value={512}>512 px</option>
                    <option value={768}>768 px</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="flex flex-col items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
              <div className="flex w-full items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                <span className="font-semibold text-[#172033] dark:text-white">
                  Live QR Output
                </span>
                <button
                  type="button"
                  disabled={!payload}
                  onClick={handleCopyPayload}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                >
                  {copiedPayload ? <Check size={12} /> : <Copy size={12} />}
                  {copiedPayload ? 'Copied' : 'Copy data'}
                </button>
              </div>

              <div className="my-5 flex min-h-[240px] w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Generated QR code"
                    className="h-56 w-56 rounded object-contain"
                  />
                ) : (
                  <span className="text-center text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                    Fill the required field(s) to generate your QR code locally.
                  </span>
                )}
              </div>

              <div className="grid w-full grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!qrDataUrl}
                  onClick={handleDownloadPng}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Download size={14} /> PNG
                </button>
                <button
                  type="button"
                  disabled={!qrSvg}
                  onClick={handleDownloadSvg}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
                >
                  <Download size={14} /> SVG
                </button>
              </div>

              {qrDataUrl && (
                <ChainWorkflowBar
                  className="w-full"
                  sourceLabel="QR Generator"
                  buildFiles={async () => {
                    const blob = await getPngBlob();
                    return blob
                      ? [
                          new File(
                            [blob],
                            sanitizeOutputFilename(`bitsflow-qr-${mode}`, 'png'),
                            { type: 'image/png' },
                          ),
                        ]
                      : [];
                  }}
                  actions={[
                    { targetToolId: 'img-to-pdf', label: 'Add to PDF' },
                    { targetToolId: 'image-studio', label: 'Resize / Convert' },
                    { targetToolId: 'exact-kb-image', label: 'Exact KB Limit' },
                  ]}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-3">
                <h3 className="text-[13.5px] font-semibold text-[#172033] dark:text-white">
                  Option A · Upload QR image
                </h3>
                <DropZone
                  accept="image/*"
                  onFiles={handleScanImageFiles}
                  title="Drop QR screenshot or photo"
                  subtitle="Decoded locally in memory using canvas pixel scanning"
                  compact
                />
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[#172033] dark:text-white">
                    Option B · Live Camera Scan
                  </h3>
                  <p className="mt-1 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Camera frames are scanned inside your browser tab and discarded
                    immediately. Nothing is recorded or uploaded.
                  </p>
                </div>

                {cameraActive && (
                  <div className="my-3 overflow-hidden rounded-lg border border-[#E5E7EB] bg-black dark:border-[#23283B]">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="h-52 w-full object-cover"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={cameraActive ? stopCamera : handleStartCamera}
                  className={`mt-3 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-medium transition ${
                    cameraActive
                      ? 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50'
                      : 'bg-[#5146E5] text-white hover:bg-[#4338CA]'
                  }`}
                >
                  {cameraActive ? <CameraOff size={15} /> : <Camera size={15} />}
                  {cameraActive ? 'Stop Camera' : 'Start Camera Scanner'}
                </button>
              </div>
            </div>

            {scannedText && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#116E4F] dark:text-emerald-200">
                    Decoded payload ({scannedSource})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyScanned}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1 text-[12px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
                    >
                      {copiedScan ? <Check size={13} /> : <Copy size={13} />}
                      {copiedScan ? 'Copied' : 'Copy payload'}
                    </button>
                    {verifiedHttpHref && (
                      <a
                        href={verifiedHttpHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-[12px] font-medium text-white transition hover:bg-emerald-700"
                      >
                        <ExternalLink size={13} />
                        Open link
                      </a>
                    )}
                  </div>
                </div>
                <pre className="max-h-48 overflow-auto rounded-lg border border-emerald-200/80 bg-white p-3 text-[12.5px] whitespace-pre-wrap break-all text-[#172033] dark:border-emerald-900/60 dark:bg-[#131620] dark:text-white">
                  {scannedText}
                </pre>
              </div>
            )}
          </div>
        )}

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
