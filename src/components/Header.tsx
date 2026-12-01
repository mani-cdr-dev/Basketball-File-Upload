import React from 'react';
import { UploadedCounter } from './UploadedCounter';

interface HeaderProps {
  uploadedCount: number;
}

export const Header: React.FC<HeaderProps> = ({ uploadedCount }) => {
  return (
    <header className="page-header">
      <div className="page-header__copy">
        <h1 className="page-header__title">Upload files</h1>
        <p className="page-header__subtitle">
          Drag and drop, or take the shot.
        </p>
      </div>
      <UploadedCounter count={uploadedCount} />
    </header>
  );
};
