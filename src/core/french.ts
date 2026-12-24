/** French words that change with the name after them, for every module that builds sentences around a name. */

const VOWEL = /^[aeiouyàâäéèêëîïôöùûüœæ]|^h(?:el|ono|avre)/i;

/** Names that begin with a common noun lose its capital inside a sentence. */
const insideSentence = (name: string): string =>
  name.replace(/^(?:Pôle|Base|Île|Observatoire|Équateur|Ma|Centre)(?= |$)/, (word) => word.toLowerCase());

/** « de Paris », « d’Oslo », « du Caire », « du pôle Nord », « du Soleil ». */
export function de(name: string): string {
  if (/^le /i.test(name)) return `du ${name.slice(3)}`;
  if (/^les /i.test(name)) return `des ${name.slice(4)}`;
  const inside = insideSentence(name);
  if (/^(?:pôle|centre) /.test(inside)) return `du ${inside}`;
  if (inside.startsWith('base ')) return `de la ${inside}`;
  if (/^(?:île|observatoire) /.test(inside)) return `de l’${inside}`;
  return VOWEL.test(inside) ? `d’${inside}` : `de ${inside}`;
}

/** « à Paris », « au Caire », « au pôle Nord », « à la base Concordia ». */
export function a(name: string): string {
  if (/^le /i.test(name)) return `au ${name.slice(3)}`;
  if (/^les /i.test(name)) return `aux ${name.slice(4)}`;
  const inside = insideSentence(name);
  if (/^(?:pôle|centre) /.test(inside)) return `au ${inside}`;
  if (inside.startsWith('base ')) return `à la ${inside}`;
  if (inside.startsWith('île ')) return `sur l’${inside}`;
  if (inside.startsWith('observatoire ')) return `à l’${inside}`;
  return `à ${inside}`;
}

/** Intl writes « 1 janvier », but the first day of a month is « 1er janvier ». Leaves « 1 h » alone. */
export const firstOfMonth = (date: string): string => date.replace(/(?<=^|\s)1(?=\s\p{L}{3})/u, '1er');
