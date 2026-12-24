import { s } from './dom';

/** Line icons on a 24 px grid. */
const PATHS = {
  play: 'M7 4.5 19 12 7 19.5Z',
  pause: 'M8 5v14M16 5v14',
  reverse: 'M11 6 4 12l7 6M20 6l-7 6 7 6',
  minus: 'M6 12h12',
  plus: 'M6 12h12M12 6v12',
  left: 'M14.5 6 8.5 12l6 6',
  right: 'M9.5 6l6 6-6 6',
  up: 'M6 14.5 12 8.5l6 6',
  down: 'M6 9.5l6 6 6-6',
  close: 'M6 6l12 12M18 6 6 18',
  pin: 'M12 21c4.5-5 6.5-8.2 6.5-11a6.5 6.5 0 0 0-13 0c0 2.8 2 6 6.5 11ZM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6Z',
  tours: 'M4 6.5c3-1.3 5.5-1.3 8 .5 2.5-1.8 5-1.8 8-.5V19c-3-1.3-5.5-1.3-8 .5-2.5-1.8-5-1.8-8-.5ZM12 7v12.5',
  events: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 4a11 11 0 0 1 0 16',
  stars: 'M3 14.5a9 9 0 0 1 18 0M2 14.5h20M12 3.5v3M10.5 5h3M7 11h.01M15.5 9.5h.01M12 12h.01',
  layers: 'M12 4 3.5 8.5 12 13l8.5-4.5ZM4.5 12.5 12 16.5l7.5-4M4.5 16 12 20l7.5-4',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7L12 17.7',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  help: 'M9 9a3 3 0 1 1 4.3 2.7c-.9.5-1.3 1-1.3 2.1M12 17.5h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  find: 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM15 15l5 5',
  /** The ball of the sky, cut by a horizon. */
  globe: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM2 14.5 22 9.5M8.5 8h.01M13 7.5h.01M10.5 16h.01M15.5 15h.01',
  numbers: 'M4 20h16M4 16l4.5-6 4 3.5L19 5M19 5h-3.6M19 5v3.6',
  language: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM4 12h16M12 4c-5 5-5 11 0 16M12 4c5 5 5 11 0 16',
  home: 'M4 11.5 12 5l8 6.5M6.5 9.8V19h11V9.8',
} as const;

export type IconName = keyof typeof PATHS;
const STYLES: Partial<Record<IconName, string>> = { play: 'solid', more: 'dots' };

export function icon(name: IconName): SVGSVGElement {
  return s('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    s('path', { d: PATHS[name], class: STYLES[name] }));
}

/** Swap the drawing inside an existing icon. */
export function setIcon(svg: SVGSVGElement, name: IconName): void {
  const path = svg.firstElementChild!;
  if (path.getAttribute('d') !== PATHS[name]) {
    path.setAttribute('d', PATHS[name]);
    path.setAttribute('class', STYLES[name] ?? '');
  }
}
