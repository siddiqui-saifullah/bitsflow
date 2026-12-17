import JSZip from 'jszip';
import { WORKSPACE_LIMITS } from './limits';

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

/**
 * Packages generated client-side files into a ZIP archive via JSZip
 * with bounded entry count and memory-safe deflated compression.
 */
export async function createZipBlob(entries: ZipEntryInput[]): Promise<Blob> {
  if (!entries.length) {
    throw new Error('No files available to package into ZIP.');
  }
  if (entries.length > WORKSPACE_LIMITS.MAX_ZIP_ENTRIES) {
    throw new Error(
      `ZIP export is limited to ${WORKSPACE_LIMITS.MAX_ZIP_ENTRIES} files per batch.`,
    );
  }

  const zip = new JSZip();
  for (const entry of entries) {
    const safeName = entry.name.split(/[\\/]/).pop() || 'file.bin';
    zip.file(safeName, entry.data);
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 5 },
  });
}
