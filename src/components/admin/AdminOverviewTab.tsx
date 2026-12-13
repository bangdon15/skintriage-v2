import React, { useState } from 'react';
import { AdminDermatologist, AdminSubmission } from './adminData';

interface AdminOverviewTabProps {
  submissions: AdminSubmission[];
  dermatologists: AdminDermatologist[];
}

interface ChartTooltipState {
  text: string;
  x: number;
  y: number;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ submissions, dermatologists }) => {
  const [tooltip, setTooltip] = useState<ChartTooltipState | null>(null);

  const totalSubmissions = submissions.length;
  const pending = submissions.filter((s) => s.status === 'pending').length;
  const reviewed = submissions.filter((s) => s.status === 'reviewed').length;
  const unassigned = submissions.filter((s) => !s.assigned_derm_id).length;
  const totalDerms = dermatologists.length;
  const suspicious = submissions.filter((s) => s.diagnosis === 'suspicious').length;
  const nonSuspicious = submissions.filter((s) => s.diagnosis === 'non_suspicious').length;

  const kpis = [
    { label: 'Total Submissions', value: totalSubmissions },
    { label: 'Pending', value: pending },
    { label: 'Reviewed', value: reviewed },
    { label: 'Unassigned', value: unassigned },
    { label: 'Dermatologists', value: totalDerms },
    { label: 'Suspicious', value: suspicious },
    { label: 'Non-suspicious', value: nonSuspicious }
  ];

  // Monthly grouping (YYYY-MM sorted chronologically)
  const monthCounts = new Map<string, number>();
  submissions.forEach((s) => {
    const key = String(s.created_at || '').slice(0, 7);
    if (key) monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
  });
  const monthly = Array.from(monthCounts.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  // Monthly Bar Chart dimensions matching admin.html
  const maxCount = Math.max(1, ...monthly.map((m) => m[1]));
  const yStep = Math.max(1, Math.ceil(maxCount / 4));
  const yTop = yStep * 4;
  const w = 760;
  const h = 240;
  const padL = 38;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const yTicks: number[] = [];
  for (let v = 0; v <= yTop; v += yStep) yTicks.push(v);

  const slotW = monthly.length ? plotW / monthly.length : plotW;
  const barW = Math.min(76, Math.max(20, slotW * 0.45));

  // Pie Chart math
  const piePending = Math.max(0, totalSubmissions - suspicious - nonSuspicious);
  const pieSlices = [
    { name: 'Suspicious', value: suspicious, color: 'hsl(0, 84%, 60%)' },
    { name: 'Non-suspicious', value: nonSuspicious, color: 'hsl(145, 60%, 45%)' },
    { name: 'Pending', value: piePending, color: 'hsl(210, 15%, 70%)' }
  ].filter((s) => s.value > 0);
  const pieTotal = pieSlices.reduce((acc, s) => acc + s.value, 0);
  const cx = 140;
  const cy = 115;
  const radius = 80;

  let runningAngle = -Math.PI / 2;
  const arcs = pieSlices.map((s) => {
    const frac = pieTotal > 0 ? s.value / pieTotal : 0;
    const nextAngle = runningAngle + frac * Math.PI * 2;
    const x1 = cx + radius * Math.cos(runningAngle);
    const y1 = cy + radius * Math.sin(runningAngle);
    const x2 = cx + radius * Math.cos(nextAngle);
    const y2 = cy + radius * Math.sin(nextAngle);
    const large = frac > 0.5 ? 1 : 0;
    const d = `M${cx},${cy} L${x1},${y1} A${radius},${radius} 0 ${large},1 ${x2},${y2} Z`;
    const mid = runningAngle + (nextAngle - runningAngle) / 2;
    const lx = cx + (radius + 18) * Math.cos(mid);
    const ly = cy + (radius + 18) * Math.sin(mid) + 4;
    const anchor: 'start' | 'end' = Math.cos(mid) >= 0 ? 'start' : 'end';
    runningAngle = nextAngle;
    return { ...s, d, lx, ly, anchor };
  });

  return (
    <>
      <div className="adm-kpi-grid">
        {kpis.map((k) => (
          <div key={k.label} className="adm-card">
            <div className="adm-kpi-label">{k.label}</div>
            <div className="adm-kpi-value tabular-nums">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="adm-charts-grid">
        <div className="adm-card">
          <div className="adm-card-header">
            <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>Submissions Over Time</h2>
          </div>
          <div className="adm-card-body">
            <div className="adm-chart-box">
              <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
                <defs>
                  <linearGradient id="st-bar-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#18B0B0" />
                    <stop offset="100%" stopColor="#006890" />
                  </linearGradient>
                </defs>
                {yTicks.map((v) => {
                  const y = padT + plotH - (v / yTop) * plotH;
                  return (
                    <g key={v}>
                      <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#DCE8F0" strokeDasharray="3 3" />
                      <text x={padL - 10} y={y + 4} textAnchor="end" fontSize="12" fill="#527083">
                        {v}
                      </text>
                    </g>
                  );
                })}
                {monthly.map(([month, count], idx) => {
                  const bh = (count / yTop) * plotH;
                  const bx = padL + idx * slotW + (slotW - barW) / 2;
                  const by = padT + plotH - bh;
                  const r = Math.min(5, bh / 2);
                  const pathD =
                    bh > 0
                      ? `M${bx},${by + bh} L${bx},${by + r} Q${bx},${by} ${bx + r},${by} L${bx + barW - r},${by} Q${bx + barW},${by} ${bx + barW},${by + r} L${bx + barW},${by + bh} Z`
                      : '';
                  return (
                    <g key={month}>
                      {pathD && (
                        <path
                          d={pathD}
                          fill="url(#st-bar-grad)"
                          style={{ cursor: 'pointer' }}
                          onMouseMove={(e) => setTooltip({ text: `${month}: ${count}`, x: e.clientX + 12, y: e.clientY + 12 })}
                          onMouseLeave={() => setTooltip(null)}
                        />
                      )}
                      <text x={bx + barW / 2} y={h - 8} textAnchor="middle" fontSize="12" fill="#527083">
                        {month}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card-header">
            <h2 className="adm-card-title" style={{ fontSize: '1rem' }}>Result Breakdown</h2>
          </div>
          <div className="adm-card-body">
            <div className="adm-chart-box" style={{ flexDirection: 'column', gap: '0.5rem' }}>
              <svg viewBox="0 0 280 225" width="100%" height="205" preserveAspectRatio="xMidYMid meet">
                {pieTotal === 0 ? (
                  <text x="140" y="115" textAnchor="middle" fontSize="13" fill="#64748B">
                    No submission data
                  </text>
                ) : pieSlices.length === 1 ? (
                  <g>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill={pieSlices[0].color}
                      onMouseMove={(e) =>
                        setTooltip({
                          text: `${pieSlices[0].name}: ${pieSlices[0].value}`,
                          x: e.clientX + 12,
                          y: e.clientY + 12
                        })
                      }
                      onMouseLeave={() => setTooltip(null)}
                    />
                    <text x={cx + radius + 14} y={cy} fontSize="12" fill={pieSlices[0].color}>
                      {pieSlices[0].value}
                    </text>
                  </g>
                ) : (
                  arcs.map((a) => (
                    <g key={a.name}>
                      <path
                        d={a.d}
                        fill={a.color}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                        style={{ cursor: 'pointer' }}
                        onMouseMove={(e) => setTooltip({ text: `${a.name}: ${a.value}`, x: e.clientX + 12, y: e.clientY + 12 })}
                        onMouseLeave={() => setTooltip(null)}
                      />
                      <text x={a.lx} y={a.ly} textAnchor={a.anchor} fontSize="12" fill={a.color} fontWeight="500">
                        {a.value}
                      </text>
                    </g>
                  ))
                )}
              </svg>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.75rem', color: '#475569' }}>
                {pieSlices.map((s) => (
                  <span key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: s.color, display: 'inline-block' }} />
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {tooltip && (
        <div className="adm-chart-tooltip" style={{ display: 'block', left: `${tooltip.x}px`, top: `${tooltip.y}px` }}>
          {tooltip.text}
        </div>
      )}
    </>
  );
};
