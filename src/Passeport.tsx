import { Dialogue } from './Dialogue'
import { parId, PAYS, type Pays } from './lib/pays'

const ENCRES = ['#8fd0ff', '#ff9d7a', '#8be3bd', '#ffd27a', '#e3b2ff']
const jour = new Intl.DateTimeFormat('fr-CA', { day: '2-digit', month: 'short', year: 'numeric' })

/** Chaque pays a son tampon : la forme, l'encre et l'inclinaison viennent de son code. */
export function Tampon({ pays, date }: { pays: Pays; date: string }) {
  const n = [...pays.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)
  const encre = ENCRES[n % 5], nom = (pays.natif ?? pays.nom).toUpperCase(), forme = n % 4
  const cadre = (m: number) => [
    <circle key={m} cx="100" cy="75" r={70 - m} />,
    <rect key={m} x={8 + m} y={18 + m} width={184 - 2 * m} height={114 - 2 * m} rx={16 - m} />,
    <ellipse key={m} cx="100" cy="75" rx={94 - m} ry={62 - m} />,
    <path key={m} d={`M${50 + m / 2} ${8 + m}h${100 - m}L${194 - m} 75 ${150 - m / 2} ${142 - m}H${50 + m / 2}L${6 + m} 75Z`} />,
  ][forme]
  return (
    <svg className="tampon" viewBox="0 0 200 150" style={{ color: encre, rotate: `${(n % 17) - 8}deg` }} role="img" aria-label={`Tampon : ${pays.nom}, ${jour.format(new Date(date))}`}>
      <g fill="none" stroke="currentColor" strokeWidth="3">{cadre(0)}<g strokeWidth="1.2">{cadre(7)}</g></g>
      <g fill="currentColor" textAnchor="middle">
        <text x="100" y="54" fontSize="12">{pays.capitale ?? pays.nom}</text>
        <text x="100" y="83" fontSize="24" fontWeight="800" textLength={nom.length > 7 ? 122 : undefined} lengthAdjust="spacingAndGlyphs">{nom}</text>
        <text x="100" y="105" fontSize="13">{jour.format(new Date(date))}</text>
      </g>
    </svg>
  )
}

export function Passeport({ visites, choisir, fermer }: { visites: Record<string, string>; choisir: (p: Pays) => void; fermer: () => void }) {
  const liste = Object.entries(visites).flatMap(([id, date]) => { const p = parId.get(id); return p ? [{ p, date }] : [] }).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <Dialogue titre="Mon passeport" fermer={fermer}>
      <p>{liste.length === 0 ? 'Votre passeport est vide. Ouvrez un pays où vous êtes allé et tamponnez-le.' : `${liste.length} sur ${PAYS.length} pays et territoires. Ils sont en vert sur le globe.`}</p>
      <ul className="tampons">{liste.map(({ p, date }) => <li key={p.id}><button type="button" onClick={() => choisir(p)}><Tampon pays={p} date={date} /></button></li>)}</ul>
    </Dialogue>
  )
}
