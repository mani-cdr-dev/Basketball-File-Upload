import React, { useRef } from 'react';

interface UploadZoneProps {
  isHighlighted: boolean;
  onFilesSelected: (files: File[]) => void;
  onDragStateChange: (dragging: boolean) => void;
}

export const UploadZone: React.FC<UploadZoneProps> = ({
  isHighlighted,
  onFilesSelected,
  onDragStateChange,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  const handleOpenPicker = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    if (selected.length > 0) {
      onFilesSelected(selected);
    }
    // Reset so selecting the same file again still triggers onChange
    e.target.value = '';
  };

  const handleDragEnter = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    onDragStateChange(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      onDragStateChange(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    onDragStateChange(false);

    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      onFilesSelected(dropped);
    }
  };

  return (
    <div className="upload-zone-wrapper">
      <input
        ref={inputRef}
        type="file"
        multiple
        className="upload-zone__input"
        aria-label="Choose files to upload"
        data-testid="file-input"
        onChange={handleInputChange}
      />

      <button
        type="button"
        className={`upload-zone ${isHighlighted ? 'upload-zone--highlighted' : ''}`}
        onClick={handleOpenPicker}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-label="Drop files here or click to browse files"
        data-testid="upload-zone"
      >
        <div className="upload-zone__content">
          {/* Minimalist upload tray + upward arrow icon matching reference */}
          <svg
            className="upload-zone__icon"
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M12 15V4M12 4L7.75 8.25M12 4L16.25 8.25"
              stroke="#6e7480"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M4.5 15.5V17.75C4.5 18.7165 5.2835 19.5 6.25 19.5H17.75C18.7165 19.5 19.5 18.7165 19.5 17.75V15.5"
              stroke="#6e7480"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="upload-zone__title">Drop files here</span>
          <span className="upload-zone__hint">or take the shot</span>
        </div>
      </button>
    </div>
  );
};
