import { z } from 'zod';
import { WORKSPACE_LIMITS } from './limits';

export const OutputFilenameSchema = z
  .string()
  .trim()
  .min(1, 'Filename cannot be empty.')
  .max(120, 'Filename must be 120 characters or fewer.');

export const MetadataFormSchema = z.object({
  title: z.string().max(300),
  author: z.string().max(200),
  subject: z.string().max(400),
  keywords: z.string().max(400),
  creator: z.string().max(200),
  producer: z.string().max(200),
});

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}

function containsAsciiSignature(
  bytes: Uint8Array,
  signature: string,
  maxOffset = bytes.length,
): boolean {
  const sigBytes = Array.from(signature, (ch) => ch.charCodeAt(0));
  const limit = Math.min(maxOffset, bytes.length - sigBytes.length);
  for (let i = 0; i <= limit; i++) {
    let matched = true;
    for (let j = 0; j < sigBytes.length; j++) {
      if (bytes[i + j] !== sigBytes[j]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

/**
 * Validates that a file genuinely starts with a PDF header (%PDF- within first 1024 bytes)
 * and obeys workspace size limits, rather than trusting the file extension alone.
 */
export async function validatePdfFile(file: File): Promise<FileValidationResult> {
  if (!file || file.size === 0) {
    return { valid: false, reason: 'The selected file is empty.' };
  }
  if (file.size > WORKSPACE_LIMITS.MAX_PDF_BYTES) {
    return {
      valid: false,
      reason: `File exceeds the ${Math.round(WORKSPACE_LIMITS.MAX_PDF_BYTES / (1024 * 1024))} MB browser processing limit.`,
    };
  }

  try {
    const headerBuf = await file.slice(0, 1024).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    const hasPdfSignature = containsAsciiSignature(bytes, '%PDF-', 1024);
    if (!hasPdfSignature) {
      return {
        valid: false,
        reason: `"${file.name}" does not have a valid PDF file header (%PDF-).`,
      };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: `Unable to read "${file.name}".` };
  }
}

/**
 * Validates image files via magic bytes (PNG, JPEG, GIF, WebP, BMP)
 * or sanitized SVG header inspection without executing SVG markup.
 */
export async function validateImageFile(
  file: File,
): Promise<FileValidationResult> {
  if (!file || file.size === 0) {
    return { valid: false, reason: 'The selected image file is empty.' };
  }
  if (file.size > WORKSPACE_LIMITS.MAX_IMAGE_BYTES) {
    return {
      valid: false,
      reason: `"${file.name}" exceeds the ${Math.round(WORKSPACE_LIMITS.MAX_IMAGE_BYTES / (1024 * 1024))} MB image limit.`,
    };
  }

  try {
    const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
    const isPng =
      head.length >= 4 &&
      head[0] === 0x89 &&
      head[1] === 0x50 &&
      head[2] === 0x4e &&
      head[3] === 0x47;
    const isJpeg =
      head.length >= 3 &&
      head[0] === 0xff &&
      head[1] === 0xd8 &&
      head[2] === 0xff;
    const isGif = containsAsciiSignature(head, 'GIF8', 0);
    const isBmp = head.length >= 2 && head[0] === 0x42 && head[1] === 0x4d;
    const isWebp =
      containsAsciiSignature(head, 'RIFF', 0) &&
      head.length >= 12 &&
      head[8] === 0x57 &&
      head[9] === 0x45 &&
      head[10] === 0x42 &&
      head[11] === 0x50;

    if (isPng || isJpeg || isGif || isBmp || isWebp) {
      return { valid: true };
    }

    // Check SVG safely as text (reject active script content)
    if (
      file.type === 'image/svg+xml' ||
      file.name.toLowerCase().endsWith('.svg')
    ) {
      const text = await file.text();
      if (!/<svg[\s>]/i.test(text)) {
        return { valid: false, reason: `"${file.name}" is not a valid SVG.` };
      }
      if (
        /<script[\s>]/i.test(text) ||
        /<foreignObject[\s>]/i.test(text) ||
        /<(iframe|object|embed)[\s>]/i.test(text) ||
        /\son\w+\s*=/i.test(text) ||
        /javascript\s*:/i.test(text)
      ) {
        return {
          valid: false,
          reason: `"${file.name}" contains active SVG script/embed content and was blocked.`,
        };
      }
      return { valid: true };
    }

    return {
      valid: false,
      reason: `"${file.name}" is not a supported image format (PNG, JPG, WebP, GIF, BMP, or SVG).`,
    };
  } catch {
    return { valid: false, reason: `Unable to validate "${file.name}".` };
  }
}
