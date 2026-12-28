// Application du téléphone : lecture des messages de la carte, mesures affichées, et rien d'envoyé qui fasse bouger la machine.
import { existsSync, readFileSync } from 'node:fs'
import { advice, drawn, edge, measures, NOTHING, read, START, status, toLive } from '../src/app/state.ts'
import { doors } from '../src/app/link.ts'
import { FENCE, LIFT } from '../src/calc/layout.ts'

let bad = 0
const check = (name, ok, detail = '') => {
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'ECHEC'} ${name}${ok ? '' : ` : ${detail}`}`)
}
const say = (line, last = NOTHING) => read(line, last)
const live = (r, bit = 12, stale = false) => toLive(r, 'direct', bit, stale, START)

const first = say('<Idle|MPos:3.250,0.000,7.250|FS:0,0|WCO:1.250,0.000,0.750>\r')
const then = say('<Run|MPos:4.250,0.000,7.750|FS:300,0|Ov:100,100,100>', first)
check('application : pointe et butée lues, zéro de pièce déduit', live(first).tip === 6.5 && live(first).fence === 2 && live(then).tip === 7 && live(then).fence === 3)
const work = say('<Idle|WPos:2.000,0.000,6.500|WCO:1.250,0.000,0.750>')
check('application : même résultat si la carte envoie WPos', live(work).tip === 6.5 && live(work).carriage === 7.25 && live(work).fence === 2)
check('application : le chariot et la longueur de fraise suivent', drawn(live(first)).height === 7.25 && drawn(live(first)).stick === 37.25)
check('application : lignes abîmées ignorées', ['', 'ok', '<Idle|MPos:1,2', '<Idle>', '<Idle|MPos:a,b,c>', '[MSG:INFO: <x>]', '<Idle|MPos:1,2>'].every((l) => say(l) === null))

const names = (l) => measures(l).map((m) => m.name).join()
const values = (l) => measures(l).map((m) => m.value).join(' ')
check('application : feuillure, fraise de 12, butée à 2 mm : 8 mm de large', values(live(first)) === '6,50 2,00 8,00' && names(live(first)).endsWith('FEUILLURE'), values(live(first)))
const groove = live(say('<Idle|MPos:31,0,8|WCO:0,0,0>'))
check('application : rainure, butée à 31 mm : à 25 mm du bord', values(groove) === '8,00 31,00 25,00' && names(groove).endsWith('RAINURE'), values(groove))
check('application : distance au bord de la fraise', edge(groove) === 'bord de la fraise à 25,00 mm' && edge(live(first)) === 'la fraise sort de 8,00 mm' && edge(START) === '')
const low = live(say('<Idle|MPos:40,0,-6|WCO:0,0,0>'))
check('application : dit quand la fraise est sous la table', measures(low)[0].value === '6,00' && measures(low)[0].note === 'sous la table')

const blank = (l) => !l.known && measures(l).every((m) => m.value === '—')
check('application : aucune mesure sans position sûre', [
  START, live(say('<Alarm|MPos:0,0,0|WCO:0,0,0>')), live(say('<Home|MPos:0,0,0|WCO:0,0,0>')), live(say('<Idle|MPos:3,0,7>')),
  toLive(first, 'perdu', 12, false, live(first)), toLive(first, 'recherche', 12, false, live(first)),
].every(blank))
check('application : alarme, carte perdue et fraise changée sont dites', status(live(say('<Alarm:1|MPos:0,0,0|WCO:0,0,0>'))).text === 'Alarme' && /\$H/.test(advice(live(say('<Alarm|MPos:0,0,0|WCO:0,0,0>')))) && /effacées/.test(advice({ ...START, link: 'perdu' })) && /zéro/.test(advice(live(first, 10, true))))
check('application : plaque touchée', live(say('<Run|MPos:0,0,0|Pn:PZ|WCO:0,0,0>')).probe && !live(first).probe)
const wild = drawn({ ...START, tip: 999, carriage: 999, fence: -999 })
check('application : dessin jamais hors des courses', wild.height === LIFT.max && wild.fence === FENCE.min)

const text = readFileSync(new URL('../src/app/link.ts', import.meta.url), 'utf8')
const all = ['link', 'main', 'screen', 'state', 'model'].map((f) => readFileSync(new URL(`../src/app/${f}.ts`, import.meta.url), 'utf8')).join('\n')
check('application : n’envoie que « ? », rien qui fasse bouger la machine', [...all.matchAll(/\.send\(([^)]*)\)/g)].map((m) => m[1]).join() === 'ASK' && /const ASK = '\?'/.test(text) && !/fetch\(|XMLHttpRequest/.test(all))
check('application : adresses essayées', doors(' http://192.168.1.20/ ').join() === 'ws://192.168.1.20/?independent_session,ws://192.168.1.20:81/' && doors('10.0.2.2:8080').join() === 'ws://10.0.2.2:8080/?independent_session')
check('application : fichier Android présent', existsSync(new URL('../app/table-affleureuse.apk', import.meta.url)))
if (bad) process.exit(1)
