interface Row {
  id: string
  label: string
}
interface Options {
  host: HTMLElement
  groups: { title: string; items: Row[] }[]
  show: (id: string, on: boolean) => void
  /** Ajoute un bouton « Voir », qui remontre la pièce au besoin. */
  onView?: (id: string) => void
}

/** Liste des pièces à cocher, par groupes : une par une, ou tout le groupe d'un coup. */
export const createPartsList = ({ host, groups, show, onView }: Options): void => {
  for (const { title, items } of groups) {
    const h = document.createElement('h2')
    h.textContent = title
    const all = document.createElement('button')
    all.type = 'button'
    h.append(all)
    host.append(h)
    const boxes: HTMLInputElement[] = []
    const refresh = () => {
      all.textContent = boxes.some((b) => b.checked) ? 'Tout cacher' : 'Tout montrer'
    }
    const set = (i: number, on: boolean) => {
      boxes[i].checked = on
      show(items[i].id, on)
    }
    items.forEach((item, i) => {
      const row = document.createElement('label')
      row.className = 'item'
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.value = item.id
      input.checked = true
      input.addEventListener('change', () => {
        show(item.id, input.checked)
        refresh()
      })
      boxes.push(input)
      row.append(input, item.label)
      if (onView) {
        const see = document.createElement('button')
        see.type = 'button'
        see.textContent = 'Voir'
        see.setAttribute('aria-label', `Voir ${item.label}`)
        see.addEventListener('click', (e) => {
          e.preventDefault() // sinon le clic décoche la case
          if (!input.checked) set(i, true)
          refresh()
          onView(item.id)
        })
        row.append(see)
      }
      host.append(row)
    })
    all.addEventListener('click', () => {
      const on = !boxes.some((b) => b.checked)
      items.forEach((_, i) => set(i, on))
      refresh()
    })
    refresh()
  }
}
