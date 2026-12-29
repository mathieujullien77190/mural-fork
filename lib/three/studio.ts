import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { quality } from './quality.ts'

interface Options {
  background: number
  /** Force de la lumière ambiante. */
  light: number
  /** Distances de la caméra (mm) : visibles, puis permises. */
  near: number
  far: number
  closest: number
  farthest: number
  /** Une matière peut percer l'image, et laisser voir la page derrière. */
  holes?: boolean
}

/** Rendu, lumière ambiante, caméra et commandes de souris, réglés pareil pour tous les projets. */
export const createStudio = (host: HTMLElement, o: Options) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: o.holes ?? false })
  renderer.shadowMap.enabled = !quality.small
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95
  host.append(renderer.domElement)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(o.background)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = o.light
  pmrem.dispose()
  const camera = new THREE.PerspectiveCamera(32, 1, o.near, o.far)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  // clic molette : tourner, comme le clic gauche (Maj : déplacer)
  controls.mouseButtons.MIDDLE = THREE.MOUSE.ROTATE
  // sinon Windows lance le défilement automatique
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (e.button === 1) e.preventDefault()
  })
  controls.minDistance = o.closest
  controls.maxDistance = o.farthest
  // Molette : avance vers ce qui est sous la souris, toujours de la même part du chemin qui reste. La molette d'origine
  // vise un point fixe, et s'y arrête : de près, elle n'avance plus.
  const ray = new THREE.Raycaster()
  host.addEventListener(
    'wheel',
    (e) => {
      if (!controls.enabled || !controls.enableZoom || e.target !== renderer.domElement) return
      e.preventDefault()
      e.stopPropagation()
      const r = renderer.domElement.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
      const seen: THREE.Object3D[] = []
      // les traits du dessin sont trop nombreux, et ne changent rien : le mur est juste derrière
      scene.traverseVisible((c) => {
        if (c instanceof THREE.Mesh && !('isLineSegments2' in c)) seen.push(c)
      })
      const ahead = camera.getWorldDirection(new THREE.Vector3())
      const reach = controls.target.distanceTo(camera.position)
      const slant = ray.ray.direction.dot(ahead)
      const distance = ray.intersectObjects(seen, false)[0]?.distance ?? reach / slant
      const lines = e.deltaMode === 0 ? e.deltaY / 100 : e.deltaY / 3
      const turns = THREE.MathUtils.clamp(e.ctrlKey ? lines * 6 : lines, -3, 3)
      const left = THREE.MathUtils.clamp(distance * 1.25 ** turns, Math.min(distance, 2 * o.near), Math.max(distance, controls.maxDistance))
      camera.position.addScaledVector(ray.ray.direction, distance - left)
      // le point autour duquel on tourne suit, à la même profondeur
      controls.target.copy(camera.position).addScaledVector(ahead, THREE.MathUtils.clamp(left * slant, controls.minDistance, controls.maxDistance))
      controls.update()
    },
    { capture: true, passive: false },
  )
  return { renderer, scene, camera, controls }
}
