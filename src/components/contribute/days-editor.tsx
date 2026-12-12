'use client';

import { useState } from 'react';
import { ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/lib/i18n';
import { emptyDay, serializeDays, type DayFormRow } from '@/lib/treks/day-form';

export function DaysEditor({ initial, error }: { initial: DayFormRow[]; error?: string }) {
  const [days, setDays] = useState<DayFormRow[]>(initial.length ? initial : [emptyDay()]);
  const update = (index: number, field: keyof DayFormRow, value: string) =>
    setDays((current) => current.map((d, i) => (i === index ? { ...d, [field]: value } : d)));

  return (
    <fieldset className="space-y-3" aria-describedby={error ? 'days-error' : undefined}>
      <legend className="text-sm font-medium">{t('contribute.itinerary')}</legend>
      <input type="hidden" name="days" value={serializeDays(days)} />
      <ol className="space-y-3">
        {days.map((day, i) => {
          const n = i + 1;
          const id = (field: string) => `day-${i}-${field}`;
          return (
            <li key={i} className="space-y-3 rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-primary">{t('contribute.day', { n })}</span>
                <div className="flex gap-1">
                  {i > 0 ? (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t('contribute.moveUp', { n })}
                      onClick={() =>
                        setDays((current) => {
                          const next = [...current];
                          [next[i - 1], next[i]] = [next[i], next[i - 1]];
                          return next;
                        })
                      }
                    >
                      <ArrowUp aria-hidden="true" />
                    </Button>
                  ) : null}
                  {days.length > 1 ? (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t('contribute.removeDay', { n })}
                      onClick={() => setDays((current) => current.filter((_, j) => j !== i))}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={id('title')}>{t('contribute.dayTitle')}</Label>
                <Input id={id('title')} value={day.title} maxLength={160} onChange={(e) => update(i, 'title', e.target.value)} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['distanceKm', t('contribute.dayDistance'), '0.1'],
                    ['startAltM', t('contribute.dayStart'), '1'],
                    ['endAltM', t('contribute.dayEnd'), '1'],
                  ] as const
                ).map(([field, label, step]) => (
                  <div key={field} className="space-y-1.5">
                    <Label htmlFor={id(field)} className="text-xs">
                      {label}
                    </Label>
                    <Input
                      id={id(field)}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={step}
                      value={day[field]}
                      onChange={(e) => update(i, field, e.target.value)}
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={id('description')}>{t('contribute.dayDescription')}</Label>
                <Textarea
                  id={id('description')}
                  rows={2}
                  maxLength={4000}
                  value={day.description}
                  onChange={(e) => update(i, 'description', e.target.value)}
                />
              </div>
            </li>
          );
        })}
      </ol>
      {error ? (
        <p id="days-error" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {days.length < 60 ? (
        <Button type="button" variant="outline" size="sm" onClick={() => setDays((current) => [...current, emptyDay()])}>
          <Plus aria-hidden="true" />
          {t('contribute.addDay')}
        </Button>
      ) : null}
    </fieldset>
  );
}
