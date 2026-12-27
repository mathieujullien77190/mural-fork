import { EXAMPLES, loadExample, readPhoto, readSvg, type Drawing } from '../drawing/index.ts'
import { query } from './dom.ts'

/** Menu des exemples et choix d'un fichier ; à poser dans la page avant `createSource`. */
export const sourceHtml = `<label class="field">Dessin<select data-source="example">${EXAMPLES.map((n) => `<option>${n}</option>`).join('')}<option value="" hidden>Ton fichier</option></select></label>
    <label class="field">Ton SVG ou ta photo (ou glisse-la sur le mur)<input data-source="file" type="file" accept=".svg,image/*" /></label>`

interface Options {
  /** Zone où l'on peut glisser un fichier. */
  drop: HTMLElement
  /** Faux : les fichiers glissés sont ignorés. */
  active: () => boolean
  /** Écart des hachures d'une photo, en part de la largeur. */
  pitch: () => number
  onDrawing: (d: Drawing) => void
  onError: (message: string) => void
}

/** D'où vient le dessin : exemple, SVG ou photo. */
export const createSource = (host: HTMLElement, o: Options) => {
  const $ = <T extends HTMLElement>(name: string) => query<T>(`[data-source="${name}"]`, host)
  const [example, file] = [$<HTMLSelectElement>('example'), $<HTMLInputElement>('file')]
  let drawing: Drawing | null = null
  let photo: Blob | null = null // gardée : ses hachures dépendent de la taille du dessin
  let asked = 0 // numéro du dernier dessin demandé
  /** Change de dessin ; si un autre a été demandé entre-temps, celui-ci est oublié. */
  const load = async (read: () => Drawing | Promise<Drawing>): Promise<boolean> => {
    const turn = ++asked
    try {
      const next = await read()
      if (turn !== asked) return false
      drawing = next
      o.onDrawing(next)
      return true
    } catch (err) {
      console.error(err)
      if (turn === asked) o.onError(err instanceof Error ? err.message : 'Fichier illisible.')
      return false
    }
  }
  /** La taille a changé : photo relue avec ses hachures à la bonne échelle, ou même dessin reposé. */
  const refresh = () => {
    const f = photo
    if (f) void load(() => readPhoto(f, o.pitch()))
    else if (drawing) o.onDrawing(drawing)
  }
  const loadFile = async (f: File | undefined) => {
    if (!f) return
    const isSvg = f.type === 'image/svg+xml' || /\.svg$/i.test(f.name)
    if (!(await load(async () => (isSvg ? readSvg(await f.text()) : readPhoto(f, o.pitch()))))) return
    photo = isSvg ? null : f
    example.value = ''
    if (photo) refresh() // hachures refaites à la taille trouvée
  }
  const choose = async () => {
    const name = example.value
    if (await load(() => loadExample(name))) photo = null
  }
  example.addEventListener('change', () => {
    file.value = ''
    void choose()
  })
  file.addEventListener('change', () => void loadFile(file.files?.[0]))
  o.drop.addEventListener('dragover', (e) => {
    if (o.active()) e.preventDefault()
  })
  o.drop.addEventListener('drop', (e) => {
    if (!o.active()) return
    e.preventDefault()
    file.value = ''
    void loadFile(e.dataTransfer?.files[0])
  })
  return {
    get drawing() {
      return drawing
    },
    refresh,
    /** Charge l'exemple choisi s'il n'y a encore aucun dessin. */
    start: () => {
      if (!drawing) void choose()
    },
  }
}
