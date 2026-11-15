import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { cliError, dashCli, splitArgs } from '../utils'

const { InputSpec, Value } = sdk

export const consoleCommand = sdk.Action.withInput(
  'console',

  async ({ effects }) => ({
    name: i18n('Console (dash-cli)'),
    description: i18n(
      'Run any dash-cli command, exactly like the Debug Console in Dash Core. Covers everything without its own action: protx register_prepare / register_submit / update_service / update_registrar, quorum, evo, wallet and governance commands.',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n('Advanced'),
    visibility: 'enabled',
  }),

  InputSpec.of({
    command: Value.text({
      name: i18n('Command'),
      description: i18n(
        'For example: help, masternode list json, protx info <hash>, protx update_service <proTxHash> \'["1.2.3.4:9999"]\' <blsSecret>. Quote JSON arguments. Add -rpcwallet=main before wallet commands if needed.',
      ),
      required: true,
      default: null,
      placeholder: 'help',
    }),
  }),

  async ({ effects }) => {},

  async ({ effects, input }) => {
    const args = splitArgs(input.command.trim())
    if (args.length === 0) throw new Error(i18n('Enter a command.'))
    const res = await dashCli(effects, args)
    return {
      version: '1',
      title: res.ok ? i18n('Command Output') : i18n('Command Failed'),
      message: null,
      result: {
        type: 'multiline',
        value: (res.ok ? res.stdout : cliError(res)) || i18n('(no output)'),
        copyable: true,
        masked: false,
        qr: false,
        filename: null,
      },
    }
  },
)
