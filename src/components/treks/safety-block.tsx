import { HeartPulse, Phone, Signal, TriangleAlert } from 'lucide-react';
import { formatAltitude, formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { EmergencyInfo } from '@/lib/treks/types';

/** Above this, altitude sickness becomes a realistic risk for anyone. */
const AMS_THRESHOLD_M = 2500;

export interface SafetyBlockProps {
  maxAltitudeM: number | null;
  safetyNotes: string | null;
  regionName: string;
  emergency: EmergencyInfo;
  medicalHelpText: string | null;
  networkText: string | null;
  updatedAt: string;
}

/**
 * Required on every trek page (see the safety rules in mvp-master-prompt.md): altitude sickness,
 * emergency numbers, nearest medical help and a "conditions change" disclaimer. Never hide it.
 */
export function SafetyBlock(props: SafetyBlockProps) {
  const highAltitude = props.maxAltitudeM != null && props.maxAltitudeM >= AMS_THRESHOLD_M;

  return (
    <section
      id="safety"
      aria-labelledby="safety-title"
      className="scroll-mt-32 space-y-6 rounded-card border border-warning-foreground/25 bg-warning p-6 text-warning-foreground md:p-10"
    >
      <h2 id="safety-title" className="flex items-center gap-3 text-3xl leading-tight md:text-[2.5rem]">
        <TriangleAlert className="size-7 shrink-0" aria-hidden="true" />
        {t('safety.title')}
      </h2>

      <p className="max-w-[65ch] text-lg">
        {highAltitude ? t('safety.altitude', { altitude: formatAltitude(props.maxAltitudeM) }) : t('safety.lowAltitude')}
      </p>

      {props.safetyNotes ? (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{t('safety.trekNotes')}</h3>
          <p className="text-sm">{props.safetyNotes}</p>
        </div>
      ) : null}

      <div className="grid gap-8 sm:grid-cols-2">
        <div className="space-y-1.5">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Phone className="size-4" aria-hidden="true" />
            {t('safety.emergency', { region: props.regionName })}
          </h3>
          <ul className="space-y-1 text-sm">
            {props.emergency.numbers.map((entry) => (
              <li key={`${entry.label}-${entry.number}`}>
                {entry.label}:{' '}
                <a href={`tel:${entry.number}`} className="font-semibold underline underline-offset-2">
                  {entry.number}
                </a>
              </li>
            ))}
          </ul>
          {props.emergency.note ? <p className="text-xs opacity-80">{props.emergency.note}</p> : null}
        </div>
        <div className="space-y-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <HeartPulse className="size-4" aria-hidden="true" />
              {t('safety.medical')}
            </h3>
            <p className="text-sm">{props.medicalHelpText ?? t('trekPage.notProvided')}</p>
          </div>
          <div className="space-y-1">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Signal className="size-4" aria-hidden="true" />
              {t('safety.network')}
            </h3>
            <p className="text-sm">{props.networkText ?? t('trekPage.notProvided')}</p>
          </div>
        </div>
      </div>

      <p className="border-t border-warning-foreground/20 pt-3 text-sm font-medium">
        {t('safety.disclaimer')} {t('trekPage.updated', { date: formatDate(props.updatedAt) })}
      </p>
    </section>
  );
}
