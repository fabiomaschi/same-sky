/** Just enough helpers to build and update the page without a framework. Text is never parsed as HTML. */
type Child = Node | string | null | undefined | false;
type Listeners = { [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void };
type Props = Record<string, string | number | boolean | undefined> & { class?: string };

/** h('button', { class: 'x', 'aria-label': 'Close' }, { click: close }, icon, 'text') */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Props = {}, on: Listeners = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) setAttr(el, name, value);
  for (const [name, listener] of Object.entries(on)) el.addEventListener(name, listener as EventListener);
  el.append(...children.filter((c): c is Node | string => Boolean(c)));
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function s<K extends keyof SVGElementTagNameMap>(
  tag: K, props: Props = {}, ...children: Child[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(props)) setAttr(el, name, value);
  el.append(...children.filter((c): c is Node | string => Boolean(c)));
  return el;
}

/** The store changes on every frame, so touch the page only when something really differs. */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function setAttr(el: Element, name: string, value: string | number | boolean | undefined): void {
  if (value === undefined || value === false) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
    return;
  }
  const text = value === true ? '' : String(value);
  if (el.getAttribute(name) !== text) el.setAttribute(name, text);
}

export const setPressed = (el: Element, on: boolean): void => { setAttr(el, 'aria-pressed', String(on)); };

let counter = 0;
export const uniqueId = (prefix: string): string => `${prefix}-${++counter}`;
