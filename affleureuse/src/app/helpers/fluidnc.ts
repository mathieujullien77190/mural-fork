import { FLUIDNC } from '../constants.ts'

/** Ouvre la page de FluidNC à la place de l'application. La carte ne sait afficher que son accueil et fait télécharger le reste : on lit donc le fichier, puis on l'écrit dans la page. */
export const openFluidnc = async (): Promise<boolean> => {
  const answer = await fetch(FLUIDNC).catch(() => null)
  const text = answer?.ok ? await answer.text() : ''
  // sans ce fichier, la carte répond par une page de renvoi
  if (text.length < 20000) return false
  document.open()
  document.write(text)
  document.close()
  return true
}
