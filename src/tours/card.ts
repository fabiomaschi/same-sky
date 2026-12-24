import { t } from '../core/i18n';
import type { TourStep } from '../core/types';
import { h, setAttr, setText, uniqueId } from '../ui/dom';
import { icon, setIcon } from '../ui/icons';
import { renderParagraphs } from './format';
import type { TourPlayer } from './player';
import './tours.css';

const LEAVE = t({ en: 'Leave the tour', fr: 'Quitter la visite' });

/**
 * The narration card: a column beside the sky, or a sheet below it on a phone. Hidden while no tour runs.
 * Keys: Page Down / Page Up from anywhere (what presentation remotes send), and the left and
 * right arrows while the card has the focus. Returns a function that removes the card.
 */
export function mountTourCard(root: HTMLElement, player: TourPlayer): () => void {
  const titleId = uniqueId('tour-title');
  const tourName = h('span', { class: 'tour-name' });
  const counter = h('span', { class: 'tour-counter' });
  const title = h('h2', { id: titleId, class: 'tour-title', tabindex: -1 });
  const narration = h('div', { class: 'tour-text' });
  const body = h('div', { class: 'tour-body' }, {}, title, narration);
  const more = h('button', { type: 'button', class: 'tour-more', hidden: true }, { click: showMore }, t({ en: 'More below', fr: 'Lire la suite' }), icon('down'));
  const progress = h('div', { class: 'tour-progress', 'aria-hidden': 'true' });

  const foldIcon = icon('down');
  const fold = h('button', { type: 'button', class: 'icon-button tour-fold' }, { click: () => setFolded(!folded) }, foldIcon);
  const exit = h('button', { type: 'button', class: 'icon-button', 'aria-label': LEAVE, title: LEAVE },
    { click: () => player.stop() }, icon('close'));
  const back = h('button', { type: 'button', class: 'button' }, { click: () => player.previous() }, t({ en: 'Back', fr: 'Précédent' }));
  const replay = h('button', { type: 'button', class: 'button', title: t({ en: 'Show this step again from the start', fr: 'Revoir cette étape depuis le début' }) },
    { click: () => { if (player.current) player.goTo(player.current.index); } }, t({ en: 'Replay', fr: 'Revoir' }));
  const next = h('button', { type: 'button', class: 'button primary' }, { click: forward });

  const card = h('section', { class: 'tour-card', 'aria-labelledby': titleId, hidden: true }, { keydown: onCardKey },
    h('header', { class: 'tour-header' }, {}, h('div', { class: 'tour-heading' }, {}, tourName, counter), fold, exit),
    progress,
    h('div', { class: 'tour-scroller' }, {}, body, more),
    h('footer', { class: 'tour-footer' }, {}, back, replay, next));
  // A separate, tiny live region: making the whole card live would also read out the buttons.
  const announcer = h('div', { class: 'visually-hidden', 'aria-live': 'polite' });

  let folded = false;
  function setFolded(value: boolean): void {
    folded = value;
    card.classList.toggle('is-folded', folded);
    const label = folded ? t({ en: 'Show the text', fr: 'Afficher le texte' }) : t({ en: 'Hide the text', fr: 'Masquer le texte' });
    setAttr(fold, 'aria-label', label);
    setAttr(fold, 'title', label);
    setAttr(fold, 'aria-expanded', String(!folded));
    setIcon(foldIcon, folded ? 'up' : 'down');
  }

  /** Some systems show no scroll bar until you scroll, so say that there is more. */
  function updateMore(): void {
    more.hidden = body.scrollHeight - body.clientHeight - body.scrollTop < 12;
  }

  function showMore(): void {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The button disappears at the end, and the focus must not go with it.
    title.focus({ preventScroll: true });
    body.scrollBy({ top: body.clientHeight * 0.8, behavior: calm ? 'auto' : 'smooth' });
  }

  function forward(): void {
    const { current } = player;
    if (!current) return;
    if (current.index === current.tour.steps.length - 1) player.stop();
    else player.next();
  }

  function onCardKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') player.next();
    else if (event.key === 'ArrowLeft') player.previous();
    else return;
    event.preventDefault();
    // The arrows steer the camera elsewhere in the app.
    event.stopPropagation();
  }

  function onPageKey(event: KeyboardEvent): void {
    if (!player.current || (event.key !== 'PageDown' && event.key !== 'PageUp')) return;
    event.preventDefault();
    if (event.key === 'PageDown') player.next();
    else player.previous();
  }

  let shownStep: TourStep | null = null;
  function update(): void {
    const { current } = player;
    const wasHidden = card.hidden;
    card.hidden = !current;
    document.documentElement.classList.toggle('tour-running', Boolean(current));
    if (!current) {
      shownStep = null;
      setText(announcer, '');
      return;
    }
    const { tour, index } = current;
    const step = tour.steps[index]!;
    if (step === shownStep) return; // a replay keeps the scroll position
    shownStep = step;

    const last = index === tour.steps.length - 1;
    setText(tourName, tour.title);
    setText(counter, t({ en: `${index + 1} of ${tour.steps.length}`, fr: `${index + 1} sur ${tour.steps.length}` }));
    setText(title, step.title);
    narration.replaceChildren(...renderParagraphs(step.text));
    progress.replaceChildren(...tour.steps.map((_, i) => h('span', { class: i <= index ? 'is-done' : undefined })));
    setText(next, last ? t({ en: 'Finish', fr: 'Terminer' }) : t({ en: 'Next', fr: 'Suivant' }));
    back.disabled = index === 0;
    body.scrollTop = 0;
    updateMore();
    if (wasHidden) {
      setFolded(false);
      title.focus({ preventScroll: true });
    }
    const position = t({
      en: `Step ${index + 1} of ${tour.steps.length}: `, fr: `Étape ${index + 1} sur ${tour.steps.length}\u00a0: `,
    });
    setText(announcer, `${position}${step.title}. ${narration.textContent ?? ''}`);
  }

  setFolded(false);
  body.addEventListener('scroll', updateMore, { passive: true });
  // The text too: its height changes with the step and with the late arrival of fonts.
  const resizeObserver = new ResizeObserver(updateMore);
  for (const element of [body, narration]) resizeObserver.observe(element);
  root.append(card, announcer);
  addEventListener('keydown', onPageKey);
  const unsubscribe = player.subscribe(update);
  update();
  return () => {
    unsubscribe();
    resizeObserver.disconnect();
    removeEventListener('keydown', onPageKey);
    document.documentElement.classList.remove('tour-running');
    card.remove();
    announcer.remove();
  };
}
