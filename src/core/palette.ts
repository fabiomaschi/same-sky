/** Meaning of the star colours in a StarsView. The scene, the legend and the diagrams all use these. */
export const STAR_COLORS = {
  /** `hidden`: up, but outshone by the blue sky of the day. */
  now: { up: '#ffcf70', hidden: '#b4c6dc', below: '#5f7fe0' },
  night: { seen: '#ffcf70', byDay: '#4f9be8', never: '#8a8f9e' },
  ever: { always: '#ffcf70', sometimes: '#4f9be8', never: '#8a8f9e' },
} as const;
