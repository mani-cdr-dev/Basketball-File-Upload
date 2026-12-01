import React, { useEffect, useRef } from 'react';
import { animateCounterBump } from '../animations/shotTimelines';

interface UploadedCounterProps {
  count: number;
}

export const UploadedCounter: React.FC<UploadedCounterProps> = ({ count }) => {
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef<number>(count);

  useEffect(() => {
    if (count > prevCountRef.current && badgeRef.current) {
      animateCounterBump(badgeRef.current);
    }
    prevCountRef.current = count;
  }, [count]);

  return (
    <div
      ref={badgeRef}
      className="uploaded-counter"
      aria-live="polite"
      data-testid="uploaded-counter"
    >
      <span className="uploaded-counter__label">Uploaded</span>
      <span className="uploaded-counter__value" data-testid="uploaded-count-value">
        {count}
      </span>
    </div>
  );
};
