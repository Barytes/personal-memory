export type RecordInfo = { name: string; size: number; time: number; preview: string }
export type Message = {
  id: number
  role: 'user' | 'assistant' | 'error'
  body: string
  time: number
  files: string[]
}
export type State = {
  status: 'starting' | 'ready' | 'offline'
  error: string
  entries: RecordInfo[]
  messages: Message[]
  live: string | null
  step: string
  local: boolean
  hasPasskey?: boolean
  access?: {
    devices: PairedDevice[]
    passkeyCreatedAt: number | null
    recoveryRemaining: number
  }
}
export type PairedDevice = { id: string; label: string; lastSeen: number | null; current: boolean }
export type Pair = { url: string; qr: string; pin: string; expires: number }
