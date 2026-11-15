export type Status = 'idle' | 'working' | 'done' | 'error'

declare module 'claude-code' {
  interface PluginState {
    'prompt-master': {
      status: Status
      message: string
      original: string | null
    }
  }
}
