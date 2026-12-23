import { useMemo, useState } from 'react'
import { Dialogue } from './Dialogue'
import { PAYS, REGIONS, type Pays } from './lib/pays'

const plat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function Recherche({ choisir, fermer, visites }: { choisir: (p: Pays) => void; fermer: () => void; visites: Record<string, string> }) {
  const [q, setQ] = useState('')
  const [region, setRegion] = useState('')
  const liste = useMemo(() => {
    const m = plat(q.trim())
    return PAYS.filter((p) => (!region || p.region === region) && (!m || [p.nom, p.capitale ?? '', p.natif ?? ''].some((s) => plat(s).includes(m))))
      .sort((a, b) => Number(plat(b.nom).startsWith(m)) - Number(plat(a.nom).startsWith(m)))
  }, [q, region])
  return (
    <Dialogue titre="Trouver un pays" fermer={fermer}>
      <form onSubmit={(e) => { e.preventDefault(); if (liste[0]) choisir(liste[0]) }}>
        <input type="search" autoFocus placeholder="Un pays ou une capitale" aria-label="Un pays ou une capitale" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <div className="regions" role="group" aria-label="Région">
        {[['', 'Partout'], ...Object.entries(REGIONS)].map(([id, nom]) => <button type="button" key={id} aria-pressed={region === id} onClick={() => setRegion(id)}>{nom}</button>)}
      </div>
      {liste.length === 0 && <p>Aucun pays ne correspond. Essayez le nom de la capitale.</p>}
      <ul className="liste">
        {liste.map((p) => (
          <li key={p.id}><button type="button" onClick={() => choisir(p)}>
            <img src={`https://flagcdn.com/${p.iso.toLowerCase()}.svg`} alt="" loading="lazy" width="36" height="24" />
            <span><b>{p.nom}</b><small>{p.capitale ?? 'Sans capitale'}{visites[p.id] ? ', visité' : ''}</small></span>
          </button></li>
        ))}
      </ul>
    </Dialogue>
  )
}
