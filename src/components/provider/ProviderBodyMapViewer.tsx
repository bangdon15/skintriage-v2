import React, { useEffect, useState } from 'react';

interface ProviderBodyMapViewerProps {
  lesionLocation?: string | null;
  lesionView?: 'front' | 'back' | string | null;
  lesionX?: number | null;
  lesionY?: number | null;
  gender?: string | null;
}

export const ProviderBodyMapViewer: React.FC<ProviderBodyMapViewerProps> = ({
  lesionLocation,
  lesionView,
  lesionX,
  lesionY,
  gender
}) => {
  // Parse coordinates from either structured props or "front:52%,18%" string
  let resolvedView: 'front' | 'back' | null =
    lesionView === 'front' || lesionView === 'back' ? lesionView : null;
  let resolvedX = typeof lesionX === 'number' && Number.isFinite(lesionX) ? lesionX : null;
  let resolvedY = typeof lesionY === 'number' && Number.isFinite(lesionY) ? lesionY : null;

  if ((!resolvedView || resolvedX === null || resolvedY === null) && lesionLocation) {
    const m = lesionLocation.match(/^(front|back):(\d+(?:\.\d+)?)%,(\d+(?:\.\d+)?)%$/i);
    if (m) {
      resolvedView = m[1].toLowerCase() === 'back' ? 'back' : 'front';
      resolvedX = Number(m[2]);
      resolvedY = Number(m[3]);
    }
  }

  const [activeView, setActiveView] = useState<'front' | 'back'>(resolvedView || 'front');

  useEffect(() => {
    setActiveView(resolvedView || 'front');
  }, [resolvedView, lesionLocation]);

  const isFemale = String(gender || '').toLowerCase() === 'female';
  const imgSrc =
    activeView === 'front'
      ? isFemale
        ? '/assets/body_female_front.png'
        : '/assets/body_front.png'
      : isFemale
        ? '/assets/body_female_back.png'
        : '/assets/body_back.png';

  const hasPin = resolvedView !== null && resolvedX !== null && resolvedY !== null;
  const showPinOnThisView = hasPin && resolvedView === activeView;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: '#F8FAFC',
        border: '1px solid #E2E8F0',
        borderRadius: '12px',
        padding: '0.9rem 0.75rem'
      }}
    >
      <div style={{ fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#475569', marginBottom: '0.55rem' }}>
        Lesion Location Map
      </div>

      <div style={{ display: 'inline-flex', gap: '0.35rem', marginBottom: '0.65rem' }}>
        <button
          type="button"
          onClick={() => setActiveView('front')}
          style={{
            padding: '0.28rem 0.85rem',
            borderRadius: '999px',
            border: '1px solid',
            borderColor: activeView === 'front' ? '#0284C7' : '#CBD5E1',
            background: activeView === 'front' ? '#0284C7' : '#FFFFFF',
            color: activeView === 'front' ? '#FFFFFF' : '#475569',
            fontSize: '0.75rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          Front {resolvedView === 'front' ? '•' : ''}
        </button>
        <button
          type="button"
          onClick={() => setActiveView('back')}
          style={{
            padding: '0.28rem 0.85rem',
            borderRadius: '999px',
            border: '1px solid',
            borderColor: activeView === 'back' ? '#0284C7' : '#CBD5E1',
            background: activeView === 'back' ? '#0284C7' : '#FFFFFF',
            color: activeView === 'back' ? '#FFFFFF' : '#475569',
            fontSize: '0.75rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          Back {resolvedView === 'back' ? '•' : ''}
        </button>
      </div>

      <div style={{ position: 'relative', width: '150px', userSelect: 'none' }}>
        <img
          src={imgSrc}
          alt={`Patient body outline (${activeView})`}
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '6px' }}
        />
        {showPinOnThisView && (
          <div
            title={`Marked lesion at ${resolvedView} (${Math.round(resolvedX!)}%, ${Math.round(resolvedY!)}%)`}
            style={{
              position: 'absolute',
              left: `${resolvedX}%`,
              top: `${resolvedY}%`,
              width: '15px',
              height: '15px',
              borderRadius: '50%',
              background: '#EF4444',
              border: '2.5px solid #FFFFFF',
              boxShadow: '0 0 0 6px rgba(239, 68, 68, 0.28)',
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none'
            }}
          />
        )}
      </div>

      <div style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748B', marginTop: '0.45rem' }}>
        {activeView}
      </div>

      {hasPin ? (
        <div style={{ fontSize: '0.74rem', color: '#0F172A', fontWeight: 600, marginTop: '0.2rem', textAlign: 'center' }}>
          Pinned on <span style={{ textTransform: 'capitalize' }}>{resolvedView}</span> ({Math.round(resolvedX!)}%, {Math.round(resolvedY!)}%)
        </div>
      ) : (
        <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '0.2rem', textAlign: 'center' }}>
          {lesionLocation || 'No visual pin recorded'}
        </div>
      )}
    </div>
  );
};
