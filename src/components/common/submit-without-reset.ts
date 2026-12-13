import { startTransition, type FormEvent } from 'react';

/**
 * Submit handler for forms with controlled fields. React resets a form after an `action` runs,
 * which leaves controlled inputs showing stale DOM values that no longer match state (and then
 * get submitted). Dispatching from onSubmit skips that reset; the submitter is kept so buttons
 * with name/value still work.
 */
export function submitWithoutReset(dispatch: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  };
}
