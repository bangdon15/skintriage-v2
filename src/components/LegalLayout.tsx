import React from 'react';
import { useNavigate } from 'react-router-dom';

interface LegalLayoutProps {
  children: React.ReactNode;
}

export const LegalLayout: React.FC<LegalLayoutProps> = ({ children }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <main className="legal-page-wrap">
      <div className="legal-narrow">
        <button
          type="button"
          onClick={handleBack}
          className="btn-ghost"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            marginBottom: '1.25rem',
            padding: '0.4rem 0.65rem',
            fontSize: '0.875rem'
          }}
        >
          ← Back
        </button>
        <div className="legal-article">
          <article>{children}</article>
        </div>
      </div>
    </main>
  );
};
