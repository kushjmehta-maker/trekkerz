import { difficultyLabel, formatAltitude } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import type { Reason } from './score';

const ALTITUDE_VARS = new Set(['altitude', 'gain', 'max', 'reached']);

/** Plain-language text for a scorer reason; numeric codes become words. */
export function reasonText({ key, vars }: Reason): string {
  if (!vars) return t(key);
  const filled: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(vars)) {
    if (name === 'level') filled[name] = difficultyLabel(Number(value)).toLowerCase();
    else if (name === 'month') filled[name] = t(`months.long.${value}` as MessageKey);
    else if (name === 'list')
      filled[name] = String(value)
        .split(',')
        .map((tag) => t(`nextTrek.tags.${tag}` as MessageKey).toLowerCase())
        .join(', ');
    else if (ALTITUDE_VARS.has(name)) filled[name] = formatAltitude(Number(value));
    else filled[name] = value;
  }
  return t(key, filled);
}
