import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { PdfDocumentSvg } from './AnimatedFile';
import {
  animateUploadCardEntrance,
  animateProgressBar,
  animateSuccessCheckmark,
} from '../animations/shotTimelines';
import { formatFileSize } from '../utils/fileUtils';

export interface UploadedFileRecord {
  id: string;
  name: string;
  sizeBytes: number;
  status: 'uploading' | 'uploaded';
}

interface UploadCardProps {
  record: UploadedFileRecord;
  onUploadFinished: (id: string) => void;
}

export const UploadCard: React.FC<UploadCardProps> = ({
  record,
  onUploadFinished,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const checkWrapRef = useRef<HTMLDivElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);
  const finishedCallbackRef = useRef(onUploadFinished);
  finishedCallbackRef.current = onUploadFinished;

  const [isCompleted, setIsCompleted] = useState(record.status === 'uploaded');

  useEffect(() => {
    const cardEl = cardRef.current;
    const barEl = progressFillRef.current;
    const checkEl = checkWrapRef.current;
    if (!cardEl || !barEl || !checkEl) return;

    // Master GSAP timeline for card entrance -> SIMULATED local upload progress -> green checkmark
    const master = gsap.timeline();

    // Hide checkmark until simulated upload reaches 100%
    gsap.set(checkEl, { opacity: 0, scale: 0.3 });

    // Stage 5a: Card entrance
    master.add(animateUploadCardEntrance(cardEl));

    // Stage 5b: SIMULATED local upload progress bar (client-side only; no backend upload)
    master.add(
      animateProgressBar(barEl, () => {
        setIsCompleted(true);
        finishedCallbackRef.current(record.id);
      }),
      '-=0.12'
    );

    // Stage 5c: Circular green checkmark pop-in
    master.add(animateSuccessCheckmark(checkEl, checkPathRef.current), '-=0.14');

    return () => {
      master.kill();
    };
  }, [record.id]);

  return (
    <article
      ref={cardRef}
      className="upload-card"
      data-testid="upload-card"
      data-status={isCompleted ? 'uploaded' : 'uploading'}
    >
      <div className="upload-card__left">
        <div className="upload-card__icon">
          <PdfDocumentSvg filename={record.name} size="mini" />
        </div>
        <div className="upload-card__meta">
          <p className="upload-card__name" title={record.name}>
            {record.name}
          </p>
          <p className="upload-card__size">
            {formatFileSize(record.sizeBytes)}
          </p>
        </div>
      </div>

      <div className="upload-card__right">
        <div className="upload-card__progress-group">
          <span
            className={`upload-card__status ${
              isCompleted ? 'upload-card__status--done' : ''
            }`}
            data-testid="upload-card-status"
          >
            {isCompleted ? 'Uploaded' : 'Uploading...'}
          </span>
          <div className="upload-card__bar-track" aria-hidden="true">
            <div ref={progressFillRef} className="upload-card__bar-fill" />
          </div>
        </div>

        <div
          ref={checkWrapRef}
          className="upload-card__check"
          aria-label={isCompleted ? 'Upload complete' : undefined}
          data-testid="upload-card-check"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              ref={checkPathRef}
              d="M3.2 8.4L6.5 11.6L12.8 4.8"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </article>
  );
};
