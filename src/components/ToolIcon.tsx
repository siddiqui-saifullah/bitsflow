import React from 'react';
import { ToolCategory, ToolId } from '../types/tools';
import { CategoryCustomLogo, ToolCustomLogo } from './ToolLogos';

interface CategoryBadgeIconProps {
  categoryId: Exclude<ToolCategory, 'all'>;
  size?: number;
  className?: string;
}

const CATEGORY_BOX_STYLES: Record<Exclude<ToolCategory, 'all'>, string> = {
  pdf: 'border-rose-200/80 bg-rose-50/80 dark:border-rose-500/25 dark:bg-rose-500/12',
  image:
    'border-violet-200/80 bg-violet-50/80 dark:border-violet-500/25 dark:bg-violet-500/12',
  calculators:
    'border-amber-200/80 bg-amber-50/80 dark:border-amber-500/25 dark:bg-amber-500/12',
  developer:
    'border-sky-200/80 bg-sky-50/80 dark:border-sky-500/25 dark:bg-sky-500/12',
  text: 'border-teal-200/80 bg-teal-50/80 dark:border-teal-500/25 dark:bg-teal-500/12',
  productivity:
    'border-indigo-200/80 bg-indigo-50/80 dark:border-[#6366F1]/25 dark:bg-[#6366F1]/12',
  files:
    'border-orange-200/80 bg-orange-50/80 dark:border-orange-500/25 dark:bg-orange-500/12',
  security:
    'border-emerald-200/80 bg-emerald-50/80 dark:border-emerald-500/25 dark:bg-emerald-500/12',
};

const TOOL_CATEGORY_MAP: Record<ToolId, Exclude<ToolCategory, 'all'>> = {
  'pdf-to-word': 'pdf',
  merge: 'pdf',
  compress: 'pdf',
  split: 'pdf',
  'pdf-to-img': 'pdf',
  'img-to-pdf': 'pdf',
  'pdf-editor': 'pdf',
  sign: 'pdf',
  organize: 'pdf',
  watermark: 'pdf',
  'word-to-pdf': 'pdf',
  'pdf-to-excel': 'pdf',
  'excel-to-pdf': 'pdf',
  'document-scanner': 'pdf',
  'create-pdf': 'pdf',
  metadata: 'pdf',
  'image-studio': 'image',
  'exact-kb-image': 'image',
  'image-cropper': 'image',
  'bg-remover': 'image',
  'image-watermark-blur': 'image',
  'watermark-remover': 'image',
  'image-ocr': 'image',
  'image-exif-cleaner': 'image',
  'image-to-base64': 'image',
  'finance-calc': 'calculators',
  'utility-calc': 'calculators',
  'json-toolkit': 'developer',
  'base64-url': 'developer',
  'regex-tester': 'developer',
  'text-diff': 'developer',
  'jwt-decoder': 'developer',
  'timestamp-converter': 'developer',
  'hash-uuid': 'developer',
  'code-formatter': 'developer',
  'word-counter': 'text',
  'case-slug': 'text',
  'text-cleaner': 'text',
  'markdown-preview': 'text',
  'invoice-generator': 'productivity',
  'pomodoro-notes': 'productivity',
  'expense-splitter': 'productivity',
  'csv-json': 'files',
  'zip-toolkit': 'files',
  'file-inspector-rename': 'files',
  'password-toolkit': 'security',
  'qr-toolkit': 'security',
  'text-redactor': 'security',
  'aes-file-vault': 'security',
};

/** Semantic container accent classes per category badge. */
export function getCategoryIconBoxClass(
  categoryId: Exclude<ToolCategory, 'all'>,
): string {
  return CATEGORY_BOX_STYLES[categoryId];
}

/** Semantic container accent classes matching each tool logo palette. */
export function getToolIconBoxClass(toolId: ToolId): string {
  if (toolId === 'pdf-to-word' || toolId === 'word-to-pdf') {
    return 'border-blue-200/80 bg-blue-50/80 dark:border-blue-500/25 dark:bg-blue-500/12';
  }
  if (toolId === 'pdf-to-excel' || toolId === 'excel-to-pdf') {
    return 'border-emerald-200/80 bg-emerald-50/80 dark:border-emerald-500/25 dark:bg-emerald-500/12';
  }
  if (toolId === 'qr-toolkit') {
    return 'border-indigo-200/80 bg-indigo-50/80 dark:border-[#6366F1]/25 dark:bg-[#6366F1]/12';
  }
  return CATEGORY_BOX_STYLES[TOOL_CATEGORY_MAP[toolId]];
}

/** Renders the custom multi-tone logo for a category. */
export const CategoryBadgeIcon: React.FC<CategoryBadgeIconProps> = ({
  categoryId,
  size = 20,
  className = '',
}) => <CategoryCustomLogo categoryId={categoryId} size={size} className={className} />;

interface ToolIconProps {
  toolId: ToolId;
  size?: number;
  className?: string;
}

/** Renders the custom recognizable emblem/logo for any of the 49 BitsFlow tools. */
export const ToolIcon: React.FC<ToolIconProps> = ({
  toolId,
  size = 20,
  className = '',
}) => <ToolCustomLogo toolId={toolId} size={size} className={className} />;
