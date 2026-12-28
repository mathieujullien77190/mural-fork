// Fausse carte, pour essayer l'application sans la machine : `node affleureuse/app/fake-board.mjs [port]`.
// Elle répond à « ? » comme FluidNC, en binaire et en coupant ses lignes ; note tout autre message reçu : il ne doit pas y en avoir.
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'

const port = Number(process.argv[2] ?? 8080)
/** Position lue par le téléphone : butée et pointe ; le zéro de pièce est décalé, comme en vrai. */
const state = { mode: 'Alarm', fence: 40, tip: 0, pins: '', wco: [1.25, 0, 0.75] }
const report = (withOffset) => {
  const { mode, fence, tip, pins, wco } = state
  return `<${mode}|MPos:${(fence + wco[0]).toFixed(3)},0.000,${(tip + wco[2]).toFixed(3)}|FS:0,0${pins && `|Pn:${pins}`}${withOffset ? `|WCO:${wco.map((v) => v.toFixed(3)).join(',')}` : '|Ov:100,100,100'}>\r\n`
}
const server = createServer((req, res) => {
  // réglage de l'essai : /set?mode=Idle&tip=6.5&fence=2
  const url = new URL(req.url, 'http://x')
  for (const [k, v] of url.searchParams) state[k] = ['fence', 'tip'].includes(k) ? Number(v) : k === 'wcoz' ? state[k] : v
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
