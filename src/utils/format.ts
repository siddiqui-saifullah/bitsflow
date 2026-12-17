const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Strips path separators, control characters, and reserved OS filenames
 * before passing a filename to browser downloads or ZIP entries.
 */
export function sanitizeBaseName(filename: string, fallback = 'document'): string {
  const leaf = filename.split(/[\\/]/).pop() ?? filename;
  const noExt = leaf.replace(/\.[^.]+$/, '');
  // eslint-disable-next-line no-control-regex
  const cleaned = noExt.replace(/[\x00-\x1f<>:"/\\|?*]+/g, '_').replace(/\.+/g, '.').replace(/^[.\s]+|[.\s]+$/g, '');
  const truncated = cleaned.slice(0, 96);
  if (!truncated || RESERVED_WINDOWS_NAMES.test(truncated)) {
    return fallback;
  }
  return truncated;
}

export function sanitizeOutputFilename(
  rawName: string,
  extension: string,
  fallback = 'document',
): string {
  const cleanExt = extension.replace(/^\.+/, '').toLowerCase();
  const base = sanitizeBaseName(
    rawName.toLowerCase().endsWith(`.${cleanExt}`) ? rawName : `${rawName}.${cleanExt}`,
    fallback,
  );
  return `${base}.${cleanExt}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
