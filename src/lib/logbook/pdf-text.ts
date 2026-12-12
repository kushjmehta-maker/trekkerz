/**
 * The standard PDF fonts only cover Windows-1252 (WinAnsi). These helpers turn arbitrary text
 * into something those fonts can draw without throwing, keeping as much meaning as possible.
 */

const REPLACEMENTS: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u2013': '-',
  '\u2014': '-',
  '\u2026': '...',
  '\u00A0': ' ',
  '\u20B9': 'Rs ',
  '\u2192': '->',
};

// Characters Windows-1252 maps into 0x80-0x9F, beyond Latin-1.
const CP1252_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

function isWinAnsiChar(char: string): boolean {
  const code = char.codePointAt(0)!;
  return (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || CP1252_EXTRA.has(char);
}

/** One character as WinAnsi text, or null when it has no reasonable equivalent. */
function mapChar(char: string): string | null {
  if (char in REPLACEMENTS) return REPLACEMENTS[char];
  if (isWinAnsiChar(char)) return char;
  if (/\s/.test(char)) return ' ';
  const base = char.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  return base && [...base].every(isWinAnsiChar) ? base : null;
}

/** True when every character can be drawn without being replaced by "?". */
export function isWinAnsi(text: string): boolean {
  return [...text].every((char) => mapChar(char) !== null);
}

/** Replace typographic punctuation, strip accents the fonts lack, and turn anything else into "?". */
export function toWinAnsi(text: string): string {
  return [...text]
    .map((char) => mapChar(char) ?? '?')
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}
