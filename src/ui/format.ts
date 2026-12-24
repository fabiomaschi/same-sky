import { locale } from '../core/i18n';
import { LY_KM } from '../core/vec';
import { S } from './strings';

const significant = new Intl.NumberFormat(locale, { maximumSignificantDigits: 3 });
const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
export const formatNumber = (n: number): string => significant.format(n);
export const formatWhole = (n: number): string => whole.format(n);

/** Rounded for people: "384,000 km", "150 million km", "4.2 light years". */
export function formatDistance(km: number): string {
  if (km >= LY_KM / 10) return S.units.lightYears(significant.format(km / LY_KM), km / LY_KM);
  if (km >= 1e9) return S.units.billionKm(significant.format(km / 1e9), km / 1e9);
  if (km >= 1e6) return S.units.millionKm(significant.format(km / 1e6), km / 1e6);
  return `${km >= 1000 ? whole.format(Number(km.toPrecision(4))) : significant.format(km)} km`;
}

/** How long light needs for a distance. */
export function formatLightTime(km: number): string {
  const seconds = km / 299_792.458;
  if (seconds < 90) return S.units.seconds(significant.format(seconds), seconds);
  if (seconds < 5400) return S.units.minutes(whole.format(seconds / 60), seconds / 60);
  return S.units.hours(significant.format(seconds / 3600), seconds / 3600);
}

/** Apparent size in the unit that gives a readable number: degrees, arc minutes or arc seconds. */
export function formatAngle(deg: number): string {
  if (deg >= 1) return `${significant.format(deg)}°`;
  if (deg * 60 >= 1) return `${significant.format(deg * 60)}′`;
  return `${significant.format(deg * 3600)}″`;
}

const signedWhole = (n: number): string => `${Math.round(n) < 0 ? '−' : ''}${Math.abs(Math.round(n))}`;
export const formatAltitude = (deg: number): string => `${signedWhole(deg)}°`;

const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
export const formatPercent = (fraction: number): string => percent.format(fraction);

/** "+12%", "−7%". */
export const signedPercent = (fraction: number, digits = 0): string =>
  new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits, signDisplay: 'exceptZero' }).format(fraction).replace('-', '−');

export const formatDecimal = (n: number, digits: number): string =>
  n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Compass point, 8-wind. 0 = north, 90 = east. */
export const compassPoint = (azDeg: number): string =>
  S.compass[Math.round((((azDeg % 360) + 360) % 360) / 45) % 8]!;

export function formatLatitude(deg: number, digits = 0): string {
  const abs = formatDecimal(Math.abs(deg), digits);
  if (Number(Math.abs(deg).toFixed(digits)) === 0) return S.stars.equator;
  return `${abs}° ${deg > 0 ? S.compassShort.north : S.compassShort.south}`;
}

export function formatLatLon(latDeg: number, lonDeg: number): string {
  const lon = `${formatDecimal(Math.abs(lonDeg), 1)}° ${lonDeg < 0 ? S.compassShort.west : S.compassShort.east}`;
  return `${formatDecimal(Math.abs(latDeg), 1)}° ${latDeg < 0 ? S.compassShort.south : S.compassShort.north}, ${lon}`;
}

/**
 * Understands "47.4", "-33,9", "33.9 S" and "33°51'30\"S". Null when it is not a coordinate or is
 * out of range.
 */
export function parseCoordinate(input: string, kind: 'lat' | 'lon'): number | null {
  const [positive, negative, limit] = kind === 'lat' ? ['N', 'S', 90] as const : ['E', 'W', 180] as const;
  const match = /^([+\-−]?)\s*(\d+(?:[.,]\d+)?)\s*(?:°\s*(?:(\d+(?:[.,]\d+)?)\s*['′]?\s*(?:(\d+(?:[.,]\d+)?)\s*["″]?)?)?)?\s*([NSEWO]?)$/i
    .exec(input.trim());
  if (!match) return null;
  const [, sign, degrees, minutes, seconds, letter] = match;
  // "O" for "ouest".
  const hemisphere = (letter ?? '').toUpperCase().replace('O', 'W');
  if (hemisphere && hemisphere !== positive && hemisphere !== negative) return null;
  const number = (text: string | undefined): number => Number((text ?? '0').replace(',', '.'));
  if (number(minutes) >= 60 || number(seconds) >= 60) return null;
  const value = number(degrees) + number(minutes) / 60 + number(seconds) / 3600;
  if (value > limit) return null;
  const flip = (sign === '-' || sign === '−') !== (hemisphere === negative);
  return value === 0 ? 0 : flip ? -value : value;
}

/** A slider that feels even: each step multiplies the value instead of adding to it. */
export const logScale = (min: number, max: number) => ({
  toValue: (fraction: number): number => min * (max / min) ** fraction,
  toFraction: (value: number): number =>
    Math.log(Math.min(max, Math.max(min, value)) / min) / Math.log(max / min),
});
