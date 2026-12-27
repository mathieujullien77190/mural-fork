/** Nombre à la française. */
export const nb = (v: number, digits = 0): string => v.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits })
/** Millimètres → centimètres entiers. */
export const cm = (v: number): string => nb(Math.round(v / 10))
/** Secondes → « 45 s », « 3 min 07 », « 2 h 15 ». */
export const clock = (s: number): string => (s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`)
