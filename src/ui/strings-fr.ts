/** L’interface en français. Style : clair et chaleureux, « vous », espaces insécables devant : ; ! ? et %. */
import type { Texts } from './strings-en';

const VOWEL = /^[aeiouyàâäéèêëîïôöùûüœæ]|^h(?:el|ono|avre)/i;

/** « de Paris », « d’Oslo », « du Caire », « du pôle Nord », « du Soleil ». */
export function de(name: string): string {
  if (/^le /i.test(name)) return `du ${name.slice(3)}`;
  if (/^les /i.test(name)) return `des ${name.slice(4)}`;
  const inside = insideSentence(name);
  if (inside.startsWith('pôle ')) return `du ${inside}`;
  if (inside.startsWith('base ')) return `de la ${inside}`;
  if (/^(?:île|observatoire) /.test(inside)) return `de l’${inside}`;
  return VOWEL.test(inside) ? `d’${inside}` : `de ${inside}`;
}

/** « à Paris », « au Caire », « au pôle Nord », « à la base Concordia ». */
export function a(name: string): string {
  if (/^le /i.test(name)) return `au ${name.slice(3)}`;
  if (/^les /i.test(name)) return `aux ${name.slice(4)}`;
  const inside = insideSentence(name);
  if (inside.startsWith('pôle ')) return `au ${inside}`;
  if (inside.startsWith('base ')) return `à la ${inside}`;
  if (inside.startsWith('île ')) return `sur l’${inside}`;
  if (inside.startsWith('observatoire ')) return `à l’${inside}`;
  return `à ${inside}`;
}

/** Names that are common nouns lose their capital inside a sentence. */
const insideSentence = (name: string): string => name.replace(/^(?:Pôle|Base|Île|Observatoire|Équateur|Ma|Milieu)(?= |$)/, (word) => word.toLowerCase());
const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1);
/** Singular up to but not including 2. */
const plural = (value: number, one: string, many: string): string => (Math.abs(value) < 2 ? one : many);

const latitude = (deg: number): string =>
  (Math.abs(deg) < 0.5 ? 'l’équateur' : `${Math.abs(Math.round(deg))}° ${deg > 0 ? 'N' : 'S'}`);
const latitudeAfterDe = (deg: number): string => (Math.abs(deg) < 0.5 ? 'de l’équateur' : `de ${latitude(deg)}`);

export const fr: Texts = {
  close: 'Fermer',

  nav: {
    label: 'Principal',
    viewpoint: 'Changer de lieu',
    find: 'Chercher',
    reset: 'Réinitialiser',
    resetHint: 'Retour au début : la Terre vue de l’espace, maintenant, en une seule vue et à sa vraie taille',
    tours: 'Visites',
    events: 'Agenda',
    stars: 'Qui voit quelles étoiles ?',
    starsShort: 'Étoiles',
    layers: 'Afficher ou masquer',
    layersShort: 'Afficher',
    more: 'Plus',
    share: 'Copier un lien vers cette vue',
    fullscreen: 'Plein écran',
    exitFullscreen: 'Quitter le plein écran',
    help: 'Aide et raccourcis',
  },

  units: {
    millionKm: (n, value) => `${n} ${plural(value, 'million', 'millions')} de km`,
    billionKm: (n, value) => `${n} ${plural(value, 'milliard', 'milliards')} de km`,
    lightYears: (n, value) => `${n} ${plural(value, 'année-lumière', 'années-lumière')}`,
    seconds: (n, value) => `${n} ${plural(value, 'seconde', 'secondes')}`,
    minutes: (n, value) => `${n} ${plural(value, 'minute', 'minutes')}`,
    hours: (n, value) => `${n} ${plural(value, 'heure', 'heures')}`,
    second: 's', minute: 'min', hour: 'h', day: 'jours', week: 'semaines', month: 'mois',
  },
  /** With hyphens that keep both halves on one line. */
  compass: ['nord', 'nord‑est', 'est', 'sud‑est', 'sud', 'sud‑ouest', 'ouest', 'nord‑ouest'],
  compassShort: { north: 'N', east: 'E', south: 'S', west: 'O' },

  time: {
    region: 'Temps',
    play: 'Laisser passer le temps',
    pause: 'Arrêter le temps',
    reverse: 'Remonter le temps',
    slower: 'Moins vite',
    faster: 'Plus vite',
    speed: 'Vitesse du temps',
    speeds: [
      'Temps réel', '1 minute par seconde', '10 minutes par seconde', '1 heure par seconde',
      '6 heures par seconde', '1 jour par seconde', '1 semaine par seconde', '1 mois par seconde',
    ],
    speedsShort: ['Temps réel', '1 min/s', '10 min/s', '1 h/s', '6 h/s', '1 jour/s', '1 sem./s', '1 mois/s'],
    perSecond: (amount) => `${amount} par seconde`,
    wholeDays: 'Jours entiers, même heure',
    wholeDaysHint: 'À cette vitesse, le jour et la nuit clignoteraient. Le temps avance donc par jours entiers, ce qui repose les yeux.',
    now: 'Maintenant',
    nowHint: 'Revenir à l’instant présent, en temps réel',
    edit: 'Choisir la date et l’heure',
    date: 'Date',
    clock: 'Heure',
    utc: 'Temps universel',
    zoneOf: (place) => `Heure ${de(place)}`,
    localZone: 'Heure locale',
    day: 'Heure de la journée',
    dayHint: 'Faites glisser pour parcourir la journée. Clair : il fait jour à cet endroit ; sombre : il fait nuit.',
    dayHintUtc: 'Faites glisser pour parcourir la journée.',
    year: 'Jour de l’année',
    yearHint: 'Faites glisser pour parcourir l’année, toujours à la même heure. Les points sont les pleines lunes.',
    steps: {
      hour: { name: 'Heure', back: 'Reculer d’une heure', forward: 'Avancer d’une heure' },
      day: { name: 'Jour', back: 'Reculer d’un jour', forward: 'Avancer d’un jour' },
      sidereal: { name: 'Jour sidéral', back: 'Reculer d’un jour sidéral', forward: 'Avancer d’un jour sidéral' },
      month: { name: 'Mois', back: 'Reculer d’un mois', forward: 'Avancer d’un mois' },
    },
    stepSiderealHint:
      'Un jour sidéral dure 23 h 56 min : c’est un tour de la Terre par rapport aux étoiles. Avancez d’un jour sidéral à la '
      + 'fois : les étoiles ne bougent pas du tout, alors que le Soleil, la Lune et les planètes se déplacent.',
  },

  view: {
    title: 'Changer de lieu',
    tabs: { earth: 'Sur Terre', moon: 'Sur la Lune', space: 'Espace', galaxy: 'Voie lactée' },
    search: 'Chercher une ville',
    searchPlaceholder: 'Zurich, Quito, Sydney…',
    noResults: 'Aucune ville de ce nom ici. Vous pouvez entrer ses coordonnées plus bas.',
    popular: 'Pour commencer',
    coordinates: 'Ou entrez des coordonnées',
    latitude: 'Latitude',
    longitude: 'Longitude',
    latitudeExample: '47,4 N',
    longitudeExample: '8,5 E',
    go: 'Y aller',
    badLatitude: 'La latitude va de 90 S à 90 N, par exemple 47,4 N.',
    badLongitude: 'La longitude va de 180 O à 180 E, par exemple 8,5 E.',
    useLocation: 'Utiliser ma position',
    locating: 'Recherche de votre position…',
    locationDenied: 'Votre navigateur n’a pas donné de position. Vous pouvez aussi chercher une ville proche.',
    myLocation: 'Ma position',
    moonIntro: 'Posez-vous sur la Lune et regardez derrière vous. La Terre reste presque immobile dans le ciel, et elle a des phases, elle aussi.',
    earthVisible: 'La Terre est dans le ciel',
    earthSometimes: 'La Terre s’y lève et s’y couche lentement',
    earthHidden: 'La Terre ne s’y lève jamais',
    presets: 'Vues d’ensemble',
    amongStars: 'Parmi les étoiles',
    amongStarsHint: 'Tout le ciel vu de l’extérieur, coupé en deux par l’horizon d’un lieu',
    earthMoon: 'La Terre et la Lune ensemble',
    earthMoonHint: 'À leur vraie distance : on pourrait glisser 30 Terres entre les deux',
    inner: 'Les planètes intérieures',
    innerHint: 'Mercure, Vénus, la Terre et Mars vues d’en haut',
    solarSystem: 'Tout le système solaire',
    solarSystemHint: 'Les huit planètes vues d’en haut',
    bodies: 'S’envoler vers',
    galaxyIntro:
      'Toutes les étoiles que vous voyez à l’œil nu font partie de notre galaxie, la Voie lactée. De l’intérieur, elle '
      + 'ressemble à une bande pâle qui traverse le ciel. De l’extérieur, elle aurait à peu près cette allure.',
    galaxyNote: 'Personne n’est jamais allé si loin : cette image est reconstituée à partir de mesures.',
    galaxyGo: 'La voir de l’extérieur',
    screens: 'Écrans',
    layouts: {
      single: 'Une seule vue', inset: 'L’espace, avec la Lune vue de la Terre', columns: 'Nord, équateur et sud',
    },
    layoutsShort: { single: 'Un', inset: 'Avec la Lune', columns: 'Trois' },
    moonFrom: (place) => `La Lune vue ${de(place)}`,
    enlarged: (times) => `La Terre et la Lune, dessinées ${times} fois plus grandes`,
    galaxyTitle: 'La Voie lactée',
    galaxySubtitle: 'Vue de l’extérieur',
    outsideSubtitle: 'Vue de l’extérieur',
    freeTitle: 'Vol libre',
    freeSubtitle: 'Quelque part dans l’espace',
    from: (distance) => `Vue à ${distance}`,
    fromBody: (distance, body) => `à ${distance} ${de(body)}`,
    looking: (direction) => `Vers ${/^[eo]/.test(direction) ? 'l’' : 'le '}${direction}`,
    lookingUp: 'Vers le haut',
    following: (body) => `Suit ${body}`,
    onMoon: (place) => `${place} (Lune)`,
    paneActive: (title) => `${title} : les commandes agissent sur cette vue`,
    paneActivate: (title) => `Agir sur cette vue : ${title}`,
  },

  look: {
    region: 'Regarder autour de soi',
    north: 'Regarder vers le nord', east: 'Regarder vers l’est', south: 'Regarder vers le sud', west: 'Regarder vers l’ouest',
    up: 'Regarder droit vers le haut',
    upShort: 'Haut',
    follow: (body) => `Suivre ${body}`,
    isDown: (body) => `${capital(body)} est sous l’horizon ici.`,
    rises: (when) => `Prochain lever : ${when}.`,
    staysDown: 'Pas de lever avant longtemps.',
    goToRise: 'Aller au prochain lever',
    zoom: 'Zoom',
    zoomLevels: { eye: 'À l’œil nu', binoculars: 'Jumelles', telescope: 'Télescope' },
    zoomValue: (level, angle) => `${level}, ${angle}`,
  },

  layers: {
    title: 'Afficher ou masquer',
    groups: { sky: 'Étoiles', guides: 'Lignes utiles', ground: 'Quand on est au sol', space: 'Quand on vole dans l’espace' },
    items: {
      stars: ['Étoiles', 'Toutes celles que vos yeux verraient par une nuit très noire'],
      starNames: ['Noms des étoiles', 'Les plus brillantes'],
      constellationLines: ['Constellations', 'Les traits qui relient les étoiles en figures'],
      constellationNames: ['Noms des constellations', ''],
      milkyWay: ['Voie lactée', 'La lueur de notre galaxie'],
      equatorialGrid: ['Pôles et équateur célestes', 'Les points et les cercles autour desquels le ciel semble tourner'],
      ecliptic: ['Chemin du Soleil', 'La Lune et les planètes restent près de lui, elles aussi'],
      horizonGrid: ['Horizon et directions', 'Nord, est, sud, ouest et hauteur au-dessus du sol'],
      atmosphere: ['Ciel bleu du jour', 'Masquez-le pour voir les étoiles en plein midi'],
      ground: ['Sol', 'Masquez-le pour voir ce qu’il y a sous vos pieds'],
      starTrails: ['Traînées d’étoiles', 'Comment les étoiles tournent pendant la nuit'],
      orbits: ['Orbites', 'Les chemins des planètes et de la Lune'],
      bodyLabels: ['Noms', 'Ceux du Soleil, des planètes et de la Lune'],
      shadowCones: ['Ombres dans l’espace', 'Les ombres derrière la Terre et la Lune, qui causent les éclipses'],
      orbitMarks: ['Points les plus proches et les plus éloignés', 'Entre la Terre et le Soleil, et entre la Lune et la Terre'],
      tides: ['Marées', 'Comment la Lune et le Soleil étirent la mer, en très exagéré'],
      earthAxis: ['Axe de la Terre', 'Avec l’équateur, les tropiques et les cercles polaires'],
    },
    size: 'Taille des planètes',
    sizeTrue: 'Vraie taille',
    sizeScaled: (times) => `Jusqu’à ${times} fois trop grandes`,
    sizeHintTrue: 'L’espace est presque vide : à leur vraie taille, les planètes vues de loin ne sont que de tout petits points.',
    sizeHintScaled:
      'Pratique pour les repérer de loin ; de près, elles reprennent leur vraie taille. Le Soleil grossit 20 fois au plus, la '
      + 'Terre et la Lune 25 fois. Les distances restent vraies.',
  },

  events: {
    title: 'Agenda du ciel',
    from: (date) => `Ce qui se passe après le ${date}. Choisissez un événement pour y aller.`,
    moon: 'Phases de la Lune',
    eclipses: 'Éclipses',
    sunWarning:
      'Ne regardez jamais le Soleil sans lunettes d’éclipse certifiées, et jamais avec des jumelles, un télescope ou un '
      + 'appareil photo, même en portant ces lunettes.',
    seasons: 'Saisons',
    newMoon: 'Nouvelle lune', firstQuarter: 'Premier quartier', fullMoon: 'Pleine lune', lastQuarter: 'Dernier quartier',
    solar: { total: 'Éclipse totale de Soleil', annular: 'Éclipse annulaire de Soleil', partial: 'Éclipse partielle de Soleil', penumbral: 'Éclipse de Soleil' },
    lunar: { total: 'Éclipse totale de Lune', annular: 'Éclipse de Lune', partial: 'Éclipse partielle de Lune', penumbral: 'Éclipse de Lune par la pénombre' },
    bestNear: (place) => `À voir de préférence près ${de(place)}`,
    bestFar: (place, distance) => `À voir de préférence à ${distance} ${de(place)}`,
    highOver: (places) => `La Lune est haute dans le ciel ${places.map(de).join(' et ')}`,
    here: (place, percent) => `${capital(a(place))} : ${percent} du Soleil caché`,
    hereNot: (place) => `Invisible ${a(place)}`,
    hereMoon: (place) => `Visible ${a(place)}`,
    herePartly: (place) => `${capital(a(place))}, on n’en voit que le début ou la fin`,
    fromCentre: 'La voir de là-bas',
    fromPlace: (place) => `Voir depuis ${place}`,
    fromSpace: 'Voir depuis l’espace',
    withSpace: 'Comprendre, depuis l’espace',
    earlier: 'Avant',
    later: 'Après',
    greatest: 'Centre de l’éclipse',
    marchEquinox: 'Équinoxe de mars',
    juneSolstice: 'Solstice de juin',
    septemberEquinox: 'Équinoxe de septembre',
    decemberSolstice: 'Solstice de décembre',
    equinoxHint: 'Le jour et la nuit durent à peu près autant partout',
    juneHint: 'Le jour le plus long au nord, le plus court au sud',
    decemberHint: 'Le jour le plus long au sud, le plus court au nord',
  },

  info: {
    region: 'À propos de l’astre choisi',
    more: 'Plus',
    less: 'Moins',
    fly: 'Y aller',
    follow: 'Suivre',
    distanceEarth: 'Distance de la Terre',
    distanceSun: 'Distance du Soleil',
    distanceMoon: 'Distance de la Lune',
    distanceHere: 'Distance jusqu’à vous',
    light: 'Sa lumière met',
    sunlight: 'La lumière du Soleil met',
    size: 'Taille apparente',
    sizeFromEarth: 'Taille vue de la Terre',
    altitude: 'Hauteur dans le ciel',
    below: 'Sous l’horizon',
    inSky: (altitude, direction) => `${altitude} de hauteur, ${direction}`,
    rises: 'Lever', highest: 'Au plus haut', sets: 'Coucher',
    today: 'Aujourd’hui',
    neverRises: 'Reste sous l’horizon', neverSets: 'Visible toute la journée',
    lit: (percent) => `${percent} éclairée`,
    phaseNow: 'Telle qu’on la voit ici, en ce moment',
    phaseNorth: 'Telle qu’on la voit de la moitié nord de la Terre',
    phaseSouth: 'Telle qu’on la voit de la moitié sud de la Terre',
    phaseAlt: (phase, percent) => `Dessin de la Lune : ${phase}, ${percent} éclairée`,
  },

  search: { results: (n) => `${n} ${plural(n, 'résultat', 'résultats')}` },

  find: {
    title: 'Chercher dans le ciel',
    label: 'Une étoile, une constellation ou une planète',
    placeholder: 'Étoile polaire, Orion, Mars…',
    nothing: 'Rien de ce nom. Essayez plus court, par exemple avec les premières lettres.',
    inSolarSystem: 'Dans le système solaire',
    back: (name) => `Revenir vers : ${name}`,
    suggestions: [
      { title: 'Faciles à trouver', items: [
        { text: 'Étoile polaire', query: 'Étoile polaire' }, { text: 'Orion', query: 'Orion' }, { text: 'Grande Casserole', query: 'Grande Casserole' },
        { text: 'Croix du Sud', query: 'Croix du Sud' }, { text: 'Sirius', query: 'Sirius' },
      ] },
      { title: 'Dans notre système solaire', items: [
        { text: 'Lune', query: 'Lune' }, { text: 'Vénus', query: 'Vénus' }, { text: 'Mars', query: 'Mars' },
        { text: 'Jupiter', query: 'Jupiter' }, { text: 'Saturne', query: 'Saturne' },
      ] },
      { title: 'À découvrir aussi', items: [
        { text: 'Bételgeuse, une géante rouge', query: 'Bételgeuse' }, { text: 'Pléiades', query: 'Pléiades' }, { text: 'Cassiopée', query: 'Cassiopée' },
        { text: 'Alpha du Centaure', query: 'Rigil Kentaurus' }, { text: 'Scorpion', query: 'Scorpion' },
      ] },
    ],
  },

  star: {
    region: 'À propos de l’étoile ou de la constellation choisie',
    star: 'Étoile',
    constellation: 'Constellation',
    constellationNamed: (latin) => `Constellation, en latin ${latin}`,
    inConstellation: (designation, constellation) =>
      (designation ? `${designation}, constellation « ${constellation} »` : `Étoile de la constellation « ${constellation} »`),
    visibility: {
      always: (place) => `${capital(a(place))}, elle ne se couche jamais : elle est levée jour et nuit, toute l’année.`,
      'rises-and-sets': (place) => `${capital(a(place))}, elle se lève et se couche, comme le Soleil.`,
      partly: (place) => `${capital(a(place))}, une partie de la figure reste toujours sous l’horizon.`,
      never: (place) => `On ne peut jamais la voir ${a(place)} : elle reste toujours sous l’horizon.`,
    },
    fromPlace: (position, place) => `${position} ${a(place)}`,
    nowIn: (place) => `En ce moment ${a(place)}`,
    hiddenByDay: (position) => `${position}, mais cachée par la lumière du jour`,
    nextRise: 'Se lève', nextSet: 'Se couche',
    where: 'Visible',
    latitudes: ({ south, north }) =>
      (south <= -90 ? `Au sud ${latitudeAfterDe(north)}`
        : north >= 90 ? `Au nord ${latitudeAfterDe(south)}` : `Entre ${latitude(south)} et ${latitude(north)}`),
    evenings: 'Meilleures soirées',
    month: (month) => `Vers le mois ${VOWEL.test(month) ? 'd’' : 'de '}${month}`,
    distance: 'Distance',
    distanceUnknown: 'Mal connue, ce que l’image ne peut pas montrer',
    lightLeft: 'Sa lumière est partie',
    aroundYear: (year) => `Vers ${year}`,
    yearsAgo: (years) => `Il y a environ ${years} ans`,
    color: 'Couleur',
    colors: {
      blueWhite: 'Blanc bleuté', white: 'Blanc', yellowWhite: 'Blanc jaunâtre', yellow: 'Jaune pâle', orange: 'Orange', red: 'Rougeâtre',
    },
    temperature: 'Surface',
    about: (degrees) => `environ ${degrees} °C`,
    moreThan: (degrees) => `plus de ${degrees} °C`,
    heat: {
      hotter: (degrees, sun) => `Plus chaude que le Soleil : ${degrees} (Soleil : ${sun} °C)`,
      similar: (degrees) => `Proche de celle du Soleil : ${degrees}`,
      cooler: (degrees, sun) => `Moins chaude que le Soleil : ${degrees} (Soleil : ${sun} °C)`,
    },
    brightness: 'Dans notre ciel',
    rank: (n) => (n === 1 ? 'L’étoile la plus brillante' : `La ${n}e étoile la plus brillante`),
    needs: {
      city: 'Assez brillante pour se voir même en ville', town: 'Facile à voir depuis un petit bourg',
      village: 'Demande un ciel sans lampadaires', dark: 'Demande un ciel très noir et de bons yeux',
    },
    trueBrightness: 'Éclat réel',
    suns: (times) => (times === '1' ? 'À peu près celui du Soleil' : `Environ ${times} fois celui du Soleil`),
    brightest: (name) => `Étoile la plus brillante : ${name}`,
    notNeighbours: (nearest, farthest) =>
      `Ses étoiles ont seulement l’air d’être voisines. La plus proche est à ${nearest} années-lumière, la plus lointaine à ${farthest}.`,
    look: 'La regarder',
    wait: 'Aller à une nuit où elle est levée',
    neverDark: 'Là-bas, elle n’est levée qu’en plein jour ou pendant les nuits claires de l’été.',
    amongStars: 'La montrer parmi les étoiles',
  },

  outside: {
    region: 'Les étoiles vues de l’extérieur',
    options: 'Options',
    enter: 'De l’extérieur',
    enterHint: 'Voir ce ciel de l’extérieur : les étoiles levées ici, et celles qui sont sous le sol (O)',
    up: (n, count, place) => `${count} ${plural(n, 'étoile est levée', 'étoiles sont levées')} ${a(place)}`,
    below: (n, count) => `${count} ${plural(n, 'est', 'sont')} sous vos pieds`,
    always: (n, count, place) => `${count} ne ${plural(n, 'se couche', 'se couchent')} jamais ${a(place)}`,
    sometimes: (n, count) => `${count} ${plural(n, 'se lève et se couche', 'se lèvent et se couchent')}`,
    never: (n, count) => `${count} ne s’y ${plural(n, 'lève', 'lèvent')} jamais`,
    daytime: (place) => `Il fait jour ${a(place)} : ces étoiles sont bien levées, mais le ciel bleu les cache.`,
    turn: 'Faire tourner la Terre', stop: 'Arrêter la Terre',
    stand: (place) => `Se poser ${a(place)}`,
    colorBy: 'Couleurs',
    now: 'En ce moment', nowHint: 'Les étoiles au-dessus et au-dessous de l’horizon à cet instant',
    ever: 'Sur l’année', everHint: 'Les étoiles qui ne se couchent jamais, celles qui se lèvent et se couchent, et celles qu’on ne voit jamais à cette latitude',
    arrangement: 'Disposition',
    dome: 'Globe céleste', domeHint: 'Toutes les étoiles sur une même boule, comme on les voit de la Terre',
    space: 'Vraies distances', spaceHint: 'Chaque étoile aussi loin qu’elle l’est vraiment',
    frame: 'Ce qui bouge',
    sweeps: 'L’horizon balaie', sweepsHint: 'Les étoiles sont immobiles, et l’horizon tourne avec la Terre',
    level: 'L’horizon reste plat', levelHint: 'L’horizon est immobile, et les étoiles tournent autour',
    zoomTo: 'Aux vraies distances, zoomer sur',
    zooms: { nearest: 'Les voisines', visible: 'Les visibles', galaxy: 'Voie lactée' },
    zoomHints: {
      nearest: 'Les voisines du Soleil, jusqu’à une vingtaine d’années-lumière',
      visible: 'Presque toutes les étoiles visibles à l’œil nu',
      galaxy: 'Toute la galaxie : les étoiles que vous voyez tiennent dans un tout petit coin',
    },
  },

  stars: {
    title: 'Qui voit quelles étoiles ?',
    outside: 'Voir de l’extérieur',
    outsideNote: 'L’horizon est un plan plat et sans fin. Il coupe l’ensemble des étoiles en deux : celles qui sont levées, et celles qui sont sous le sol.',
    answer: 'L’endroit où vous vivez décide des étoiles que vous pourrez voir un jour. La période de l’année décide de celles qui sont levées la nuit.',
    latitude: 'Latitude',
    equator: 'Équateur',
    northPole: 'Pôle Nord',
    southPole: 'Pôle Sud',
    here: (place) => `Revenir ${a(place)}`,
    diagram: (latitude) => `Le ciel comme une boule autour de vous (latitude : ${latitude})`,
    always: 'Toujours levées', sometimes: 'Se lèvent et se couchent', never: 'Jamais visibles',
    polaris: 'Étoile polaire', orion: 'Orion', cross: 'Croix du Sud',
    polarisShort: 'Polaire',
    compare: 'Comparer trois lieux',
    compareHint: 'Zurich, Libreville et Le Cap ont presque la même heure : il y fait donc nuit en même temps.',
    compareGo: 'Voir les trois',
    evening: 'Le soir du',
    evenings: { today: 'jour affiché', march: '20 mars', june: '21 juin', september: '22 septembre', december: '21 décembre' },
    looking: 'Tout le monde regarde vers',
    directions: { north: 'Le nord', south: 'Le sud', up: 'Le haut' },
    zurich: 'Zurich', libreville: 'Libreville', capeTown: 'Le Cap',
  },

  numbers: {
    title: 'Les vrais chiffres',
    open: 'Les vrais chiffres',
    intro: 'Où en sont la Terre et la Lune sur leur orbite à la date affichée, et ce que cela change pour la mer et les saisons.',
    near: 'au plus près', far: 'au plus loin',
    speed: 'Vitesse',
    kmPerSecond: (perSecond, perHour) => `${perSecond} km/s, soit ${perHour} km/h`,
    eccentricity: 'Excentricité (0 = cercle)',
    inSpace: 'Voir dans l’espace',
    earth: {
      title: 'La Terre autour du Soleil',
      now: (distance) => `Le Soleil est à ${distance}`,
      nearest: 'Au plus près du Soleil', farthest: 'Au plus loin du Soleil',
      size: 'Taille du Soleil dans le ciel',
      tilt: 'Inclinaison de l’axe de la Terre',
      shape:
        'L’orbite est presque un cercle : dessinée sur un mètre de large, elle serait plus étroite de seulement 0,14 mm dans un sens. '
        + 'Mais le Soleil n’est pas au milieu. Sur ce dessin, il serait décalé de 8 mm, et c’est pour cela que la distance change.',
    },
    moon: {
      title: 'La Lune autour de la Terre',
      now: (distance) => `La Lune est à ${distance}`,
      nearest: 'Au plus près de la Terre', farthest: 'Au plus loin de la Terre',
      size: 'Taille de la Lune dans le ciel',
      tilt: 'Inclinaison de son orbite sur la nôtre',
      shape:
        'Dessinée sur un mètre de large, cette orbite serait plus étroite de 1,5 mm dans un sens, avec la Terre à 27 mm du milieu. '
        + 'Le Soleil la déforme sans arrêt : ces points changent donc d’un mois à l’autre.',
    },
    tides: {
      title: 'Qu’est-ce qui rend la marée forte ?',
      intro:
        'Deux fois par mois, à la nouvelle et à la pleine lune, le Soleil et la Lune tirent dans le même axe. Environ une fois par mois, '
        + 'la Lune passe au plus près. Chaque ligne montre de combien cela renforce ou affaiblit l’attraction sur la mer, par rapport à la '
        + 'moyenne. Vous pouvez afficher ou masquer chaque ligne.',
      phase: 'Phase de la Lune', distance: 'Leur proximité', both: 'Les deux ensemble', measured: 'Marée mesurée à Boston',
      average: 'moyenne', missing: 'pas cette année-là',
      showRecord: (year) => `Comparer avec les marées de ${year}`,
      tableTitle: 'Entre la mer haute et la mer basse à Boston, en moyenne',
      rows: { spring: 'Vers la nouvelle et la pleine lune', neap: 'Vers les quartiers', near: 'Lune proche', far: 'Lune éloignée' },
      metres: (value) => `${value} m`,
      finding:
        'Alors oui, la marée suit la phase de la Lune. Les lignes sont calculées pour un océan sans côtes, où la phase compte plus que la '
        + 'distance. À Boston, la marée mesurée dépend davantage de la distance. Les plus grandes marées arrivent quand les deux s’ajoutent.',
      note:
        'Ce que l’eau fait de cette attraction dépend de la forme de chaque côte et du fond de la mer, et elle réagit avec un ou deux '
        + 'jours de retard. Mesures : NOAA.',
    },
    sunlight: {
      title: (place) => `La lumière du Soleil ${a(place)} au fil de l’année`,
      chart: 'La lumière du Soleil au fil de l’année',
      intro: 'En moyenne sur le jour et la nuit, avant d’entrer dans l’air. En tirets : ce que recevrait une Terre sur un cercle parfait.',
      real: 'Vraie orbite', circle: 'Cercle parfait',
      times: (times) => `Le jour le plus ensoleillé reçoit ${times} fois plus de lumière que le plus sombre. C’est l’effet de l’axe penché.`,
      polar: 'En hiver, il n’y a plus du tout de lumière du Soleil pendant un temps. C’est l’effet de l’axe penché.',
      effect: {
        north: 'La distance n’ajoute ou n’enlève que 3 %, et elle joue ici contre les saisons : la Terre est au plus près du Soleil en janvier, en hiver.',
        south: 'La distance n’ajoute ou n’enlève que 3 %, et elle renforce ici les saisons : la Terre est au plus près du Soleil en janvier, en été.',
        equator: 'La distance n’ajoute ou n’enlève que 3 % : la Terre est au plus près du Soleil en janvier et au plus loin en juillet.',
      },
      day: 'Durée du jour', hours: (hours) => `${hours} heures`,
      noon: 'Hauteur du Soleil à midi', byDistance: 'Effet de la distance',
      note: 'Les nuages, les vents et la mer décident de la chaleur qu’il fait vraiment. La mer se réchauffe lentement : les semaines les plus chaudes viennent donc après le jour le plus long.',
    },
  },

  tours: {
    title: 'Visites guidées',
    intro: 'De courtes histoires racontées avec le vrai ciel. Vous pouvez vous arrêter à tout moment pour regarder autour de vous.',
    minutes: (n) => `${n} min`,
  },

  share: {
    copied: 'Lien copié. La personne qui l’ouvre verra exactement ceci.',
    manual: 'Copiez ce lien',
  },

  help: {
    title: 'Comment se déplacer',
    mouse: 'Se déplacer',
    drag: ['Glisser', 'Regarder autour de soi, ou tourner autour d’une planète'],
    wheel: ['Molette ou pincer', 'Zoomer, jusqu’au télescope'],
    click: ['Cliquer', 'Choisir une étoile, une planète, la Lune ou le Soleil'],
    steer: ['W A S D, Q E', 'Diriger la caméra et zoomer au clavier (sur un clavier AZERTY : Z Q S D, A E)'],
    keys: 'Raccourcis clavier',
    shortcuts: [
      ['Espace', 'Laisser passer ou arrêter le temps'],
      ['← →', 'Une heure en arrière ou en avant'],
      ['Maj ← →', 'Un jour en arrière ou en avant'],
      ['↑ ↓', 'Le temps passe plus ou moins vite'],
      ['R', 'Inverser le sens du temps'],
      ['N', 'Revenir à maintenant'],
      ['C', 'Constellations'],
      ['L', 'Noms des étoiles'],
      ['G', 'Sol'],
      ['B', 'Ciel bleu du jour'],
      ['M', 'Suivre la Lune'],
      ['/', 'Chercher une étoile ou une constellation'],
      ['O', 'Les étoiles de l’extérieur, et retour au sol'],
      ['T', 'Visites'],
      ['F', 'Plein écran'],
      ['?', 'Cette aide'],
      ['Début', 'Réinitialiser la vue'],
      ['Échap', 'Fermer un panneau'],
    ],
    honest: 'Ce qui est vrai',
    honestText:
      'Les positions, les tailles, les distances et la lumière sont calculées pour l’instant choisi. Quand quelque chose est '
      + 'agrandi pour qu’on le voie mieux, l’application le dit.',
  },

  welcome: {
    title: 'Levez les yeux',
    text: 'Voici le vrai ciel, à tout moment et de n’importe où. Faites glisser pour regarder autour de vous, utilisez la molette ou pincez pour zoomer, et changez l’heure en bas.',
    city: 'Aller dans ma ville',
    explore: 'Explorer librement',
    tour: 'Suivre une visite guidée',
  },

  theBody: {
    sun: 'le Soleil', mercury: 'Mercure', venus: 'Vénus', earth: 'la Terre', moon: 'la Lune', mars: 'Mars',
    jupiter: 'Jupiter', saturn: 'Saturne', uranus: 'Uranus', neptune: 'Neptune',
  },
};
