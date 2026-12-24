/** "in Paris", but "at the North Pole" and "on Easter Island". */
export function inPlace(name: string): string {
  if (/^(?:North|South) Pole$|^Middle /.test(name)) return `at the ${name.replace(/^Middle/, 'middle')}`;
  if (/(?:Station|Base|Observatory)$/.test(name)) return `at ${name}`;
  return `${/Islands?$/.test(name) ? 'on' : 'in'} ${name}`;
}
