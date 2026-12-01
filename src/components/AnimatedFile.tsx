import React from 'react';
import { getFileBadgeInfo } from '../utils/fileUtils';

interface DocumentSvgProps {
  filename: string;
  size?: 'large' | 'mini';
}

/**
 * Reusable crisp SVG document illustration with folded top-right corner,
 * light-grey horizontal document lines, and red PDF badge (or extension badge).
 */
export const PdfDocumentSvg: React.FC<DocumentSvgProps> = ({
  filename,
  size = 'large',
}) => {
  const badge = getFileBadgeInfo(filename);
  const width = size === 'large' ? 78 : 34;
  const height = size === 'large' ? 96 : 42;

  return (
    <svg
      className={`pdf-svg pdf-svg--${size}`}
      width={width}
      height={height}
      viewBox="0 0 78 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* White sheet body with folded top-right corner */}
      <path
        d="M 8 1 H 56 L 77 22 V 88 C 77 92.4183 73.4183 96 69 96 H 8 C 3.58172 96 0 92.4183 0 88 V 9 C 0 4.58172 3.58172 1 8 1 Z"
        fill="#FFFFFF"
      />

      {/* Folded top-right corner crease */}
      <path
        d="M 56 1 V 16 C 56 19.3137 58.6863 22 62 22 H 77 L 56 1 Z"
        fill="#E5E8EE"
      />

      {/* Three horizontal light-grey document text bars */}
      <rect x="11" y="30" width="46" height="4.8" rx="2.4" fill="#E3E6EC" />
      <rect x="11" y="40" width="56" height="4.8" rx="2.4" fill="#E3E6EC" />
      <rect x="11" y="50" width="36" height="4.8" rx="2.4" fill="#E3E6EC" />

      {/* Red PDF badge (or dynamic file extension badge) */}
      <rect x="11" y="66" width="37" height="19" rx="4.5" fill={badge.color} />
      <text
        x="29.5"
        y="79"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10.5"
        fontWeight="700"
        fontFamily="Inter, -apple-system, BlinkMacSystemFont, sans-serif"
        letterSpacing="0.03em"
      >
        {badge.label}
      </text>
    </svg>
  );
};

interface AnimatedFileProps {
  fileRef: React.RefObject<HTMLDivElement | null>;
  filename: string;
  visible: boolean;
  interactive: boolean;
  isDragging: boolean;
  showCaption: boolean;
  /** Short instruction / feedback line under the filename (e.g. "Missed left — try again"). */
  hint?: string;
  hintTone?: 'default' | 'miss';
  /** How many more selected files are waiting behind this one. */
  queuedCount?: number;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLDivElement>) => void;
}

export const AnimatedFile: React.FC<AnimatedFileProps> = ({
  fileRef,
  filename,
  visible,
  interactive,
  isDragging,
  showCaption,
  hint,
  hintTone = 'default',
  queuedCount = 0,
  onPointerDown,
  onKeyDown,
  onBlur,
}) => {
  if (!visible) return null;

  return (
    <div
      className="animated-file-slot"
      data-testid="animated-file-slot"
    >
      <div
        ref={fileRef}
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={
          interactive
            ? `Shoot ${filename} into the hoop to upload. Drag back and release to aim, or use the arrow keys and press Enter.`
            : undefined
        }
        className={[
          'animated-file',
          interactive ? 'animated-file--interactive' : '',
          isDragging ? 'animated-file--dragging' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onPointerDown={interactive ? onPointerDown : undefined}
        onKeyDown={interactive ? onKeyDown : undefined}
        onBlur={interactive ? onBlur : undefined}
        data-testid="animated-file"
      >
        <PdfDocumentSvg filename={filename} size="large" />
      </div>

      {showCaption && (
        <span className="animated-file__caption" data-testid="staged-file-name">
          {filename}
          {queuedCount > 0 && (
            <span className="animated-file__queue" data-testid="staged-queue-count">
              {' '}
              +{queuedCount} more
            </span>
          )}
        </span>
      )}

      {showCaption && hint && (
        <span
          className={`animated-file__hint ${
            hintTone === 'miss' ? 'animated-file__hint--miss' : ''
          }`}
          data-testid="staged-file-hint"
          aria-live="polite"
        >
          {hint}
        </span>
      )}
    </div>
  );
};
