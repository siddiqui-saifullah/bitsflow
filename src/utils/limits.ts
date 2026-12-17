export const WORKSPACE_LIMITS = {
  MAX_PDF_BYTES: 150 * 1024 * 1024, // 150 MB per PDF
  MAX_IMAGE_BYTES: 35 * 1024 * 1024, // 35 MB per image
  MAX_PDF_PAGES: 500, // Page cap for browser memory safety
  MAX_PREVIEW_THUMBS: 150, // Cap simultaneous rendered thumbnails
  MAX_BATCH_FILES: 60, // Max files per batch merge/image operation
  MAX_IMAGE_DIMENSION: 8192, // Max output pixel width/height
  MAX_ZIP_ENTRIES: 250,
} as const;
