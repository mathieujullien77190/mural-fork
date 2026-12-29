// Fausse carte, pour essayer l'application sans la machine : `node affleureuse/app/fake-board.mjs [port]`, puis `http://<ce poste>:8080/` depuis le téléphone.
// La carte simulée de la page Simulation (`../src/board.ts`), par le Wi-Fi. Note tout ordre inattendu : il ne doit pas y en avoir.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createBoard } from '../src/board.ts'

const port = Number(process.argv[2] ?? 8080)
/** Plus vite que la vraie, pour un essai : deuxième argument. */
const hurry = Number(process.argv[3] ?? 1)
/** Ce que la carte a de décalé, comme en vrai : zéros, plaque et tige. */
let reply = () => {}
const board = createBoard({ height: 0.75, fence: 41.25 }, (text) => reply(text), { pace: hurry, wco: [1.25, 0, 0.75], walls: { plate: 2.15, pin: 68.45 }, log: (text, odd) => console.log(odd ? `INATTENDU : ${JSON.stringify(text)}` : text) })
setInterval(() => board.play(0.05), 50)
const server = createServer((req, res) => {
  // l'accueil, comme la vraie : la page fabriquée par `npm run app` ; et une fausse page de FluidNC
  if (req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Encoding': 'gzip' }).end(readFileSync(new URL('index.html.gz', import.meta.url)))
  if (req.url === '/fluidnc.html') return res.writeHead(200, { 'Content-Disposition': 'attachment' }).end(`<h1>FluidNC</h1><!--${'-'.repeat(30000)}-->`)
  // réglage de l'essai : /set?P=1 (la plaque est touchée), /set?0=1 (butée bloquée), =0 pour l'inverse
  for (const [k, v] of new URL(req.url, 'http://x').searchParams) if (k === 'P' || k === '0') board.touch(k, v === '1')
  res.end(JSON.stringify({ ...board.pose(), mode: board.mode() }))
})
server.on('upgrade', (req, socket) => {
  const accept = createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
  console.log(`relié : ${req.url}, origine ${req.headers.origin}`)
  const send = (text) => {
    const b = Buffer.from(text)
    socket.write(Buffer.concat([Buffer.from([0x82, b.length]), b]))
  }
  // comme la vraie, coupe ses lignes n'importe où
  reply = (line) => {
    const cut = 1 + Math.floor(Math.random() * (line.length - 1))
    send(line.slice(0, cut))
    send(line.slice(cut))
  }
  socket.on('data', (d) => {
    for (let at = 0; at + 6 <= d.length; ) {
      const [code, n] = [d[at] & 15, d[at + 1] & 127]
      const text = Buffer.from(d.subarray(at + 6, at + 6 + n).map((v, i) => v ^ d[at + 2 + (i % 4)])).toString()
      at += 6 + n
      if (code === 8) return socket.end()
      if (code === 1) board.hear(text)
    }
  })
  socket.on('error', () => {})
  socket.on('close', () => console.log('parti'))
})
server.listen(port, '0.0.0.0', () => console.log(`fausse carte sur le port ${port}`))
