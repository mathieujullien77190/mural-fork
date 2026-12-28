import { square } from '../../helpers/state.ts'
import type { SquareProps } from './types.ts'

/** Calibrage de la butée : les gestes, puis le départ, permis seulement quand tout est prêt. */
export const Square = ({ live, calibration: { unplugged, tested, busy }, onUnplug, onLaunch, onClose }: SquareProps) => {
  const go = square(live, unplugged, tested)
  const why = busy ? 'La butée avance…' : 'why' in go ? go.why : 'Prêt. Protecteur posé sur la table, rien d’autre entre lui et la tige.'
  return (
    <>
      <p><b>Calibrer la butée</b></p>
      <ol>
        <li>Affleureuse débranchée. Monte une <b>tige ou un foret de 6 mm</b> à la place de la fraise.</li>
        <li>Avec les boutons, mets la hauteur entre 10 et 15 mm, et la butée entre 70 et 80 mm. Desserre ses molettes.</li>
        <li>Baisse le protecteur <b>jusqu’à la table</b>, il ne doit pas toucher la tige, et serre-le. Pince bleue sur la tige, pince noire sur la vis de la plaque.</li>
        <li>Touche la tige et la plaque avec une clé, les deux à la fois. <b>{tested ? 'Contact vu.' : 'Contact pas encore vu.'}</b></li>
        <li>Enlève la clé. Après : retire la tige et remonte le protecteur.</li>
      </ol>
      <label className="line"><input type="checkbox" checked={unplugged} disabled={busy} onChange={(e) => onUnplug(e.currentTarget.checked)} /> L’affleureuse est débranchée</label>
      <p role="status">{why}</p>
      <div className="pair"><button type="button" className="plain" disabled={busy} onClick={onClose}>Fermer</button><button type="button" disabled={!busy && 'why' in go} onClick={onLaunch}>{busy ? 'Arrêter' : 'Lancer'}</button></div>
    </>
  )
}
