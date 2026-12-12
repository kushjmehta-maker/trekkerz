import Link from 'next/link';
import { Search } from 'lucide-react';
import { GetForm } from '@/components/common/get-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { RegionSummary } from '@/lib/data/treks';
import { difficultyLabel, formatAltitude } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import { formatMoney, toMinor } from '@/lib/money';
import {
  ALTITUDE_OPTIONS,
  BUDGET_CURRENCY,
  BUDGET_OPTIONS,
  DURATION_OPTIONS,
  hasFilters,
  type TrekFilters,
} from '@/lib/treks/filters';

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const LEVELS = [1, 2, 3, 4, 5];

/** GET form: works without JavaScript and every filter combination has a shareable URL. */
export function TrekFiltersForm({ regions, filters }: { regions: RegionSummary[]; filters: TrekFilters }) {
  return (
    <GetForm action="/treks" role="search" aria-labelledby="filters-title" className="space-y-4">
      <h2 id="filters-title" className="sr-only">
        {t('atlas.filtersTitle')}
      </h2>
      <div className="space-y-1.5">
        <Label htmlFor="filter-q">{t('atlas.search')}</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            id="filter-q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder={t('atlas.searchPlaceholder')}
            maxLength={100}
            className="pl-8"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        <Field id="filter-region" label={t('atlas.region')}>
          <NativeSelect id="filter-region" name="region" defaultValue={filters.region ?? ''}>
            <option value="">{t('atlas.any')}</option>
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="filter-month" label={t('atlas.month')}>
          <NativeSelect id="filter-month" name="month" defaultValue={filters.month?.toString() ?? ''}>
            <option value="">{t('atlas.any')}</option>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {t(`months.${m}` as MessageKey)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="filter-difficulty" label={t('atlas.difficulty')}>
          <NativeSelect id="filter-difficulty" name="difficulty" defaultValue={filters.difficulty?.toString() ?? ''}>
            <option value="">{t('atlas.any')}</option>
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {difficultyLabel(level)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="filter-days" label={t('atlas.duration')}>
          <NativeSelect id="filter-days" name="days" defaultValue={filters.maxDays?.toString() ?? ''}>
            <option value="">{t('atlas.any')}</option>
            {DURATION_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {t('atlas.upToDays', { days })}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="filter-alt" label={t('atlas.altitude')}>
          <NativeSelect id="filter-alt" name="alt" defaultValue={filters.maxAltitude?.toString() ?? ''}>
            <option value="">{t('atlas.any')}</option>
            {ALTITUDE_OPTIONS.map((alt) => (
              <option key={alt} value={alt}>
                {t('atlas.belowAltitude', { altitude: formatAltitude(alt) })}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="filter-budget" label={t('atlas.budget')}>
          <NativeSelect id="filter-budget" name="budget" defaultValue={filters.budget?.toString() ?? ''}>
            <option value="">{t('atlas.any')}</option>
            {BUDGET_OPTIONS.map((amount) => (
              <option key={amount} value={amount}>
                {t('atlas.upToPrice', { price: formatMoney(toMinor(amount, BUDGET_CURRENCY), BUDGET_CURRENCY) })}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">{t('atlas.apply')}</Button>
        {hasFilters(filters) ? (
          <Link href="/treks" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {t('atlas.clear')}
          </Link>
        ) : null}
      </div>
      {filters.budget ? <p className="text-xs text-muted-foreground">{t('atlas.budgetNote')}</p> : null}
    </GetForm>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
