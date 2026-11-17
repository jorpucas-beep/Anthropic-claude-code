import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'prompt-master',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const USAGE = { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }

test('the band shows the Prompt master button on every surface', async ($, on) => {
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    const btn = await ui.find({ type: 'Button', key: 'prompt-master' })
    expect(btn !== undefined).toBe(true)
    await ui.unmount()
  }
})

test('the command rewrites the draft into the prompt box', async ($, on) => {
  let filled = ''
  let sentDraft = ''
  on('prompt.read', () => ({ value: { text: 'fix my code its broken', cursor: 0 } }))
  on('model.complete', (_, e) => {
    sentDraft = typeof e.prompt === 'string' ? e.prompt : ''
    return { value: { isAnswered: true as const, text: 'Please help me debug my code.', usage: USAGE } }
  })
  on('prompt.fill', (_, e) => {
    filled = e.text
    return { isFilled: true, text: e.text, cursor: e.text.length }
  })

  const r = await $.command.run({ command: 'prompt-master', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(sentDraft.includes('fix my code its broken')).toBe(true)
  expect(filled).toBe('Please help me debug my code.')
  expect('text' in r && (r.text ?? '').includes('rewritten')).toBe(true)
})

test('an empty box is left alone', async ($, on) => {
  let called = false
  on('prompt.read', () => ({ value: { text: '   ', cursor: 0 } }))
  on('model.complete', () => {
    called = true
    return { value: { isAnswered: true as const, text: 'x', usage: USAGE } }
  })
  on('ui.toast', () => ({ value: undefined }))
  await $.command.run({ command: 'prompt-master', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(called).toBe(false)
})

test('Mejorar prompt sends the draft to the mejorar-prompt skill', async ($, on) => {
  let sent = ''
  let cleared = false
  on('prompt.read', () => ({ value: { text: 'busca evidencia sobre remimazolam', cursor: 0 } }))
  on('prompt.fill', (_, e) => {
    cleared = e.text === ''
    return { isFilled: true, text: e.text, cursor: 0 }
  })
  on('prompt.submit', (_, e) => {
    sent = e.text
    return { text: e.text, origin: e.origin }
  })
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    await ui.press({ key: 'mejorar' })
    expect(sent.includes('mejorar-prompt')).toBe(true)
    expect(sent.includes('busca evidencia sobre remimazolam')).toBe(true)
    expect(cleared).toBe(true)
    await ui.unmount()
  }
})
