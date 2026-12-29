import { createRoot } from 'react-dom/client'
import App from './components/App/index.ts'
import { createController } from './helpers/controller.ts'
import './styles/app.css'
import './styles/page.css'
import './styles/guide.css'

// La page que la carte donne au téléphone. Ailleurs (le site, ce poste), pas de carte : un essai. `?carte=hôte:port` : la fausse carte.
const board = new URLSearchParams(location.search).get('carte')
const away = location.protocol !== 'http:' || location.hostname === 'localhost'
const root = document.querySelector('#root')
if (!root) throw new Error('absent : #root')
createRoot(root).render(<App controller={createController(board ?? (away ? null : location.host))} />)
