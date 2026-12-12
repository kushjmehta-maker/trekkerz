'use client';

import { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { ElevationProfileChart } from '@/components/treks/elevation-profile';
import { TrekMap } from '@/components/treks/trek-map';
import { Button } from '@/components/ui/button';
import { formatAltitude, formatKm } from '@/lib/format';
import { GPX_MAX_BYTES, GpxError, parseGpx } from '@/lib/gpx/parse';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';
import { profileFromTrack, simplifyLine, type ElevationProfile } from '@/lib/treks/profile';
import type { Position } from '@/lib/treks/types';

type State =
  | { status: 'idle' }
  | { status: 'busy'; label: string }
  | { status: 'ready'; path: string; line: Position[]; profile: ElevationProfile | null; points: number }
  | { status: 'error'; message: string };

/**
 * Parses the file in the browser for an instant preview, then uploads it to the user's own
 * storage folder. The form submits only the storage path; the server re-validates the file.
 */
export function GpxUpload({
  userId,
  styleUrl,
  start,
  name,
  error,
}: {
  userId: string;
  styleUrl: string;
  start: [number, number] | null;
  name: string;
  error?: string;
}) {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function handleFile(file: File) {
    if (file.size > GPX_MAX_BYTES) return setState({ status: 'error', message: t('contribute.gpxTooLarge') });
    setState({ status: 'busy', label: t('contribute.gpxReading') });
    let parsed;
    try {
      parsed = parseGpx(await file.text(), window.DOMParser);
    } catch (e) {
      return setState({ status: 'error', message: e instanceof GpxError ? e.message : t('contribute.gpxUploadFailed') });
    }

    setState({ status: 'busy', label: t('contribute.gpxUploading') });
    const path = `${userId}/${crypto.randomUUID()}.gpx`;
    const { error: uploadError } = await createClient()
      .storage.from('gpx')
      .upload(path, file, { contentType: 'application/gpx+xml', upsert: false });
    if (uploadError) return setState({ status: 'error', message: t('contribute.gpxUploadFailed') });

    setState({
      status: 'ready',
      path,
      line: simplifyLine(parsed.coords, 500).map((c) => [c[0], c[1]]),
      profile: profileFromTrack(parsed.coords),
      points: parsed.pointCount,
    });
  }

  async function remove() {
    if (state.status === 'ready') await createClient().storage.from('gpx').remove([state.path]);
    setState({ status: 'idle' });
  }

  const message = state.status === 'error' ? state.message : error;

  return (
    <fieldset className="space-y-3" aria-describedby="gpx-hint">
      <legend className="text-sm font-medium">{t('contribute.gpx')}</legend>
      <p id="gpx-hint" className="text-sm text-muted-foreground">
        {t('contribute.gpxHint')}
      </p>
      <input type="hidden" name="gpxPath" value={state.status === 'ready' ? state.path : ''} />

      {state.status === 'ready' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {t('contribute.gpxReady', {
                points: state.points,
                km: formatKm(state.profile?.distanceKm ?? 0),
                max: formatAltitude(state.profile?.maxEle ?? null),
              })}
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={remove}>
              <X aria-hidden="true" />
              {t('contribute.gpxRemove')}
            </Button>
          </div>
          <TrekMap name={name} styleUrl={styleUrl} line={state.line} start={start} />
          {state.profile ? <ElevationProfileChart profile={state.profile} maxAltitudeM={null} /> : null}
        </div>
      ) : (
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed p-4 text-sm hover:bg-muted/50 has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50">
          <Upload className="size-4" aria-hidden="true" />
          <span>{state.status === 'busy' ? state.label : t('contribute.gpxChoose')}</span>
          <input
            type="file"
            accept=".gpx,application/gpx+xml"
            className="sr-only"
            disabled={state.status === 'busy'}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleFile(file);
            }}
          />
        </label>
      )}
      {message ? (
        <p className="text-sm text-destructive" role="alert">
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}
