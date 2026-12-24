/** Tour text to page elements. Goes through text nodes only, so content can never inject HTML. */

export interface TextRun { text: string; bold: boolean }

/** Blank lines separate paragraphs. */
export const splitParagraphs = (text: string): string[] =>
  text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** Splits "a **b** c" into runs. A lone ** stays as it is. */
export function parseBold(text: string): TextRun[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((part) => (/^\*\*[^*]+\*\*$/.test(part)
      ? { text: part.slice(2, -2), bold: true }
      : { text: part, bold: false }));
}

export function renderParagraphs(text: string): HTMLParagraphElement[] {
  return splitParagraphs(text).map((paragraph) => {
    const p = document.createElement('p');
    for (const run of parseBold(paragraph)) {
      if (run.bold) {
        const strong = document.createElement('strong');
        strong.textContent = run.text;
        p.append(strong);
      } else {
        p.append(run.text);
      }
    }
    return p;
  });
}
