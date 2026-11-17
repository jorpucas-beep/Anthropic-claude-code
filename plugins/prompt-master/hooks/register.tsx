import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Status } from '../types'

const status = atom({ plugin: 'prompt-master', key: 'status' } as const, 'idle' as Status)
const message = atom({ plugin: 'prompt-master', key: 'message' } as const, '')
const original = atom({ plugin: 'prompt-master', key: 'original' } as const, null as string | null)

const SYSTEM = `You are Prompt Master, an expert prompt engineer. You receive a user's rough draft of a message they are about to send to an AI assistant (Claude). Rewrite it into a clearer, more effective prompt.

Rules:
- Keep the user's intent, facts, names, code, file paths, numbers and constraints exactly. Never invent requirements or details they did not imply.
- Write in the same language as the draft, in the first person, as the user speaking to the assistant.
- Make the goal explicit up front, then add useful context, constraints, and the desired output format when the draft implies them.
- Use short paragraphs or a brief bulleted list when it helps; keep simple requests short. Do not pad.
- If something important is ambiguous, ask the assistant to state its assumptions rather than guessing.
- Output ONLY the rewritten prompt: no preamble, no quotes, no explanation.`

let running: AbortController | null = null

async function rewrite($: EngineInterface): Promise<string> {
  if ((await read($, status)) === 'working') {
    running?.abort()
    return 'Cancelled.'
  }

  const { text } = await $.prompt.read()
  const draft = text.trim()
  if (!draft) {
    $.ui.toast('Prompt master: type a rough prompt first')
    return 'Nothing to rewrite: the prompt box is empty.'
  }

  running = new AbortController()
  await update($, status, () => 'working' as Status)
  await update($, message, () => 'Rewriting…')

  try {
    const r = await $.model.complete(
      {
        model: 'sonnet',
        system: SYSTEM,
        prompt: `<draft>\n${draft}\n</draft>\n\nRewrite the draft above. Output only the improved prompt.`,
        maxTokens: 2000,
        timeoutMs: 60000,
      },
      { signal: running.signal },
    )

    if (!r.isAnswered) {
      const why = r.reason === 'aborted' ? 'Cancelled' : `Failed (${r.reason})`
      await update($, status, () => (r.reason === 'aborted' ? 'idle' : 'error') as Status)
      await update($, message, () => why)
      return why
    }

    const better = r.text.trim()
    const filled = await $.prompt.fill({ text: better, mode: 'replace' })
    if (!filled.isFilled) {
      await update($, status, () => 'error' as Status)
      await update($, message, () => 'Could not write into the prompt box')
      return `Rewritten prompt:\n\n${better}`
    }

    await update($, original, () => text)
    await update($, status, () => 'done' as Status)
    await update($, message, () => 'Rewritten. Review it, then press Enter to send.')
    return 'Your prompt was rewritten in the prompt box.'
  } finally {
    running = null
  }
}

// Hands the draft to the person's own "mejorar-prompt" skill: Claude asks
// what is missing and returns the improved prompt ready to copy.
async function mejorar($: EngineInterface): Promise<string> {
  const { text } = await $.prompt.read()
  const draft = text.trim()
  if (!draft) {
    $.ui.toast('Mejorar prompt: escribe primero tu borrador')
    return 'Nada que mejorar: la caja de texto está vacía.'
  }

  const ask = `Usa la skill mejorar-prompt para mejorar este prompt (no lo ejecutes, mejóralo):\n\n"""\n${draft}\n"""`
  await $.prompt.fill({ text: '', mode: 'replace' })
  await $.prompt.submit({ text: ask, asUser: true })
  return 'Enviado a mejorar-prompt.'
}

async function undo($: EngineInterface) {
  const old = await read($, original)
  if (old === null) return
  await $.prompt.fill({ text: old, mode: 'replace' })
  await update($, original, () => null)
  await update($, status, () => 'idle' as Status)
  await update($, message, () => 'Restored your original draft')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'prompt-master',
      description: 'Rewrite the draft in the prompt box into a better prompt',
    })
    await $.command.register({
      name: 'mejorar',
      description: 'Mejora el borrador de la caja de texto con la skill mejorar-prompt',
    })
    return next(e)
  })

  on('command.run', { command: 'prompt-master' }, async $ => ({ text: await rewrite($) }))
  on('command.run', { command: 'mejorar' }, async $ => ({ text: await mejorar($) }))

  // Once the rewritten prompt is sent, clear the "undo" state.
  on('prompt.submit', ($, e, next) => {
    void Promise.all([
      update($, original, () => null),
      update($, status, () => 'idle' as Status),
      update($, message, () => ''),
    ]).catch(() => undefined)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.isWorking || e.props.view.agentId !== undefined) {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const s = await read($, status)
    const msg = await read($, message)
    const canUndo = (await read($, original)) !== null

    return (
      <Box flexDirection="row" gap={1}>
        <Button
          key="prompt-master"
          variant="primary"
          hotkey="p"
          label={s === 'working' ? '✨ Rewriting… (cancel)' : '✨ Prompt master'}
          onPress={() => void rewrite($)}
        />
        <Button
          key="mejorar"
          variant="secondary"
          hotkey="m"
          label="🩺 Mejorar prompt"
          onPress={() => void mejorar($)}
        />
        {canUndo ? (
          <Button key="undo" dimColor label="Undo" onPress={() => void undo($)} />
        ) : null}
        {msg ? (
          <Text dimColor color={s === 'error' ? 'red' : undefined}>
            {msg}
          </Text>
        ) : null}
      </Box>
    )
  })
}
