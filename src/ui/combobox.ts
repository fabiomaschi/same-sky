/** Text field with suggestions, following the ARIA combobox pattern. */
import { h, setAttr, setText, uniqueId } from './dom';
import { S } from './strings';

export interface ComboboxOptions<T> {
  label: string;
  placeholder: string;
  /** What to say when nothing matches. */
  nothing: string;
  /** Best matches first. */
  search(query: string): T[] | Promise<T[]>;
  row(item: T): { title: string; detail: string };
  onChoose(item: T): void;
}

export function createCombobox<T>(options: ComboboxOptions<T>): { el: HTMLElement; focus(): void } {
  const id = uniqueId('find');
  const list = h('ul', { id: `${id}-list`, role: 'listbox', 'aria-label': options.label, class: 'results', hidden: true });
  const status = h('p', { class: 'note', role: 'status' });
  let results: T[] = [];
  let active = 0;

  const highlight = (index: number): void => {
    active = index;
    [...list.children].forEach((item, i) => { setAttr(item, 'aria-selected', String(i === index)); });
    list.children[index]?.scrollIntoView({ block: 'nearest' });
    setAttr(input, 'aria-activedescendant', results.length ? `${id}-${index}` : undefined);
  };
  const choose = (item: T | undefined): void => {
    if (item === undefined) return;
    input.value = '';
    show('', []);
    options.onChoose(item);
  };
  const show = (query: string, found: T[]): void => {
    results = found;
    list.replaceChildren(...results.map((item, i) => {
      const { title, detail } = options.row(item);
      return h('li', { role: 'option', id: `${id}-${i}` }, {
        // Before blur, so that the list is still there.
        pointerdown: (event) => { event.preventDefault(); },
        click: () => { choose(item); },
      }, h('span', {}, {}, title), h('small', {}, {}, detail));
    }));
    list.hidden = results.length === 0;
    setAttr(input, 'aria-expanded', String(results.length > 0));
    setText(status, !query ? '' : results.length ? S.search.results(results.length) : options.nothing);
    status.classList.toggle('visually-hidden', results.length > 0);
    highlight(0);
  };
  const search = async (): Promise<void> => {
    const query = input.value.trim();
    const found = query ? await options.search(query) : [];
    // Somebody may have typed on while the catalogue was loading.
    if (query === input.value.trim()) show(query, found);
  };
  const input = h('input', {
    type: 'text', id, role: 'combobox', autocomplete: 'off', spellcheck: 'false', placeholder: options.placeholder,
    'aria-expanded': 'false', 'aria-controls': list.id, 'aria-autocomplete': 'list',
  }, {
    input: () => { void search(); },
    keydown: (event) => {
      if (event.key === 'Enter') { event.preventDefault(); choose(results[active]); }
      if (event.key === 'Escape' && input.value) { event.stopPropagation(); input.value = ''; show('', []); }
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (!step || !results.length) return;
      event.preventDefault();
      highlight((active + step + results.length) % results.length);
    },
  });
  return {
    el: h('div', { class: 'search' }, {}, h('label', { for: id }, {}, options.label), input, list, status),
    focus: () => { input.focus(); },
  };
}
