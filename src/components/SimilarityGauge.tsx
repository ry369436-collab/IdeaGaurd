import React from 'react';

interface SimilarityGaugeProps {
  percentage: number;
  thresholdPercentage?: number;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const SimilarityGauge: React.FC<SimilarityGaugeProps> = ({
  percentage,
  thresholdPercentage = 70,
  size = 'md',
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const isHigh = clamped >= thresholdPercentage;
  const isModerate = !isHigh && clamped >= 50;

  const strokeColor = isHigh ? '#DC2626' : isModerate ? '#D97706' : '#059669';
  const trackColor = '#E2E8F0';
  const badgeBg = isHigh
    ? 'bg-rose-50 text-rose-800 border-rose-200'
    : isModerate
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : 'bg-emerald-50 text-emerald-800 border-emerald-200';
  const statusText = isHigh ? 'Conflict Flagged' : isModerate ? 'Moderate Overlap' : 'Original Idea';

  const radius = size === 'lg' ? 84 : size === 'sm' ? 44 : 66;
  const strokeWidth = size === 'lg' ? 14 : size === 'sm' ? 9 : 12;
  const width = (radius + strokeWidth) * 2;
  const height = radius + strokeWidth + 24;
  const cx = width / 2;
  const cy = radius + strokeWidth;

  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  // Threshold marker coordinates along semicircle (180 deg = left, 0 deg = right)
  const thresholdAngle = Math.PI * (1 - thresholdPercentage / 100);
  const innerR = radius - strokeWidth * 0.72;
  const outerR = radius + strokeWidth * 0.72;
  const tx1 = cx + innerR * Math.cos(thresholdAngle);
  const ty1 = cy - innerR * Math.sin(thresholdAngle);
  const tx2 = cx + outerR * Math.cos(thresholdAngle);
  const ty2 = cy - outerR * Math.sin(thresholdAngle);

  const arcPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;

  return (
    <div className="flex flex-col items-center">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-label={`Semantic similarity ${clamped}%`}
      >
        <path
          d={arcPath}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <path
          d={arcPath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1), stroke 300ms ease' }}
        />
        {/* Threshold tick mark */}
        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke="#0F172A"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        <text
          x={cx}
          y={cy - (size === 'sm' ? 8 : 16)}
          textAnchor="middle"
          className="font-mono font-bold"
          style={{
            fontSize: size === 'lg' ? 36 : size === 'sm' ? 20 : 28,
            fill: '#0F172A',
          }}
        >
          {clamped}%
        </text>
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          style={{
            fontSize: size === 'sm' ? 10 : 11,
            fill: '#64748B',
            fontWeight: 500,
          }}
        >
          {label || `Threshold: ${thresholdPercentage}%`}
        </text>
      </svg>

      {size !== 'sm' && (
        <span className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeBg}`}>
          {statusText}
        </span>
      )}

      {/* Linear scale legend */}
      {size !== 'sm' && (
        <div className="mt-3 flex w-full max-w-[260px] items-center justify-between text-[11px] font-medium text-ink-500">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            &lt;50% Clear
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            50–69% Caution
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-600" />
            ≥{thresholdPercentage}% Flag
          </span>
        </div>
      )}
    </div>
  );
};
