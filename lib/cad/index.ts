import { readModules, type CadMesh } from './read.ts'
import url from './modules.glb?url'

export { takeFrom, type CadMesh, type TakeModule } from './read.ts'

/** Charge `modules.glb` (fait par `courroies/scripts/cad/modules.py`). */
export const loadModules = async (): Promise<CadMesh[]> => {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(`modules.glb : erreur ${answer.status}`)
  return readModules(await answer.arrayBuffer())
}
