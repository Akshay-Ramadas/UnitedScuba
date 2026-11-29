/* Builds a Google-friendly meta description from a Short description.
   - Google shows roughly 155-160 characters, so longer text is cut at a word boundary.
   - Very short lines are extended with the business and place name, which helps local search. */
const MAX = 160;
const MIN = 110;
const SUFFIX = ' United Scuba, Havelock Island (Swaraj Dweep), Andaman.';

export function buildSeoDescription(excerpt) {
  let text = String(excerpt || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (!/[.!?]$/.test(text)) text += '.';

  if (text.length < MIN && !/united scuba/i.test(text)) {
    const extended = text + SUFFIX;
    text = extended.length <= MAX ? extended : text;
  }

  if (text.length <= MAX) return text;
  const cut = text.slice(0, MAX - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.-]+$/, '')}…`;
}
