/** Réglages gardés par le navigateur ; sans mémoire, ils valent jusqu'à la fermeture. */
export const save = (key: string, value: string): void => {
  try {
    localStorage.setItem(`affleureuse.${key}`, value)
  } catch {
    // navigation privée
  }
}
export const saved = (key: string): string => {
  try {
    return localStorage.getItem(`affleureuse.${key}`) ?? ''
  } catch {
    return ''
  }
}
