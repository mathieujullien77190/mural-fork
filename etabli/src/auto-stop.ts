import type * as THREE from 'three'
import { createMarks, createSockets } from '#butee/machine'
import type { Chunk } from './shapes.ts'

/** Bagues et inserts de toutes les places, dans le chevron à fleur, percé pour de vrai dans `machine.ts`, et leurs noms sur la table. */
export const createStopHoles = (steel: THREE.Material): Chunk[] => [...createSockets(steel), { what: 'Noms des places, au marqueur', object: createMarks() }]
