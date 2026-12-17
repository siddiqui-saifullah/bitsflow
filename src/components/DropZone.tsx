import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

interface DropZoneProps {
  accept: string;
  multiple?: boolean;
  title: string;
  subtitle: string;
  buttonText?: string;
  compact?: boolean;
  onFiles: (files: FileList | File[]) => void;
}

export const DropZone: React.FC<DropZoneProps> = ({
  accept,
  multiple = false,
  title,
  subtitle,
  buttonText = 'Browse files',
  compact = false,
  onFiles,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      onFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={title}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setDragging(false);
      }}
      onDrop={handleDrop}
      className={`group cursor-pointer rounded-xl border border-dashed text-center transition-[transform,border-color,background-color] duration-150 ease-out ${
        compact ? 'px-5 py-5' : 'px-6 py-10'
      } ${
        dragging
          ? 'scale-[1.01] border-[#5146E5] bg-[#5146E5]/6 shadow-md dark:border-[#6366F1] dark:bg-[#6366F1]/12'
          : 'border-[#D1D5DB] bg-[#F7F8FA] hover:border-[#5146E5]/70 hover:bg-[#F1F3F6] dark:border-[#334155] dark:bg-[#090B10] dark:hover:border-[#6366F1] dark:hover:bg-[#131C31]'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />
      <div
        className={`mx-auto mb-3 grid h-10 w-10 place-items-center rounded-lg border border-[#E5E7EB] bg-white text-[#5146E5] transition-transform duration-200 dark:border-[#6366F1]/25 dark:bg-[#6366F1]/12 dark:text-[#A5B4FC] ${
          dragging
            ? '-translate-y-1 scale-110'
            : 'group-hover:-translate-y-0.5 group-hover:scale-105'
        }`}
      >
        <Upload size={18} strokeWidth={1.8} />
      </div>
      <div className="text-[14px] font-semibold text-[#172033] dark:text-[#F3F4F6]">
        {title}
      </div>
      <p className="mt-1 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
        {subtitle}
      </p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-[13px] font-medium text-[#172033] shadow-xs transition hover:border-[#9CA3AF] hover:bg-[#F9FAFB] active:scale-[0.98] dark:border-[#2E344B] dark:bg-[#181C2A] dark:text-[#F3F4F6] dark:hover:border-[#475569] dark:hover:bg-[#212639]"
      >
        {buttonText}
      </button>
    </div>
  );
};
