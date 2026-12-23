export type Point = [number, number] // [longitude, latitude]
const rad = Math.PI / 180

/** Distance en km à vol d'oiseau. */
export function distance(a: Point, b: Point) {
  const h = Math.sin(((b[1] - a[1]) * rad) / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(((b[0] - a[0]) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export const antipode = ([lng, lat]: Point): Point => [lng > 0 ? lng - 180 : lng + 180, -lat]
