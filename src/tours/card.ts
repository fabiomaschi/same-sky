import type { TourStep } from '../core/types';
import { h, setAttr, setText, uniqueId } from '../ui/dom';
import { icon, setIcon } from '../ui/icons';
import { renderParagraphs } from './format';
import type { TourPlayer } from './player';
import './tours.css';

type Quiz = NonNullable<TourStep['quiz']>;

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
  const quizSlot = h('div', { class: 'tour-quiz-slot' });
  const body = h('div', { class: 'tour-body' }, {}, title, narration, quizSlot);
  const moreLabel = h('span');
  const more = h('button', { type: 'button', class: 'tour-more', hidden: true }, { click: showMore }, moreLabel, icon('down'));
  const progress = h('div', { class: 'tour-progress', 'aria-hidden': 'true' });

  const foldIcon = icon('down');
  const fold = h('button', { type: 'button', class: 'icon-button tour-fold' }, { click: () => setFolded(!folded) }, foldIcon);
  const exit = h('button', { type: 'button', class: 'icon-button', 'aria-label': 'Leave the tour', title: 'Leave the tour' },
    { click: () => player.stop() }, icon('close'));
  const back = h('button', { type: 'button', class: 'button' }, { click: () => player.previous() }, 'Back');
  const replay = h('button', { type: 'button', class: 'button', title: 'Show this step again from the start' },
    { click: () => { if (player.current) player.goTo(player.current.index); } }, 'Replay');
  const next = h('button', { type: 'button', class: 'button primary' }, { click: forward });

  const card = h('section', { class: 'tour-card', 'aria-labelledby': titleId, hidden: true }, { keydown: onCardKey },
    h('header', { class: 'tour-header' }, {}, h('div', { class: 'tour-heading' }, {}, tourName, counter), fold, exit),
    progress,
    h('div', { class: 'tour-scroller' }, {}, body, more),
    h('footer', { class: 'tour-footer' }, {}, back, replay, next));
  // A separate, tiny live region: making the whole card live would also read out quiz feedback twice.
  const announcer = h('div', { class: 'visually-hidden', 'aria-live': 'polite' });

  let folded = false;
  function setFolded(value: boolean): void {
    folded = value;
    card.classList.toggle('is-folded', folded);
    const label = folded ? 'Show the text' : 'Hide the text';
    setAttr(fold, 'aria-label', label);
    setAttr(fold, 'title', label);
    setAttr(fold, 'aria-expanded', String(!folded));
    setIcon(foldIcon, folded ? 'up' : 'down');
  }

  /** Says what is still hidden below the fold. Some systems show no scroll bar until you scroll. */
  function updateMore(): void {
    const hiddenPx = body.scrollHeight - body.clientHeight - body.scrollTop;
    more.hidden = hiddenPx < 12;
    if (more.hidden) return;
    const question = quizSlot.querySelector('.tour-question');
    const questionHidden = question && question.getBoundingClientRect().bottom > more.getBoundingClientRect().top;
    setText(moreLabel, !question ? 'More below' : questionHidden ? 'Question below' : 'More answers below');
  }

  function showMore(): void {
    const quiz = quizSlot.firstElementChild;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = quiz
      ? body.scrollTop + quiz.getBoundingClientRect().top - body.getBoundingClientRect().top
      : body.scrollTop + body.clientHeight * 0.8;
    // The button disappears at the end, and the focus must not go with it.
    title.focus({ preventScroll: true });
    // A quiz that starts higher than this is already in view: then only its end is missing.
    body.scrollTo({ top: top > body.scrollTop + 8 ? top : body.scrollHeight, behavior: calm ? 'auto' : 'smooth' });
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
    if (step === shownStep) return; // a replay keeps the quiz answer and the scroll position
    shownStep = step;

    const last = index === tour.steps.length - 1;
    setText(tourName, tour.title);
    setText(counter, `${index + 1} of ${tour.steps.length}`);
    setText(title, step.title);
    narration.replaceChildren(...renderParagraphs(step.text));
    quizSlot.replaceChildren(...(step.quiz ? [renderQuiz(step.quiz)] : []));
    progress.replaceChildren(...tour.steps.map((_, i) => h('span', { class: i <= index ? 'is-done' : undefined })));
    setText(next, last ? 'Finish' : 'Next');
    back.disabled = index === 0;
    body.scrollTop = 0;
    updateMore();
    if (wasHidden) {
      setFolded(false);
      title.focus({ preventScroll: true });
    }
    setText(announcer, `Step ${index + 1} of ${tour.steps.length}: ${step.title}. ${narration.textContent ?? ''}`);
  }

  setFolded(false);
  body.addEventListener('scroll', updateMore, { passive: true });
  // The slots too: their height changes with the step, the quiz feedback and the late arrival of fonts.
  const resizeObserver = new ResizeObserver(updateMore);
  for (const element of [body, narration, quizSlot]) resizeObserver.observe(element);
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

/** Wrong answers can be tried again: the point is to think, not to score. */
function renderQuiz(quiz: Quiz): HTMLElement {
  const questionId = uniqueId('tour-question');
  const feedback = h('p', { class: 'tour-feedback', role: 'status' });
  const buttons = quiz.options.map((option) => {
    const button = h('button', { type: 'button', class: 'tour-option' }, {
      click: () => {
        button.classList.add(option.correct ? 'is-right' : 'is-wrong');
        setAttr(button, 'aria-label', `${option.text} (${option.correct ? 'right' : 'not quite'})`);
        feedback.className = `tour-feedback ${option.correct ? 'is-right' : 'is-wrong'}`;
        setText(feedback, option.feedback);
        feedback.scrollIntoView({ block: 'nearest' });
      },
    }, option.text);
    return button;
  });
  return h('div', { class: 'tour-quiz', role: 'group', 'aria-labelledby': questionId }, {},
    h('p', { class: 'tour-question', id: questionId }, {}, quiz.question), ...buttons, feedback);
}
