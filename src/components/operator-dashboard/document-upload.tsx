'use client';

import { startTransition, useActionState, useState } from 'react';
import { Upload } from 'lucide-react';
import { addOperatorDocument, type OperatorFormState } from '@/app/operator/actions';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t } from '@/lib/i18n';
import { DOCUMENT_KINDS, DOCUMENT_MAX_BYTES, DOCUMENT_TYPES, type DocumentKind } from '@/lib/onboarding/rules';
import { createClient } from '@/lib/supabase/client';
import { cn } from 'cn';

const ACCEPT = [...new Set([...Object.keys(DOCUMENT_TYPES).map((ext) => `.${ext}`), ...Object.values(DOCUMENT_TYPES)])].join(',');

/**
 * Uploads a verification document straight to the operator's private folder, then records it.
 * Only the operator's admins and Trekkerz staff can read the folder.
 */
export function DocumentUpload({ operatorId }: { operatorId: string }) {
  const [kind, setKind] = useState<DocumentKind | ''>('');
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [state, dispatch, saving] = useActionState<OperatorFormState, FormData>(addOperatorDocument, { status: 'idle' });
  const busy = uploading || saving;

  async function handleFile(file: File) {
    setLocalError(null);
    if (!kind) return setLocalError(t('validation.documentKind'));
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const contentType = DOCUMENT_TYPES[ext];
    if (!contentType) return setLocalError(t('operatorDocs.badType'));
    if (file.size > DOCUMENT_MAX_BYTES) return setLocalError(t('operatorDocs.tooLarge'));

    setUploading(true);
    const path = `${operatorId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from('operator-documents').upload(path, file, { contentType, upsert: false });
    setUploading(false);
    if (error) return setLocalError(t('operatorDocs.uploadFailed'));

    const formData = new FormData();
    formData.set('operatorId', operatorId);
    formData.set('kind', kind);
    formData.set('path', path);
    formData.set('fileName', file.name.slice(0, 200));
    startTransition(() => dispatch(formData));
    setKind('');
  }

  const message = localError ?? state.message;
  const isError = Boolean(localError) || state.status === 'error';

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="doc-kind">{t('operatorDocs.kind')}</Label>
        <NativeSelect id="doc-kind" value={kind} onChange={(e) => setKind(e.target.value as DocumentKind | '')} disabled={busy}>
          <option value="">{t('operatorDocs.chooseKind')}</option>
          {DOCUMENT_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`operatorDocs.kinds.${k}`)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <label
        htmlFor="doc-file"
        className={cn(
          'flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50',
          kind && !busy ? 'cursor-pointer hover:bg-muted/50' : 'cursor-not-allowed opacity-60',
        )}
      >
        <Upload className="size-4" aria-hidden="true" />
        <span>{busy ? t('operatorDocs.uploading') : t('operatorDocs.file')}</span>
        <input
          id="doc-file"
          type="file"
          accept={ACCEPT}
          className="sr-only"
          disabled={!kind || busy}
          aria-describedby={message ? 'doc-message' : undefined}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void handleFile(file);
          }}
        />
      </label>
      {message ? (
        <p id="doc-message" className={cn('text-sm', isError ? 'text-destructive' : 'text-muted-foreground')} role={isError ? 'alert' : 'status'}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
