import { T } from '@start9labs/start-sdk'
import { dashConfFile, walletEnabled } from '../fileModels/dash.conf'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { dashCliJson, defaultWallet, single } from '../utils'

const { InputSpec, Value } = sdk
const w = `-rpcwallet=${defaultWallet}`

const walletVisibility = async (effects: T.Effects) =>
  walletEnabled(await dashConfFile.read().const(effects))
    ? ('enabled' as const)
    : ('hidden' as const)

type WalletInfo = {
  balance: number
  unconfirmed_balance?: number
  immature_balance?: number
  txcount: number
  unlocked_until?: number
}

export const walletOverview = sdk.Action.withoutInput(
  'wallet-overview',

  async ({ effects }) => ({
    name: i18n('Wallet & Receive Address'),
    description: i18n(
      'Balance of the node wallet and a fresh receiving address (e.g. to fund ProTx fees)',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n('Wallet'),
    visibility: await walletVisibility(effects),
  }),

  async ({ effects }) => {
    const info = await dashCliJson<WalletInfo>(effects, [w, 'getwalletinfo'])
    const address = await dashCliJson<string>(effects, [w, 'getnewaddress'])

    const value: T.ActionResultMember[] = [
      single(i18n('Balance'), `${info.balance} DASH`),
      single(i18n('Unconfirmed'), `${info.unconfirmed_balance ?? 0} DASH`),
      single(i18n('Immature'), `${info.immature_balance ?? 0} DASH`),
      single(i18n('Transactions'), String(info.txcount)),
      single(
        i18n('Encrypted'),
        info.unlocked_until === undefined ? i18n('No') : i18n('Yes'),
      ),
      single(i18n('New Receive Address'), String(address), {
        copyable: true,
        qr: true,
      }),
    ]
    return {
      version: '1',
      title: i18n('Node Wallet'),
      message:
        info.unlocked_until === undefined
          ? i18n(
              'This wallet is not encrypted. Encrypt it from the Console action with: encryptwallet "your passphrase"',
            )
          : null,
      result: { type: 'group', value },
    }
  },
)

export const walletSend = sdk.Action.withInput(
  'wallet-send',

  async ({ effects }) => ({
    name: i18n('Send DASH'),
    description: i18n('Send DASH from the node wallet'),
    warning: i18n('Transactions cannot be reversed. Double-check the address.'),
    allowedStatuses: 'only-running',
    group: i18n('Wallet'),
    visibility: await walletVisibility(effects),
  }),

  InputSpec.of({
    address: Value.text({
      name: i18n('Destination Address'),
      required: true,
      default: null,
      patterns: [
        {
          regex: '^[X7][1-9A-HJ-NP-Za-km-z]{25,34}$',
          description: i18n(
            'Must be a mainnet Dash address (starts with X or 7).',
          ),
        },
      ],
    }),
    amount: Value.number({
      name: i18n('Amount'),
      required: true,
      default: null,
      min: 0.00001,
      integer: false,
      units: 'DASH',
    }),
    passphrase: Value.text({
      name: i18n('Wallet Passphrase'),
      description: i18n('Only if the wallet is encrypted.'),
      required: false,
      default: null,
      masked: true,
    }),
  }),

  async ({ effects }) => {},

  async ({ effects, input }) => {
    if (input.passphrase) {
      await dashCliJson(effects, [
        w,
        'walletpassphrase',
        input.passphrase,
        '60',
      ])
    }
    const txid = await dashCliJson<string>(effects, [
      w,
      'sendtoaddress',
      input.address,
      String(input.amount),
    ])
    return {
      version: '1',
      title: i18n('Transaction Sent'),
      message: null,
      result: {
        type: 'single',
        value: String(txid),
        copyable: true,
        masked: false,
        qr: false,
        launchable: false,
      },
    }
  },
)
