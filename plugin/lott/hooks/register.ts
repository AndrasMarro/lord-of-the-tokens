import type { EngineInterface, Register } from 'claude-code'

// Everything comes from the local `lott` CLI (installed by the website's setup command): no network, nothing is stored.
const REFRESH_MS = 120_000
const TIMEOUT_MS = 20_000

/** Folder of the CLI: next to the config file ($LOTT_CONFIG) or ~/.config/lott. */
async function lottEntry($: EngineInterface): Promise<string | undefined> {
  const config = await $.env.get('LOTT_CONFIG')
  const dir = config
    ? config.replace(/[\\/][^\\/]*$/, '')
    : `${(await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))}/.config/lott`
  return dir ? `${dir}/lott.mjs` : undefined
}

export const register: Register = on => {
  let line = ''
  let isFirst = true

  // The status line text is only swapped here, in the background; drawing it costs nothing.
  async function refresh($: EngineInterface) {
    try {
      const entry = await lottEntry($)
      if (!entry) return
      const { exitCode, stdout } = await $.process.run(['node', entry, 'brief'], { timeoutMs: TIMEOUT_MS })
      line = exitCode === 0 ? stdout.trim() : ''
    } catch {
      line = '' // lott not installed yet: no entry rather than an error
    }
    $.ui.status(line ? `Lott · ${line}` : undefined)
    if (isFirst && line) $.ui.toast(`Lott · ${line}`) // once per session, like a greeting
    isFirst = false
  }

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'lott', description: "Lord of the Tokens: today's tokens and the limits" })
    const started = await next(e)
    void refresh($)
    $.clock.every(REFRESH_MS, () => void refresh($))
    return started
  })

  on('command.run', { command: 'lott' }, async $ => {
    const entry = await lottEntry($)
    if (!entry) return { text: 'lott: could not find the CLI. Run the setup command from the website first.' }
    try {
      const daily = await $.process.run(['node', entry, 'daily', '--no-color'], { timeoutMs: TIMEOUT_MS })
      const limits = await $.process.run(['node', entry, 'limits', '--no-color'], { timeoutMs: TIMEOUT_MS })
      void refresh($)
      return { text: `${daily.stdout.trim()}\n\n${limits.stdout.trim()}` }
    } catch {
      return { text: 'lott: the CLI did not answer. Is it installed (setup command on the website)?' }
    }
  })
}
