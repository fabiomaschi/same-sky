import { t } from '../core/i18n';

export interface MoonSite {
  name: string;
  latDeg: number;
  lonDeg: number;
}

/** Places to stand on the Moon. Selenographic coordinates, east positive. */
export const MOON_SITES: MoonSite[] = [
  { name: t({ en: 'Apollo 11, Sea of Tranquility', fr: 'Apollo 11, mer de la Tranquillité' }), latDeg: 0.674, lonDeg: 23.473 },
  { name: t({ en: 'Apollo 12, Ocean of Storms', fr: 'Apollo 12, océan des Tempêtes' }), latDeg: -3.012, lonDeg: -23.422 },
  { name: 'Apollo 14, Fra Mauro', latDeg: -3.645, lonDeg: -17.471 },
  { name: t({ en: 'Apollo 15, Hadley Rille', fr: 'Apollo 15, rainure Hadley' }), latDeg: 26.132, lonDeg: 3.634 },
  { name: t({ en: 'Apollo 16, Descartes Highlands', fr: 'Apollo 16, hauts plateaux de Descartes' }), latDeg: -8.973, lonDeg: 15.5 },
  { name: t({ en: 'Apollo 17, Taurus-Littrow Valley', fr: 'Apollo 17, vallée de Taurus-Littrow' }), latDeg: 20.191, lonDeg: 30.772 },
  { name: t({ en: 'Middle of the near side', fr: 'Centre de la face visible' }), latDeg: 0, lonDeg: 0 },
  { name: t({ en: 'Tycho crater', fr: 'Cratère Tycho' }), latDeg: -43.31, lonDeg: -11.36 },
  { name: t({ en: 'Mare Orientale, western edge', fr: 'Mer Orientale, bord ouest' }), latDeg: -19.87, lonDeg: -94.67 },
  { name: t({ en: 'North Pole', fr: 'Pôle Nord' }), latDeg: 90, lonDeg: 0 },
  { name: t({ en: 'South Pole', fr: 'Pôle Sud' }), latDeg: -90, lonDeg: 0 },
  { name: t({ en: 'Chang’e 4, far side', fr: 'Chang’e 4, face cachée' }), latDeg: -45.444, lonDeg: 177.599 },
  { name: t({ en: 'Middle of the far side', fr: 'Centre de la face cachée' }), latDeg: 0, lonDeg: 180 },
];
