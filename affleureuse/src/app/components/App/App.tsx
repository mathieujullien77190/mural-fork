import { useEffect, useState, useSyncExternalStore } from 'react'
import { openFluidnc } from '../../helpers/fluidnc.ts'
import Guide from '../Guide/index.ts'
import Screen from '../Screen/index.ts'
import Settings from '../Settings/index.ts'
import Sheet from '../ui/Sheet/index.ts'
import type { AppProps } from './types.ts'

export const App = ({ controller }: AppProps) => {
  const { live, tool, zeroed, guide } = useSyncExternalStore(controller.subscribe, controller.read)
  const [settings, setSettings] = useState(false)
  useEffect(() => {
    const stop = controller.start()
    // téléphone rangé : personne ne regarde plus la fraise
    const hide = () => document.hidden && controller.lock()
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      stop()
    }
  }, [controller])
  const close = () => setSettings(false)
  return (
    <>
      <Screen live={live} onAct={(act) => (act.do === 'reglages' ? setSettings(true) : controller.act(act))} />
      {settings && (
        <Sheet label="Réglages" onClose={close}>
          <Settings
            tool={tool}
            zeroed={zeroed}
            trial={controller.trial}
            limits={live.limits}
            onSave={(next, done, limits) => {
              controller.bound(limits)
              controller.choose(next, done)
              close()
            }}
            onZeros={(next, done, limits) => {
              controller.bound(limits)
              controller.choose(next, done)
              close()
              controller.openGuide()
            }}
            onFluidnc={openFluidnc}
            onClose={close}
          />
        </Sheet>
      )}
      {guide && (
        <Sheet label="Trouver les zéros" onClose={controller.closeGuide}>
          <Guide live={live} guide={guide} onChoose={controller.pickGuide} onNext={controller.nextStep} onStop={controller.stopGuide} onClose={controller.closeGuide} />
        </Sheet>
      )}
    </>
  )
}
