import { BODIES } from '../astro';
import { BODY_IDS, type BodyId, type Place, type Viewpoint } from '../core/types';
import { MOON_SITES, searchPlaces } from '../data';
import { portraitOf } from '../render';
import { createCombobox } from './combobox';
import type { UiContext } from './context';
import { h, setAttr, setPressed, setText, uniqueId } from './dom';
import { formatLatLon, parseCoordinate } from './format';
import { icon } from './icons';
import { createZoomSlider } from './look';
import { activeView, nearestPlace, type Spot } from './observer';
import type { Panel } from './panels';
import { SAME_PLACE_KM } from './place-names';
import {
  arrange, EARTH_AND_MOON, earthFromMoonSite, homeOf, INNER_PLANETS, isComparingNights, MILKY_WAY, outsideFor, outsideView, SOLAR_SYSTEM, standAt,
  standOnMoon,
} from './presets';
import { S } from './strings';

/** From north to south. */
const POPULAR: [latDeg: number, lonDeg: number][] = [
  [90, 0], [69.65, 18.96], [47.37, 8.54], [40.71, -74.01], [35.68, 139.69], [-0.18, -78.47], [1.35, 103.82], [-33.92, 18.42],
  [-33.87, 151.21], [-54.8, -68.3], [-90, 0],
];

type TabId = keyof typeof S.view.tabs;
const TABS = Object.keys(S.view.tabs) as TabId[];

/** Most people open this to find their own city, so that comes first from anywhere in the solar system. */
function tabOf(view: Viewpoint): TabId {
  if (view.kind === 'galaxy') return 'galaxy';
  return view.kind === 'surface' ? view.body : 'earth';
}

/** `onGo` lets small screens close the panel so the new view can be seen. */
export function createViewpointPanel(ctx: UiContext, onGo: () => void): Panel & { findCity(): void } {
  const go = (view: Viewpoint): void => { void ctx.view.flyTo(view); onGo(); };
  const goToSpot = (spot: Spot): void => {
    const state = ctx.store.get(), view = activeView(state);
    if (isComparingNights(state)) {
      state.panes.forEach((pane, i) => { if (pane.view.kind === 'stars') void ctx.view.flyTo(outsideFor(pane.view, spot), { pane: i }); });
      onGo();
      return;
    }
    // Out among the stars, another city means another horizon through the same stars.
    go(view.kind === 'stars' ? outsideFor(view, spot) : standAt(spot, view));
  };
  const cities = createCombobox<Place>({
    label: S.view.search, placeholder: S.view.searchPlaceholder, nothing: S.view.noResults,
    search: (query) => searchPlaces(query, 7), row: ({ name, country }) => ({ title: name, detail: country }), onChoose: goToSpot,
  });

  const pages: Record<TabId, HTMLElement> = {
    earth: earthPage(ctx, cities, goToSpot), moon: moonPage(ctx, go), space: spacePage(ctx, go), galaxy: galaxyPage(go),
  };
  const base = uniqueId('where');
  const tabs = new Map<TabId, HTMLButtonElement>();
  const select = (id: TabId, focus = false): void => {
    for (const [other, tab] of tabs) {
      setAttr(tab, 'aria-selected', String(other === id));
      tab.tabIndex = other === id ? 0 : -1;
      pages[other].hidden = other !== id;
    }
    if (focus) tabs.get(id)!.focus();
  };
  for (const id of TABS) {
    tabs.set(id, h('button', { type: 'button', role: 'tab', id: `${base}-${id}`, 'aria-controls': `${base}-${id}-page` }, {
      click: () => { select(id); },
    }, S.view.tabs[id]));
    for (const [name, value] of Object.entries({ role: 'tabpanel', id: `${base}-${id}-page`, 'aria-labelledby': `${base}-${id}` })) {
      pages[id].setAttribute(name, value);
    }
  }
  const tabList = h('div', { class: 'tabs', role: 'tablist', 'aria-label': S.view.title }, {
    keydown: (event) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      const now = TABS.findIndex((id) => tabs.get(id)!.tabIndex === 0);
      select(TABS[(now + step + TABS.length) % TABS.length]!, true);
    },
  }, ...tabs.values());

  const body = h('div', {}, {}, tabList, ...TABS.map((id) => pages[id]), layoutPicker(ctx, onGo));
  return {
    title: S.view.title,
    body,
    onOpen: () => { select(tabOf(activeView(ctx.store.get()))); },
    findCity: () => { select('earth'); cities.focus(); },
  };
}

/* -------------------------------------------------------------------------- pages */

const chip = (text: string, onClick: () => void): HTMLButtonElement =>
  h('button', { type: 'button', class: 'chip' }, { click: onClick }, text);

const listButton = (title: string, detail: string, onClick: () => void): HTMLButtonElement =>
  h('button', { type: 'button', class: 'list-button' }, { click: onClick },
    h('span', {}, {}, title), detail && h('small', {}, {}, detail));

function earthPage(ctx: UiContext, cities: { el: HTMLElement }, go: (spot: Spot) => void): HTMLElement {
  return h('div', {}, {},
    cities.el,
    h('h3', {}, {}, S.view.popular),
    h('div', { class: 'chips' }, {}, ...POPULAR
      .map(([latDeg, lonDeg]) => nearestPlace(latDeg, lonDeg).place)
      .map((place) => chip(place.name, () => { go(place); }))),
    locationButton(ctx, go),
    coordinateForm(go),
    h('div', { class: 'only-small' }, {}, createZoomSlider(ctx)));
}

function locationButton(ctx: UiContext, go: (spot: Spot) => void): HTMLElement {
  const button = h('button', { type: 'button', class: 'button wide' }, {
    click: () => {
      button.disabled = true;
      setText(text, S.view.locating);
      const done = (): void => { button.disabled = false; setText(text, S.view.useLocation); };
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        done();
        go({ name: S.view.myLocation, latDeg: coords.latitude, lonDeg: coords.longitude });
      }, () => { done(); ctx.toast(S.view.locationDenied); }, { timeout: 15_000, maximumAge: 600_000 });
    },
  });
  const text = h('span', {}, {}, S.view.useLocation);
  button.append(icon('pin'), text);
  // Absent on pages served without HTTPS.
  button.hidden = !('geolocation' in navigator);
  return button;
}

function coordinateForm(go: (spot: Spot) => void): HTMLElement {
  const error = h('p', { class: 'note error', role: 'alert', id: uniqueId('error') });
  const field = (label: string, placeholder: string): [HTMLElement, HTMLInputElement] => {
    const input = h('input', { type: 'text', autocomplete: 'off', placeholder, 'aria-describedby': error.id });
    return [h('label', { class: 'field' }, {}, h('span', {}, {}, label), input), input];
  };
  const [latField, lat] = field(S.view.latitude, S.view.latitudeExample);
  const [lonField, lon] = field(S.view.longitude, S.view.longitudeExample);
  return h('form', { class: 'coordinates', novalidate: true }, {
    submit: (event) => {
      event.preventDefault();
      const latDeg = parseCoordinate(lat.value, 'lat'), lonDeg = parseCoordinate(lon.value, 'lon');
      setAttr(lat, 'aria-invalid', latDeg === null ? 'true' : undefined);
      setAttr(lon, 'aria-invalid', lonDeg === null ? 'true' : undefined);
      setText(error, latDeg === null ? S.view.badLatitude : lonDeg === null ? S.view.badLongitude : '');
      if (latDeg === null) { lat.focus(); return; }
      if (lonDeg === null) { lon.focus(); return; }
      const near = nearestPlace(latDeg, lonDeg);
      go({ name: near.km < SAME_PLACE_KM ? near.place.name : formatLatLon(latDeg, lonDeg), latDeg, lonDeg });
    },
  },
  h('h3', {}, {}, S.view.coordinates), latField, lonField,
  h('button', { type: 'submit', class: 'button' }, {}, S.view.go), error);
}

const EARTH_IN_SKY = { always: S.view.earthVisible, sometimes: S.view.earthSometimes, never: S.view.earthHidden };

function moonPage(ctx: UiContext, go: (view: Viewpoint) => void): HTMLElement {
  return h('div', {}, {},
    h('p', { class: 'intro' }, {}, S.view.moonIntro),
    h('div', { class: 'list' }, {}, ...MOON_SITES.map((site) => listButton(
      site.name, EARTH_IN_SKY[earthFromMoonSite(site)],
      () => { go(standOnMoon(site, ctx.store.get().timeMs)); }))));
}

function spacePage(ctx: UiContext, go: (view: Viewpoint) => void): HTMLElement {
  const visit = (body: BodyId): void => { ctx.store.set({ selected: body, selectedStar: null }); go(portraitOf(body)); };
  return h('div', {}, {},
    h('h3', {}, {}, S.view.presets),
    h('div', { class: 'list' }, {},
      listButton(S.view.amongStars, S.view.amongStarsHint, () => {
        const state = ctx.store.get();
        go(outsideView(homeOf(state), state.timeMs));
      }),
      listButton(S.view.earthMoon, S.view.earthMoonHint, () => { go(EARTH_AND_MOON); }),
      listButton(S.view.inner, S.view.innerHint, () => { go(INNER_PLANETS); }),
      listButton(S.view.solarSystem, S.view.solarSystemHint, () => { go(SOLAR_SYSTEM); })),
    h('h3', {}, {}, S.view.bodies),
    h('div', { class: 'bodies' }, {}, ...BODY_IDS.map((body) => {
      const dot = h('span', { class: 'dot' });
      dot.style.background = BODIES[body].color;
      return h('button', { type: 'button', class: 'body-button' }, { click: () => { visit(body); } }, dot, BODIES[body].name);
    })));
}

function galaxyPage(go: (view: Viewpoint) => void): HTMLElement {
  return h('div', {}, {},
    h('p', { class: 'intro' }, {}, S.view.galaxyIntro),
    h('button', { type: 'button', class: 'button primary wide' }, { click: () => { go(MILKY_WAY); } }, S.view.galaxyGo),
    h('p', { class: 'note' }, {}, S.view.galaxyNote));
}

/* ------------------------------------------------------------------------ layouts */

function layoutPicker(ctx: UiContext, onGo: () => void): HTMLElement {
  const buttons = (Object.keys(S.view.layouts) as (keyof typeof S.view.layouts)[]).map((layout) => {
    const button = h('button', { type: 'button', class: 'layout-button', title: S.view.layouts[layout] }, {
      click: () => { ctx.store.set(arrange(layout, ctx.store.get())); onGo(); },
    }, h('span', { class: `layout-picture layout-${layout}` }), S.view.layoutsShort[layout]);
    ctx.onChange((state) => { setPressed(button, state.layout === layout); });
    return button;
  });
  return h('div', { class: 'layouts', role: 'group', 'aria-label': S.view.screens }, {},
    h('h3', {}, {}, S.view.screens), h('div', { class: 'layout-buttons' }, {}, ...buttons));
}
