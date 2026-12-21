import React from 'react';
import {
  Archive,
  Braces,
  Calculator,
  CaseSensitive,
  Clock,
  Code2,
  Crop,
  Eraser,
  EyeOff,
  FileCode2,
  FileDiff,
  FileImage,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Files,
  Fingerprint,
  Gauge,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Link2,
  Lock,
  Minimize2,
  PenLine,
  Pipette,
  QrCode,
  Receipt,
  Regex,
  RotateCw,
  Ruler,
  Scan,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Timer,
  Users,
} from 'lucide-react';
import { ToolCategory, ToolId } from '../types/tools';

interface CategoryBadgeIconProps {
  categoryId: Exclude<ToolCategory, 'all'>;
  size?: number;
  className?: string;
}

/** Shared icon mapper for tool category cards and navigation rows. */
export const CategoryBadgeIcon: React.FC<CategoryBadgeIconProps> = ({
  categoryId,
  size = 20,
  className = '',
}) => {
  const props = { size, strokeWidth: 1.75, className };
  switch (categoryId) {
    case 'pdf':
      return <Layers {...props} />;
    case 'image':
      return <ImageIcon {...props} />;
    case 'developer':
      return <Braces {...props} />;
    case 'text':
      return <FileText {...props} />;
    case 'files':
      return <Archive {...props} />;
    case 'security':
      return <ShieldCheck {...props} />;
    case 'calculators':
      return <Calculator {...props} />;
    case 'productivity':
      return <Timer {...props} />;
  }
};

interface ToolIconProps {
  toolId: ToolId;
  size?: number;
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({
  toolId,
  size = 20,
  className = '',
}) => {
  const props = { size, strokeWidth: 1.75, className };

  switch (toolId) {
    case 'merge':
      return <Layers {...props} />;
    case 'split':
      return <Scissors {...props} />;
    case 'compress':
      return <Minimize2 {...props} />;
    case 'organize':
      return <RotateCw {...props} />;
    case 'pdf-to-img':
      return <ImageIcon {...props} />;
    case 'img-to-pdf':
      return <FileImage {...props} />;
    case 'sign':
      return <PenLine {...props} />;
    case 'watermark':
      return <Stamp {...props} />;
    case 'metadata':
      return <ShieldCheck {...props} />;
    case 'document-scanner':
      return <Scan {...props} />;
    case 'create-pdf':
      return <FilePlus2 {...props} />;
    case 'image-studio':
      return <SlidersHorizontal {...props} />;
    case 'exact-kb-image':
      return <Gauge {...props} />;
    case 'image-cropper':
      return <Crop {...props} />;
    case 'image-exif-cleaner':
      return <Eraser {...props} />;
    case 'image-to-base64':
      return <Pipette {...props} />;
    case 'image-watermark-blur':
      return <EyeOff {...props} />;
    case 'json-toolkit':
      return <Braces {...props} />;
    case 'jwt-decoder':
      return <KeyRound {...props} />;
    case 'base64-url':
      return <Link2 {...props} />;
    case 'regex-tester':
      return <Regex {...props} />;
    case 'text-diff':
      return <FileDiff {...props} />;
    case 'hash-uuid':
      return <Fingerprint {...props} />;
    case 'timestamp-converter':
      return <Clock {...props} />;
    case 'code-formatter':
      return <Code2 {...props} />;
    case 'word-counter':
      return <FileText {...props} />;
    case 'case-slug':
      return <CaseSensitive {...props} />;
    case 'text-cleaner':
      return <Sparkles {...props} />;
    case 'markdown-preview':
      return <FileCode2 {...props} />;
    case 'zip-toolkit':
      return <Archive {...props} />;
    case 'csv-json':
      return <FileSpreadsheet {...props} />;
    case 'file-inspector-rename':
      return <Files {...props} />;
    case 'password-toolkit':
      return <Lock {...props} />;
    case 'text-redactor':
      return <EyeOff {...props} />;
    case 'aes-file-vault':
      return <ShieldAlert {...props} />;
    case 'qr-toolkit':
      return <QrCode {...props} />;
    case 'finance-calc':
      return <Calculator {...props} />;
    case 'utility-calc':
      return <Ruler {...props} />;
    case 'invoice-generator':
      return <Receipt {...props} />;
    case 'pomodoro-notes':
      return <Timer {...props} />;
    case 'expense-splitter':
      return <Users {...props} />;
    default:
      return <FileSpreadsheet {...props} />;
  }
};
