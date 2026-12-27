import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

interface Options {
  background: number
  /** Force de la lumière ambiante. */
  light: number
  /** Distances de la caméra (mm) : visibles, puis permises. */
  near: number
  far: number
  closest: number
  farthest: number
}

/** Rendu, lumière ambiante, caméra et commandes de souris, réglés pareil pour tous les projets. */
export const createStudio = (host: HTMLElement, o: Options) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.shadowMap.enabled = true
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
  return { renderer, scene, camera, controls }
}
