import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Fiche } from './Fiche'
import { Globe } from './globe'
import { antipode, distance, type Point } from './lib/geo'
import terresUrl from './data/terres.bin?url'
import { chargerFormes, lePlusProche, parId, PAYS, paysAu, type Formes, type Pays } from './lib/pays'
import { hauteur, seLeve } from './lib/soleil'
import { Passeport } from './Passeport'
import { Recherche } from './Recherche'

const km = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 })
const CLE = 'explore-le-monde:visites'
const lireVisites = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(CLE) ?? '{}') } catch { return {} } }

/** Les pays où le Soleil est en train de se lever, du plus proche de l'horizon au plus loin. */
const levers = (date: Date) =>
  PAYS.filter((p) => (p.population ?? 0) > 1e5 && seLeve(date, p.pos))
    .map((p) => ({ p, ecart: Math.abs(hauteur(date, p.pos) - 1) }))
    .sort((a, b) => a.ecart - b.ecart)
    .filter(({ ecart }, i) => i === 0 || ecart < 7)
    .map(({ p }) => p)

const auHasard = (sauf?: Pays) => { const l = PAYS.filter((p) => p !== sauf && p.lieux.length > 1); return l[Math.floor(Math.random() * l.length)] }
const duHash = () => parId.get(location.hash.slice(1).toUpperCase())

async function chargerTerres() {
  const r = await fetch(terresUrl)
  if (!r.ok) throw new Error('relief introuvable')
  return new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

export function App() {
  const integre = useMemo(() => new URLSearchParams(location.search).has('integre'), [])
  const canvas = useRef<HTMLCanvasElement>(null)
  const globe = useRef<Globe | null>(null)
  const formes = useRef<Formes>([])
  const bulle = useRef<HTMLDivElement>(null)
  const [accueil] = useState(() => (duHash() ? null : levers(new Date())[0] ?? null))
  const [pays, setPays] = useState<Pays>(() => duHash() ?? accueil ?? PAYS[0])
  const precedent = useRef<Pays | null>(null)
  const [annonce, setAnnonce] = useState('')
  const [decalage, setDecalage] = useState(0)
  const [maintenant, setMaintenant] = useState(() => Date.now())
  const [visites, setVisites] = useState(lireVisites)
  const [ouvert, setOuvert] = useState<'recherche' | 'passeport' | null>(null)
  const [erreur, setErreur] = useState('')
  const date = useMemo(() => new Date(maintenant + decalage * 36e5), [maintenant, decalage])

  const choisir = useCallback((p: Pays) => { setOuvert(null); setPays(p) }, [])

  useEffect(() => {
    let g: Globe
    try {
      g = new Globe(canvas.current!, {
        choisir,
        survoler: (p, x, y) => {
          const b = bulle.current!
          b.hidden = !p
          if (p) { b.textContent = p.nom; b.style.translate = `${x + 16}px ${y + 12}px` }
        },
      })
    } catch {
      setErreur('Votre navigateur ne peut pas afficher le globe 3D. Les fiches des pays restent disponibles.')
      return
    }
    globe.current = g
    const cadrer = () => {
      const l = innerWidth, h = innerHeight
      if (integre) g.taille(l, h, { x: l / 2, y: h / 2, r: Math.min(l, h) * 0.36 })
      else if (l >= 900) { const x = (l - 440) / 2; g.taille(l, h, { x, y: h * 0.465, r: Math.min(x * 0.74, h * 0.315) }) }
      else g.taille(l, h, { x: l / 2, y: 76 + h * 0.22, r: Math.min(l * 0.37, h * 0.195) })
    }
    cadrer()
    addEventListener('resize', cadrer)
    document.fonts?.load('800 40px "Bricolage Grotesque"').then(cadrer, () => {})
    chargerTerres().then((t) => g.poser(t)).then(chargerFormes).then((f) => { formes.current = g.formes = f }).catch(() => setErreur('La carte n’a pas pu se charger. Vérifiez la connexion, puis rechargez la page.'))
    return () => { removeEventListener('resize', cadrer); g.detruire(); globe.current = null }
  }, [choisir, integre])

  useEffect(() => {
    const avant = precedent.current
    globe.current?.aller(pays, avant)
    if (avant && avant !== pays) {
      setAnnonce(`${avant.nom} – ${pays.nom} : ${km.format(distance(avant.pos, pays.pos))} km`)
      history.replaceState(null, '', `#${pays.id}`)
    } else if (pays === accueil) setAnnonce(`En ce moment, le soleil se lève : ${pays.nom}`)
    document.title = `${pays.nom}, Explore le Monde`
    precedent.current = pays
  }, [pays, accueil])

  useEffect(() => { globe.current?.heure(date) }, [date, pays])
  useEffect(() => { globe.current?.visites(new Set(Object.keys(visites))) }, [visites])
  useEffect(() => { const t = setInterval(() => setMaintenant(Date.now()), 15000); return () => clearInterval(t) }, [])
  useEffect(() => { const f = () => { const p = duHash(); if (p) setPays(p) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => {
    if (!integre || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setPays((p) => auHasard(p)), 7000)
    return () => clearInterval(t)
  }, [integre])

  const tamponner = () => setVisites((v) => {
    const suite = { ...v }
    if (suite[pays.id]) delete suite[pays.id]
    else suite[pays.id] = new Date().toISOString()
    try { localStorage.setItem(CLE, JSON.stringify(suite)) } catch { /* navigation privée : le passeport dure le temps de la visite */ }
    return suite
  })
  const creuser = () => {
    const a = antipode(pays.pos)
    globe.current?.creuser(pays.pos, a)
    const ici = paysAu(formes.current, a, 60), pres = lePlusProche(a)
    setAnnonce(ici ? `En creusant tout droit, vous sortez ici : ${ici.nom}` : `En creusant tout droit, vous sortez en pleine nature ou en mer, à ${km.format(pres.km)} km de la capitale la plus proche (${pres.pays.capitale ?? pres.pays.nom})`)
  }
  const [rang, setRang] = useState(0)
  const suivreSoleil = () => {
    const l = levers(date).filter((p) => p !== pays), p = l[rang % l.length]
    setRang(rang + 1)
    if (p) setPays(p)
    else setAnnonce(`Le soleil ne se lève nulle part ailleurs pour le moment. Avancez l’heure pour le suivre.`)
  }

  if (integre) return (
    <a className="integre" href={`./#${pays.id}`} target="_blank" rel="noopener" aria-label="Ouvrir Explore le Monde">
      <canvas ref={canvas} /><div ref={bulle} hidden />
    </a>
  )
  return (
    <>
      <canvas ref={canvas} className="globe" aria-label="Globe 3D : faites-le tourner et touchez un pays. La liste des pays offre le même choix au clavier." role="img" />
      <div ref={bulle} className="bulle verre" hidden aria-hidden="true" />

      <header>
        <p className="marque">Explore le Monde</p>
        <button type="button" className="verre bouton" onClick={() => setOuvert('recherche')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.500 4.500" /></svg>Trouver un pays
        </button>
        <button type="button" className="verre bouton" onClick={() => setOuvert('passeport')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.500" /><circle cx="12" cy="10.500" r="3.200" /><path d="M9 17h6" /></svg>
          Passeport <b>{Object.keys(visites).length}</b>
        </button>
      </header>

      <main>
        <p className="annonce" role="status" key={annonce}>{erreur || annonce}</p>
        <Fiche key={pays.id} pays={pays} date={date} decale={decalage !== 0} visite={visites[pays.id]} tamponner={tamponner} choisir={choisir} montrer={(i: number, p: Point) => globe.current?.montrerLieu(i, p)} />
      </main>

      <div className="dock verre" role="group" aria-label="Voyager">
        <button type="button" onClick={suivreSoleil}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18.500h18M6.500 18.500a5.500 5.500 0 0 1 11 0M12 5v4.500M10 7l2-2 2 2M4.500 11.500 6 13M19.500 11.500 18 13" /></svg><span>Lever du soleil</span></button>
        <button type="button" onClick={creuser}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 2v18M9 17.500l3 3 3-3" /></svg><span>Creuser</span></button>
        <button type="button" onClick={() => setPays((p) => auHasard(p))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.500c5 0 6 10 11 10H21M18 14l3 3-3 3M3 17h3.500c1.700 0 2.900-1.200 3.900-2.700M13.700 9.700c1-1.500 2.100-2.700 3.800-2.700H21M18 4l3 3-3 3" /></svg><span>Au hasard</span></button>
        <label className="temps">
          <span>{decalage === 0 ? 'Maintenant' : `${decalage > 0 ? 'Dans' : 'Il y a'} ${Math.floor(Math.abs(decalage))} h${decalage % 1 ? ' 30' : ''}`}</span>
          <input type="range" min="-12" max="12" step="0.5" value={decalage} onChange={(e) => setDecalage(+e.target.value)} onDoubleClick={() => setDecalage(0)} aria-label="Avancer ou reculer l’heure" />
        </label>
      </div>

      {ouvert === 'recherche' && <Recherche choisir={choisir} fermer={() => setOuvert(null)} visites={visites} />}
      {ouvert === 'passeport' && <Passeport visites={visites} choisir={choisir} fermer={() => setOuvert(null)} />}
    </>
  )
}
