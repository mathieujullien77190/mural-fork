/**
 * De la pièce cliquée à sa ligne de la page « Achats ».
 * Une règle : pièce, nom du morceau, puis le début des titres où l'acheter. Rien à acheter : liste vide. La première règle qui convient compte.
 */
export type BuyRule = [part: RegExp, unit: RegExp, titles: string[]]
export const ruleFor = (rules: BuyRule[], part: string, label: string): string[] | undefined => rules.find(([p, u]) => p.test(part) && u.test(label))?.[2]

/** Sans le numéro de devant. */
const plain = (title: string) => title.trim().replace(/^\d+\. /, '')
/** Titres d'une page de docs/ où un lien peut mener : lignes de produit, puis chapitres. */
export const buyTitles = (md: string): string[] =>
  [...md.matchAll(/<summary class="buy"><b>(.*?)<\/b>|^## (.+?)\r?$/gm)].map(([, line, chapter]) => plain((line ?? chapter).replace(/<[^>]*>/g, '')))

/** Les liens de la fiche ; sans lien, `none` le dit. */
export const buyCard = (links: { href: string; text: string }[], none: string): HTMLElement => {
  const p = document.createElement('p')
  p.className = links.length ? 'buys' : 'hint'
  p.textContent = links.length ? 'Où l’acheter : ' : none
  p.append(
    ...links.map(({ href, text }) => {
      const a = document.createElement('a')
      a.href = href
      a.textContent = text
      return a
    }),
  )
  return p
}

/** Ouvre, surligne et montre la ligne ou le chapitre demandé dans l'adresse, après la page et une barre. */
export const showLine = (page: HTMLElement, item: string | undefined): void => {
  if (!item) return
  const titleOf = (row: HTMLElement) => row.dataset.buy ?? plain((row.matches('summary') ? row.querySelector('b') : row)?.textContent ?? '')
  const row = [...page.querySelectorAll<HTMLElement>('[data-buy], summary.buy, h2')].find((r) => encodeURIComponent(titleOf(r)) === item)
  if (!row) return
  if (row.parentElement instanceof HTMLDetailsElement) row.parentElement.open = true
  row.classList.add('found')
  row.scrollIntoView({ block: 'center' })
}

/** Liens d'une pièce : chaque titre demandé, retrouvé en entier dans la page `page` de docs/. */
export const buyLinks = (rules: BuyRule[], page: string, titles: string[], part: string, labels: string[]): { href: string; text: string }[] => {
  const wanted = new Set(labels.flatMap((label) => ruleFor(rules, part, label) ?? []))
  return titles.filter((t) => [...wanted].some((w) => t.startsWith(w))).map((t) => ({ href: `#${page}/${encodeURIComponent(t)}`, text: t }))
}
/** Ce qui cloche entre les règles et les pages : morceau sans règle, titre absent ou en double. Pour les contrôles. */
export const buyTrouble = (rules: BuyRule[], titles: string[], pieces: { part: string; label: string }[]): string[] => {
  const mute = pieces.filter(({ part, label }) => !ruleFor(rules, part, label)).map(({ part, label }) => `${part} : ${label} sans règle`)
  const wrong = rules.flatMap(([, , wanted]) => wanted).filter((w) => titles.filter((t) => t.startsWith(w)).length !== 1).map((w) => `« ${w} » : pas une seule ligne`)
  const idle = rules.filter((r) => !pieces.some(({ part, label }) => ruleFor(rules, part, label) === r[2])).map(([p, u]) => `règle jamais utilisée : ${p} ${u}`)
  return [...new Set([...mute, ...wrong, ...idle])]
}
