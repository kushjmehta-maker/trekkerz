import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

export interface BookingEmailData {
  bookingId: string;
  bookingUrl: string;
  trekName: string;
  operatorName: string;
  operatorEmail: string | null;
  startDate: string;
  endDate: string;
  trekkers: string[];
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  totalMinor: number;
  paidMinor: number;
  currency: string;
  cancellationPolicy: string | null;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function render(title: string, rows: Array<[string, string]>, paragraphs: string[], link?: { href: string; label: string }) {
  const text = [title, '', ...rows.map(([k, v]) => `${k}: ${v}`), '', ...paragraphs, ...(link ? ['', `${link.label}: ${link.href}`] : [])].join('\n');
  const html = `<!doctype html><html><body style="font-family:system-ui,-apple-system,sans-serif;color:#1c2126;line-height:1.5;max-width:560px;margin:0 auto;padding:16px">
<h1 style="font-size:20px">${escapeHtml(title)}</h1>
<table style="border-collapse:collapse;width:100%">${rows
    .map(([k, v]) => `<tr><th style="text-align:left;padding:4px 12px 4px 0;color:#5f6b76;font-weight:500;vertical-align:top">${escapeHtml(k)}</th><td style="padding:4px 0">${escapeHtml(v)}</td></tr>`)
    .join('')}</table>
${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
${link ? `<p><a href="${escapeHtml(link.href)}" style="color:#176654">${escapeHtml(link.label)}</a></p>` : ''}
<p style="color:#5f6b76;font-size:12px">${escapeHtml(t('emails.footer'))}</p>
</body></html>`;
  return { text, html };
}

function summaryRows(data: BookingEmailData): Array<[string, string]> {
  const balance = data.totalMinor - data.paidMinor;
  return [
    [t('emails.trek'), data.trekName],
    [t('emails.operator'), data.operatorName],
    [t('emails.dates'), formatDateRange(data.startDate, data.endDate)],
    [t('emails.trekkers'), data.trekkers.join(', ')],
    [t('emails.total'), formatMoney(data.totalMinor, data.currency)],
    [t('emails.paid'), formatMoney(data.paidMinor, data.currency)],
    ...(balance > 0 ? [[t('emails.balance'), formatMoney(balance, data.currency)] as [string, string]] : []),
    [t('emails.reference'), data.bookingId.slice(0, 8).toUpperCase()],
  ];
}

export function bookingConfirmationEmail(data: BookingEmailData) {
  const { text, html } = render(
    t('emails.confirmTitle', { trek: data.trekName }),
    summaryRows(data),
    [
      data.totalMinor > data.paidMinor ? t('emails.balanceNote', { operator: data.operatorName }) : t('emails.paidInFull'),
      data.operatorEmail ? t('emails.operatorContact', { operator: data.operatorName, email: data.operatorEmail }) : '',
      data.cancellationPolicy ? `${t('emails.cancellation')}: ${data.cancellationPolicy}` : t('emails.cancellationUnknown'),
      t('emails.safety'),
    ].filter(Boolean),
    { href: data.bookingUrl, label: t('emails.viewBooking') },
  );
  return { subject: t('emails.confirmSubject', { trek: data.trekName }), text, html, replyTo: data.operatorEmail ?? undefined };
}

export function operatorBookingEmail(data: BookingEmailData) {
  const { text, html } = render(
    t('emails.operatorTitle', { trek: data.trekName }),
    [
      ...summaryRows(data),
      [t('emails.contact'), [data.contactName, data.contactEmail, data.contactPhone].filter(Boolean).join(' · ')],
    ],
    [t('emails.operatorNote')],
  );
  return { subject: t('emails.operatorSubject', { trek: data.trekName }), text, html, replyTo: data.contactEmail ?? undefined };
}

/** A plain notice: a title, optional label/value rows, paragraphs and one link. */
export function noticeEmail(input: {
  subject: string;
  title: string;
  rows?: Array<[string, string]>;
  paragraphs: string[];
  link?: { href: string; label: string };
  replyTo?: string;
}) {
  const { text, html } = render(input.title, input.rows ?? [], input.paragraphs, input.link);
  return { subject: input.subject, text, html, replyTo: input.replyTo };
}
