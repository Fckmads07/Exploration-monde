import { useEffect, useState } from 'react'
import type { Point } from './lib/geo'
import { parId, type Pays } from './lib/pays'
import { hauteur } from './lib/soleil'
import { Tampon } from './Passeport'

const nombre = new Intl.NumberFormat('fr-CA', { maximumSignificantDigits: 3, notation: 'compact', compactDisplay: 'long' })
const entier = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 })
const monnaie = new Intl.DisplayNames('fr', { type: 'currency' })
const CIELS: [number, string][] = [[0, 'Ciel dégagé'], [2, 'Quelques nuages'], [3, 'Couvert'], [48, 'Brouillard'], [57, 'Bruine'], [67, 'Pluie'], [77, 'Neige'], [82, 'Averses'], [86, 'Averses de neige'], [99, 'Orage']]
const LUMIERE = (h: number) => (h > 6 ? 'en plein jour' : h > -0.8 ? 'soleil à l’horizon' : h > -12 ? 'au crépuscule' : 'en pleine nuit')

type Meteo = { temperature_2m: number; weather_code: number; wind_speed_10m: number }

type Props = { pays: Pays; date: Date; decale: boolean; visite?: string; tamponner: () => void; choisir: (p: Pays) => void; montrer: (i: number, p: Point) => void }

export function Fiche({ pays, date, decale, visite, tamponner, choisir, montrer }: Props) {
  const [meteo, setMeteo] = useState<Meteo | null | undefined>()
  useEffect(() => {
    const fin = new AbortController()
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pays.pos[1]}&longitude=${pays.pos[0]}&current=temperature_2m,weather_code,wind_speed_10m`, { signal: fin.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((r) => setMeteo(r.current), () => fin.signal.aborted || setMeteo(null))
    return () => fin.abort()
  }, [pays])

  const h = hauteur(date, pays.pos)
  const heure = new Intl.DateTimeFormat('fr-CA', { timeZone: pays.fuseau, weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(date)
  const voisins = pays.voisins.map((v) => parId.get(v)).filter((p) => p !== undefined)
  const faits: [string, string][] = [
    ['Capitale', pays.capitale ?? 'Aucune'],
    ['Population', pays.population ? nombre.format(pays.population) : 'Aucun habitant permanent'],
    ['Superficie', `${pays.superficie < 10 ? pays.superficie : entier.format(pays.superficie)} km²`],
    ['Langues', pays.langues.join(', ') || 'Aucune langue officielle'],
    ['Monnaie', pays.monnaies.map((m) => monnaie.of(m)).join(', ') || 'Aucune'],
    ['Téléphone', pays.tel ?? 'Aucun indicatif'],
    ...(pays.gauche === null ? [] : [['Sur la route', pays.gauche ? 'On roule à gauche' : 'On roule à droite'] as [string, string]]),
  ]
  return (
    <article className="fiche verre">
      <div className="titre">
        <img src={`https://flagcdn.com/${pays.iso.toLowerCase()}.svg`} alt={`Drapeau : ${pays.nom}`} width="66" height="44" />
        <div><h1>{pays.nom}</h1>{pays.officiel !== pays.nom && <p>{pays.officiel}</p>}</div>
      </div>

      <p className="ciel"><b>{heure}</b><span>{LUMIERE(h)}</span></p>
      <p className="meteo">{meteo === undefined ? 'Météo en route…' : meteo === null ? 'La météo ne répond pas pour le moment.'
        : <>{decale && 'En ce moment : '}<b>{Math.round(meteo.temperature_2m)} °C</b>, {(CIELS.find(([c]) => meteo.weather_code <= c)?.[1] ?? 'ciel inconnu').toLowerCase()}, vent {Math.round(meteo.wind_speed_10m)} km/h</>}</p>

      <button type="button" className="tamponner" aria-pressed={!!visite} onClick={tamponner}>
        {visite ? <><Tampon pays={pays} date={visite} /><span>Retirer le tampon</span></> : 'J’y suis allé, tamponner'}
      </button>

      {pays.lieux.length > 0 && <section>
        <h2>{pays.lieux[0].ville ? 'À voir' : 'À voir, au patrimoine mondial'}</h2>
        <ul className="lieux">
          {pays.lieux.map((l, i) => (
            <li key={l.src}>
              <button type="button" onClick={() => montrer(i, l.pos)} aria-label={`Montrer ${l.nom} sur le globe`}>
                <img src={l.src} alt="" loading="lazy" />
                <span><b>{l.nom}</b>{l.desc && <small>{l.desc}</small>}</span>
              </button>
              <a href={l.page} target="_blank" rel="noopener">Photo : {l.auteur}, {l.licence}</a>
            </li>
          ))}
        </ul>
      </section>}

      <dl>{faits.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>

      <section>
        <h2>{voisins.length ? 'Passer la frontière' : 'Aucune frontière terrestre'}</h2>
        {voisins.length > 0 && <div className="voisins">{voisins.map((v) => <button type="button" key={v.id} onClick={() => choisir(v)}>{v.nom}</button>)}</div>}
      </section>
      <p className="sources">Données : <a href="https://www.wikidata.org">Wikidata</a>, <a href="https://data.worldbank.org">Banque mondiale</a>{pays.annee ? ` (${pays.annee})` : ''}, <a href="https://github.com/mledoze/countries">mledoze/countries</a>. Météo : <a href="https://open-meteo.com">Open-Meteo</a>. Carte : Natural Earth.</p>
    </article>
  )
}
