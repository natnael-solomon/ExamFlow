import type { CSSProperties, ReactNode } from 'react';
import { cx } from './ui';

/**
 * Circular progress ring used for pass rates and student percentages.
 * The arc sweeps in once on mount with the expo-out curve (`animate-ring-in`), and the
 * remaining track is drawn with the same tinted palette so nothing is pure black/white.
 */
export function ScoreRing({
  value,
  size = 168,
  stroke = 12,
  tone = 'moss',
  label,
  children,
  className,
}: {
  /** Percentage 0..100. Values outside the range are clamped. */
  value: number;
  size?: number;
  stroke?: number;
  tone?: 'moss' | 'clay' | 'gold';
  /** Accessible description of the ring, e.g. "Pass rate 60 percent". */
  label: string;
  children?: ReactNode;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const center = size / 2;

  const arcTone =
    tone === 'clay' ? 'text-clay-600' : tone === 'gold' ? 'text-gold-600' : 'text-moss-600';
  const trackTone = tone === 'clay' ? 'text-clay-100' : tone === 'gold' ? 'text-gold-100' : 'text-moss-100';

  return (
    <div
      role="img"
      aria-label={label}
      className={cx('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className={trackTone}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cx('animate-ring-in', arcTone)}
          style={{ '--ring-circumference': `${circumference}px` } as CSSProperties}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
