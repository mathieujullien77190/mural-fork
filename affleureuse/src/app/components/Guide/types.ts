import type { Guide, Kind } from '../../helpers/guide.ts'
import type { Live } from '../../helpers/state.ts'

export type GuideProps = { live: Live; guide: Guide; onChoose: (kind: Kind) => void; onNext: () => void; onStop: () => void; onClose: () => void }
