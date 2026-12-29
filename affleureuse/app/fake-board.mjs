// Fausse carte, pour essayer l'application sans la machine : `node affleureuse/app/fake-board.mjs [port]`, puis `http://<ce poste>:8080/` depuis le téléphone.
// Elle répond à « ? » comme FluidNC, en binaire et en coupant ses lignes ; exécute les petits déplacements `$J=`, leur arrêt et les mises à zéro ; note tout le reste : il ne doit pas y en avoir.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

const port = Number(process.argv[2] ?? 8080)
/** Plus vite que la vraie, pour un essai : deuxième argument. */
const hurry = Number(process.argv[3] ?? 1)
/** Position lue par le téléphone : butée et pointe ; le zéro de pièce est décalé, comme en vrai. */
const state = { mode: 'Alarm', fence: 40, tip: 0, pins: '', wco: [1.25, 0, 0.75], pin: 67.2, plate: 1.4 }
const report = (withOffset) => {
  const { mode, fence, tip, pins, wco } = state
  return `<${mode}|MPos:${(fence + wco[0]).toFixed(3)},0.000,${(tip + wco[2]).toFixed(3)}|FS:0,0${pins && `|Pn:${pins}`}${withOffset ? `|WCO:${wco.map((v) => v.toFixed(3)).join(',')}` : '|Ov:100,100,100'}>\r\n`
}
/** Déplacement en cours : axe, but (repère de la carte), vitesse en mm/s. */
let jog = null
setInterval(() => {
  if (!jog) return
  const shift = state.wco[jog.key === 'fence' ? 0 : 2]
  const left = jog.to - shift - state[jog.key]
  const step = Math.min(Math.abs(left), jog.speed * 0.05 * hurry)
  state[jog.key] += Math.sign(left) * step
  if (Math.abs(left) - step < 1e-6) {
    const { done } = jog
    ;[jog, state.mode] = [null, 'Idle']
    done?.()
  }
}, 50)
const server = createServer((req, res) => {
  // l'accueil, comme la vraie : la page fabriquée par `npm run app` ; et une fausse page de FluidNC
  if (req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Encoding': 'gzip' }).end(readFileSync(new URL('index.html.gz', import.meta.url)))
  if (req.url === '/fluidnc.html') return res.writeHead(200, { 'Content-Disposition': 'attachment' }).end(`<h1>FluidNC</h1><!--${'-'.repeat(30000)}-->`)
  // réglage de l'essai : /set?mode=Idle&tip=6.5&fence=2 ; butée bloquée : /set?pins=0
  const url = new URL(req.url, 'http://x')
  for (const [k, v] of url.searchParams) state[k] = ['fence', 'tip', 'pin', 'plate'].includes(k) ? Number(v) : k === 'wcoz' ? state[k] : v
  if (url.searchParams.has('wcoz')) state.wco[2] = Number(url.searchParams.get('wcoz'))
  res.end(JSON.stringify(state))
})
server.on('upgrade', (req, socket) => {
  const accept = createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
  console.log(`relié : ${req.url}, origine ${req.headers.origin}`)
  const send = (text) => {
    const b = Buffer.from(text)
    socket.write(Buffer.concat([Buffer.from([0x82, b.length]), b]))
  }
  let count = 0
  socket.on('data', (d) => {
    for (let at = 0; at + 6 <= d.length; ) {
      const [code, n] = [d[at] & 15, d[at + 1] & 127]
      const text = Buffer.from(d.subarray(at + 6, at + 6 + n).map((v, i) => v ^ d[at + 2 + (i % 4)])).toString()
      at += 6 + n
      if (code === 8) return socket.end()
      const move = /^\$J=G53 G21 G90 ([XZ])(-?[\d.]+) F(\d+)\n$/.exec(text)
      if (code === 1 && move) {
        console.log(`${text.trim()} (${state.mode})`)
        if (state.mode !== 'Idle') send('error:9\r\n')
        else {
          jog = { key: move[1] === 'X' ? 'fence' : 'tip', to: Number(move[2]), speed: Number(move[3]) / 60 }
          state.mode = 'Jog'
          send('ok\r\n')
        }
        continue
      }
      const touch = /^G38\.3 G21 G91 ([XZ])(-?[\d.]+) F(\d+) P([\d.]+)\nG90\n$/.exec(text)
      if (code === 1 && touch) {
        // la plaque est à `plate` au-dessus de la pointe affichée 0 ; la tige, à `pin` de la face affichée. Au contact, le zéro est refait
        console.log(`${text.trim().replace('\n', ' ; ')} (${state.mode})`)
        const [key, i, wall] = touch[1] === 'X' ? ['fence', 0, state.pin] : ['tip', 2, state.plate]
        const [to, way] = [state[key] + Number(touch[2]), Math.sign(Number(touch[2]))]
        const hit = (to - wall) * way >= 0
        ;[state.mode, jog] = ['Run', { key, to: (hit ? wall : to) + state.wco[i], speed: Number(touch[3]) / 60, done: () => {
          if (hit) [state.wco[i], state[key], count] = [state.wco[i] + state[key] - Number(touch[4]), Number(touch[4]), 0]
          send(`[PRB:0.000,0.000,0.000:${hit ? 1 : 0}]\r\n`)
        } }]
        continue
      }
      if (code === 1 && text === 'G10 L20 P1 X0\n') {
        console.log(`${text.trim()} (${state.mode})`)
        ;[state.wco[0], state.fence, count] = [state.wco[0] + state.fence, 0, 0]
        send('ok\r\n')
        continue
      }
      if (code === 1 && text === '\u0085') {
        console.log(`arrêt (${state.mode})`)
        if (state.mode === 'Jog') [jog, state.mode] = [null, 'Idle']
        continue
      }
      if (code !== 1 || text !== '?') {
        console.log(`INATTENDU : ${code} ${JSON.stringify(text)}`)
        continue
      }
      const line = report(count++ % 10 === 0)
      const cut = 7 + (count % 30)
      send(line.slice(0, cut))
      send(line.slice(cut))
    }
  })
  socket.on('error', () => {})
  socket.on('close', () => console.log('parti'))
})
server.listen(port, '0.0.0.0', () => console.log(`fausse carte sur le port ${port}`))
