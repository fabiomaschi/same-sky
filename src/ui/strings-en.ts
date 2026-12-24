/** The interface in English, and the model for every other language: see strings.ts. */
import { inPlace } from '../core/english';
import type { MoonPhaseName } from '../astro';
import type { BodyId, Layers } from '../core/types';

export interface Latitudes { south: number; north: number }

/** "35° N", or a word when it is close to zero. */
const latitude = (deg: number, north: string, south: string, equator: string): string =>
  (Math.abs(deg) < 0.5 ? equator : `${Math.abs(Math.round(deg))}° ${deg > 0 ? north : south}`);

const ordinal = (n: number): string => {
  const ending = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${ending}`;
};

export const en = {
  close: 'Close',

  nav: {
    label: 'Main',
    viewpoint: 'Change place',
    find: 'Find',
    reset: 'Reset view',
    resetHint: 'Back to the start: the Earth from space, right now, in one view at true size',
    tours: 'Tours',
    events: 'Events',
    stars: 'Who sees which stars?',
    starsShort: 'Stars',
    layers: 'Show and hide',
    layersShort: 'Show',
    more: 'More',
    share: 'Copy a link to this view',
    fullscreen: 'Full screen',
    exitFullscreen: 'Leave full screen',
    help: 'Help and shortcuts',
  },

  units: {
    /** `value` is the number itself, for languages in which 1.5 is still singular. */
    millionKm: (n: string, _value: number) => `${n} million km`,
    billionKm: (n: string, _value: number) => `${n} billion km`,
    lightYears: (n: string, _value: number) => `${n} light years`,
    seconds: (n: string, _value: number) => `${n} seconds`,
    minutes: (n: string, _value: number) => `${n} minutes`,
    hours: (n: string, _value: number) => `${n} hours`,
    second: 's',
  },
  compass: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'],
  compassShort: { north: 'N', east: 'E', south: 'S', west: 'W' },

  time: {
    region: 'Time',
    play: 'Let time run',
    pause: 'Pause time',
    reverse: 'Run time backwards',
    slower: 'Slower',
    faster: 'Faster',
    speed: 'Speed of time',
    speeds: [
      'Real time', '1 minute per second', '10 minutes per second', '1 hour per second',
      '6 hours per second', '1 day per second', '1 week per second', '1 month per second',
    ],
    speedsShort: ['Real time', '1 min/s', '10 min/s', '1 h/s', '6 h/s', '1 day/s', '1 week/s', '1 month/s'],
    /** Speeds in between the steps above. */
    perSecondShort: {
      minute: (n: string, _value: number) => `${n} min/s`,
      hour: (n: string, _value: number) => `${n} h/s`,
      day: (n: string, value: number) => `${n} ${value === 1 ? 'day' : 'days'}/s`,
      week: (n: string, value: number) => `${n} ${value === 1 ? 'week' : 'weeks'}/s`,
      month: (n: string, value: number) => `${n} ${value === 1 ? 'month' : 'months'}/s`,
    },
    perSecond: (amount: string) => `${amount} per second`,
    wholeDays: 'Whole days, same hour',
    wholeDaysHint: 'At this speed, day and night would flash by. Time moves in whole days instead, which is easier on the eyes.',
    now: 'Now',
    nowHint: 'Go back to this very moment, in real time',
    edit: 'Set date and time',
    date: 'Date',
    clock: 'Time',
    utc: 'Universal time',
    zoneOf: (place: string) => `${place} time`,
    localZone: 'Local time',
    day: 'Time of day',
    dayHint: 'Drag through the day. Light parts are daytime at this place, dark parts are night.',
    dayHintUtc: 'Drag through the day.',
    year: 'Day of the year',
    yearHint: 'Drag through the year at the same clock time. Dots are full moons.',
    steps: {
      hour: { name: 'Hour', back: 'Back one hour', forward: 'Forward one hour' },
      day: { name: 'Day', back: 'Back one day', forward: 'Forward one day' },
      sidereal: { name: 'Star day', back: 'Back one star day', forward: 'Forward one star day' },
      month: { name: 'Month', back: 'Back one month', forward: 'Forward one month' },
    },
    stepSiderealHint:
      'A star day is 23 h 56 min: one turn of the Earth measured against the stars. Step by it and the '
      + 'stars stay exactly where they are, while the Sun, the Moon and the planets move on.',
  },

  view: {
    title: 'Change place',
    tabs: { earth: 'On Earth', moon: 'On the Moon', space: 'In space', galaxy: 'Milky Way' },
    search: 'Find a city',
    searchPlaceholder: 'Zurich, Quito, Sydney…',
    noResults: 'No city by that name here. You can enter its coordinates below.',
    popular: 'Good places to start',
    coordinates: 'Or enter coordinates',
    latitude: 'Latitude',
    longitude: 'Longitude',
    latitudeExample: '47.4 N',
    longitudeExample: '8.5 E',
    go: 'Go',
    badLatitude: 'Latitude goes from 90 S to 90 N, for example 47.4 N.',
    badLongitude: 'Longitude goes from 180 W to 180 E, for example 8.5 E.',
    useLocation: 'Use my location',
    locating: 'Finding you…',
    locationDenied: 'Your browser did not share a location. Searching for a nearby city works just as well.',
    myLocation: 'My location',
    moonIntro: 'Stand on the Moon and look back. The Earth hangs almost still in the sky, and shows phases too.',
    earthVisible: 'Earth in the sky',
    earthSometimes: 'Earth slowly rises and sets here',
    earthHidden: 'Earth never rises here',
    presets: 'The big picture',
    amongStars: 'Among the stars',
    amongStarsHint: 'The whole sky from outside, cut in two by the horizon of one place',
    earthMoon: 'Earth and Moon together',
    earthMoonHint: 'At their true distance: 30 Earths would fit in between',
    inner: 'Inner planets',
    innerHint: 'Mercury, Venus, Earth and Mars from above',
    solarSystem: 'The whole solar system',
    solarSystemHint: 'All eight planets from above',
    bodies: 'Fly to',
    galaxyIntro:
      'Every star you can see with your eyes belongs to our own galaxy, the Milky Way. From inside, it looks like '
      + 'a pale band across the sky. From outside, it would look something like this.',
    galaxyNote: 'Nobody has ever been out there: this picture is reconstructed from measurements.',
    galaxyGo: 'See it from outside',
    screens: 'Screens',
    layouts: {
      single: 'One view', inset: 'Space, with the Moon as seen from Earth', columns: 'North, equator and south',
    },
    layoutsShort: { single: 'One', inset: 'Moon inset', columns: 'Three' },
    moonFrom: (place: string) => `The Moon from ${place}`,
    enlarged: (times: string) => `The Earth and the Moon, drawn ${times} times larger`,
    galaxyTitle: 'The Milky Way',
    galaxySubtitle: 'Seen from outside',
    outsideSubtitle: 'The stars from outside',
    freeTitle: 'Free flight',
    freeSubtitle: 'Somewhere in space',
    from: (distance: string) => `Seen from ${distance}`,
    fromBody: (distance: string, body: string) => `${distance} from ${body}`,
    looking: (direction: string) => `Looking ${direction}`,
    lookingUp: 'Looking straight up',
    following: (body: string) => `Following ${body}`,
    onMoon: (place: string) => `${place}, Moon`,
    paneActive: (title: string) => `${title}, controls act on this view`,
    paneActivate: (title: string) => `Make ${title} the active view`,
  },

  look: {
    region: 'Look around',
    north: 'Look north', east: 'Look east', south: 'Look south', west: 'Look west', up: 'Look straight up',
    upShort: 'Up',
    follow: (body: string) => `Follow ${body}`,
    isDown: (body: string) => `${body[0]!.toUpperCase()}${body.slice(1)} is below the horizon here.`,
    rises: (when: string) => `It rises on ${when}.`,
    staysDown: 'It will not rise any time soon.',
    goToRise: 'Go to when it is up',
    zoom: 'Zoom',
    zoomLevels: { eye: 'Naked eye', binoculars: 'Binoculars', telescope: 'Telescope' },
    zoomValue: (level: string, angle: string) => `${level}, ${angle} wide`,
  },

  layers: {
    title: 'Show and hide',
    groups: { sky: 'Stars', guides: 'Lines that help', ground: 'When standing on the ground', space: 'When flying in space' },
    items: {
      stars: ['Stars', 'All the stars your eyes could see on a very dark night'],
      starNames: ['Star names', 'The brightest ones'],
      constellationLines: ['Constellations', 'The lines that join stars into figures'],
      constellationNames: ['Constellation names', ''],
      milkyWay: ['Milky Way', 'The glow of our own galaxy'],
      equatorialGrid: ['Sky poles and equator', 'The points and circles the whole sky appears to turn around'],
      ecliptic: ['Path of the Sun', 'The Moon and the planets stay close to it as well'],
      horizonGrid: ['Horizon and directions', 'North, east, south, west and height above the ground'],
      atmosphere: ['Blue daytime sky', 'Switch it off to see the stars at noon'],
      ground: ['Ground', 'Switch it off to see what is below your feet'],
      starTrails: ['Star trails', 'How the stars turn during the night'],
      orbits: ['Orbits', 'The paths of the planets and the Moon'],
      bodyLabels: ['Names', 'Labels for the Sun, the planets and the Moon'],
      shadowCones: ['Shadows in space', 'The shadows behind the Earth and the Moon, which make eclipses'],
      orbitMarks: ['Nearest and farthest points', 'Where the Earth is closest to the Sun, and the Moon to the Earth'],
      tides: ['Tides', 'How the Moon and the Sun stretch the sea, drawn hugely exaggerated'],
      earthAxis: ['Axis of the Earth', 'With the equator, the tropics and the polar circles'],
    } satisfies Record<keyof Layers, [string, string]>,
    size: 'Size of the planets',
    sizeTrue: 'True size',
    sizeScaled: (times: string) => `Up to ${times} times too large`,
    sizeHintTrue: 'Space is mostly empty: at true size, planets are tiny dots from afar.',
    sizeHintScaled:
      'Handy for finding them from afar; close up they return to true size. The Sun grows at most 20 times, the '
      + 'Earth and the Moon 25 times. Distances stay true.',
  },

  events: {
    title: 'Events',
    from: (date: string) => `What happens after ${date}. Choose one to go there.`,
    moon: 'Moon phases',
    eclipses: 'Eclipses',
    sunWarning:
      'Never look at the Sun without certified eclipse glasses, and never through binoculars, a telescope or a '
      + 'camera, not even with the glasses on.',
    seasons: 'Seasons',
    newMoon: 'New moon', firstQuarter: 'First quarter', fullMoon: 'Full moon', lastQuarter: 'Last quarter',
    solar: { total: 'Total eclipse of the Sun', annular: 'Ring eclipse of the Sun', partial: 'Partial eclipse of the Sun', penumbral: 'Eclipse of the Sun' },
    lunar: { total: 'Total eclipse of the Moon', annular: 'Eclipse of the Moon', partial: 'Partial eclipse of the Moon', penumbral: 'Faint eclipse of the Moon' },
    bestNear: (place: string) => `Best near ${place}`,
    bestFar: (place: string, distance: string) => `Best ${distance} from ${place}`,
    highOver: (places: string[]) => `Moon high over ${places.join(' and ')}`,
    here: (place: string, percent: string) => `From ${place}: ${percent} of the Sun covered`,
    hereNot: (place: string) => `Not visible from ${place}`,
    hereMoon: (place: string) => `Visible from ${place}`,
    herePartly: (place: string) => `Only its beginning or end can be seen from ${place}`,
    fromCentre: 'See it from there',
    fromPlace: (place: string) => `See it from ${place}`,
    fromSpace: 'See it from space',
    withSpace: 'See why, from space',
    earlier: 'Earlier',
    later: 'Later',
    greatest: 'Middle of the eclipse',
    marchEquinox: 'March equinox',
    juneSolstice: 'June solstice',
    septemberEquinox: 'September equinox',
    decemberSolstice: 'December solstice',
    equinoxHint: 'Day and night are about equally long everywhere',
    juneHint: 'Longest day in the north, shortest in the south',
    decemberHint: 'Longest day in the south, shortest in the north',
  },

  info: {
    region: 'About the selected object',
    more: 'More',
    less: 'Less',
    fly: 'Fly there',
    follow: 'Follow it',
    distanceEarth: 'Distance from Earth',
    distanceSun: 'Distance from the Sun',
    distanceMoon: 'Distance from the Moon',
    distanceHere: 'Distance from you',
    light: 'Its light takes',
    sunlight: 'Sunlight takes',
    size: 'Apparent size',
    sizeFromEarth: 'Size seen from Earth',
    altitude: 'Height in the sky',
    below: 'Below the horizon',
    inSky: (altitude: string, direction: string) => `${altitude} high, ${direction}`,
    rises: 'Rises', highest: 'Highest', sets: 'Sets',
    today: 'Today',
    neverRises: 'Stays below the horizon', neverSets: 'Stays up all day',
    lit: (percent: string) => `${percent} lit`,
    phases: {
      'New Moon': 'New Moon', 'Waxing Crescent': 'Waxing Crescent', 'First Quarter': 'First Quarter',
      'Waxing Gibbous': 'Waxing Gibbous', 'Full Moon': 'Full Moon', 'Waning Gibbous': 'Waning Gibbous',
      'Last Quarter': 'Last Quarter', 'Waning Crescent': 'Waning Crescent',
    } satisfies Record<MoonPhaseName, string>,
    phaseNow: 'As it hangs in the sky here, right now',
    phaseNorth: 'As seen from the northern half of the Earth',
    phaseSouth: 'As seen from the southern half of the Earth',
    phaseAlt: (phase: string, percent: string) => `Drawing of the Moon: ${phase}, ${percent} lit`,
  },

  search: { results: (n: number) => (n === 1 ? '1 match' : `${n} matches`) },

  find: {
    title: 'Find something in the sky',
    label: 'A star, a constellation or a planet',
    placeholder: 'Polaris, Orion, Mars…',
    nothing: 'Nothing by that name. Try a shorter one, such as the first letters.',
    inSolarSystem: 'In the solar system',
    back: (name: string) => `Turn back to ${name}`,
    /** `query`: what to search for, when that differs from the name on the button. */
    suggestions: [
      { title: 'Easy to find', items: [
        { text: 'Polaris, the North Star', query: 'Polaris' }, { text: 'Orion', query: 'Orion' }, { text: 'Big Dipper', query: 'Big Dipper' },
        { text: 'Southern Cross', query: 'Southern Cross' }, { text: 'Sirius', query: 'Sirius' },
      ] },
      { title: 'In our solar system', items: [
        { text: 'Moon', query: 'Moon' }, { text: 'Venus', query: 'Venus' }, { text: 'Mars', query: 'Mars' },
        { text: 'Jupiter', query: 'Jupiter' }, { text: 'Saturn', query: 'Saturn' },
      ] },
      { title: 'Worth a look', items: [
        { text: 'Betelgeuse, a red giant', query: 'Betelgeuse' }, { text: 'Pleiades', query: 'Pleiades' }, { text: 'Cassiopeia', query: 'Cassiopeia' },
        { text: 'Alpha Centauri', query: 'Rigil Kentaurus' }, { text: 'Scorpius', query: 'Scorpius' },
      ] },
    ],
  },

  /** The card about a star or a constellation. */
  star: {
    region: 'About the selected star or constellation',
    star: 'Star',
    constellation: 'Constellation',
    constellationNamed: (latin: string) => `Constellation, in Latin ${latin}`,
    inConstellation: (designation: string, constellation: string) =>
      (designation ? `${designation}, in the constellation ${constellation}` : `Star in the constellation ${constellation}`),
    visibility: {
      always: (place: string) => `It never sets ${inPlace(place)}: it is up day and night, all year round.`,
      'rises-and-sets': (place: string) => `In ${place} it rises and sets, like the Sun.`,
      partly: (place: string) => `In ${place} a part of it never comes above the horizon.`,
      never: (place: string) => `It can never be seen from ${place}: it always stays below the horizon.`,
    },
    fromPlace: (position: string, place: string) => `${position} ${inPlace(place)}`,
    nowIn: (place: string) => `Now ${inPlace(place)}`,
    hiddenByDay: (position: string) => `${position}, but hidden by daylight`,
    nextRise: 'Rises', nextSet: 'Sets',
    where: 'Seen from',
    latitudes: ({ south, north }: Latitudes) =>
      (south <= -90 ? `Places south of ${latitude(north, 'N', 'S', 'the equator')}`
        : north >= 90 ? `Places north of ${latitude(south, 'N', 'S', 'the equator')}`
          : `Between ${latitude(south, 'N', 'S', 'the equator')} and ${latitude(north, 'N', 'S', 'the equator')}`),
    evenings: 'Best evenings',
    month: (month: string) => `Around ${month}`,
    distance: 'Distance',
    distanceUnknown: 'Not well known, and the picture cannot show that',
    lightLeft: 'Its light left it',
    aroundYear: (year: string) => `Around ${year}`,
    yearsAgo: (years: string) => `About ${years} years ago`,
    color: 'Colour',
    colors: {
      blueWhite: 'Blue-white', white: 'White', yellowWhite: 'Yellowish white', yellow: 'Pale yellow', orange: 'Orange', red: 'Reddish',
    },
    temperature: 'Surface',
    about: (degrees: string) => `about ${degrees} °C`,
    moreThan: (degrees: string) => `more than ${degrees} °C`,
    heat: {
      hotter: (degrees: string, sun: string) => `Hotter than the Sun: ${degrees} (Sun: ${sun} °C)`,
      similar: (degrees: string) => `Much like the Sun: ${degrees}`,
      cooler: (degrees: string, sun: string) => `Cooler than the Sun: ${degrees} (Sun: ${sun} °C)`,
    },
    brightness: 'In our sky',
    rank: (n: number) => (n === 1 ? 'The brightest star of all' : `The ${ordinal(n)} brightest star`),
    needs: {
      city: 'Bright enough even for a city', town: 'Easy to see from a small town',
      village: 'Needs a sky without street lights', dark: 'Needs a very dark sky and good eyes',
    },
    trueBrightness: 'True brightness',
    suns: (times: string) => (times === '1' ? 'About the same as the Sun' : `About ${times} times the Sun`),
    brightest: (name: string) => `Brightest star: ${name}`,
    notNeighbours: (nearest: string, farthest: string) =>
      `Its stars only look like neighbours. The nearest is ${nearest} light years away, the farthest ${farthest}.`,
    look: 'Look at it',
    wait: 'Go to a night when it is up',
    neverDark: 'It is only up in daylight or in the bright summer nights there.',
    amongStars: 'Show it among the stars',
    partOf: (pattern: string) => `Part of: ${pattern}`, contains: (pattern: string) => `Contains: ${pattern}`,
    axis: 'See the Earth’s axis', circle: 'Watch the sky turn around it',
    axisStory: (degrees: string) => `The axis of the Earth points almost exactly at this star, only ${degrees} beside it. So it hardly moves, while all the others turn around it.`,
    axisHeight: (degrees: string) => `Its height above your horizon is about your latitude: ${degrees} here.`,
  },

  /** The stars from outside, cut by the horizon of a place. */
  outside: {
    region: 'The stars from outside',
    options: 'Options',
    enter: 'From outside',
    enterHint: 'See this sky from outside: which stars are up here, and which are below the ground (O)',
    up: (n: number, count: string, place: string) => `${count} ${n === 1 ? 'star is' : 'stars are'} above ${place} now`,
    below: (n: number, count: string) => `${count} ${n === 1 ? 'is' : 'are'} under your feet`,
    always: (_n: number, count: string, place: string) => `${count} never set ${inPlace(place)}`,
    sometimes: (_n: number, count: string) => `${count} rise and set`,
    never: (_n: number, count: string) => `${count} never come up there`,
    daytime: (place: string) => `It is daytime ${inPlace(place)}: these stars are up, but the blue sky hides them.`,
    turn: 'Let the Earth turn', stop: 'Stop the Earth',
    stand: (place: string) => `Stand ${inPlace(place)}`,
    colorBy: 'Colours',
    now: 'Up now', nowHint: 'Stars above and below the horizon at this moment',
    night: 'One night', nightHint: 'What you can see from dusk to dawn on this date, and what is only up while it is bright',
    /** An empty share leaves only the meaning of the colour. */
    seen: (share: string) => (share ? `${share} of the sky: seen during this night` : 'Seen during one night'),
    byDay: (share: string) => (share ? `${share}: only up while it is bright` : 'Only up while it is bright'),
    notHere: (share: string, place: string) => `${share ? `${share}: never comes` : 'Never comes'} up ${inPlace(place)}`,
    darkFor: (place: string, hours: number, minutes: number) => `This night is dark for ${hours} h${minutes ? ` ${minutes} min` : ''} ${inPlace(place)}.`,
    neverDark: (place: string) => `At this time of the year it never gets really dark ${inPlace(place)}.`,
    nightTitle: (date: string, share: string) => `${date}: ${share} of the sky`,
    nightTitleBright: (date: string) => `${date}: never dark`,
    year: 'Let a year pass', stopYear: 'Stop here',
    compare: 'Compare June and December', oneNight: 'Only one night',
    ever: 'Over the year', everHint: 'Stars that never set, that rise and set, and that never come up at this latitude',
    arrangement: 'Arrangement',
    dome: 'Star globe', domeHint: 'All stars on one ball, as they look from the Earth',
    space: 'Real distances', spaceHint: 'Every star as far away as it really is',
    frame: 'What moves',
    sweeps: 'Horizon sweeps', sweepsHint: 'The stars stand still, and the horizon turns with the Earth',
    level: 'Horizon stays level', levelHint: 'The horizon lies still, and the stars turn around it',
    zoomTo: 'At real distances, zoom to',
    zooms: { nearest: 'Nearest stars', visible: 'All you can see', galaxy: 'Milky Way' },
    zoomHints: {
      nearest: 'The neighbours of the Sun, some 20 light years around us',
      visible: 'Nearly all the stars that eyes can see',
      galaxy: 'The whole galaxy: every star you can see is in one tiny spot of it',
    },
  },

  stars: {
    title: 'Who sees which stars?',
    outside: 'See it from outside',
    outsideNote: 'The horizon is a flat plane without end. It cuts all the stars in two: those up, and those under the ground.',
    answer: 'Where you live decides which stars you can ever see. The time of year decides which of them are up at night.',
    latitude: 'Latitude',
    equator: 'Equator',
    northPole: 'North Pole',
    southPole: 'South Pole',
    here: (place: string) => `Back to ${place}`,
    diagram: (latitude: string) => `The sky as a ball around you, at ${latitude}`,
    always: 'Always up', sometimes: 'Rise and set', never: 'Never seen',
    polaris: 'Polaris, the North Star', orion: 'Orion', cross: 'Southern Cross',
    polarisShort: 'Polaris',
    compare: 'Compare three places',
    compareHint: 'Zurich, Libreville and Cape Town share almost the same clock, so it is night in all three.',
    compareGo: 'Show all three',
    evening: 'Evening of',
    evenings: { today: 'the current date', march: '20 March', june: '21 June', september: '22 September', december: '21 December' },
    looking: 'Everyone looks',
    directions: { north: 'North', south: 'South', up: 'Up' },
    zurich: 'Zurich', libreville: 'Libreville', capeTown: 'Cape Town',
  },

  numbers: {
    title: 'Real numbers',
    open: 'Real numbers',
    intro: 'Where the Earth and the Moon are on their orbits at the time of the clock, and what that does to the sea and the seasons.',
    near: 'nearest', far: 'farthest',
    speed: 'Speed',
    kmPerSecond: (perSecond: string, perHour: string) => `${perSecond} km/s, or ${perHour} km/h`,
    eccentricity: 'Eccentricity (0 = circle)',
    inSpace: 'See it in space',
    earth: {
      title: 'The Earth around the Sun',
      now: (distance: string) => `${distance} to the Sun`,
      nearest: 'Nearest to the Sun', farthest: 'Farthest from the Sun',
      size: 'Size of the Sun in the sky',
      tilt: 'Lean of the Earth’s axis',
      shape:
        'The orbit is almost a circle: drawn one metre wide, it would be only 0.14 mm narrower in one direction. But the Sun '
        + 'is not in its middle. On that drawing it would sit 8 mm off, which is why the distance changes.',
    },
    moon: {
      title: 'The Moon around the Earth',
      now: (distance: string) => `${distance} to the Moon`,
      nearest: 'Nearest to the Earth', farthest: 'Farthest from the Earth',
      size: 'Size of the Moon in the sky',
      tilt: 'Lean of its orbit against ours',
      shape:
        'Drawn one metre wide, this orbit would be 1.5 mm narrower in one direction, with the Earth 27 mm off the middle. '
        + 'The Sun keeps pulling the orbit in and out of shape, so these points differ from month to month.',
    },
    tides: {
      title: 'What makes the tide strong?',
      intro:
        'Twice a month, at new and full Moon, the Sun and the Moon pull in line. About once a month the Moon comes close. '
        + 'Each line shows how much this makes the pull on the sea stronger or weaker than average. Switch the lines on and off.',
      phase: 'Phase of the Moon', distance: 'How near they are', both: 'Both together', measured: 'Tide measured in Boston',
      average: 'average', missing: 'not in this year',
      showRecord: (year: string) => `Compare with the tides of ${year}`,
      tableTitle: 'From high to low water in Boston, on average',
      rows: { spring: 'Around new and full Moon', neap: 'Around the quarters', near: 'Moon near', far: 'Moon far' },
      metres: (value: string) => `${value} m`,
      finding:
        'So yes, the tide follows the phase of the Moon. The lines are computed for an ocean without coasts, where the phase counts for '
        + 'more than the distance. In Boston, the measured tide depends more on the distance. The greatest tides come when both agree.',
      note:
        'What the water does with the pull depends on the shape of each coast and of the sea floor, and it answers a day or two late. '
        + 'Measurements: NOAA.',
    },
    sunlight: {
      title: (place: string) => `Sunlight ${inPlace(place)} over the year`,
      chart: 'Sunlight over the year',
      intro: 'Averaged over day and night, before it enters the air. The dashed line is what an Earth on a perfect circle would get.',
      real: 'Real orbit', circle: 'Perfect circle',
      times: (times: string) => `The sunniest day brings ${times} times as much sunlight as the darkest. That is the work of the leaning axis.`,
      timesEquator: (times: string) => `The sunniest day brings only ${times} times as much sunlight as the darkest: there are hardly any seasons here.`,
      polar: 'In winter there is no sunlight at all for a while. That is the work of the leaning axis.',
      effect: {
        north: 'The distance adds or takes only 3%, and works against the seasons here: the Earth is nearest to the Sun in January, in winter.',
        south: 'The distance adds or takes only 3%, and works with the seasons here: the Earth is nearest to the Sun in January, in summer.',
        equator: 'The distance adds or takes only 3%, but so close to the equator that matters about as much as the leaning axis.',
      },
      day: 'Length of the day', hours: (hours: string) => `${hours} hours`,
      noon: 'Height of the Sun at noon', byDistance: 'Because of the distance',
      note: 'Clouds, winds and the sea decide how warm it really gets. The sea warms slowly, so the warmest weeks come after the longest day.',
    },
  },

  tours: {
    title: 'Guided tours',
    intro: 'Short stories told with the real sky. You can stop at any time and look around.',
    minutes: (n: number) => `${n} min`,
  },

  share: {
    copied: 'Link copied. Whoever opens it sees exactly this.',
    manual: 'Copy this link',
  },

  help: {
    title: 'How to get around',
    mouse: 'Moving',
    drag: ['Drag', 'Look around, or circle a planet'],
    wheel: ['Scroll or pinch', 'Zoom, all the way to a telescope'],
    click: ['Click', 'Select a star, a planet, the Moon or the Sun'],
    steer: ['W A S D, Q E', 'Steer and zoom with the keyboard'],
    keys: 'Keyboard shortcuts',
    shortcuts: [
      ['Space', 'Let time run or pause it'],
      ['← →', 'One hour back or forward'],
      ['Shift ← →', 'One day back or forward'],
      ['↑ ↓', 'Time runs faster or slower'],
      ['R', 'Turn time around'],
      ['N', 'Back to now'],
      ['C', 'Constellations'],
      ['L', 'Star names'],
      ['G', 'Ground'],
      ['B', 'Blue daytime sky'],
      ['M', 'Follow the Moon'],
      ['/', 'Find a star or a constellation'],
      ['O', 'The stars from outside, and back down'],
      ['T', 'Tours'],
      ['F', 'Full screen'],
      ['?', 'This help'],
      ['Home', 'Reset the view'],
      ['Esc', 'Close a panel'],
    ],
    honest: 'What is real',
    honestText:
      'Positions, sizes, distances and light are computed for the chosen moment. When something is enlarged to be '
      + 'easier to see, the app says so.',
  },

  welcome: {
    title: 'Look up',
    text: 'This is the real sky, at any moment and from anywhere. Drag to look around, scroll or pinch to zoom, and change the time below.',
    city: 'Go to my city',
    explore: 'Explore freely',
    tour: 'Take a guided tour',
  },

  /** With an article, for use inside a sentence. */
  theBody: {
    sun: 'the Sun', mercury: 'Mercury', venus: 'Venus', earth: 'the Earth', moon: 'the Moon', mars: 'Mars',
    jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune',
  } satisfies Record<BodyId, string>,
};

export type Texts = typeof en;
