/** Écran tactile : mémoire et puce graphique plus petites. Sans cet allègement, Chrome coupe la 3D sur téléphone. */
const small = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false

export const quality = {
  small,
  /** Côté de la carte des ombres (pixels) ; aucune ombre sur téléphone (`createStudio`). */
  shadow: small ? 512 : 4096,
  /** Côtés d'un trou rond et de son goujon. */
  round: small ? 20 : 80,
  /** Pixels réels par pixel de page. */
  ratio: () => Math.min(devicePixelRatio, small ? 1.5 : 2),
} as const
