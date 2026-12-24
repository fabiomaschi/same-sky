export interface MoonSite {
  name: string;
  latDeg: number;
  lonDeg: number;
}

/** Places to stand on the Moon. Selenographic coordinates, east positive. */
export const MOON_SITES: MoonSite[] = [
  { name: 'Apollo 11, Sea of Tranquility', latDeg: 0.674, lonDeg: 23.473 },
  { name: 'Apollo 12, Ocean of Storms', latDeg: -3.012, lonDeg: -23.422 },
  { name: 'Apollo 14, Fra Mauro', latDeg: -3.646, lonDeg: -17.472 },
  { name: 'Apollo 15, Hadley Rille', latDeg: 26.132, lonDeg: 3.634 },
  { name: 'Apollo 16, Descartes Highlands', latDeg: -8.973, lonDeg: 15.5 },
  { name: 'Apollo 17, Taurus-Littrow Valley', latDeg: 20.191, lonDeg: 30.772 },
  { name: 'Middle of the near side', latDeg: 0, lonDeg: 0 },
  { name: 'Tycho crater', latDeg: -43.31, lonDeg: -11.36 },
  { name: 'Mare Orientale, western edge', latDeg: -19.87, lonDeg: -94.67 },
  { name: 'North Pole', latDeg: 90, lonDeg: 0 },
  { name: 'South Pole', latDeg: -90, lonDeg: 0 },
  { name: "Chang'e 4, far side", latDeg: -45.444, lonDeg: 177.599 },
  { name: 'Middle of the far side', latDeg: 0, lonDeg: 180 },
];
