import { square } from '../../helpers/state.ts'
import type { SquareProps } from './types.ts'

/** Calibrage de la butée : les gestes, puis le départ, permis seulement quand tout est prêt. */
export const Square = ({ live, calibration: { unplugged, tested, busy }, onUnplug, onLaunch, onClose }: SquareProps) => {
  const go = square(live, unplugged, tested)
  const why = busy ? 'La butée avance…' : 'why' in go ? go.why : 'Prêt. Plaque bien à plat contre la butée, doigts sur ses bords.'
  return (
    <>
      <p><b>Calibrer la butée</b></p>
      <ol>
        <li>Affleureuse débranchée. Monte une <b>tige ou un foret de 6 mm</b> à la place de la fraise. Remonte le protecteur tout en haut.</li>
        <li>Avec les boutons, mets la hauteur entre 10 et 15 mm, et la butée entre 10 et 25 mm. Desserre ses molettes.</li>
        <li>Pince bleue sur la tige, pince noire sur le coin plié de la plaque.</li>
        <li>Touche la tige avec la plaque. <b>{tested ? 'Contact vu.' : 'Contact pas encore vu.'}</b></li>
        <li>Pose la plaque debout sur la table, <b>face lisse contre la butée</b>, devant la tige. Tiens-la par ses bords.</li>
      </ol>
      <label className="line"><input type="checkbox" checked={unplugged} disabled={busy} onChange={(e) => onUnplug(e.currentTarget.checked)} /> L’affleureuse est débranchée</label>
      <p role="status">{why}</p>
      <div className="pair"><button type="button" className="plain" disabled={busy} onClick={onClose}>Fermer</button><button type="button" disabled={!busy && 'why' in go} onClick={onLaunch}>{busy ? 'Arrêter' : 'Lancer'}</button></div>
    </>
  )
}
