import React from 'react';
import { AdminSettings } from './adminData';
import { AdminIcons, AdmSwitch } from './AdminShared';

interface AdminSettingsTabProps {
  demoMode: boolean;
  settings: AdminSettings;
  onToggleDemoMode: () => void;
  onChangeSetting: <K extends keyof AdminSettings>(key: K, value: AdminSettings[K]) => void;
  onSaveAll: () => void;
}

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  demoMode,
  settings,
  onToggleDemoMode,
  onChangeSetting,
  onSaveAll
}) => {
  const st = settings.assignment_strategy;

  return (
    <div className="adm-settings-grid">
      <div className={`adm-card ${demoMode ? 'adm-card-danger' : ''}`}>
        <div className="adm-card-header">
          <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>
            {demoMode && <span className="adm-text-destructive" style={{ display: 'inline-flex' }}>{AdminIcons.alertLg}</span>}
            Demo Mode
          </h2>
          <p className="adm-card-desc">
            When Demo Mode is ON, test payments, test accounts, and record deletion are enabled. Turning it OFF switches
            to Live Mode and disables destructive delete actions.
          </p>
        </div>
        <div className="adm-card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <AdmSwitch
              id="set-demo-sw"
              checked={demoMode}
              danger
              label="Demo Mode"
              onToggle={onToggleDemoMode}
            />
            <label
              htmlFor="set-demo-sw"
              style={{
                fontSize: '0.875rem',
                cursor: 'pointer',
                color: demoMode ? 'var(--adm-destructive)' : undefined,
                fontWeight: demoMode ? 600 : 500
              }}
            >
              {demoMode ? 'Demo Mode (ON)' : 'Live Mode (OFF)'}
            </label>
          </div>
        </div>
      </div>

      <div className="adm-card">
        <div className="adm-card-header">
          <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>Assignment Radius</h2>
          <p className="adm-card-desc">Max distance to consider a dermatologist eligible.</p>
        </div>
        <div className="adm-card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <input
              id="set-rad-range"
              className="adm-range"
              type="range"
              min={1}
              max={50}
              step={1}
              value={Number(settings.assignment_radius_miles) || 50}
              onChange={(e) => onChangeSetting('assignment_radius_miles', e.target.value)}
            />
            <input
              id="set-rad-num"
              className="adm-input"
              style={{ width: '5rem' }}
              type="number"
              min={1}
              max={50}
              value={settings.assignment_radius_miles}
              onChange={(e) => onChangeSetting('assignment_radius_miles', e.target.value)}
            />
            <span style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>miles</span>
          </div>
        </div>
      </div>

      <div className="adm-card">
        <div className="adm-card-header">
          <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>Assignment Strategy</h2>
          <p className="adm-card-desc">How submissions are distributed among dermatologists.</p>
        </div>
        <div className="adm-card-body">
          <label className="adm-radio-option">
            <input
              type="radio"
              name="assign-strategy"
              value="closest"
              checked={st === 'closest'}
              onChange={() => onChangeSetting('assignment_strategy', 'closest')}
            />
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Closest</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>
                Always assign to the nearest dermatologist regardless of workload.
              </p>
            </div>
          </label>
          <label className="adm-radio-option">
            <input
              type="radio"
              name="assign-strategy"
              value="balanced"
              checked={st === 'balanced'}
              onChange={() => onChangeSetting('assignment_strategy', 'balanced')}
            />
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Balanced</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>
                Weighted score of distance + current caseload. Best for most setups.
              </p>
            </div>
          </label>
          <label className="adm-radio-option">
            <input
              type="radio"
              name="assign-strategy"
              value="round_robin"
              checked={st === 'round_robin'}
              onChange={() => onChangeSetting('assignment_strategy', 'round_robin')}
            />
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Round Robin</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>
                Assign to whoever has the fewest active cases within the radius.
              </p>
            </div>
          </label>
        </div>
      </div>

      {st !== 'closest' && (
        <div className="adm-card">
          <div className="adm-card-header">
            <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>Max Active Cases per Dermatologist</h2>
            <p className="adm-card-desc">A provider at this cap won&apos;t receive new leads until cases are reviewed.</p>
          </div>
          <div className="adm-card-body">
            <input
              id="set-max-cases"
              className="adm-input"
              style={{ width: '7rem' }}
              type="number"
              min={1}
              max={100}
              value={settings.max_active_cases}
              onChange={(e) => onChangeSetting('max_active_cases', e.target.value)}
            />
          </div>
        </div>
      )}

      {st === 'balanced' && (
        <div className="adm-card">
          <div className="adm-card-header">
            <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>Workload Weight</h2>
            <p className="adm-card-desc">How much caseload matters relative to distance when scoring.</p>
          </div>
          <div className="adm-card-body space-y-3">
            <input
              id="set-weight-range"
              className="adm-range"
              style={{ width: '100%' }}
              type="range"
              min={0}
              max={100}
              step={5}
              value={Number(settings.workload_weight) || 50}
              onChange={(e) => onChangeSetting('workload_weight', e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>
              <span>Favor Distance (0%)</span>
              <span style={{ fontWeight: 500, color: 'var(--adm-fg)' }}>{settings.workload_weight}%</span>
              <span>Favor Balance (100%)</span>
            </div>
          </div>
        </div>
      )}

      <div className="adm-card">
        <div className="adm-card-header">
          <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>Review Time Limit</h2>
          <p className="adm-card-desc">
            How many business days a dermatologist has to review a submission before it&apos;s considered late.
          </p>
        </div>
        <div className="adm-card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <input
              id="set-bdays-range"
              className="adm-range"
              type="range"
              min={1}
              max={5}
              step={1}
              value={Number(settings.review_time_limit_bdays) || 2}
              onChange={(e) => onChangeSetting('review_time_limit_bdays', e.target.value)}
            />
            <input
              id="set-bdays-num"
              className="adm-input"
              style={{ width: '5rem' }}
              type="number"
              min={1}
              max={5}
              value={settings.review_time_limit_bdays}
              onChange={(e) => onChangeSetting('review_time_limit_bdays', e.target.value)}
            />
            <span style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>business days</span>
          </div>
        </div>
      </div>

      <div className="adm-settings-span-full">
        <button type="button" className="adm-btn adm-btn-primary" onClick={onSaveAll}>
          Save All Settings
        </button>
      </div>
    </div>
  );
};
