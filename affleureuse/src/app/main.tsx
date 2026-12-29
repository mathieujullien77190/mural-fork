import { createRoot } from 'react-dom/client'
import App from './components/App/index.ts'
import { createController } from './helpers/controller.ts'
import { around, wifi } from './helpers/door.ts'
import './styles/app.css'
import './styles/page.css'
import './styles/guide.css'

// La page que la carte donne au téléphone. La même, dans une iframe, sur le téléphone de la page Simulation : la carte est alors simulée. `?carte=hôte:port` : la fausse carte.
const inside = window.parent !== window
const root = document.querySelector('#root')
if (!root) throw new Error('absent : #root')
const controller = createController(inside ? around() : wifi(new URLSearchParams(location.search).get('carte') ?? location.host))
// la machine dessinée joue les gestes de l'utilisateur : elle doit savoir à quelle étape il en est
if (inside) controller.subscribe(() => {
  const { guide, live } = controller.read()
  window.parent.postMessage({ news: { guide, ready: live.ready } }, location.origin)
})
createRoot(root).render(<App controller={controller} />)
