import { marked } from 'marked'

/** Cherche un élément qui doit exister. */
export const query = <T extends HTMLElement>(sel: string, from: ParentNode = document): T => {
  const el = from.querySelector<T>(sel)
  if (!el) throw new Error(`élément absent : ${sel}`)
  return el
}

/** Texte de docs/ (écrit par nous) → page : liens dans un nouvel onglet, tableaux qui défilent sur petit écran. */
export const markdown = (md: string): string =>
  (marked.parse(md, { async: false }) as string).replaceAll('<a href="http', '<a target="_blank" rel="noreferrer" href="http').replaceAll('<table>', '<div class="scroll"><table>').replaceAll('</table>', '</table></div>')

/** Fait enregistrer un texte comme fichier. */
export const download = (name: string, text: string, type: string): void => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
