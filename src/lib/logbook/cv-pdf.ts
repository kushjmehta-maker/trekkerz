import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Tier } from '@/lib/auth/roles';
import { formatAltitude, formatDate, formatDateRange } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import type { BadgeId } from './badges';
import { isWinAnsi, toWinAnsi } from './pdf-text';
import { daysBetween, type CertType, type LogbookEntry, type LogbookStats } from './stats';

export interface TrekCvInput {
  handle: string;
  displayName: string;
  tier: Tier;
  homeCity: string | null;
  entries: readonly LogbookEntry[];
  stats: LogbookStats;
  certifications: readonly { type: CertType; issuer: string; year: number | null }[];
  badges: readonly BadgeId[];
  profileUrl: string;
  generatedAt: Date;
}

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 48;
const WIDTH = A4[0] - MARGIN * 2;
const FOOTER_HEIGHT = 56;
const INK = rgb(0.11, 0.13, 0.15);
const MUTED = rgb(0.4, 0.43, 0.47);
const ACCENT = rgb(0.09, 0.4, 0.33);
const RULE = rgb(0.85, 0.87, 0.89);

const COLUMNS = [
  { key: 'trek', width: 0.3 },
  { key: 'region', width: 0.17 },
  { key: 'dates', width: 0.22 },
  { key: 'days', width: 0.07 },
  { key: 'altitude', width: 0.11 },
  { key: 'status', width: 0.13 },
] as const;

/** Shorten text with "..." so it fits `maxWidth` at `size`. */
export function fitText(font: PDFFont, text: string, size: number, maxWidth: number): string {
  const safe = toWinAnsi(text);
  if (font.widthOfTextAtSize(safe, size) <= maxWidth) return safe;
  let end = safe.length;
  while (end > 0 && font.widthOfTextAtSize(`${safe.slice(0, end)}...`, size) > maxWidth) end--;
  return `${safe.slice(0, end).trimEnd()}...`;
}

/** Greedy word wrap for paragraphs. */
export function wrapText(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of toWinAnsi(text).split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.map((l) => fitText(font, l, size, maxWidth));
}

/** A one-or-more page A4 trek CV using the standard Helvetica fonts (no font files to ship). */
export async function buildTrekCv(input: TrekCvInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  // Names in scripts the standard fonts lack (e.g. Devanagari) fall back to the handle.
  const name = isWinAnsi(input.displayName) ? input.displayName : `@${input.handle}`;

  pdf.setTitle(toWinAnsi(`${t('cv.heading')}: ${name}`));
  pdf.setAuthor(toWinAnsi(name));
  pdf.setCreator(t('app.name'));
  pdf.setProducer(t('app.name'));
  pdf.setCreationDate(input.generatedAt);

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const newPage = () => {
    page = pdf.addPage(A4);
    pages.push(page);
    y = A4[1] - MARGIN;
  };
  const ensureSpace = (height: number, onBreak?: () => void) => {
    if (y - height < MARGIN + FOOTER_HEIGHT) {
      newPage();
      onBreak?.();
    }
  };
  const text = (value: string, x: number, size: number, font = regular, color = INK) => {
    page.drawText(value, { x, y, size, font, color });
  };
  const heading = (value: string) => {
    ensureSpace(40);
    y -= 26;
    text(toWinAnsi(value), MARGIN, 13, bold, ACCENT);
    y -= 6;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + WIDTH, y }, thickness: 0.75, color: RULE });
    y -= 16;
  };
  const paragraph = (value: string, size = 10, font = regular, color = INK) => {
    for (const line of wrapText(font, value, size, WIDTH)) {
      ensureSpace(size + 4);
      text(line, MARGIN, size, font, color);
      y -= size + 4;
    }
  };

  newPage();
  text(t('cv.heading').toUpperCase(), MARGIN, 9, bold, ACCENT);
  y -= 26;
  text(fitText(bold, name, 22, WIDTH), MARGIN, 22, bold);
  y -= 18;
  const subtitle = [`@${input.handle}`, t(`tiers.${input.tier}`), input.homeCity].filter(Boolean).join(' · ');
  text(fitText(regular, subtitle, 11, WIDTH), MARGIN, 11, regular, MUTED);
  y -= 22;

  paragraph(
    t('cv.summary', {
      treks: input.stats.treks,
      verified: input.stats.verifiedTreks,
      days: input.stats.daysOnTrail,
      altitude: formatAltitude(input.stats.highestAltitudeM),
    }),
    10.5,
    bold,
  );
  if (input.stats.regions.length) paragraph(t('cv.regions', { regions: input.stats.regions.join(', ') }));

  if (input.certifications.length) {
    heading(t('cv.certsTitle'));
    for (const cert of input.certifications) {
      paragraph(
        [t(`logbook.certTypes.${cert.type}` as MessageKey), cert.issuer, cert.year?.toString()].filter(Boolean).join(', '),
      );
    }
  }

  if (input.badges.length) {
    heading(t('cv.badgesTitle'));
    paragraph(input.badges.map((id) => t(`badges.${id}.name` as MessageKey)).join(' · '));
  }

  heading(t('cv.treksTitle'));
  const drawHeader = () => {
    let x = MARGIN;
    for (const column of COLUMNS) {
      text(t(`cv.columns.${column.key}`), x, 8.5, bold, MUTED);
      x += column.width * WIDTH;
    }
    y -= 14;
  };
  if (input.entries.length === 0) {
    paragraph(t('cv.none'), 10, regular, MUTED);
  } else {
    drawHeader();
    for (const entry of input.entries) {
      ensureSpace(18, drawHeader);
      const cells: Record<(typeof COLUMNS)[number]['key'], string> = {
        trek: entry.name,
        region: entry.regionName ?? '-',
        dates: formatDateRange(entry.startDate, entry.endDate),
        days: String(daysBetween(entry.startDate, entry.endDate)),
        altitude: formatAltitude(entry.maxAltitudeM),
        status: t(`logbook.status.${entry.status}`),
      };
      let x = MARGIN;
      for (const column of COLUMNS) {
        const isStatus = column.key === 'status';
        const font = column.key === 'trek' || (isStatus && entry.status === 'verified') ? bold : regular;
        const color = isStatus && entry.status === 'verified' ? ACCENT : INK;
        text(fitText(font, cells[column.key], 9, column.width * WIDTH - 6), x, 9, font, color);
        x += column.width * WIDTH;
      }
      y -= 6;
      page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + WIDTH, y }, thickness: 0.4, color: RULE });
      y -= 12;
    }
  }

  const footer = [
    t('publicProfile.verifiedNote'),
    t('cv.generated', { date: formatDate(input.generatedAt.toISOString()), url: input.profileUrl }),
  ];
  pages.forEach((p, index) => {
    let fy = MARGIN + 30;
    for (const line of footer.flatMap((f) => wrapText(regular, f, 7.5, WIDTH - 70))) {
      p.drawText(line, { x: MARGIN, y: fy, size: 7.5, font: regular, color: MUTED });
      fy -= 10;
    }
    const label = t('cv.page', { page: index + 1, total: pages.length });
    p.drawText(label, {
      x: MARGIN + WIDTH - regular.widthOfTextAtSize(label, 7.5),
      y: MARGIN + 30,
      size: 7.5,
      font: regular,
      color: MUTED,
    });
  });

  return pdf.save();
}
