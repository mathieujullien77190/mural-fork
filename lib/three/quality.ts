/** Écran tactile : mémoire et puce graphique plus petites, donc des ombres et une image moins fines. */
const small = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false

export const quality = {
  small,
  /** Côté de la carte des ombres (pixels). */
  shadow: small ? 1024 : 4096,
  /** Pixels réels par pixel de page. */
  ratio: () => Math.min(devicePixelRatio, small ? 1.5 : 2),
} as const
