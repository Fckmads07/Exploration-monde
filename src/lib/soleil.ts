const rad = Math.PI / 180

/** Point de la Terre où le Soleil est au zénith (formule approchée de l'Astronomical Almanac, à 0,01° près). */
export function soleil(date: Date) {
  const j = date.getTime() / 864e5 - 10957.5 // jours depuis le 1er janvier 2000 à midi
  const g = (357.529 + 0.98560028 * j) * rad
  const l = (280.459 + 0.98564736 * j + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const e = 23.439 * rad
  const ascension = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / rad
  const greenwich = (18.697374558 + 24.06570982441908 * j) * 15
  return { lat: Math.asin(Math.sin(e) * Math.sin(l)) / rad, lng: ((((ascension - greenwich) % 360) + 540) % 360) - 180 }
}

/** Hauteur du Soleil au-dessus de l'horizon, en degrés. */
export function hauteur(date: Date, [lng, lat]: [number, number]) {
  const s = soleil(date)
  return Math.asin(Math.sin(lat * rad) * Math.sin(s.lat * rad) + Math.cos(lat * rad) * Math.cos(s.lat * rad) * Math.cos((lng - s.lng) * rad)) / rad
}

export const seLeve = (date: Date, pos: [number, number]) => hauteur(new Date(date.getTime() + 3e5), pos) > hauteur(date, pos)
