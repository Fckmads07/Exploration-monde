// Rassemble les données publiques dans src/data/pays.json. À relancer pour les mettre à jour : npm run donnees
import { writeFile } from 'node:fs/promises'

const UA = { 'User-Agent': 'explore-le-monde-data/1.0', Accept: 'application/json' }
const lire = async (url, options = {}, essais = 3) => {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(65000), ...options })
      if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 90)}`)
      return await r.json()
    } catch (e) {
      if (i === essais) throw e
      await new Promise((f) => setTimeout(f, 3000 * i))
    }
  }
}
const sparql = async (q) =>
  (await lire('https://query.wikidata.org/sparql', {
    method: 'POST',
    headers: { ...UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ query: q }),
  })).results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])))
const point = (wkt) => wkt?.match(/-?[\d.]+(?:E-?\d+)?/g)?.map(Number) // [longitude, latitude]
const fichier = (url) => decodeURIComponent(url.split('/').pop()).replaceAll('_', ' ')
const noms = new Intl.DisplayNames('fr', { type: 'language' })
const arrondi = (p) => p.map((n) => Math.round(n * 1000) / 1000)

const [base, banque, fiches, lieux] = await Promise.all([
  lire('https://raw.githubusercontent.com/mledoze/countries/master/dist/countries.json'),
  lire('https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&mrnev=1&per_page=400'),
  sparql(`SELECT ?iso ?pop ?capLabel ?coord ?img ?cote WHERE {
    ?c wdt:P297 ?iso.
    OPTIONAL { ?c wdt:P1082 ?pop }
    OPTIONAL { ?c wdt:P1622 ?cote }
    OPTIONAL { ?c wdt:P36 ?cap. ?cap wdt:P625 ?coord. OPTIONAL { ?cap wdt:P18 ?img } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". } }`),
  // L'ordre écrit est gardé : l'optimiseur de Wikidata part sinon de tous les libellés français et n'aboutit pas.
  sparql(`SELECT ?iso ?nom ?coord ?img ?liens ?desc WHERE {
    hint:Query hint:optimizer "None".
    ?s wdt:P757 ?id. ?s wdt:P18 ?img. ?s wdt:P625 ?coord. ?s wikibase:sitelinks ?liens. ?s wdt:P17 ?c. ?c wdt:P297 ?iso.
    ?s rdfs:label ?nom. FILTER(LANG(?nom) = "fr")
    OPTIONAL { ?s schema:description ?desc. FILTER(LANG(?desc) = "fr") } }`),
])
const parIso = Object.groupBy(fiches, (f) => f.iso)
const pop = new Map(banque[1].filter((l) => l.value).map((l) => [l.countryiso3code, [l.value, +l.date]]))
const lieuxPar = {}
for (const l of lieux.sort((a, b) => b.liens - a.liens)) {
  const liste = (lieuxPar[l.iso] ??= [])
  if (liste.length < 6 && !liste.some((x) => x.nom === l.nom))
    liste.push({ nom: l.nom, desc: l.desc, pos: arrondi(point(l.coord)), photo: fichier(l.img) })
}

const pays = base
  .filter((p) => p.cca3 !== 'ATA' && p.cca3 !== 'BVT' && p.cca3 !== 'HMD')
  .map((p) => {
    const f = parIso[p.cca2] ?? []
    // Plusieurs capitales possibles : on garde celle que la liste principale nomme en premier.
    const cap = f.find((x) => x.coord && p.capital?.[0] === x.capLabel) ?? f.find((x) => x.coord)
    const habitants = pop.get(p.cca3 === 'UNK' ? 'XKX' : p.cca3) ?? (f[0]?.pop ? [+f[0].pop, null] : null)
    return {
      id: p.cca3, iso: p.cca2, num: p.ccn3, nom: p.cca3 === 'ALA' ? 'Åland' : p.translations.fra?.common ?? p.name.common,
      officiel: p.translations.fra?.official ?? p.name.official, natif: Object.values(p.name.native ?? {})[0]?.common,
      region: p.region, sous: p.subregion, capitale: p.capital?.[0] ? (/^Q\d+$/.test(cap?.capLabel ?? 'Q0') ? p.capital[0] : cap.capLabel) : null,
      pos: arrondi(cap ? point(cap.coord) : [p.latlng[1], p.latlng[0]]), centre: [p.latlng[1], p.latlng[0]],
      superficie: p.area, population: habitants?.[0] ?? null, annee: habitants?.[1] ?? null,
      langues: Object.entries(p.languages ?? {}).map(([c, anglais]) => { const f = noms.of(c); return f === c ? anglais : f }), monnaies: Object.keys(p.currencies ?? {}),
      tel: p.idd?.root ? p.idd.root + (p.idd.suffixes?.length === 1 ? p.idd.suffixes[0] : '') : null,
      gauche: f.some((x) => x.cote) ? f.some((x) => x.cote?.endsWith('Q11920728')) : null, voisins: p.borders,
      lieux: lieuxPar[p.cca2] ?? (cap?.img ? [{ nom: cap.capLabel, desc: 'Capitale', pos: arrondi(point(cap.coord)), photo: fichier(cap.img), ville: true }] : []),
    }
  })

// Fuseau horaire de chaque capitale
for (let i = 0; i < pays.length; i += 60) {
  const lot = pays.slice(i, i + 60)
  const r = await lire(`https://api.open-meteo.com/v1/forecast?latitude=${lot.map((p) => p.pos[1])}&longitude=${lot.map((p) => p.pos[0])}&timezone=auto&current=is_day&forecast_days=1`)
  lot.forEach((p, j) => (p.fuseau = r[j].timezone))
}

// Auteur et licence de chaque photo : Wikimedia Commons demande de les citer
const photos = [...new Set(pays.flatMap((p) => p.lieux.map((l) => l.photo)))]
const credits = {}
const lots = Array.from({ length: Math.ceil(photos.length / 50) }, (_, i) => photos.slice(i * 50, i * 50 + 50))
const texte = (h) => h?.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replaceAll('&nbsp;', ' ').replace(/&#0?39;/g, "'").replaceAll('&quot;', '"').replace(/\s+/g, ' ').replace(/^No machine-readable author provided\. (.+?) assumed.*$/, '$1').trim()
// Un lot à la fois, avec une pause : Commons limite le débit.
for (const lot of lots) {
  const r = await lire('https://commons.wikimedia.org/w/api.php', {
    method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '640', iiextmetadatafilter: 'Artist|LicenseShortName', titles: lot.map((f) => 'File:' + f).join('|') }),
  })
  const vrai = new Map((r.query.normalized ?? []).map((n) => [n.to, n.from]))
  for (const p of r.query.pages) {
    const i = p.imageinfo?.[0]
    if (i?.thumburl) credits[(vrai.get(p.title) ?? p.title).slice(5)] = { src: i.thumburl, page: i.descriptionurl, auteur: texte(i.extmetadata?.Artist?.value)?.slice(0, 70) || 'Auteur inconnu', licence: i.extmetadata?.LicenseShortName?.value ?? '' }
  }
  await new Promise((f) => setTimeout(f, 1200))
}
for (const p of pays) p.lieux = p.lieux.filter((l) => credits[l.photo]).map(({ photo, ...l }) => ({ ...l, ...credits[photo] }))

const manque = (cle) => pays.filter((p) => p[cle] == null || p[cle].length === 0).map((p) => p.id).join(' ')
console.log(pays.length, 'pays et territoires,', pays.flatMap((p) => p.lieux).length, 'lieux')
for (const c of ['capitale', 'population', 'fuseau', 'langues', 'lieux', 'superficie']) console.log('sans', c, ':', manque(c))
pays.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')) // terres.bin désigne les pays par leur rang : relancer npm run terres ensuite
await writeFile(new URL('../src/data/pays.json', import.meta.url), JSON.stringify(pays))
