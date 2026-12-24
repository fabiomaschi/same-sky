import { language, locale } from '../core/i18n';
import type { Place } from '../core/types';
import { fold } from './fold';

type Row = [name: string, country: string, latDeg: number, lonDeg: number, timeZone: string];

/**
 * Cities and a few remarkable spots, spread over all latitudes so that skies can be compared.
 * To add one, append a row: latitude north positive, longitude east positive, IANA time zone. Where the French name of
 * the city or the country is different, add it to FRENCH below.
 */
const ROWS: Row[] = [
  // Poles and polar regions
  ['North Pole', 'Arctic Ocean', 90, 0, 'UTC'],
  ['South Pole', 'Antarctica', -90, 0, 'Antarctica/McMurdo'],
  ['McMurdo Station', 'Antarctica', -77.846, 166.676, 'Antarctica/McMurdo'],
  ['Concordia Station', 'Antarctica', -75.1, 123.333, 'Australia/Perth'],
  ['Rothera Station', 'Antarctica', -67.568, -68.126, 'Antarctica/Rothera'],
  ['Longyearbyen', 'Svalbard, Norway', 78.223, 15.647, 'Arctic/Longyearbyen'],
  ['Qaanaaq', 'Greenland', 77.467, -69.229, 'America/Thule'],
  ['Utqiagvik', 'United States', 71.291, -156.789, 'America/Anchorage'],
  ['Tromsø', 'Norway', 69.649, 18.955, 'Europe/Oslo'],
  ['Murmansk', 'Russia', 68.959, 33.082, 'Europe/Moscow'],
  ['Rovaniemi', 'Finland', 66.503, 25.729, 'Europe/Helsinki'],

  // Europe
  ['Reykjavik', 'Iceland', 64.147, -21.942, 'Atlantic/Reykjavik'],
  ['Trondheim', 'Norway', 63.43, 10.395, 'Europe/Oslo'],
  ['Helsinki', 'Finland', 60.17, 24.938, 'Europe/Helsinki'],
  ['Bergen', 'Norway', 60.393, 5.324, 'Europe/Oslo'],
  ['Oslo', 'Norway', 59.914, 10.752, 'Europe/Oslo'],
  ['Tallinn', 'Estonia', 59.437, 24.754, 'Europe/Tallinn'],
  ['Stockholm', 'Sweden', 59.329, 18.069, 'Europe/Stockholm'],
  ['Saint Petersburg', 'Russia', 59.939, 30.316, 'Europe/Moscow'],
  ['Riga', 'Latvia', 56.949, 24.105, 'Europe/Riga'],
  ['Edinburgh', 'United Kingdom', 55.953, -3.188, 'Europe/London'],
  ['Moscow', 'Russia', 55.756, 37.617, 'Europe/Moscow'],
  ['Copenhagen', 'Denmark', 55.676, 12.568, 'Europe/Copenhagen'],
  ['Vilnius', 'Lithuania', 54.687, 25.28, 'Europe/Vilnius'],
  ['Dublin', 'Ireland', 53.35, -6.26, 'Europe/Dublin'],
  ['Berlin', 'Germany', 52.52, 13.405, 'Europe/Berlin'],
  ['Amsterdam', 'Netherlands', 52.368, 4.904, 'Europe/Amsterdam'],
  ['Warsaw', 'Poland', 52.23, 21.012, 'Europe/Warsaw'],
  ['London', 'United Kingdom', 51.507, -0.128, 'Europe/London'],
  ['Greenwich Observatory', 'United Kingdom', 51.478, -0.001, 'Europe/London'],
  ['Brussels', 'Belgium', 50.85, 4.352, 'Europe/Brussels'],
  ['Kyiv', 'Ukraine', 50.45, 30.523, 'Europe/Kiev'],
  ['Prague', 'Czechia', 50.076, 14.437, 'Europe/Prague'],
  ['Luxembourg', 'Luxembourg', 49.612, 6.132, 'Europe/Luxembourg'],
  ['Paris', 'France', 48.857, 2.352, 'Europe/Paris'],
  ['Vienna', 'Austria', 48.208, 16.372, 'Europe/Vienna'],
  ['Munich', 'Germany', 48.137, 11.576, 'Europe/Berlin'],
  ['Budapest', 'Hungary', 47.498, 19.04, 'Europe/Budapest'],
  ['Basel', 'Switzerland', 47.56, 7.589, 'Europe/Zurich'],
  ['Zurich', 'Switzerland', 47.377, 8.541, 'Europe/Zurich'],
  ['Bern', 'Switzerland', 46.948, 7.447, 'Europe/Zurich'],
  ['Lausanne', 'Switzerland', 46.52, 6.633, 'Europe/Zurich'],
  ['Geneva', 'Switzerland', 46.204, 6.143, 'Europe/Zurich'],
  ['Lugano', 'Switzerland', 46.004, 8.951, 'Europe/Zurich'],
  ['Ljubljana', 'Slovenia', 46.056, 14.506, 'Europe/Ljubljana'],
  ['Lyon', 'France', 45.764, 4.836, 'Europe/Paris'],
  ['Milan', 'Italy', 45.464, 9.19, 'Europe/Rome'],
  ['Belgrade', 'Serbia', 44.787, 20.457, 'Europe/Belgrade'],
  ['Bucharest', 'Romania', 44.427, 26.103, 'Europe/Bucharest'],
  ['Marseille', 'France', 43.297, 5.37, 'Europe/Paris'],
  ['Sofia', 'Bulgaria', 42.698, 23.322, 'Europe/Sofia'],
  ['Rome', 'Italy', 41.903, 12.496, 'Europe/Rome'],
  ['Barcelona', 'Spain', 41.385, 2.173, 'Europe/Madrid'],
  ['Porto', 'Portugal', 41.158, -8.629, 'Europe/Lisbon'],
  ['Madrid', 'Spain', 40.417, -3.704, 'Europe/Madrid'],
  ['Lisbon', 'Portugal', 38.722, -9.139, 'Europe/Lisbon'],
  ['Athens', 'Greece', 37.984, 23.728, 'Europe/Athens'],
  ['La Palma', 'Canary Islands, Spain', 28.758, -17.885, 'Atlantic/Canary'],

  // Asia and the Middle East
  ['Yakutsk', 'Russia', 62.028, 129.733, 'Asia/Yakutsk'],
  ['Novosibirsk', 'Russia', 55.03, 82.92, 'Asia/Novosibirsk'],
  ['Ulaanbaatar', 'Mongolia', 47.921, 106.906, 'Asia/Ulaanbaatar'],
  ['Almaty', 'Kazakhstan', 43.238, 76.946, 'Asia/Almaty'],
  ['Vladivostok', 'Russia', 43.116, 131.882, 'Asia/Vladivostok'],
  ['Sapporo', 'Japan', 43.062, 141.354, 'Asia/Tokyo'],
  ['Tbilisi', 'Georgia', 41.716, 44.783, 'Asia/Tbilisi'],
  ['Tashkent', 'Uzbekistan', 41.299, 69.24, 'Asia/Tashkent'],
  ['Istanbul', 'Türkiye', 41.008, 28.978, 'Europe/Istanbul'],
  ['Beijing', 'China', 39.904, 116.407, 'Asia/Shanghai'],
  ['Ankara', 'Türkiye', 39.933, 32.86, 'Europe/Istanbul'],
  ['Seoul', 'South Korea', 37.566, 126.978, 'Asia/Seoul'],
  ['Tokyo', 'Japan', 35.69, 139.692, 'Asia/Tokyo'],
  ['Tehran', 'Iran', 35.689, 51.389, 'Asia/Tehran'],
  ['Kyoto', 'Japan', 35.012, 135.768, 'Asia/Tokyo'],
  ['Kabul', 'Afghanistan', 34.555, 69.207, 'Asia/Kabul'],
  ['Beirut', 'Lebanon', 33.894, 35.502, 'Asia/Beirut'],
  ['Baghdad', 'Iraq', 33.315, 44.366, 'Asia/Baghdad'],
  ['Tel Aviv', 'Israel', 32.085, 34.782, 'Asia/Jerusalem'],
  ['Shanghai', 'China', 31.23, 121.474, 'Asia/Shanghai'],
  ['Lhasa', 'China', 29.653, 91.172, 'Asia/Shanghai'],
  ['New Delhi', 'India', 28.614, 77.209, 'Asia/Kolkata'],
  ['Kathmandu', 'Nepal', 27.717, 85.324, 'Asia/Kathmandu'],
  ['Dubai', 'United Arab Emirates', 25.205, 55.271, 'Asia/Dubai'],
  ['Taipei', 'Taiwan', 25.033, 121.565, 'Asia/Taipei'],
  ['Karachi', 'Pakistan', 24.861, 67.001, 'Asia/Karachi'],
  ['Riyadh', 'Saudi Arabia', 24.714, 46.675, 'Asia/Riyadh'],
  ['Dhaka', 'Bangladesh', 23.81, 90.413, 'Asia/Dhaka'],
  ['Hong Kong', 'China', 22.32, 114.169, 'Asia/Hong_Kong'],
  ['Mecca', 'Saudi Arabia', 21.389, 39.858, 'Asia/Riyadh'],
  ['Hanoi', 'Vietnam', 21.028, 105.854, 'Asia/Ho_Chi_Minh'],
  ['Mumbai', 'India', 19.076, 72.878, 'Asia/Kolkata'],
  ['Manila', 'Philippines', 14.6, 120.984, 'Asia/Manila'],
  ['Bangkok', 'Thailand', 13.756, 100.502, 'Asia/Bangkok'],
  ['Bengaluru', 'India', 12.972, 77.595, 'Asia/Kolkata'],
  ['Ho Chi Minh City', 'Vietnam', 10.823, 106.63, 'Asia/Ho_Chi_Minh'],
  ['Colombo', 'Sri Lanka', 6.927, 79.861, 'Asia/Colombo'],
  ['Malé', 'Maldives', 4.175, 73.509, 'Indian/Maldives'],
  ['Kuala Lumpur', 'Malaysia', 3.139, 101.687, 'Asia/Kuala_Lumpur'],
  ['Singapore', 'Singapore', 1.352, 103.82, 'Asia/Singapore'],
  ['Pontianak', 'Indonesia', -0.026, 109.343, 'Asia/Pontianak'],
  ['Jakarta', 'Indonesia', -6.208, 106.846, 'Asia/Jakarta'],
  ['Denpasar', 'Bali, Indonesia', -8.65, 115.217, 'Asia/Makassar'],

  // Africa and the Indian Ocean
  ['Algiers', 'Algeria', 36.754, 3.059, 'Africa/Algiers'],
  ['Tunis', 'Tunisia', 36.806, 10.182, 'Africa/Tunis'],
  ['Casablanca', 'Morocco', 33.573, -7.59, 'Africa/Casablanca'],
  ['Marrakesh', 'Morocco', 31.63, -7.981, 'Africa/Casablanca'],
  ['Cairo', 'Egypt', 30.044, 31.236, 'Africa/Cairo'],
  ['Luxor', 'Egypt', 25.687, 32.64, 'Africa/Cairo'],
  ['Timbuktu', 'Mali', 16.767, -3.003, 'Africa/Bamako'],
  ['Khartoum', 'Sudan', 15.501, 32.56, 'Africa/Khartoum'],
  ['Dakar', 'Senegal', 14.717, -17.467, 'Africa/Dakar'],
  ['Addis Ababa', 'Ethiopia', 9.03, 38.74, 'Africa/Addis_Ababa'],
  ['Lagos', 'Nigeria', 6.524, 3.379, 'Africa/Lagos'],
  ['Accra', 'Ghana', 5.604, -0.187, 'Africa/Accra'],
  ['Abidjan', 'Côte d’Ivoire', 5.36, -4.008, 'Africa/Abidjan'],
  ['Kampala', 'Uganda', 0.348, 32.583, 'Africa/Kampala'],
  ['Libreville', 'Gabon', 0.416, 9.467, 'Africa/Libreville'],
  ['Nairobi', 'Kenya', -1.286, 36.817, 'Africa/Nairobi'],
  ['Kigali', 'Rwanda', -1.944, 30.062, 'Africa/Kigali'],
  ['Kinshasa', 'DR Congo', -4.442, 15.266, 'Africa/Kinshasa'],
  ['Dar es Salaam', 'Tanzania', -6.792, 39.208, 'Africa/Dar_es_Salaam'],
  ['Luanda', 'Angola', -8.839, 13.289, 'Africa/Luanda'],
  ['Lusaka', 'Zambia', -15.387, 28.323, 'Africa/Lusaka'],
  ['Harare', 'Zimbabwe', -17.825, 31.034, 'Africa/Harare'],
  ['Antananarivo', 'Madagascar', -18.879, 47.508, 'Indian/Antananarivo'],
  ['Port Louis', 'Mauritius', -20.161, 57.502, 'Indian/Mauritius'],
  ['Windhoek', 'Namibia', -22.561, 17.066, 'Africa/Windhoek'],
  ['Johannesburg', 'South Africa', -26.204, 28.047, 'Africa/Johannesburg'],
  ['Cape Town', 'South Africa', -33.925, 18.424, 'Africa/Johannesburg'],

  // North and Central America, Caribbean
  ['Fairbanks', 'United States', 64.838, -147.716, 'America/Anchorage'],
  ['Nuuk', 'Greenland', 64.176, -51.736, 'America/Nuuk'],
  ['Whitehorse', 'Canada', 60.721, -135.057, 'America/Whitehorse'],
  ['Anchorage', 'United States', 61.218, -149.9, 'America/Anchorage'],
  ['Edmonton', 'Canada', 53.546, -113.494, 'America/Edmonton'],
  ['Vancouver', 'Canada', 49.283, -123.121, 'America/Vancouver'],
  ['Seattle', 'United States', 47.606, -122.332, 'America/Los_Angeles'],
  ['Montreal', 'Canada', 45.502, -73.567, 'America/Toronto'],
  ['Toronto', 'Canada', 43.653, -79.383, 'America/Toronto'],
  ['Boston', 'United States', 42.36, -71.059, 'America/New_York'],
  ['Chicago', 'United States', 41.878, -87.63, 'America/Chicago'],
  ['New York', 'United States', 40.713, -74.006, 'America/New_York'],
  ['Denver', 'United States', 39.739, -104.99, 'America/Denver'],
  ['Washington, D.C.', 'United States', 38.907, -77.037, 'America/New_York'],
  ['San Francisco', 'United States', 37.775, -122.419, 'America/Los_Angeles'],
  ['Los Angeles', 'United States', 34.052, -118.244, 'America/Los_Angeles'],
  ['Houston', 'United States', 29.76, -95.37, 'America/Chicago'],
  ['Miami', 'United States', 25.762, -80.192, 'America/New_York'],
  ['Havana', 'Cuba', 23.114, -82.367, 'America/Havana'],
  ['Honolulu', 'Hawaii, United States', 21.307, -157.858, 'Pacific/Honolulu'],
  ['Mexico City', 'Mexico', 19.433, -99.133, 'America/Mexico_City'],
  ['San Juan', 'Puerto Rico', 18.466, -66.106, 'America/Puerto_Rico'],
  ['Guatemala City', 'Guatemala', 14.634, -90.507, 'America/Guatemala'],
  ['San José', 'Costa Rica', 9.928, -84.091, 'America/Costa_Rica'],
  ['Panama City', 'Panama', 8.982, -79.52, 'America/Panama'],

  // South America
  ['Caracas', 'Venezuela', 10.481, -66.904, 'America/Caracas'],
  ['Bogotá', 'Colombia', 4.711, -74.072, 'America/Bogota'],
  ['Macapá', 'Brazil', 0.035, -51.07, 'America/Belem'],
  ['Quito', 'Ecuador', -0.18, -78.468, 'America/Guayaquil'],
  ['Galápagos', 'Ecuador', -0.743, -90.314, 'Pacific/Galapagos'],
  ['Manaus', 'Brazil', -3.119, -60.022, 'America/Manaus'],
  ['Recife', 'Brazil', -8.048, -34.877, 'America/Recife'],
  ['Lima', 'Peru', -12.046, -77.043, 'America/Lima'],
  ['Cusco', 'Peru', -13.532, -71.967, 'America/Lima'],
  ['Brasília', 'Brazil', -15.794, -47.883, 'America/Sao_Paulo'],
  ['La Paz', 'Bolivia', -16.49, -68.119, 'America/La_Paz'],
  ['Rio de Janeiro', 'Brazil', -22.907, -43.173, 'America/Sao_Paulo'],
  ['San Pedro de Atacama', 'Chile', -22.909, -68.2, 'America/Santiago'],
  ['São Paulo', 'Brazil', -23.551, -46.633, 'America/Sao_Paulo'],
  ['Asunción', 'Paraguay', -25.264, -57.576, 'America/Asuncion'],
  ['Santiago', 'Chile', -33.449, -70.669, 'America/Santiago'],
  ['Buenos Aires', 'Argentina', -34.604, -58.382, 'America/Argentina/Buenos_Aires'],
  ['Montevideo', 'Uruguay', -34.901, -56.165, 'America/Montevideo'],
  ['Stanley', 'Falkland Islands', -51.697, -57.852, 'Atlantic/Stanley'],
  ['Punta Arenas', 'Chile', -53.163, -70.917, 'America/Punta_Arenas'],
  ['Ushuaia', 'Argentina', -54.802, -68.303, 'America/Argentina/Ushuaia'],

  // Australia, New Zealand and the Pacific
  ['Tarawa', 'Kiribati', 1.451, 172.971, 'Pacific/Tarawa'],
  ['Port Moresby', 'Papua New Guinea', -9.443, 147.18, 'Pacific/Port_Moresby'],
  ['Darwin', 'Australia', -12.463, 130.846, 'Australia/Darwin'],
  ['Apia', 'Samoa', -13.833, -171.767, 'Pacific/Apia'],
  ['Papeete', 'Tahiti, French Polynesia', -17.535, -149.569, 'Pacific/Tahiti'],
  ['Suva', 'Fiji', -18.141, 178.442, 'Pacific/Fiji'],
  ['Alice Springs', 'Australia', -23.698, 133.881, 'Australia/Darwin'],
  ['Easter Island', 'Chile', -27.15, -109.43, 'Pacific/Easter'],
  ['Brisbane', 'Australia', -27.47, 153.026, 'Australia/Brisbane'],
  ['Perth', 'Australia', -31.952, 115.861, 'Australia/Perth'],
  ['Sydney', 'Australia', -33.869, 151.209, 'Australia/Sydney'],
  ['Adelaide', 'Australia', -34.929, 138.601, 'Australia/Adelaide'],
  ['Auckland', 'New Zealand', -36.849, 174.763, 'Pacific/Auckland'],
  ['Melbourne', 'Australia', -37.814, 144.963, 'Australia/Melbourne'],
  ['Wellington', 'New Zealand', -41.287, 174.776, 'Pacific/Auckland'],
  ['Hobart', 'Australia', -42.882, 147.327, 'Australia/Hobart'],
  ['Christchurch', 'New Zealand', -43.532, 172.637, 'Pacific/Auckland'],
];

/** French names, where they differ from the English ones. For cities, regions and countries alike. */
const FRENCH: Record<string, string> = {
  // Places
  'North Pole': 'Pôle Nord', 'South Pole': 'Pôle Sud', 'McMurdo Station': 'Base McMurdo',
  'Concordia Station': 'Base Concordia', 'Rothera Station': 'Base Rothera', Murmansk: 'Mourmansk',
  'Saint Petersburg': 'Saint-Pétersbourg', Edinburgh: 'Édimbourg', Moscow: 'Moscou', Copenhagen: 'Copenhague',
  Warsaw: 'Varsovie', London: 'Londres', 'Greenwich Observatory': 'Observatoire de Greenwich', Brussels: 'Bruxelles',
  Kyiv: 'Kiev', Vienna: 'Vienne', Basel: 'Bâle', Bern: 'Berne', Geneva: 'Genève', Bucharest: 'Bucarest',
  Barcelona: 'Barcelone', Lisbon: 'Lisbonne', Athens: 'Athènes', Yakutsk: 'Iakoutsk', Novosibirsk: 'Novossibirsk',
  Ulaanbaatar: 'Oulan-Bator', Tbilisi: 'Tbilissi', Tashkent: 'Tachkent', Beijing: 'Pékin', Seoul: 'Séoul',
  Tehran: 'Téhéran', Kabul: 'Kaboul', Beirut: 'Beyrouth', Baghdad: 'Bagdad', Lhasa: 'Lhassa', Kathmandu: 'Katmandou',
  Dubai: 'Dubaï', Riyadh: 'Riyad', Dhaka: 'Dacca', Mecca: 'La Mecque', Hanoi: 'Hanoï', Mumbai: 'Bombay',
  Manila: 'Manille', Bengaluru: 'Bangalore', 'Ho Chi Minh City': 'Hô Chi Minh-Ville', Singapore: 'Singapour',
  Algiers: 'Alger', Marrakesh: 'Marrakech', Cairo: 'Le Caire', Luxor: 'Louxor', Timbuktu: 'Tombouctou',
  'Addis Ababa': 'Addis-Abeba', 'Dar es Salaam': 'Dar es Salam', 'Cape Town': 'Le Cap', Montreal: 'Montréal',
  'Washington, D.C.': 'Washington', Havana: 'La Havane', 'Mexico City': 'Mexico', 'Guatemala City': 'Guatemala',
  'Panama City': 'Panama', Brasília: 'Brasilia', Asunción: 'Asuncion', 'Easter Island': 'Île de Pâques',
  Galápagos: 'Les Galápagos', Bogotá: 'Bogota', Adelaide: 'Adélaïde', Ushuaia: 'Ushuaïa',

  // Countries and regions
  'Arctic Ocean': 'Océan Arctique', Antarctica: 'Antarctique', 'Svalbard, Norway': 'Svalbard, Norvège',
  Greenland: 'Groenland', 'United States': 'États-Unis', Norway: 'Norvège', Russia: 'Russie', Finland: 'Finlande',
  Iceland: 'Islande', Estonia: 'Estonie', Sweden: 'Suède', Latvia: 'Lettonie', 'United Kingdom': 'Royaume-Uni',
  Denmark: 'Danemark', Lithuania: 'Lituanie', Ireland: 'Irlande', Germany: 'Allemagne', Netherlands: 'Pays-Bas',
  Poland: 'Pologne', Belgium: 'Belgique', Czechia: 'Tchéquie', Austria: 'Autriche', Hungary: 'Hongrie',
  Switzerland: 'Suisse', Slovenia: 'Slovénie', Italy: 'Italie', Serbia: 'Serbie', Romania: 'Roumanie',
  Bulgaria: 'Bulgarie', Spain: 'Espagne', Greece: 'Grèce', 'Canary Islands, Spain': 'Îles Canaries, Espagne',
  Mongolia: 'Mongolie', Japan: 'Japon', Georgia: 'Géorgie', Uzbekistan: 'Ouzbékistan', Türkiye: 'Turquie',
  China: 'Chine', 'South Korea': 'Corée du Sud', Lebanon: 'Liban', Iraq: 'Irak', Israel: 'Israël', India: 'Inde',
  Nepal: 'Népal', 'United Arab Emirates': 'Émirats arabes unis', Taiwan: 'Taïwan', 'Saudi Arabia': 'Arabie saoudite',
  Thailand: 'Thaïlande', Malaysia: 'Malaisie', Indonesia: 'Indonésie', 'Bali, Indonesia': 'Bali, Indonésie',
  Algeria: 'Algérie', Tunisia: 'Tunisie', Morocco: 'Maroc', Egypt: 'Égypte', Sudan: 'Soudan', Senegal: 'Sénégal',
  Ethiopia: 'Éthiopie', Uganda: 'Ouganda', 'DR Congo': 'RD Congo', Tanzania: 'Tanzanie', Zambia: 'Zambie',
  Mauritius: 'Maurice', Namibia: 'Namibie', 'South Africa': 'Afrique du Sud',
  'Hawaii, United States': 'Hawaï, États-Unis', Mexico: 'Mexique', 'Puerto Rico': 'Porto Rico', Colombia: 'Colombie',
  Brazil: 'Brésil', Ecuador: 'Équateur', Peru: 'Pérou', Bolivia: 'Bolivie', Chile: 'Chili', Argentina: 'Argentine',
  'Falkland Islands': 'Îles Malouines', 'Papua New Guinea': 'Papouasie-Nouvelle-Guinée', Australia: 'Australie',
  'Tahiti, French Polynesia': 'Tahiti, Polynésie française', Fiji: 'Fidji', 'New Zealand': 'Nouvelle-Zélande',
};

const inFrench = (name: string): string => FRENCH[name] ?? name;
const inCurrentLanguage = (name: string): string => (language === 'fr' ? inFrench(name) : name);

/** Each place with its names in every language, so that "London" and "Londres" are both found. */
const INDEX = ROWS
  .map(([name, country, latDeg, lonDeg, timeZone]) => ({
    place: { name: inCurrentLanguage(name), country: inCurrentLanguage(country), latDeg, lonDeg, timeZone },
    names: [fold(name), fold(inFrench(name))],
    countries: [fold(country), fold(inFrench(country))],
  }))
  .sort((a, b) => a.place.name.localeCompare(b.place.name, locale));

/** All places from A to Z, with names in the current language. */
export const PLACES: Place[] = INDEX.map(({ place }) => place);

/**
 * Find places by name or country, in any language, ignoring case and accents. Best matches first: start of the
 * name, start of a later word, start of the country, then anywhere. An empty query lists places from A to Z.
 */
export function searchPlaces(query: string, limit = 10): Place[] {
  const q = fold(query);
  const starts = (text: string): boolean => text.startsWith(q);
  const startsLater = (text: string): boolean => text.includes(` ${q}`);
  const contains = (text: string): boolean => text.includes(q);
  const rank = (names: string[], countries: string[]): number => {
    if (names.some(starts)) return 0;
    if (names.some(startsLater)) return 1;
    if (countries.some(starts) || countries.some(startsLater)) return 2;
    return [...names, ...countries].some(contains) ? 3 : Infinity;
  };
  return INDEX
    .map(({ place, names, countries }) => ({ place, rank: rank(names, countries) }))
    .filter((match) => match.rank < Infinity)
    .sort((a, b) => a.rank - b.rank) // stable, so ties stay alphabetical
    .slice(0, limit)
    .map((match) => match.place);
}
