import React, { useEffect, useState } from 'react';
import {
  AdminDermLocationLink,
  AdminDermatologist,
  AdminPracticeLocation,
  AdminSubmission,
  calcTimeLeft
} from './adminData';
import { AdminIcons } from './AdminShared';

interface AdminSubmissionsTabProps {
  submissions: AdminSubmission[];
  dermatologists: AdminDermatologist[];
  locations: AdminPracticeLocation[];
  dermLocationLinks: AdminDermLocationLink[];
  reviewTimeLimitBdays: number;
  demoMode: boolean;
  onAssign: (subId: string, newDermId: string | null, newLocationId: string | null, note: string) => void;
  onDelete: (subId: string) => void;
}

interface AssignModalProps {
  submission: AdminSubmission;
  clinicians: AdminDermatologist[];
  locations: AdminPracticeLocation[];
  dermLocationLinks: AdminDermLocationLink[];
  onClose: () => void;
  onSave: (newDermId: string | null, newLocationId: string | null, note: string) => void;
}

const AssignSubmissionModal: React.FC<AssignModalProps> = ({
  submission,
  clinicians,
  locations,
  dermLocationLinks,
  onClose,
  onSave
}) => {
  const awaiting = !submission.assigned_derm_id;
  const approvedClinicians = clinicians.filter((d) => d.approved).slice().sort((a, b) => a.name.localeCompare(b.name));
  const distances = submission.officeDistances || {};
  const locMap = new Map(locations.map((l) => [l.id, l]));

  const clinicianMinDist = (cid: string): number | null => {
    const ids = dermLocationLinks.filter((dl) => dl.dermatologist_id === cid).map((dl) => dl.location_id);
    const vals = ids.map((id) => distances[id]).filter((v): v is number => typeof v === 'number');
    return vals.length ? Math.min(...vals) : null;
  };
  const allDists = approvedClinicians.map((c) => clinicianMinDist(c.id)).filter((v): v is number => v !== null);
  const minOverall = allDists.length ? Math.min(...allDists) : null;

  const [selectedClinician, setSelectedClinician] = useState(submission.assigned_derm_id || '');
  const [selectedLocation, setSelectedLocation] = useState(submission.assigned_location_id || 'none');

  const curOffices =
    selectedClinician && selectedClinician !== 'unassigned'
      ? dermLocationLinks
          .filter((dl) => dl.dermatologist_id === selectedClinician)
          .map((dl) => locMap.get(dl.location_id))
          .filter((l): l is AdminPracticeLocation => Boolean(l && l.active))
      : [];

  useEffect(() => {
    if (selectedClinician && selectedClinician !== 'unassigned') {
      if (!curOffices.some((o) => o.id === selectedLocation)) {
        setSelectedLocation(curOffices.length === 1 ? curOffices[0].id : 'none');
      }
    } else if (selectedLocation !== 'none') {
      setSelectedLocation('none');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClinician]);

  const selDist = selectedClinician && selectedClinician !== 'unassigned' ? clinicianMinDist(selectedClinician) : null;
  const isFarther = selDist !== null && minOverall !== null && selDist > minOverall;
  const canSave =
    Boolean(selectedClinician) &&
    (selectedClinician === 'unassigned' || curOffices.length === 0 || selectedLocation !== 'none');

  const handleSave = () => {
    const newDerm = selectedClinician === 'unassigned' ? null : selectedClinician;
    const newLoc = !newDerm || selectedLocation === 'none' ? null : selectedLocation;
    const changed = newDerm !== submission.assigned_derm_id || newLoc !== submission.assigned_location_id;
    onSave(
      newDerm,
      newLoc,
      changed ? 'Assigned. The licensed healthcare professional has been notified.' : 'Assignment unchanged.'
    );
  };

  return (
    <div
      className="adm-modal-backdrop open"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="adm-modal">
        <div className="adm-modal-head">
          <div>
            <h2 className="adm-modal-title">{awaiting ? 'Assign submission' : 'Reassign submission'}</h2>
            <p className="adm-modal-subtitle">
              {awaiting
                ? 'The closest licensed healthcare professional is pre-selected based on the end user’s ZIP code. They are notified once you save.'
                : 'Choose who should screen this submission.'}
            </p>
          </div>
          <button type="button" className="adm-modal-close" aria-label="Close" onClick={onClose}>
            {AdminIcons.x}
          </button>
        </div>

        <div className="adm-modal-body space-y-4">
          <div>
            <label className="adm-label" htmlFor="iq-clinician">
              Licensed healthcare professional
            </label>
            <select
              id="iq-clinician"
              className="adm-select"
              value={selectedClinician}
              onChange={(e) => {
                setSelectedClinician(e.target.value);
                setSelectedLocation('none');
              }}
            >
              <option value="">Select a licensed healthcare professional</option>
              <option value="unassigned">Unassigned</option>
              {approvedClinicians.map((c) => {
                const d = clinicianMinDist(c.id);
                const dStr =
                  d === null || minOverall === null
                    ? ''
                    : d === minOverall
                    ? ` · ${d} mi · closest`
                    : ` · ${d} mi · ${Math.round((d - minOverall) * 10) / 10} mi farther`;
                const label = `${c.name}${c.credentials ? ', ' + c.credentials : ''}${
                  c.clinical_role === 'physician_assistant' ? ' · PA' : ''
                }${dStr}`;
                return (
                  <option key={c.id} value={c.id}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>

          {selectedClinician && selectedClinician !== 'unassigned' && (
            <div>
              <label className="adm-label" htmlFor="iq-office">Office</label>
              <select
                id="iq-office"
                className="adm-select"
                disabled={curOffices.length === 0}
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
              >
                <option value="none">{curOffices.length ? 'Select an office' : 'Individual office'}</option>
                {curOffices.map((o) => {
                  const od = distances[o.id] != null ? ` · ${distances[o.id]} mi` : '';
                  return (
                    <option key={o.id} value={o.id}>
                      {o.name} — {o.address}
                      {od}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {isFarther && (
            <p role="note" style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
              This licensed healthcare professional’s office is farther from the end user than the closest option.
            </p>
          )}
          {approvedClinicians.length === 0 && (
            <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
              No approved licensed healthcare professionals available.
            </p>
          )}
        </div>

        <div className="adm-modal-foot">
          <button type="button" className="adm-btn adm-btn-outline adm-btn-lg" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-primary adm-btn-lg"
            disabled={!canSave}
            onClick={handleSave}
          >
            {awaiting ? 'Confirm assignment' : 'Save assignment'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const AdminSubmissionsTab: React.FC<AdminSubmissionsTabProps> = ({
  submissions,
  dermatologists,
  locations,
  dermLocationLinks,
  reviewTimeLimitBdays,
  demoMode,
  onAssign,
  onDelete
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');
  const [assigningSubId, setAssigningSubId] = useState<string | null>(null);
  const [, setTick] = useState(0);

  // Live Time Left countdown refresh every 60s
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60000);
    return () => window.clearInterval(id);
  }, []);

  const dermMap = new Map(dermatologists.map((d) => [d.id, d]));
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const bdays = Number(reviewTimeLimitBdays) || 2;
  const q = search.trim().toLowerCase();

  const filtered = submissions
    .filter((w) => {
      if (statusFilter !== 'all' && w.status !== statusFilter) return false;
      if (resultFilter !== 'all') {
        if (resultFilter === 'none' && w.diagnosis !== null) return false;
        if (resultFilter !== 'none' && w.diagnosis !== resultFilter) return false;
      }
      if (q && !w.user_id.toLowerCase().includes(q) && !w.id.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const assigningSub = assigningSubId ? submissions.find((s) => s.id === assigningSubId) || null : null;

  return (
    <div className="space-y-4">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        <input
          type="text"
          className="adm-input"
          style={{ maxWidth: '20rem' }}
          placeholder="Search by Request ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="adm-select"
          style={{ width: '9.5rem' }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
        </select>
        <select
          className="adm-select"
          style={{ width: '11rem' }}
          value={resultFilter}
          onChange={(e) => setResultFilter(e.target.value)}
        >
          <option value="all">All Results</option>
          <option value="suspicious">Suspicious</option>
          <option value="non_suspicious">Non-suspicious</option>
          <option value="none">No result</option>
        </select>
      </div>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Request ID</th>
              <th>Status</th>
              <th>Time Left</th>
              <th>Result</th>
              <th>Assigned licensed healthcare professional</th>
              {demoMode && <th style={{ width: '3rem' }} />}
            </tr>
          </thead>
          <tbody>
            {filtered.map((w) => {
              const derm = w.assigned_derm_id ? dermMap.get(w.assigned_derm_id) : undefined;
              const tl =
                w.status === 'pending' && w.created_at
                  ? calcTimeLeft(w.created_at, bdays, derm?.business_hours_start, derm?.business_hours_end)
                  : null;
              const assignedLabel = w.assigned_derm_id
                ? derm?.name || 'Unavailable'
                : w.assigned_location_id
                ? 'Shared office queue'
                : 'Unassigned';
              const reviewerName = w.assigned_derm_id && w.status !== 'pending' ? derm?.name : null;
              const loc = w.assigned_location_id ? locMap.get(w.assigned_location_id) : undefined;
              const designated = (loc?.designated_appointment_clinicians || '').trim();
              let policyMsg: string | null = null;
              if (loc) {
                if (loc.appointment_clinician_policy === 'same_reviewer_only') {
                  const list = [
                    reviewerName || 'the licensed healthcare professional who reviews this case',
                    designated
                  ]
                    .filter(Boolean)
                    .join(', or ');
                  policyMsg = `If this person requests an appointment, it should be with ${list}.`;
                } else if (designated) {
                  policyMsg = `If this person requests an appointment, it should be with ${designated}.`;
                }
              }

              return (
                <tr key={w.id}>
                  <td style={{ fontSize: '0.75rem' }}>
                    {w.created_at ? new Date(w.created_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="font-mono" style={{ fontSize: '0.875rem' }}>{w.user_id}</td>
                  <td>
                    <span className={`adm-badge ${w.status === 'pending' ? 'adm-badge-secondary' : 'adm-badge-default'}`}>
                      {w.status}
                    </span>
                  </td>
                  <td>
                    {tl ? (
                      tl.overdue ? (
                        <span className="adm-badge adm-badge-destructive">{AdminIcons.alert} Overdue</span>
                      ) : (
                        <span
                          style={{
                            fontSize: '0.75rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            color: tl.totalMinutesLeft < 120 ? 'var(--adm-destructive)' : 'var(--adm-muted-fg)',
                            fontWeight: tl.totalMinutesLeft < 120 ? 600 : 400
                          }}
                        >
                          {AdminIcons.clock} {tl.hours}h {tl.minutes}m
                        </span>
                      )
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>—</span>
                    )}
                  </td>
                  <td style={{ fontSize: '0.875rem' }}>{w.diagnosis || '—'}</td>
                  <td>
                    <div className="space-y-2">
                      <p style={{ fontSize: '0.875rem', margin: 0 }}>{assignedLabel}</p>
                      {w.status !== 'reviewed' && (
                        <button
                          type="button"
                          className="adm-btn adm-btn-outline adm-btn-lg"
                          onClick={() => setAssigningSubId(w.id)}
                        >
                          {w.assigned_derm_id ? 'Reassign' : 'Assign'}
                        </button>
                      )}
                      {w._assignNote && (
                        <p role="status" style={{ fontSize: '0.8125rem', color: 'var(--adm-muted-fg)', maxWidth: '20rem' }}>
                          {w._assignNote}
                        </p>
                      )}
                      {policyMsg && (
                        <p style={{ fontSize: '0.75rem', color: 'var(--adm-primary)', marginTop: '0.25rem' }}>
                          {policyMsg}
                        </p>
                      )}
                    </div>
                  </td>
                  {demoMode && (
                    <td>
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-icon adm-text-destructive"
                        title="Delete"
                        onClick={() => {
                          if (!window.confirm('Are you sure you want to delete this submission? This cannot be undone.')) {
                            return;
                          }
                          onDelete(w.id);
                        }}
                      >
                        {AdminIcons.trash}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={demoMode ? 7 : 6} style={{ textAlign: 'center', color: 'var(--adm-muted-fg)', padding: '2rem' }}>
                  No submissions found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {assigningSub && (
        <AssignSubmissionModal
          submission={assigningSub}
          clinicians={dermatologists}
          locations={locations}
          dermLocationLinks={dermLocationLinks}
          onClose={() => setAssigningSubId(null)}
          onSave={(newDerm, newLoc, note) => {
            onAssign(assigningSub.id, newDerm, newLoc, note);
            setAssigningSubId(null);
          }}
        />
      )}
    </div>
  );
};
