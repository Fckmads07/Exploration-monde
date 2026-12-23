import { useEffect, useRef, type ReactNode } from 'react'

export function Dialogue({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!d.current!.open) d.current!.showModal() }, [])
  return (
    <dialog ref={d} className="verre" aria-label={titre} onClose={fermer} onClick={(e) => e.target === d.current && d.current.close()}>
      <div className="dialogue">
        <div className="tete"><h2>{titre}</h2><button type="button" className="rond" aria-label="Fermer" onClick={() => d.current!.close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
        {children}
      </div>
    </dialog>
  )
}
