import { GetForm } from '@/components/common/get-form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t, type MessageKey } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { ALTITUDE_BANDS, type QuizAnswers } from '@/lib/next-trek/score';
import { PREFERENCES } from '@/lib/next-trek/tags';
import { BUDGET_OPTIONS, DAY_OPTIONS } from '@/lib/validation/next-trek';

/** Server-rendered GET quiz: answers live in the URL, so results are shareable and work without JavaScript. */
export function QuizForm({ answers }: { answers: QuizAnswers }) {
  const select = (id: string, label: string, value: string | number | null, options: [string, string][]) => (
    <div className="space-y-2">
      <Label htmlFor={`quiz-${id}`}>{label}</Label>
      <NativeSelect id={`quiz-${id}`} name={id} defaultValue={value === null ? '' : String(value)}>
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </NativeSelect>
    </div>
  );

  return (
    <GetForm action="/next-trek" className="space-y-5">
      <input type="hidden" name="go" value="1" />
      <div className="grid gap-5 sm:grid-cols-2">
        {select(
          'experience',
          t('nextTrek.experience'),
          answers.experience,
          (['0', '1', '2', '3', '4', '5'] as const).map((v) => [v, t(`nextTrek.experienceOptions.${v}`)]),
        )}
        {select(
          'altitude',
          t('nextTrek.altitude'),
          answers.highestAltitudeM,
          ALTITUDE_BANDS.map((v) => [String(v), t(`nextTrek.altitudeOptions.${v}` as MessageKey)]),
        )}
        {select(
          'fitness',
          t('nextTrek.fitness'),
          answers.fitness,
          (['1', '2', '3', '4', '5'] as const).map((v) => [v, t(`account.fitness.${v}`)]),
        )}
        {select('month', t('nextTrek.month'), answers.month, [
          ['', t('nextTrek.anyMonth')],
          ...Array.from({ length: 12 }, (_, i): [string, string] => [String(i + 1), t(`months.long.${i + 1}` as MessageKey)]),
        ])}
        {select('days', t('nextTrek.days'), answers.maxDays, [
          ['', t('nextTrek.anyDays')],
          ...DAY_OPTIONS.map((n): [string, string] => [String(n), t('nextTrek.daysOption', { n })]),
        ])}
        {select('budget', t('nextTrek.budget'), answers.budgetMinor === null ? null : answers.budgetMinor / 100, [
          ['', t('nextTrek.anyBudget')],
          ...BUDGET_OPTIONS.map((rupees): [string, string] => [String(rupees), t('nextTrek.budgetOption', { amount: formatMoney(rupees * 100, 'INR') })]),
        ])}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t('nextTrek.preferences')}</legend>
        <div className="flex flex-wrap gap-2">
          {PREFERENCES.map((tag) => (
            <label
              key={tag}
              className="flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
            >
              <input type="checkbox" name="pref" value={tag} defaultChecked={answers.preferences.includes(tag)} className="size-4 accent-primary" />
              {t(`nextTrek.tags.${tag}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" size="lg">
        {t('nextTrek.submit')}
      </Button>
    </GetForm>
  );
}
