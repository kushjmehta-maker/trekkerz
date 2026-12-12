'use client';

import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { t } from '@/lib/i18n';
import type { ElevationProfile } from '@/lib/treks/profile';

const number = new Intl.NumberFormat('en-IN');
const km = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

export interface ElevationChartProps {
  profile: ElevationProfile;
  maxAltitudeM: number | null;
}

export default function ElevationChart({ profile, maxAltitudeM }: ElevationChartProps) {
  const isDays = profile.kind === 'days';
  const top = Math.max(profile.maxEle, maxAltitudeM ?? 0);
  const yMin = Math.max(0, Math.floor((profile.minEle - 200) / 500) * 500);
  const yMax = Math.ceil((top + 200) / 500) * 500;
  const label = (x: number) =>
    isDays ? (x === 0 ? t('profile.tooltipStart') : t('profile.tooltipDay', { x })) : t('profile.tooltipKm', { x: km.format(x) });

  return (
    <ResponsiveContainer width="100%" height="100%">
      {/* The figure caption carries a text summary; the chart itself is decorative and hidden from assistive tech. */}
      <AreaChart
        data={profile.points}
        margin={{ top: 20, right: 16, bottom: 4, left: 0 }}
        accessibilityLayer={false}
      >
        <defs>
          <linearGradient id="elevation-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="x"
          type="number"
          domain={['dataMin', 'dataMax']}
          ticks={isDays ? profile.points.map((p) => p.x) : undefined}
          tickFormatter={(x: number) => (isDays ? `D${x}` : km.format(x))}
          tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
          unit={isDays ? undefined : ` ${t('profile.km')}`}
        />
        <YAxis
          domain={[yMin, yMax]}
          width={56}
          tickFormatter={(v: number) => `${number.format(v)}`}
          tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
        />
        <Tooltip
          formatter={(value) => [`${number.format(Number(value))} m`, t('profile.elevation')]}
          labelFormatter={(x) => label(Number(x))}
        />
        <Area
          type={isDays ? 'linear' : 'monotone'}
          dataKey="ele"
          stroke="var(--primary)"
          strokeWidth={2}
          fill="url(#elevation-fill)"
          dot={isDays ? { r: 3, fill: 'var(--primary)' } : false}
          isAnimationActive={false}
        />
        {isDays && maxAltitudeM ? (
          <ReferenceLine
            y={maxAltitudeM}
            stroke="var(--destructive)"
            strokeDasharray="4 4"
            label={{
              value: t('profile.highestPoint', { altitude: `${number.format(maxAltitudeM)} m` }),
              position: 'insideTopLeft',
              fontSize: 12,
              fill: 'var(--foreground)',
            }}
          />
        ) : null}
      </AreaChart>
    </ResponsiveContainer>
  );
}
