import { useState } from 'react'
import { TOOLS } from '../../constants.ts'
import type { SettingsProps } from './types.ts'

/** Réglages : la fraise montée, le calibrage de la butée, la page de FluidNC. */
export const Settings = ({ tool, zeroed, trial, onSave, onSquare, onFluidnc, onClose }: SettingsProps) => {
  const [label, setLabel] = useState(tool.label)
  const [done, setDone] = useState(zeroed)
  const [missing, setMissing] = useState(false)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSave(TOOLS.find((t) => t.label === label) ?? tool, done)
      }}
    >
      {trial && <p className="hint">Ceci est un essai, sans la machine. La vraie page s’ouvre à l’adresse de la carte.</p>}
      <label>Fraise montée
        <select
          value={label}
          onChange={(e) => {
            setLabel(e.currentTarget.value)
            setDone(false)
          }}
        >
          {TOOLS.map((t) => <option key={t.label}>{t.label}</option>)}
        </select>
        <small>Sert à ne pas laisser la fraise toucher la butée.</small>
      </label>
      <label className="line"><input type="checkbox" checked={done} onChange={(e) => setDone(e.currentTarget.checked)} /> Zéro de la hauteur fait avec cette fraise</label>
      <button type="button" className="plain" onClick={onSquare}>Calibrer la butée</button>
      {!trial && <button type="button" className="plain" onClick={() => void onFluidnc().then((ok) => setMissing(!ok))}>Page de FluidNC</button>}
      {missing && <p className="hint" role="status">Absente de la carte : voir la page Logiciel.</p>}
      <div className="pair"><button type="button" className="plain" onClick={onClose}>Annuler</button><button type="submit">Enregistrer</button></div>
    </form>
  )
}
