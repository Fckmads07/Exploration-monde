// Calcule une fois le relief des pays, pour que le navigateur n'ait qu'à l'afficher : npm run terres
// Format, compressé en gzip : [nombre de sommets, nombre d'index] en Uint32, puis sommets Int16 ×4 (x, y, z / 30000, rang du pays), puis index Uint32.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { feature } from 'topojson-client'
import { presimplify, quantile, simplify } from 'topojson-simplify'
import * as THREE from 'three'

globalThis.window = { THREE }
const { default: Relief } = await import('three-conic-polygon-geometry')
const racine = new URL('..', import.meta.url)
const pays = JSON.parse(readFileSync(new URL('src/data/pays.json', racine)))
const atlas = presimplify(JSON.parse(readFileSync(new URL('node_modules/world-atlas/countries-50m.json', racine))))
const topo = simplify(atlas, quantile(atlas, 0.6))
const rang = new Map(pays.flatMap((p, i) => (p.num ? [[+p.num, i]] : [])))
const kosovo = pays.findIndex((p) => p.id === 'UNK')

const sommets = [], index = []
for (const f of feature(topo, topo.objects.countries).features) {
  const i = rang.get(+(f.id ?? NaN)) ?? (f.properties.name === 'Kosovo' ? kosovo : 255)
  for (const p of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) {
    const g = new Relief(p, 1.002, 1.02, false, true, true, 8), { array } = g.attributes.position, vus = new Map(), lien = []
    for (let k = 0; k < array.length; k += 3) {
      const q = [0, 1, 2].map((d) => Math.round(array[k + d] * 30000)), cle = q.join()
      if (!vus.has(cle)) { vus.set(cle, sommets.length / 4); sommets.push(...q, i) }
      lien.push(vus.get(cle))
    }
    for (let t = 0; t < g.index.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((d) => lien[g.index.array[t + d]])
      if (a !== b && b !== c && a !== c) index.push(a, b, c)
    }
  }
}
// La même carte, à plat, pour savoir quel pays est sous le curseur
const arcs = topo.arcs.map((a) => a.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]))
writeFileSync(new URL('src/data/carte.json', racine), JSON.stringify({ type: 'Topology', arcs, objects: { countries: topo.objects.countries } }))
const sortie = gzipSync(Buffer.concat([Uint32Array.of(sommets.length / 4, index.length), Int16Array.from(sommets), Uint32Array.from(index)].map((a) => Buffer.from(a.buffer))), { level: 9 })
writeFileSync(new URL('src/data/terres.bin', racine), sortie)
console.log(sommets.length / 4, 'sommets,', index.length / 3, 'triangles,', Math.round(sortie.length / 1024), 'Ko')
