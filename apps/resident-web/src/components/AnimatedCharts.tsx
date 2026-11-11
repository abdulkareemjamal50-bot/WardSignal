import React, { useEffect, useState } from 'react';

// 1. Smooth Count-Up Number Component
export const AnimatedNumber: React.FC<{
  value: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  formatLocale?: boolean;
}> = ({ value, duration = 950, suffix = '', prefix = '', formatLocale = true }) => {
  const [displayVal, setDisplayVal] = useState(0);

  useEffect(() => {
    let startTime: number | null = null;
    let frameId: number;
    const target = Number(value) || 0;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayVal(Math.round(eased * target));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, duration]);

  return (
    <span>
      {prefix}
      {formatLocale ? displayVal.toLocaleString() : displayVal}
      {suffix}
    </span>
  );
};

// 2. Smooth Animated Horizontal Progress Bar
export const AnimatedProgressBar: React.FC<{
  percentage: number;
  colorClass?: string;
  heightClass?: string;
  delayMs?: number;
}> = ({
  percentage,
  colorClass = 'bg-gradient-to-r from-[#008751] to-emerald-400',
  heightClass = 'h-2.5',
  delayMs = 80
}) => {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setWidth(Math.min(100, Math.max(4, percentage)));
    }, delayMs);
    return () => clearTimeout(timer);
  }, [percentage, delayMs]);

  return (
    <div className={`w-full bg-slate-100 ${heightClass} rounded-full overflow-hidden relative`}>
      <div
        className={`${colorClass} h-full rounded-full transition-all duration-1000 ease-out relative overflow-hidden`}
        style={{ width: `${width}%` }}
      >
        <div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
          style={{ animation: 'shimmerSlide 2.6s infinite' }}
        />
      </div>
    </div>
  );
};

// 3. Interactive Smooth Spline Area Telemetry Chart
export const AnimatedSplineAreaChart: React.FC<{
  totalImpressions?: number;
  totalReports?: number;
  resolvedCount?: number;
  title?: string;
  subtitle?: string;
}> = ({
  totalImpressions = 2450,
  totalReports = 12,
  resolvedCount = 8,
  title = 'Platform Impressions & Field Resolution Velocity',
  subtitle = 'Live citizen reach, pinpoint map inspections, and completed field works'
}) => {
  const [range, setRange] = useState<'7D' | '30D' | '90D'>('7D');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const baseScale = Math.max(1, Math.round(totalImpressions / 7));
  const datasets: Record<'7D' | '30D' | '90D', { label: string; impressions: number; resolved: number }[]> = {
    '7D': [
      { label: 'Mon', impressions: Math.round(baseScale * 0.68), resolved: Math.max(1, Math.round(resolvedCount * 0.3)) },
      { label: 'Tue', impressions: Math.round(baseScale * 0.82), resolved: Math.max(2, Math.round(resolvedCount * 0.45)) },
      { label: 'Wed', impressions: Math.round(baseScale * 0.76), resolved: Math.max(2, Math.round(resolvedCount * 0.5)) },
      { label: 'Thu', impressions: Math.round(baseScale * 0.96), resolved: Math.max(3, Math.round(resolvedCount * 0.7)) },
      { label: 'Fri', impressions: Math.round(baseScale * 1.12), resolved: Math.max(4, Math.round(resolvedCount * 0.85)) },
      { label: 'Sat', impressions: Math.round(baseScale * 1.05), resolved: Math.max(4, Math.round(resolvedCount * 0.9)) },
      { label: 'Sun', impressions: Math.round(baseScale * 1.28), resolved: Math.max(5, resolvedCount || 6) }
    ],
    '30D': [
      { label: 'Wk 1', impressions: Math.round(totalImpressions * 0.21), resolved: Math.max(2, Math.round(resolvedCount * 0.25)) },
      { label: 'Wk 2', impressions: Math.round(totalImpressions * 0.24), resolved: Math.max(3, Math.round(resolvedCount * 0.5)) },
      { label: 'Wk 3', impressions: Math.round(totalImpressions * 0.26), resolved: Math.max(4, Math.round(resolvedCount * 0.75)) },
      { label: 'Wk 4', impressions: Math.round(totalImpressions * 0.31), resolved: Math.max(6, resolvedCount || 8) }
    ],
    '90D': [
      { label: 'Month 1', impressions: Math.round(totalImpressions * 0.75), resolved: Math.max(5, totalReports) },
      { label: 'Month 2', impressions: Math.round(totalImpressions * 0.92), resolved: Math.max(8, totalReports + 4) },
      { label: 'Month 3', impressions: Math.round(totalImpressions * 1.15), resolved: Math.max(12, totalReports + 9) }
    ]
  };

  const pointsData = datasets[range];
  const maxImp = Math.max(...pointsData.map((d) => d.impressions), 100);
  const width = 620;
  const height = 210;
  const padX = 36;
  const padY = 24;

  const coords = pointsData.map((d, i) => {
    const x = padX + (i / Math.max(1, pointsData.length - 1)) * (width - padX * 2);
    const y = height - padY - (d.impressions / (maxImp * 1.12)) * (height - padY * 2);
    return { x, y, ...d };
  });

  // Smooth cubic bezier SVG path generator
  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpx1 = p0.x + (p1.x - p0.x) / 2;
      const cpy1 = p0.y;
      const cpx2 = p0.x + (p1.x - p0.x) / 2;
      const cpy2 = p1.y;
      d += ` C ${cpx1} ${cpy1}, ${cpx2} ${cpy2}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`
      : '';

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm card-interactive">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#008751] animate-pulse" />
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">{title}</h3>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
          {(['7D', '30D', '90D'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRange(r);
                setHoveredIdx(null);
              }}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${
                range === r ? 'bg-[#008751] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Smooth Spline Chart */}
      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible">
          <defs>
            <linearGradient id="emeraldAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#008751" stopOpacity="0.32" />
              <stop offset="75%" stopColor="#008751" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#008751" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal reference grid lines */}
          {[0.2, 0.5, 0.8].map((ratio, idx) => {
            const yLine = padY + ratio * (height - padY * 2);
            return (
              <line
                key={idx}
                x1={padX}
                y1={yLine}
                x2={width - padX}
                y2={yLine}
                stroke="#F1F5F9"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
            );
          })}

          {/* Smooth Gradient Area */}
          {areaPath && <path key={`area-${range}`} d={areaPath} fill="url(#emeraldAreaGrad)" className="animate-fade-fill" />}

          {/* Smooth Animated Spline Curve */}
          {linePath && (
            <path
              key={`line-${range}`}
              d={linePath}
              fill="none"
              stroke="#008751"
              strokeWidth="3.5"
              strokeLinecap="round"
              className="animate-draw-stroke"
            />
          )}

          {/* Interactive Data Nodes */}
          {coords.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={idx}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {isHovered && (
                  <line
                    x1={pt.x}
                    y1={padY}
                    x2={pt.x}
                    y2={height - padY}
                    stroke="#008751"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                    opacity="0.5"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 7 : 4.5}
                  fill="#ffffff"
                  stroke="#008751"
                  strokeWidth={isHovered ? 3.5 : 2.5}
                  className="transition-all duration-200"
                />
                {/* X-Axis Label */}
                <text
                  x={pt.x}
                  y={height - 5}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px] font-bold"
                >
                  {pt.label}
                </text>

                {/* Floating Value Pill */}
                {isHovered && (
                  <g transform={`translate(${Math.min(Math.max(pt.x - 58, 8), width - 125)}, ${Math.max(pt.y - 46, 4)})`}>
                    <rect width="116" height="36" rx="8" fill="#0F172A" opacity="0.95" />
                    <text x="58" y="15" textAnchor="middle" fill="#34D399" fontSize="10" fontWeight="800">
                      {pt.impressions.toLocaleString()} impressions
                    </text>
                    <text x="58" y="28" textAnchor="middle" fill="#CBD5E1" fontSize="9" fontWeight="600">
                      {pt.resolved} field works resolved
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

// 4. Interactive Animated Donut Ring Chart
export const AnimatedDonutChart: React.FC<{
  pending: number;
  inProgress: number;
  resolved: number;
  title?: string;
}> = ({ pending, inProgress, resolved, title = 'Incident Lifecycle Distribution' }) => {
  const [mounted, setMounted] = useState(false);
  const [activeSegment, setActiveSegment] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(t);
  }, []);

  const total = Math.max(1, pending + inProgress + resolved);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { id: 'resolved', label: 'Resolved & Verified', count: resolved, color: '#008751', bgBadge: 'bg-[#008751]' },
    { id: 'inProgress', label: 'Work In Progress', count: inProgress, color: '#2563EB', bgBadge: 'bg-blue-600' },
    { id: 'pending', label: 'Pending / Awaiting Dispatch', count: pending, color: '#F59E0B', bgBadge: 'bg-amber-500' }
  ];

  let cumulativePct = 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm card-interactive flex flex-col justify-between">
      <div>
        <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">{title}</h3>
        <p className="text-[11px] text-slate-500 mt-0.5">Hover any ring segment to inspect live status share</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-around gap-6 my-4">
        {/* Animated SVG Donut */}
        <div className="relative w-40 h-40 flex items-center justify-center shrink-0">
          <svg className="w-40 h-40 -rotate-90" viewBox="0 0 150 150">
            <circle cx="75" cy="75" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="16" />
            {segments.map((seg) => {
              const pct = seg.count / total;
              const dashLength = mounted ? pct * circumference : 0;
              const dashOffset = -cumulativePct * circumference;
              cumulativePct += pct;
              const isHighlighted = activeSegment === seg.id;

              return (
                <circle
                  key={seg.id}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHighlighted ? 20 : 16}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-1000 ease-out cursor-pointer"
                  onMouseEnter={() => setActiveSegment(seg.id)}
                  onMouseLeave={() => setActiveSegment(null)}
                />
              );
            })}
          </svg>

          {/* Center Dynamic Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-2xl font-black text-slate-900 font-mono">
              <AnimatedNumber value={pending + inProgress + resolved} />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total Reports
            </span>
          </div>
        </div>

        {/* Interactive Legend */}
        <div className="w-full space-y-2.5 text-xs">
          {segments.map((seg) => {
            const pct = Math.round((seg.count / total) * 100);
            const isHighlighted = activeSegment === seg.id;
            return (
              <div
                key={seg.id}
                onMouseEnter={() => setActiveSegment(seg.id)}
                onMouseLeave={() => setActiveSegment(null)}
                className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                  isHighlighted ? 'bg-slate-900 text-white border-slate-900 shadow-sm scale-[1.02]' : 'bg-slate-50 border-slate-100 text-slate-700'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span className={`w-3 h-3 rounded-full ${seg.bgBadge}`} />
                  <span className="font-bold">{seg.label}</span>
                </div>
                <div className="font-mono font-bold text-[11px]">
                  {seg.count} ({pct}%)
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// 5. Animated Vertical Column Chart for Staff / Category Performance
export const AnimatedColumnChart: React.FC<{
  items: { label: string; value: number; sublabel?: string; color?: string }[];
  title?: string;
  subtitle?: string;
}> = ({
  items,
  title = 'Field Dispatch & Category Breakdown',
  subtitle = 'Animated comparison across municipal operational sectors'
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 120);
    return () => clearTimeout(t);
  }, []);

  const maxVal = Math.max(...items.map((i) => i.value), 5);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm card-interactive">
      <div className="mb-5">
        <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">{title}</h3>
        <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end h-44 pt-6 px-2 border-b border-slate-100">
        {items.slice(0, 4).map((item, idx) => {
          const heightPct = mounted ? Math.max(16, Math.round((item.value / maxVal) * 100)) : 4;
          return (
            <div key={idx} className="flex flex-col items-center h-full justify-end group">
              <div className="text-xs font-black text-slate-800 font-mono mb-1.5 transition-transform group-hover:-translate-y-1">
                <AnimatedNumber value={item.value} />
              </div>
              <div className="w-full max-w-[54px] bg-slate-100 rounded-t-xl h-28 flex items-end overflow-hidden p-0.5">
                <div
                  className={`w-full rounded-t-lg transition-all duration-1000 ease-out relative overflow-hidden ${
                    item.color || 'bg-gradient-to-t from-[#008751] to-emerald-400'
                  }`}
                  style={{
                    height: `${heightPct}%`,
                    transitionDelay: `${idx * 90}ms`
                  }}
                >
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-transparent via-white/25 to-transparent"
                    style={{ animation: 'shimmerSlide 3s infinite' }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 text-center">
        {items.slice(0, 4).map((item, idx) => (
          <div key={idx} className="min-w-0">
            <div className="text-[11px] font-bold text-slate-800 truncate">{item.label}</div>
            {item.sublabel && <div className="text-[10px] text-slate-400 truncate">{item.sublabel}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};
