import { geoBounds, geoContains } from 'd3-geo'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import donnees from '../data/pays.json'
import carteUrl from '../data/carte.json?url'
import { distance, type Point } from './geo'

export type Lieu = { nom: string; desc?: string; pos: Point; ville?: boolean; src: string; page: string; auteur: string; licence: string }
export type Pays = {
  id: string; iso: string; num: string; nom: string; officiel: string; natif?: string; region: string; sous: string
  capitale: string | null; pos: Point; centre: Point; superficie: number; population: number | null; annee: number | null
  langues: string[]; monnaies: string[]; tel: string | null; gauche: boolean | null; voisins: string[]; fuseau: string; lieux: Lieu[]
}

export const PAYS = donnees as unknown as Pays[]
export const parId = new Map(PAYS.map((p) => [p.id, p]))
export const REGIONS: Record<string, string> = { Africa: 'Afrique', Americas: 'Amériques', Asia: 'Asie', Europe: 'Europe', Oceania: 'Océanie', Antarctic: 'Terres australes' }

export type Forme = Feature<Polygon | MultiPolygon, { name: string }>
export async function chargerFormes() {
  const r = await fetch(carteUrl)
  if (!r.ok) throw new Error('carte introuvable')
  const topo = (await r.json()) as Topology<{ countries: GeometryCollection<{ name: string }> }>
  const parNum = new Map(PAYS.filter((p) => p.num).map((p) => [+p.num, p]))
  return feature(topo, topo.objects.countries).features.map((f) => {
    const forme = f as Forme
    const pays = parNum.get(+(f.id ?? NaN)) ?? (f.properties.name === 'Kosovo' ? parId.get('UNK') : undefined)
    return { forme, pays, bornes: geoBounds(forme) }
  })
}
export type Formes = Awaited<ReturnType<typeof chargerFormes>>

/** Pays sous un point ; pour les petites îles, la capitale à moins de `rayon` km. */
export function paysAu(formes: Formes, p: Point, rayon = 0) {
  const dedans = formes.find(({ forme, bornes: [[o, s], [e, n]] }) => p[1] >= s && p[1] <= n && (o > e || (p[0] >= o && p[0] <= e)) && geoContains(forme, p))
  if (dedans?.pays) return dedans.pays
  const pres = lePlusProche(p)
  return pres.km <= rayon ? pres.pays : undefined
}
export function lePlusProche(p: Point) {
  return PAYS.reduce((m, pays) => { const km = distance(p, pays.pos); return km < m.km ? { pays, km } : m }, { pays: PAYS[0], km: Infinity })
}
