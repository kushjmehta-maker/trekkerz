import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OFFLINE_URL, SAVED_CACHE, SHELL_CACHE } from '@/lib/offline/constants';

describe('service worker', () => {
  const sw = readFileSync(resolve(import.meta.dirname, '../../public/sw.js'), 'utf8');

  it('uses the same cache names and offline page as the app', () => {
    expect(sw).toContain(`const SAVED_CACHE = '${SAVED_CACHE}';`);
    expect(sw).toContain(`const SHELL_CACHE = '${SHELL_CACHE}';`);
    expect(sw).toContain(`const OFFLINE_URL = '${OFFLINE_URL}';`);
  });

  it('never deletes saved treks when a new version activates', () => {
    const activate = sw.slice(sw.indexOf("addEventListener('activate'"), sw.indexOf('function isBuildAsset'));
    expect(activate).toContain("startsWith('trekkerz-shell-')");
    expect(activate).not.toContain('SAVED_CACHE');
  });

  it('only handles GET requests', () => {
    expect(sw).toMatch(/if \(request\.method !== 'GET'\) return;/);
  });
});
