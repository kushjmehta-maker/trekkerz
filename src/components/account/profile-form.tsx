'use client';

import { useActionState } from 'react';
import { updateProfile, type ProfileFormState } from '@/app/account/actions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/lib/i18n';

interface Props {
  profile: {
    display_name: string;
    handle: string;
    home_city: string | null;
    bio: string | null;
    fitness_level: number | null;
  };
}

const FITNESS_LEVELS = ['1', '2', '3', '4', '5'] as const;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function ProfileForm({ profile }: Props) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(updateProfile, { status: 'idle' });
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {
    displayName: profile.display_name,
    handle: profile.handle,
    homeCity: profile.home_city ?? '',
    bio: profile.bio ?? '',
    fitnessLevel: profile.fitness_level?.toString() ?? '',
  };
  const describedBy = (field: keyof typeof errors, hint?: string) =>
    [errors[field] ? `${field}-error` : null, hint].filter(Boolean).join(' ') || undefined;

  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="space-y-2">
        <Label htmlFor="displayName">{t('account.displayName')}</Label>
        <Input
          id="displayName"
          name="displayName"
          defaultValue={values.displayName}
          maxLength={80}
          required
          autoComplete="nickname"
          aria-invalid={Boolean(errors.displayName)}
          aria-describedby={describedBy('displayName')}
        />
        <FieldError id="displayName-error" message={errors.displayName} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="handle">{t('account.handle')}</Label>
        <Input
          id="handle"
          name="handle"
          defaultValue={values.handle}
          maxLength={30}
          required
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(errors.handle)}
          aria-describedby={describedBy('handle', 'handle-hint')}
        />
        <p id="handle-hint" className="text-sm text-muted-foreground">
          {t('account.handleHint')}
        </p>
        <FieldError id="handle-error" message={errors.handle} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="homeCity">{t('account.homeCity')}</Label>
        <Input
          id="homeCity"
          name="homeCity"
          defaultValue={values.homeCity}
          maxLength={80}
          autoComplete="address-level2"
          aria-invalid={Boolean(errors.homeCity)}
          aria-describedby={describedBy('homeCity')}
        />
        <FieldError id="homeCity-error" message={errors.homeCity} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="bio">{t('account.bio')}</Label>
        <Textarea
          id="bio"
          name="bio"
          defaultValue={values.bio}
          maxLength={1000}
          rows={4}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby={describedBy('bio')}
        />
        <FieldError id="bio-error" message={errors.bio} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="fitnessLevel">{t('account.fitnessLevel')}</Label>
        {/* Keyed so it remounts: React ignores defaultValue changes on a mounted <select>. */}
        <select
          key={values.fitnessLevel}
          id="fitnessLevel"
          name="fitnessLevel"
          defaultValue={values.fitnessLevel}
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-invalid={Boolean(errors.fitnessLevel)}
          aria-describedby={describedBy('fitnessLevel', 'fitness-hint')}
        >
          <option value="">{t('account.fitnessUnset')}</option>
          {FITNESS_LEVELS.map((level) => (
            <option key={level} value={level}>
              {t(`account.fitness.${level}`)}
            </option>
          ))}
        </select>
        <p id="fitness-hint" className="text-sm text-muted-foreground">
          {t('account.fitnessHint')}
        </p>
        <FieldError id="fitnessLevel-error" message={errors.fitnessLevel} />
      </div>

      <div aria-live="polite">
        {state.message ? (
          <Alert variant={state.status === 'error' ? 'destructive' : 'default'} role="status">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? t('account.saving') : t('account.save')}
      </Button>
    </form>
  );
}
