import React from 'react';
import { AdminEndUser } from './adminData';
import { AdminIcons } from './AdminShared';

interface AdminUsersTabProps {
  users: AdminEndUser[];
  demoMode: boolean;
  onChangeRole?: (userId: string, role: AdminEndUser['role']) => void;
  onDelete: (userId: string) => void;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  users,
  demoMode,
  onChangeRole,
  onDelete
}) => (
  <div className="adm-table-wrap">
    <table className="adm-table">
      <thead>
        <tr>
          <th>Email</th>
          <th>Role</th>
          <th>Submissions</th>
          <th>Joined</th>
          {demoMode && <th style={{ width: '3rem' }} />}
        </tr>
      </thead>
      <tbody>
        {users.map((u) => (
          <tr key={u.id}>
            <td style={{ fontWeight: 500 }}>{u.email}</td>
            <td>
              {onChangeRole ? (
                <select
                  className="adm-select"
                  style={{ height: '32px', width: 'auto', minWidth: '145px', padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                  aria-label={`Role for ${u.email}`}
                  value={u.role || 'patient'}
                  onChange={(e) => onChangeRole(u.id, e.target.value as AdminEndUser['role'])}
                >
                  <option value="patient">Patient</option>
                  <option value="dermatologist">Dermatologist</option>
                  <option value="practice_admin">Practice Admin</option>
                  <option value="admin">Administrator</option>
                </select>
              ) : (
                <span style={{ textTransform: 'capitalize' }}>{u.role || 'patient'}</span>
              )}
            </td>
            <td style={{ fontWeight: 600 }} className="tabular-nums">{u.submissionCount}</td>
            <td style={{ color: 'var(--adm-muted-fg)' }}>{new Date(u.created_at).toLocaleDateString()}</td>
            {demoMode && (
              <td>
                <button
                  type="button"
                  className="adm-btn adm-btn-ghost adm-btn-icon adm-text-destructive"
                  onClick={() => {
                    if (!window.confirm(`Are you sure you want to delete ${u.email}? This cannot be undone.`)) {
                      return;
                    }
                    onDelete(u.id);
                  }}
                >
                  {AdminIcons.trash}
                </button>
              </td>
            )}
          </tr>
        ))}
        {users.length === 0 && (
          <tr>
            <td colSpan={demoMode ? 5 : 4} style={{ textAlign: 'center', color: 'var(--adm-muted-fg)', padding: '2rem' }}>
              No registered users yet
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
);
