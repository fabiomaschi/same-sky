import type { State, UiContext } from './context';
import { h, setAttr, uniqueId } from './dom';
import { icon } from './icons';
import { S } from './strings';

export type PanelId = 'viewpoint' | 'find' | 'tours' | 'events' | 'stars' | 'layers' | 'numbers';

export interface Panel {
  title: string;
  body: HTMLElement;
  /** Called each time the panel is shown. */
  onOpen?(): void;
  /** Called at most four times a second, only while the panel is shown. */
  update?(state: State): void;
}

/** One panel at a time, beside the sky, never on top of all of it. */
export class PanelHost {
  readonly el: HTMLElement;
  private readonly heading = h('h2', { tabindex: -1, id: uniqueId('panel') });
  private readonly content = h('div', { class: 'panel-content' });
  private readonly triggers = new Map<PanelId, HTMLElement[]>();
  private openId: PanelId | null = null;

  constructor(ctx: UiContext, private readonly panels: Record<PanelId, Panel>) {
    this.el = h('section', { class: 'panel', 'aria-labelledby': this.heading.id, hidden: true }, {
      keydown: (event) => { if (event.key === 'Escape') { event.stopPropagation(); this.close(); } },
    },
    h('header', {}, {}, this.heading,
      h('button', { type: 'button', class: 'icon-button', 'aria-label': S.close }, { click: () => { this.close(); } }, icon('close'))),
    this.content);
    ctx.onTick((state) => { if (this.openId) this.panels[this.openId].update?.(state); });
    this.refresh = () => { if (this.openId) this.panels[this.openId].update?.(ctx.store.get()); };
  }

  private readonly refresh: () => void;

  get current(): PanelId | null { return this.openId; }

  /** A button that opens and closes a panel, and gets the focus back when it closes. */
  addTrigger(id: PanelId, button: HTMLElement): void {
    setAttr(button, 'aria-expanded', 'false');
    button.addEventListener('click', () => { this.toggle(id); });
    this.triggers.set(id, [...(this.triggers.get(id) ?? []), button]);
  }

  toggle(id: PanelId): void {
    if (this.openId === id) this.close();
    else this.open(id);
  }

  open(id: PanelId): void {
    const panel = this.panels[id];
    this.openId = id;
    this.heading.textContent = panel.title;
    this.content.replaceChildren(panel.body);
    this.el.hidden = false;
    // Only a visible element can be scrolled.
    this.content.scrollTop = 0;
    this.el.dataset.panel = id;
    this.markTriggers();
    panel.onOpen?.();
    this.refresh();
    this.heading.focus({ preventScroll: true });
  }

  close(): void {
    const trigger = this.openId && this.triggers.get(this.openId)?.find((b) => b.offsetParent !== null);
    this.openId = null;
    this.el.hidden = true;
    this.markTriggers();
    trigger?.focus({ preventScroll: true });
  }

  private markTriggers(): void {
    for (const [id, buttons] of this.triggers) {
      for (const button of buttons) setAttr(button, 'aria-expanded', String(id === this.openId));
    }
    // Lets the layout make room, for example by moving the info card.
    document.documentElement.toggleAttribute('data-panel-open', this.openId !== null);
  }
}
