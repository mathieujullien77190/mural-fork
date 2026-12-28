/** Montre sur la vue 3D ce qui l'empêche de marcher : sur un téléphone, il n'y a pas de console pour le lire. */
export const watchTrouble = (view: HTMLElement): void => {
  const box = document.createElement('p')
  box.className = 'trouble'
  box.setAttribute('role', 'alert')
  box.hidden = true
  view.append(box)
  const show = (text: string) => {
    box.textContent = text
    box.hidden = false
  }
  const failed = (reason: unknown) => show(`La vue 3D a un problème : ${reason instanceof Error ? reason.message : String(reason)}`)
  addEventListener('error', (e) => {
    // le navigateur signale ainsi un simple retard de mise en page
    if (!e.message.startsWith('ResizeObserver')) failed(e.error ?? e.message)
  })
  addEventListener('unhandledrejection', (e) => failed(e.reason))
  // ces événements ne remontent pas : on les prend à la descente
  view.addEventListener('webglcontextlost', () => show('Le téléphone a coupé la 3D, sans doute par manque de mémoire. Ferme d’autres onglets, puis recharge la page.'), true)
  view.addEventListener('webglcontextrestored', () => (box.hidden = true), true)
}
