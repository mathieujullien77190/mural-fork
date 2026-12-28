import { useEffect, useState, useSyncExternalStore } from 'react'
import { openFluidnc } from '../../helpers/fluidnc.ts'
import Screen from '../Screen/index.ts'
import Settings from '../Settings/index.ts'
import Square from '../Square/index.ts'
import Sheet from '../ui/Sheet/index.ts'
import type { AppProps } from './types.ts'

export const App = ({ controller }: AppProps) => {
  const { live, tool, zeroed, square } = useSyncExternalStore(controller.subscribe, controller.read)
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
            onSquare={() => {
              close()
              controller.openSquare()
            }}
            onFluidnc={openFluidnc}
            onClose={close}
          />
        </Sheet>
      )}
      {square && (
        <Sheet label="Calibrer la butée" onClose={controller.closeSquare}>
          <Square live={live} calibration={square} onUnplug={controller.unplug} onLaunch={controller.launch} onClose={controller.closeSquare} />
        </Sheet>
      )}
    </>
  )
}
