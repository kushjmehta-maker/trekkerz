import { describe, expect, it } from 'vitest';
import { clientIp, isBot, outboundUrl, visitorHash } from '@/lib/gear/outbound';

describe('outbound gear links', () => {
  it('adds the affiliate code and campaign tags, keeping existing query parameters', () => {
    const url = new URL(outboundUrl('https://example.com/shop?item=jacket', 'TRKZ-1')!);
    expect(url.searchParams.get('item')).toBe('jacket');
    expect(url.searchParams.get('ref')).toBe('TRKZ-1');
    expect(url.searchParams.get('utm_source')).toBe('trekkerz');
    expect(new URL(outboundUrl('https://example.com', null)!).searchParams.has('ref')).toBe(false);
  });

  it('refuses anything that is not an http(s) URL', () => {
    expect(outboundUrl('javascript:alert(1)', 'x')).toBeNull();
    expect(outboundUrl('data:text/html,hi', 'x')).toBeNull();
    expect(outboundUrl('not a url', 'x')).toBeNull();
  });

  it('skips crawlers and link previews', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBot('WhatsApp/2.23')).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1')).toBe(false);
  });

  it('hashes visitors per day without exposing the IP', () => {
    const a = visitorHash('203.0.113.5', 'UA', '2026-12-13', 'salt');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toContain('203');
    expect(visitorHash('203.0.113.5', 'UA', '2026-12-14', 'salt')).not.toBe(a);
    expect(visitorHash('203.0.113.5', 'UA', '2026-12-13', 'other')).not.toBe(a);
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }))).toBe('203.0.113.5');
    expect(clientIp(new Headers())).toBe('unknown');
  });
});
