import React from 'react';
import { ToolCategory, ToolId } from '../types/tools';

export interface LogoSvgProps {
  size?: number;
  className?: string;
}

const Svg: React.FC<
  LogoSvgProps & { children: React.ReactNode }
> = ({ size = 20, className = '', children }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const CategoryCustomLogo: React.FC<
  LogoSvgProps & { categoryId: Exclude<ToolCategory, 'all'> }
> = ({ categoryId, size = 20, className }) => {
  switch (categoryId) {
    case 'pdf':
      return (
        <Svg size={size} className={className}>
          <rect x="4" y="2.5" width="13" height="17" rx="2.2" fill="#FDA4AF" />
          <rect x="6.5" y="4.5" width="13.5" height="17" rx="2.2" fill="#E11D48" />
          <path d="M15.5 4.5H17.8L20 6.7V8.5H16.5C15.9 8.5 15.5 8.1 15.5 7.5V4.5Z" fill="#FECDD3" />
          <rect x="8.8" y="10.2" width="8.5" height="1.8" rx="0.9" fill="#FFFFFF" />
          <rect x="8.8" y="13.5" width="6.2" height="1.8" rx="0.9" fill="#FFE4E6" />
          <rect x="8.8" y="16.8" width="4.4" height="1.6" rx="0.8" fill="#FECDD3" />
        </Svg>
      );
    case 'image':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#7C3AED" />
          <circle cx="8.2" cy="8.8" r="2.1" fill="#FDE047" />
          <path d="M4.5 17.5L9.5 12L13.2 15.6L16.2 12.6L19.5 17.5H4.5Z" fill="#DDD6FE" />
        </Svg>
      );
    case 'calculators':
      return (
        <Svg size={size} className={className}>
          <rect x="4" y="2.5" width="16" height="19" rx="3" fill="#D97706" />
          <rect x="6.5" y="5" width="11" height="4.2" rx="1.2" fill="#FEF3C7" />
          <circle cx="8" cy="12.5" r="1.25" fill="#FFFFFF" />
          <circle cx="12" cy="12.5" r="1.25" fill="#FFFFFF" />
          <circle cx="16" cy="12.5" r="1.25" fill="#FDE68A" />
          <circle cx="8" cy="16.5" r="1.25" fill="#FFFFFF" />
          <circle cx="12" cy="16.5" r="1.25" fill="#FFFFFF" />
          <rect x="14.7" y="15.2" width="2.6" height="4.2" rx="1" fill="#FEF08A" />
        </Svg>
      );
    case 'developer':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#0284C7" />
          <rect x="4.5" y="5.5" width="15" height="2.4" rx="1" fill="#BAE6FD" fillOpacity="0.45" />
          <path d="M9.5 10.6C8.2 10.6 7.8 11.4 7.8 12.3C7.8 13.1 7.2 13.6 6.5 13.8C7.2 14 7.8 14.5 7.8 15.3C7.8 16.2 8.2 17 9.5 17" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M14.5 10.6C15.8 10.6 16.2 11.4 16.2 12.3C16.2 13.1 16.8 13.6 17.5 13.8C16.8 14 16.2 14.5 16.2 15.3C16.2 16.2 15.8 17 14.5 17" stroke="#FDE047" strokeWidth="1.9" strokeLinecap="round" />
        </Svg>
      );
    case 'text':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="3" width="18" height="18" rx="3" fill="#0D9488" />
          <path d="M6.4 16.5L9.2 8H10.9L13.7 16.5H11.9L11.3 14.4H8.8L8.2 16.5H6.4ZM9.2 12.9H10.9L10.05 9.9L9.2 12.9Z" fill="#FFFFFF" />
          <path d="M16.2 16.6C15 16.6 14.2 15.8 14.2 14.7C14.2 13.5 15.1 12.8 16.6 12.7L17.6 12.6V12.2C17.6 11.6 17.2 11.3 16.5 11.3C15.9 11.3 15.5 11.6 15.4 12H14.1C14.2 10.9 15.2 10.2 16.6 10.2C18.1 10.2 19 11 19 12.3V16.5H17.6V15.7C17.3 16.3 16.8 16.6 16.2 16.6ZM16.5 15.4C17.2 15.4 17.6 14.9 17.6 14.3V13.7L16.7 13.8C16 13.9 15.6 14.1 15.6 14.6C15.6 15.1 16 15.4 16.5 15.4Z" fill="#CCFBF1" />
        </Svg>
      );
    case 'productivity':
      return (
        <Svg size={size} className={className}>
          <rect x="4" y="3" width="16" height="18.5" rx="2.6" fill="#4F46E5" />
          <rect x="8.5" y="1.8" width="7" height="3.2" rx="1.2" fill="#A5B4FC" />
          <path d="M8 10.5L9.8 12.3L13 9" stroke="#4ADE80" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="14.2" y="10.2" width="3.5" height="1.6" rx="0.8" fill="#E0E7FF" />
          <rect x="7.5" y="15.2" width="9" height="1.8" rx="0.9" fill="#C7D2FE" />
        </Svg>
      );
    case 'files':
      return (
        <Svg size={size} className={className}>
          <path d="M2.5 6.2C2.5 4.9 3.5 3.8 4.8 3.8H9.5L11.4 6H19.2C20.5 6 21.5 7 21.5 8.3V18C21.5 19.3 20.5 20.3 19.2 20.3H4.8C3.5 20.3 2.5 19.3 2.5 18V6.2Z" fill="#EA580C" />
          <rect x="10.5" y="7" width="3" height="12" rx="1" fill="#FED7AA" />
          <rect x="11" y="9" width="2" height="1.4" rx="0.4" fill="#9A3412" />
          <rect x="11" y="12" width="2" height="1.4" rx="0.4" fill="#9A3412" />
          <rect x="11" y="15" width="2" height="2.4" rx="0.6" fill="#FFFFFF" />
        </Svg>
      );
    case 'security':
      return (
        <Svg size={size} className={className}>
          <path d="M12 2.2L4.2 5.4V11.2C4.2 16.2 7.5 20.5 12 21.8C16.5 20.5 19.8 16.2 19.8 11.2V5.4L12 2.2Z" fill="#059669" />
          <rect x="8.8" y="11" width="6.4" height="5.2" rx="1.2" fill="#FFFFFF" />
          <path d="M10 11V9.5C10 8.4 10.9 7.5 12 7.5C13.1 7.5 14 8.4 14 9.5V11" stroke="#A7F3D0" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="12" cy="13.5" r="0.9" fill="#059669" />
        </Svg>
      );
  }
};

/**
 * Crisp 24x24 custom recognizable SVG logos for all 49 BitsFlow tools.
 * Uses authentic visual motifs (Word blue W, Excel green X, PDF red badge,
 * checkerboard AI cutout, QR matrix, ZIP folder, {} braces, etc.).
 */
export const ToolCustomLogo: React.FC<LogoSvgProps & { toolId: ToolId }> = ({
  toolId,
  size = 20,
  className,
}) => {
  switch (toolId) {
    // ── PDF TOOLS ──────────────────────────────────────────────────────────
    case 'pdf-to-word':
      return (
        <Svg size={size} className={className}>
          {/* Red PDF source pill */}
          <rect x="2.2" y="2.5" width="9.8" height="11.5" rx="2" fill="#E11D48" />
          <path d="M4.3 9.5V6.6H5.8C6.6 6.6 7.1 7.1 7.1 7.8C7.1 8.5 6.6 9 5.8 9H5.2V9.5H4.3ZM5.2 8.2H5.7C6.1 8.2 6.3 8 6.3 7.8C6.3 7.5 6.1 7.3 5.7 7.3H5.2V8.2Z" fill="#FFFFFF" />
          {/* Word Blue W badge */}
          <rect x="9.8" y="8.2" width="12" height="13.3" rx="2.3" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.1" />
          <path d="M12.3 11.8L13.5 17.6H14.8L15.8 13.7L16.8 17.6H18.1L19.3 11.8H17.9L17.3 15.4L16.4 11.8H15.2L14.3 15.4L13.7 11.8H12.3Z" fill="#FFFFFF" />
        </Svg>
      );

    case 'word-to-pdf':
      return (
        <Svg size={size} className={className}>
          {/* Word Blue source card */}
          <rect x="2.2" y="2.5" width="10.8" height="12.2" rx="2.1" fill="#2563EB" />
          <path d="M4.3 6L5.3 10.8H6.4L7.2 7.5L8 10.8H9.1L10.1 6H8.9L8.4 9L7.7 6H6.7L6 9L5.5 6H4.3Z" fill="#FFFFFF" />
          {/* Red PDF target card */}
          <rect x="10.4" y="8.6" width="11.4" height="12.9" rx="2.2" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.1" />
          <rect x="12.8" y="12.4" width="6.6" height="1.6" rx="0.8" fill="#FFFFFF" />
          <rect x="12.8" y="15.3" width="5" height="1.6" rx="0.8" fill="#FECDD3" />
          <rect x="12.8" y="18.1" width="3.5" height="1.4" rx="0.7" fill="#FDA4AF" />
        </Svg>
      );

    case 'pdf-to-excel':
      return (
        <Svg size={size} className={className}>
          <rect x="2.2" y="2.5" width="9.8" height="11.5" rx="2" fill="#E11D48" />
          <rect x="4.2" y="6.2" width="5.8" height="1.5" rx="0.75" fill="#FFFFFF" />
          <rect x="4.2" y="8.8" width="4.2" height="1.4" rx="0.7" fill="#FECDD3" />
          {/* Excel Green X badge */}
          <rect x="9.8" y="8.2" width="12" height="13.3" rx="2.3" fill="#059669" stroke="#FFFFFF" strokeWidth="1.1" />
          <path d="M13 11.7L15.8 14.9L13 18.1H14.8L16.7 15.8L18.6 18.1H20.4L17.6 14.9L20.3 11.7H18.5L16.7 13.9L14.9 11.7H13Z" fill="#FFFFFF" />
        </Svg>
      );

    case 'excel-to-pdf':
      return (
        <Svg size={size} className={className}>
          <rect x="2.2" y="2.5" width="10.8" height="12.2" rx="2.1" fill="#059669" />
          <path d="M4.6 5.9L6.8 8.5L4.6 11.1H6.2L7.6 9.3L9 11.1H10.6L8.4 8.5L10.5 5.9H8.9L7.6 7.6L6.3 5.9H4.6Z" fill="#FFFFFF" />
          <rect x="10.4" y="8.6" width="11.4" height="12.9" rx="2.2" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.1" />
          <rect x="12.8" y="12.4" width="6.6" height="1.6" rx="0.8" fill="#FFFFFF" />
          <rect x="12.8" y="15.3" width="5" height="1.6" rx="0.8" fill="#FECDD3" />
          <rect x="12.8" y="18.1" width="3.5" height="1.4" rx="0.7" fill="#FDA4AF" />
        </Svg>
      );

    case 'merge':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="3" width="10.5" height="13" rx="2" fill="#FB7185" />
          <rect x="10.5" y="8" width="10.5" height="13" rx="2" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1" />
          <path d="M15.75 11.5V17.5M12.75 14.5H18.75" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
        </Svg>
      );

    case 'compress':
      return (
        <Svg size={size} className={className}>
          <rect x="5" y="3" width="14" height="18" rx="2.4" fill="#E11D48" />
          <path d="M12 5.2V9.5M12 9.5L9.5 7.2M12 9.5L14.5 7.2" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 18.8V14.5M12 14.5L9.5 16.8M12 14.5L14.5 16.8" stroke="#FDE047" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="7.8" y="11.3" width="8.4" height="1.5" rx="0.75" fill="#FFE4E6" />
        </Svg>
      );

    case 'split':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="3" width="8.5" height="17.5" rx="1.8" fill="#E11D48" />
          <rect x="12.8" y="3" width="8.2" height="17.5" rx="1.8" fill="#FB7185" />
          <circle cx="8" cy="16.2" r="2.1" fill="#FFFFFF" />
          <circle cx="16" cy="16.2" r="2.1" fill="#FFFFFF" />
          <path d="M9.4 14.6L15 7.2M14.6 14.6L9 7.2" stroke="#1E293B" strokeWidth="1.7" strokeLinecap="round" />
        </Svg>
      );

    case 'pdf-to-img':
      return (
        <Svg size={size} className={className}>
          <rect x="2.2" y="2.5" width="9.8" height="11.5" rx="2" fill="#E11D48" />
          <rect x="4.2" y="6.3" width="5.5" height="1.5" rx="0.75" fill="#FFFFFF" />
          <rect x="9.5" y="8.5" width="12.3" height="12.8" rx="2.3" fill="#7C3AED" stroke="#FFFFFF" strokeWidth="1.1" />
          <circle cx="13.2" cy="12.3" r="1.5" fill="#FDE047" />
          <path d="M11 19L14.5 14.8L17 17.2L19 15.2L20.5 19H11Z" fill="#EDE9FE" />
        </Svg>
      );

    case 'img-to-pdf':
      return (
        <Svg size={size} className={className}>
          <rect x="2.2" y="2.5" width="10.8" height="11.8" rx="2.1" fill="#7C3AED" />
          <circle cx="5.6" cy="6" r="1.3" fill="#FDE047" />
          <path d="M3.8 12.2L6.8 8.8L9 10.8L10.6 9.3L11.8 12.2H3.8Z" fill="#EDE9FE" />
          <rect x="10.4" y="8.6" width="11.4" height="12.9" rx="2.2" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.1" />
          <rect x="12.8" y="12.4" width="6.6" height="1.6" rx="0.8" fill="#FFFFFF" />
          <rect x="12.8" y="15.3" width="5" height="1.6" rx="0.8" fill="#FECDD3" />
        </Svg>
      );

    case 'pdf-editor':
      return (
        <Svg size={size} className={className}>
          <rect x="3.5" y="2.5" width="14" height="18.5" rx="2.2" fill="#E11D48" />
          <rect x="6" y="6.8" width="8.5" height="1.7" rx="0.8" fill="#FFFFFF" />
          <rect x="6" y="10.2" width="6" height="1.7" rx="0.8" fill="#FFE4E6" />
          <path d="M12.2 19.2L13 15.6L18.8 9.8C19.4 9.2 20.4 9.2 21 9.8C21.6 10.4 21.6 11.4 21 12L15.2 17.8L12.2 19.2Z" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="0.9" />
        </Svg>
      );

    case 'sign':
      return (
        <Svg size={size} className={className}>
          <rect x="3.5" y="2.5" width="15.5" height="19" rx="2.4" fill="#F43F5E" />
          <rect x="6" y="6" width="10.5" height="1.6" rx="0.8" fill="#FFE4E6" />
          <path d="M6.2 16.5C7.6 13.5 9.1 13.5 9.8 15.8C10.5 17.8 12.1 13.2 13.2 15.5C14 17 15.5 15.2 17.2 15.8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 11.5L19.6 7.9L21 9.3L17.4 12.9L15.3 13.5L16 11.5Z" fill="#FDE047" />
        </Svg>
      );

    case 'organize':
      return (
        <Svg size={size} className={className}>
          <rect x="4" y="4" width="13.5" height="16" rx="2.2" fill="#E11D48" />
          <rect x="7" y="7.5" width="7.5" height="1.6" rx="0.8" fill="#FFE4E6" />
          <circle cx="15.5" cy="15.5" r="5.5" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1" />
          <path d="M15.5 12.6A2.9 2.9 0 1 1 13 17M15.5 12.6L13.7 11.4M15.5 12.6L14.2 14.3" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );

    case 'watermark':
      return (
        <Svg size={size} className={className}>
          <rect x="3.5" y="3" width="15" height="18" rx="2.3" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1.6" />
          <path d="M9.5 11V8.6C9.5 7.2 10.6 6.2 12 6.2C13.4 6.2 14.5 7.2 14.5 8.6V11H16.5C17.2 11 17.8 11.6 17.8 12.3V14H6.2V12.3C6.2 11.6 6.8 11 7.5 11H9.5Z" fill="#E11D48" />
          <rect x="5.5" y="16" width="13" height="2" rx="1" fill="#FB7185" />
        </Svg>
      );

    case 'document-scanner':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.2" fill="#0F172A" />
          <path d="M5.5 7.5V5.5H7.5M16.5 5.5H18.5V7.5M5.5 16.5V18.5H7.5M16.5 18.5H18.5V16.5" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="7.5" y="6.5" width="9" height="11" rx="1.2" fill="#FFFFFF" />
          <rect x="5" y="11.2" width="14" height="1.8" rx="0.9" fill="#06B6D4" />
        </Svg>
      );

    case 'create-pdf':
      return (
        <Svg size={size} className={className}>
          <rect x="4" y="2.5" width="14.5" height="18.5" rx="2.4" fill="#E11D48" />
          <rect x="6.8" y="6.5" width="8.8" height="1.7" rx="0.8" fill="#FFFFFF" />
          <rect x="6.8" y="10" width="6.2" height="1.7" rx="0.8" fill="#FFE4E6" />
          <circle cx="17" cy="17" r="4.8" fill="#4F46E5" stroke="#FFFFFF" strokeWidth="1.1" />
          <path d="M17 14.8V19.2M14.8 17H19.2" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </Svg>
      );

    case 'metadata':
      return (
        <Svg size={size} className={className}>
          <rect x="3.5" y="2.5" width="14" height="18" rx="2.2" fill="#E11D48" />
          <path d="M10.5 12.2L15.2 7.5H20.5V12.8L15.8 17.5C15.1 18.2 14 18.2 13.3 17.5L10.5 14.7C9.8 14 9.8 12.9 10.5 12.2Z" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1" />
          <circle cx="18" cy="10" r="1.2" fill="#78350F" />
        </Svg>
      );

    // ── IMAGE TOOLS ────────────────────────────────────────────────────────
    case 'image-studio':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#7C3AED" />
          <path d="M5.5 8.5H18.5M5.5 12.5H18.5M5.5 16.5H18.5" stroke="#DDD6FE" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="9.5" cy="8.5" r="2" fill="#FDE047" />
          <circle cx="15" cy="12.5" r="2" fill="#38BDF8" />
          <circle cx="8" cy="16.5" r="2" fill="#4ADE80" />
        </Svg>
      );

    case 'exact-kb-image':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3" width="19" height="18" rx="3" fill="#6D28D9" />
          <path d="M6.2 13A5.8 5.8 0 0 1 17.8 13" stroke="#DDD6FE" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M12 12.8L15.2 9.4" stroke="#4ADE80" strokeWidth="2.1" strokeLinecap="round" />
          <rect x="6.5" y="14.7" width="11" height="4.2" rx="1.2" fill="#FFFFFF" />
          <path d="M8.5 17.8V15.8H9.2V16.6L10 15.8H10.9L9.9 16.8L11 17.8H10L9.2 17V17.8H8.5ZM12 17.8V15.8H13.3C13.9 15.8 14.3 16 14.3 16.4C14.3 16.6 14.1 16.8 13.8 16.8C14.2 16.9 14.4 17.1 14.4 17.3C14.4 17.6 14 17.8 13.4 17.8H12Z" fill="#4C1D95" />
        </Svg>
      );

    case 'image-cropper':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="3" width="18" height="18" rx="2.8" fill="#8B5CF6" />
          <rect x="6.5" y="6.5" width="11" height="11" rx="1.2" fill="#EDE9FE" />
          <path d="M6.5 3.5V17.5H20.5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3.5 6.5H17.5V20.5" stroke="#FDE047" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );

    case 'bg-remover':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#DDD6FE" />
          <rect x="2.5" y="2.5" width="4.75" height="4.75" fill="#A78BFA" />
          <rect x="12" y="2.5" width="4.75" height="4.75" fill="#A78BFA" />
          <rect x="7.25" y="7.25" width="4.75" height="4.75" fill="#A78BFA" />
          <rect x="16.75" y="7.25" width="4.75" height="4.75" fill="#A78BFA" />
          <rect x="2.5" y="12" width="4.75" height="4.75" fill="#A78BFA" />
          <rect x="7.25" y="16.75" width="4.75" height="4.75" fill="#A78BFA" />
          <circle cx="11" cy="9.5" r="3" fill="#4C1D95" />
          <path d="M5.8 19.5C5.8 16.2 8.1 14 11 14C13.9 14 16.2 16.2 16.2 19.5H5.8Z" fill="#5B21B6" />
          <path d="M18.2 4.5L18.8 6.2L20.5 6.8L18.8 7.4L18.2 9.1L17.6 7.4L15.9 6.8L17.6 6.2L18.2 4.5Z" fill="#FACC15" />
        </Svg>
      );

    case 'image-watermark-blur':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#6D28D9" />
          <rect x="11.5" y="5.5" width="3.5" height="3.5" fill="#C4B5FD" />
          <rect x="15" y="5.5" width="3.5" height="3.5" fill="#DDD6FE" />
          <rect x="11.5" y="9" width="3.5" height="3.5" fill="#EDE9FE" />
          <rect x="15" y="9" width="3.5" height="3.5" fill="#A78BFA" />
          <rect x="11.5" y="12.5" width="7" height="4.5" rx="0.8" fill="#1E1B4B" />
          <circle cx="7.2" cy="9.5" r="2" fill="#FDE047" />
        </Svg>
      );

    case 'watermark-remover':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#7C3AED" />
          <path d="M6 16.2L11.5 10.7L15.8 15L11.8 19H7.8L6 16.2Z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1" />
          <path d="M11.5 10.7L14.8 7.4L19.1 11.7L15.8 15L11.5 10.7Z" fill="#FFFFFF" />
          <path d="M6.2 7.2L6.7 8.4L7.9 8.9L6.7 9.4L6.2 10.6L5.7 9.4L4.5 8.9L5.7 8.4L6.2 7.2Z" fill="#FDE047" />
        </Svg>
      );

    case 'image-ocr':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#5B21B6" />
          <path d="M5.5 7.5V5.5H7.5M16.5 5.5H18.5V7.5M5.5 16.5V18.5H7.5M16.5 18.5H18.5V16.5" stroke="#38BDF8" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M7.5 8.5H16.5M12 8.5V16.5" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
        </Svg>
      );

    case 'image-exif-cleaner':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="6.5" width="18" height="13" rx="2.8" fill="#6D28D9" />
          <path d="M8.5 6.5L9.8 4.2H14.2L15.5 6.5H8.5Z" fill="#8B5CF6" />
          <circle cx="12" cy="13" r="3.6" fill="#DDD6FE" />
          <path d="M4.5 4.5L19.5 19.5" stroke="#FB7185" strokeWidth="2.4" strokeLinecap="round" />
        </Svg>
      );

    case 'image-to-base64':
      return (
        <Svg size={size} className={className}>
          <circle cx="8" cy="16" r="4.2" fill="#EC4899" />
          <circle cx="14.5" cy="17.5" r="3.2" fill="#38BDF8" />
          <path d="M11 13L17.2 6.8L19.2 8.8L13 15L10.2 15.8L11 13Z" fill="#FACC15" stroke="#1E1B4B" strokeWidth="0.9" />
          <path d="M15.2 4.8L19.5 9.1" stroke="#6D28D9" strokeWidth="2.4" strokeLinecap="round" />
        </Svg>
      );

    // ── CALCULATORS ────────────────────────────────────────────────────────
    case 'finance-calc':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.4" fill="#D97706" />
          <circle cx="8.5" cy="8.5" r="2.1" stroke="#FFFFFF" strokeWidth="1.9" />
          <circle cx="15.5" cy="15.5" r="2.1" stroke="#FEF08A" strokeWidth="1.9" />
          <path d="M16.2 7.2L7.8 16.8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </Svg>
      );

    case 'utility-calc':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="4" width="18" height="16.5" rx="2.8" fill="#B45309" />
          <rect x="3" y="4" width="18" height="4.8" rx="1.8" fill="#F59E0B" />
          <rect x="6" y="11" width="12" height="2" rx="1" fill="#FEF3C7" />
          <path d="M7 15.5H17M9 14.3V16.7M12 14.3V16.7M15 14.3V16.7" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" />
        </Svg>
      );

    // ── DEVELOPER TOOLS ────────────────────────────────────────────────────
    case 'json-toolkit':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.4" fill="#0369A1" />
          <path d="M9.4 7.5C7.9 7.5 7.4 8.3 7.4 9.5V10.6C7.4 11.4 6.8 12 6 12C6.8 12 7.4 12.6 7.4 13.4V14.5C7.4 15.7 7.9 16.5 9.4 16.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <path d="M14.6 7.5C16.1 7.5 16.6 8.3 16.6 9.5V10.6C16.6 11.4 17.2 12 18 12C17.2 12 16.6 12.6 16.6 13.4V14.5C16.6 15.7 16.1 16.5 14.6 16.5" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="1.2" fill="#FACC15" />
        </Svg>
      );

    case 'base64-url':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.4" fill="#0284C7" />
          <path d="M10.2 13.8L13.8 10.2M8.4 10.6L6.6 12.4C5.4 13.6 5.4 15.6 6.6 16.8C7.8 18 9.8 18 11 16.8L12.8 15M15.6 13.4L17.4 11.6C18.6 10.4 18.6 8.4 17.4 7.2C16.2 6 14.2 6 13 7.2L11.2 9" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );

    case 'regex-tester':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.4" fill="#075985" />
          <circle cx="7.8" cy="15.8" r="1.8" fill="#38BDF8" />
          <path d="M15.2 6.8V13.2M12.4 8.4L18 11.6M18 8.4L12.4 11.6" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );

    case 'text-diff':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3.5" width="8.5" height="17" rx="2" fill="#E11D48" />
          <rect x="13" y="3.5" width="8.5" height="17" rx="2" fill="#10B981" />
          <path d="M4.8 12H8.8" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M15.2 12H19.2M17.2 10V14" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
        </Svg>
      );

    case 'jwt-decoder':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.4" fill="#1E293B" />
          <path d="M12 5.2V8.2M12 15.8V18.8M5.2 12H8.2M15.8 12H18.8" stroke="#F43F5E" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M7.2 7.2L9.3 9.3M14.7 14.7L16.8 16.8M16.8 7.2L14.7 9.3M9.3 14.7L7.2 16.8" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.1" fill="#A855F7" />
        </Svg>
      );

    case 'timestamp-converter':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="4" width="15" height="15" rx="2.4" fill="#0284C7" />
          <rect x="3" y="4" width="15" height="4.2" rx="1.6" fill="#0369A1" />
          <circle cx="15.8" cy="15.8" r="5.5" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.4" />
          <path d="M15.8 12.8V16L17.8 17.2" stroke="#0369A1" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );

    case 'hash-uuid':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.4" fill="#0F766E" />
          <path d="M9.5 6.5V17.5M14.5 6.5V17.5M6.5 9.8H17.5M6.5 14.2H17.5" stroke="#99F6E4" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );

    case 'code-formatter':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3" width="19" height="18" rx="3" fill="#0284C7" />
          <path d="M9.2 8.8L5.8 12L9.2 15.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14.8 8.8L18.2 12L14.8 15.2" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 7.5L11 16.5" stroke="#BAE6FD" strokeWidth="1.8" strokeLinecap="round" />
        </Svg>
      );

    // ── TEXT TOOLS ─────────────────────────────────────────────────────────
    case 'word-counter':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="2.5" width="18" height="19" rx="3" fill="#0D9488" />
          <rect x="6.5" y="6.8" width="11" height="2" rx="1" fill="#FFFFFF" />
          <rect x="6.5" y="10.8" width="8" height="2" rx="1" fill="#CCFBF1" />
          <rect x="6.5" y="14.8" width="11" height="2.4" rx="1.1" fill="#FDE047" />
        </Svg>
      );

    case 'case-slug':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3" width="19" height="18" rx="3" fill="#0F766E" />
          <path d="M6.2 15.5L8.6 8H10.3L12.7 15.5H11L10.5 13.7H8.3L7.8 15.5H6.2ZM8.6 12.3H10.2L9.45 9.7L8.6 12.3Z" fill="#FFFFFF" />
          <path d="M15.4 15.6C14.3 15.6 13.6 14.9 13.6 13.9C13.6 12.8 14.4 12.2 15.7 12.1L16.6 12V11.6C16.6 11.1 16.2 10.8 15.6 10.8C15.1 10.8 14.7 11 14.6 11.4H13.5C13.6 10.4 14.5 9.8 15.8 9.8C17.1 9.8 18 10.5 18 11.7V15.5H16.7V14.8C16.4 15.3 15.9 15.6 15.4 15.6Z" fill="#99F6E4" />
          <rect x="6.5" y="17.3" width="11" height="1.5" rx="0.75" fill="#FDE047" />
        </Svg>
      );

    case 'text-cleaner':
      return (
        <Svg size={size} className={className}>
          <rect x="3" y="3" width="18" height="18" rx="3" fill="#14B8A6" />
          <rect x="6" y="7" width="12" height="2" rx="1" fill="#FFFFFF" />
          <rect x="6" y="11" width="12" height="2" rx="1" fill="#CCFBF1" />
          <rect x="6" y="15" width="7" height="2" rx="1" fill="#FFFFFF" />
          <circle cx="17" cy="16" r="4.2" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="1" />
          <path d="M15.4 14.4L18.6 17.6M18.6 14.4L15.4 17.6" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );

    case 'markdown-preview':
      return (
        <Svg size={size} className={className}>
          <rect x="2.2" y="4.5" width="19.6" height="15" rx="2.8" fill="#0F172A" stroke="#14B8A6" strokeWidth="1.4" />
          <path d="M5.5 15V9H7.4L9.2 11.4L11 9H12.9V15H11.1V11.6L9.2 14L7.3 11.6V15H5.5Z" fill="#FFFFFF" />
          <path d="M16.8 9V13.4M16.8 14.6L14.5 12.2M16.8 14.6L19.1 12.2" stroke="#2DD4BF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );

    // ── PRODUCTIVITY & BUSINESS ────────────────────────────────────────────
    case 'invoice-generator':
      return (
        <Svg size={size} className={className}>
          <path d="M4.5 3C4.5 2.4 5 2 5.5 2H18.5C19 2 19.5 2.4 19.5 3V21.5L17 19.8L14.5 21.5L12 19.8L9.5 21.5L7 19.8L4.5 21.5V3Z" fill="#4F46E5" />
          <rect x="7.2" y="5.5" width="9.6" height="2" rx="1" fill="#FDE047" />
          <rect x="7.2" y="9.8" width="9.6" height="1.6" rx="0.8" fill="#FFFFFF" />
          <rect x="7.2" y="13" width="6.5" height="1.6" rx="0.8" fill="#C7D2FE" />
          <rect x="14.5" y="15.4" width="3" height="1.8" rx="0.9" fill="#4ADE80" />
        </Svg>
      );

    case 'pomodoro-notes':
      return (
        <Svg size={size} className={className}>
          <rect x="9.5" y="2.2" width="5" height="2.4" rx="1" fill="#10B981" />
          <circle cx="12" cy="13.2" r="8" fill="#EF4444" />
          <circle cx="12" cy="13.2" r="5.5" fill="#FFF1F2" />
          <path d="M12 10V13.4L14.6 15" stroke="#B91C1C" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );

    case 'expense-splitter':
      return (
        <Svg size={size} className={className}>
          <circle cx="8.5" cy="9" r="3" fill="#6366F1" />
          <circle cx="15.5" cy="9" r="3" fill="#818CF8" />
          <path d="M3.5 19.5C3.5 16.5 5.7 14.5 8.5 14.5C11.3 14.5 13.5 16.5 13.5 19.5H3.5Z" fill="#4F46E5" />
          <path d="M10.5 19.5C10.5 16.5 12.7 14.5 15.5 14.5C18.3 14.5 20.5 16.5 20.5 19.5H10.5Z" fill="#A5B4FC" />
        </Svg>
      );

    // ── FILES & DATA ───────────────────────────────────────────────────────
    case 'csv-json':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="3.5" width="19" height="17" rx="2.6" fill="#059669" />
          <rect x="4.5" y="8" width="4.4" height="3" rx="0.5" fill="#ECFDF5" />
          <rect x="9.8" y="8" width="4.4" height="3" rx="0.5" fill="#ECFDF5" />
          <rect x="15.1" y="8" width="4.4" height="3" rx="0.5" fill="#A7F3D0" />
          <rect x="4.5" y="12.2" width="4.4" height="3" rx="0.5" fill="#D1FAE5" />
          <rect x="9.8" y="12.2" width="4.4" height="3" rx="0.5" fill="#D1FAE5" />
          <rect x="15.1" y="12.2" width="4.4" height="3" rx="0.5" fill="#FDE047" />
          <rect x="4.5" y="16.2" width="9.7" height="2" rx="0.5" fill="#6EE7B7" />
        </Svg>
      );

    case 'zip-toolkit':
      return (
        <Svg size={size} className={className}>
          <path d="M2.5 6.2C2.5 4.9 3.5 3.8 4.8 3.8H9.5L11.4 6H19.2C20.5 6 21.5 7 21.5 8.3V18C21.5 19.3 20.5 20.3 19.2 20.3H4.8C3.5 20.3 2.5 19.3 2.5 18V6.2Z" fill="#D97706" />
          <rect x="10.2" y="6.8" width="3.6" height="12.4" rx="1" fill="#FEF3C7" />
          <rect x="10.8" y="8.2" width="2.4" height="1.5" rx="0.4" fill="#92400E" />
          <rect x="10.8" y="11" width="2.4" height="1.5" rx="0.4" fill="#92400E" />
          <rect x="10.8" y="14.2" width="2.4" height="3.2" rx="0.7" fill="#FFFFFF" stroke="#92400E" strokeWidth="0.9" />
        </Svg>
      );

    case 'file-inspector-rename':
      return (
        <Svg size={size} className={className}>
          <rect x="3.5" y="2.8" width="13.5" height="17" rx="2.2" fill="#EA580C" />
          <rect x="6" y="6.5" width="7.5" height="1.6" rx="0.8" fill="#FFEDD5" />
          <rect x="6" y="9.8" width="5.5" height="1.6" rx="0.8" fill="#FED7AA" />
          <circle cx="15.5" cy="14.8" r="4.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.7" />
          <path d="M18.8 18.1L21.2 20.5" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
        </Svg>
      );

    // ── SECURITY & PRIVACY ─────────────────────────────────────────────────
    case 'password-toolkit':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="5" width="19" height="14" rx="3" fill="#059669" />
          <circle cx="7.4" cy="12" r="1.6" fill="#FFFFFF" />
          <circle cx="12" cy="12" r="1.6" fill="#FFFFFF" />
          <circle cx="16.6" cy="12" r="1.6" fill="#FDE047" />
        </Svg>
      );

    case 'qr-toolkit':
      return (
        <Svg size={size} className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="2.8" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="1.5" />
          <rect x="4.8" y="4.8" width="5.4" height="5.4" rx="1" stroke="#1E1B4B" strokeWidth="1.6" />
          <rect x="6.6" y="6.6" width="1.8" height="1.8" fill="#4F46E5" />
          <rect x="13.8" y="4.8" width="5.4" height="5.4" rx="1" stroke="#1E1B4B" strokeWidth="1.6" />
          <rect x="15.6" y="6.6" width="1.8" height="1.8" fill="#4F46E5" />
          <rect x="4.8" y="13.8" width="5.4" height="5.4" rx="1" stroke="#1E1B4B" strokeWidth="1.6" />
          <rect x="6.6" y="15.6" width="1.8" height="1.8" fill="#4F46E5" />
          <rect x="13.8" y="13.8" width="2.2" height="2.2" fill="#1E1B4B" />
          <rect x="17" y="13.8" width="2.2" height="2.2" fill="#4F46E5" />
          <rect x="13.8" y="17" width="2.2" height="2.2" fill="#4F46E5" />
          <rect x="17" y="17" width="2.2" height="2.2" fill="#1E1B4B" />
        </Svg>
      );

    case 'text-redactor':
      return (
        <Svg size={size} className={className}>
          <rect x="3.5" y="2.5" width="17" height="19" rx="2.5" fill="#10B981" />
          <rect x="6.2" y="6.5" width="11.6" height="2.4" rx="0.8" fill="#0F172A" />
          <rect x="6.2" y="10.8" width="8.5" height="2.4" rx="0.8" fill="#FFFFFF" />
          <rect x="6.2" y="15" width="11.6" height="2.4" rx="0.8" fill="#0F172A" />
        </Svg>
      );

    case 'aes-file-vault':
      return (
        <Svg size={size} className={className}>
          <path d="M12 2.2L4.2 5.4V11.2C4.2 16.2 7.5 20.5 12 21.8C16.5 20.5 19.8 16.2 19.8 11.2V5.4L12 2.2Z" fill="#047857" />
          <rect x="8.6" y="11" width="6.8" height="5.4" rx="1.2" fill="#FDE047" />
          <path d="M9.8 11V9.3C9.8 8.1 10.8 7.2 12 7.2C13.2 7.2 14.2 8.1 14.2 9.3V11" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="13.7" r="0.95" fill="#064E3B" />
        </Svg>
      );
  }
};
