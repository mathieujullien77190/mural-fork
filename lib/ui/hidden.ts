interface Options<K> {
  /** Où s'affiche la liste ; masqué quand elle est vide. */
  box: HTMLElement
  label: (item: K) => string
  show: (item: K, on: boolean) => void
}

/** Éléments cachés un par un, avec la liste pour les remontrer. */
export const createHidden = <K>({ box, label, show }: Options<K>) => {
  const items: K[] = []
  const button = (text: string, onClick: () => void) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    b.addEventListener('click', onClick)
    return b
  }
  const list = () => {
    box.hidden = !items.length
    const h = document.createElement('h2')
    h.textContent = `Cachés (${items.length})`
    h.append(
      button('Tout remontrer', () => {
        for (const item of items.splice(0)) show(item, true)
        list()
      }),
    )
    const rows = items.map((item) => {
      const row = document.createElement('div')
      row.className = 'hidden-item'
      const name = document.createElement('span')
      name.textContent = label(item)
      const back = button('Montrer', () => restore(item))
      back.setAttribute('aria-label', `Montrer ${label(item)}`)
      row.append(name, back)
      return row
    })
    box.replaceChildren(h, ...rows)
  }
  const restore = (item: K) => {
    const i = items.indexOf(item)
    if (i < 0) return
    items.splice(i, 1)
    show(item, true)
    list()
  }
  return {
    hide: (item: K) => {
      if (items.includes(item)) return
      items.push(item)
      show(item, false)
      list()
    },
    restore,
    /** Cache à nouveau tout ce qui l'était, sur une vue refaite. */
    reapply: () => items.forEach((item) => show(item, false)),
  }
}
