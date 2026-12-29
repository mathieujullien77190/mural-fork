import { useState } from 'react'
import { ROUTER } from '../../../calc/layout.ts'
import { limit, wrong } from '../../helpers/state.ts'
import type { SettingsProps } from './types.ts'

/** Réglages : jusqu'où la fraise peut sortir et rentrer, la page de FluidNC. */
export const Settings = ({ zeroed, trial, limits, onSave, onFluidnc, onClose }: SettingsProps) => {
  const [done, setDone] = useState(zeroed)
  const [high, setHigh] = useState(limits.high === null ? '' : String(limits.high).replace('.', ','))
  const [low, setLow] = useState(limits.low === null ? '' : String(limits.low).replace('.', ','))
  const next = { high: limit(high), low: limit(low) }
  const why = wrong(next)
  const [missing, setMissing] = useState(false)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!why) onSave(done, next)
      }}
    >
      {trial && <p className="hint">Ceci est un essai, sans la machine. La vraie page s’ouvre à l’adresse de la carte.</p>}
      <label className="line"><input type="checkbox" checked={done} onChange={(e) => setDone(e.currentTarget.checked)} /> Zéro de la hauteur fait avec la fraise montée</label>
      <small>Jamais de fraise de plus de {ROUTER.maxBit} mm de diamètre : interdite sur cette affleureuse. L’application ne peut pas la voir.</small>
      <div className="pair even">
        <label>Sortie max, en mm<input type="text" value={high} placeholder="aucune" onInput={(e) => setHigh(e.currentTarget.value)} /></label>
        <label>Rentrée min, en mm<input type="text" value={low} placeholder="aucune" onInput={(e) => setLow(e.currentTarget.value)} /></label>
      </div>
      {why ? <p className="hint" role="alert">{why}</p> : <small>Pointe de la fraise, depuis le dessus de la table. En dessous : avec un moins, −5 par exemple. Vide : toute la course.</small>}
      {!trial && <button type="button" className="plain" onClick={() => void onFluidnc().then((ok) => setMissing(!ok))}>Page de FluidNC</button>}
      {missing && <p className="hint" role="status">Absente de la carte : voir la page Logiciel.</p>}
      <div className="pair"><button type="button" className="plain" onClick={onClose}>Annuler</button><button type="submit" disabled={Boolean(why)}>Enregistrer</button></div>
    </form>
  )
}
