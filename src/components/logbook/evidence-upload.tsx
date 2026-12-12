'use client';

import { useState } from 'react';
import { Paperclip, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';
import { EVIDENCE_MAX_BYTES, EVIDENCE_TYPES } from '@/lib/logbook/evidence';

type State =
  | { status: 'idle' }
  | { status: 'busy' }
  | { status: 'ready'; path: string; name: string }
  | { status: 'error'; message: string };

const ACCEPT = [...new Set([...Object.keys(EVIDENCE_TYPES).map((ext) => `.${ext}`), ...Object.values(EVIDENCE_TYPES)])].join(',');

/**
 * Uploads a file to the user's private evidence folder and submits only its path. Moderators open
 * it through a short-lived signed link; the server checks the file exists before saving.
 */
export function EvidenceUpload({
  userId,
  id,
  name,
  label,
  error,
}: {
  userId: string;
  id: string;
  name: string;
  label: string;
  error?: string;
}) {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function handleFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const contentType = EVIDENCE_TYPES[ext];
    if (!contentType) return setState({ status: 'error', message: t('logbook.evidenceBadType') });
    if (file.size > EVIDENCE_MAX_BYTES) return setState({ status: 'error', message: t('logbook.evidenceTooLarge') });

    setState({ status: 'busy' });
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await createClient()
      .storage.from('evidence')
      .upload(path, file, { contentType, upsert: false });
    if (uploadError) return setState({ status: 'error', message: t('logbook.evidenceUploadFailed') });
    setState({ status: 'ready', path, name: file.name });
  }

  async function remove() {
    if (state.status === 'ready') await createClient().storage.from('evidence').remove([state.path]);
    setState({ status: 'idle' });
  }

  const message = state.status === 'error' ? state.message : error;
  const messageId = `${id}-error`;

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={state.status === 'ready' ? state.path : ''} />
      {state.status === 'ready' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <Paperclip className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('logbook.evidenceReady', { name: state.name })}</span>
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={remove}>
            <X aria-hidden="true" />
            {t('logbook.evidenceRemove')}
          </Button>
        </div>
      ) : (
        <label
          htmlFor={id}
          className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed p-4 text-sm hover:bg-muted/50 has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50"
        >
          <Upload className="size-4" aria-hidden="true" />
          <span>{state.status === 'busy' ? t('logbook.evidenceUploading') : label}</span>
          <input
            id={id}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={state.status === 'busy'}
            aria-invalid={Boolean(message)}
            aria-describedby={message ? messageId : undefined}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleFile(file);
            }}
          />
        </label>
      )}
      {message ? (
        <p id={messageId} className="text-sm text-destructive" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  );
}
