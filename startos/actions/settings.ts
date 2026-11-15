import { dashConfFile } from '../fileModels/dash.conf'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'

const { InputSpec, Value } = sdk

const inputSpec = InputSpec.of({
  insightIndexes: Value.toggle({
    name: i18n('Address, Spent & Timestamp Indexes'),
    description: i18n(
      'Builds addressindex, spentindex and timestampindex. Required if you point Dash Masternode Tool (or an Insight-style explorer) at this node over RPC.',
    ),
    warning: i18n(
      'Changing this rebuilds the whole database (-reindex) on the next start, which takes many hours.',
    ),
    default: false,
  }),
  peerbloomfilters: Value.toggle({
    name: i18n('Serve SPV Wallets (Bloom Filters)'),
    description: i18n(
      'Lets light wallets such as the Dash mobile wallet sync from this node when it is set as their trusted peer.',
    ),
    default: true,
  }),
  disablewallet: Value.toggle({
    name: i18n('Disable Node Wallet'),
    description: i18n(
      'Turn off the built-in Dash Core wallet. Masternode mode always turns it off.',
    ),
    default: false,
  }),
  dbcache: Value.number({
    name: i18n('Database Cache'),
    description: i18n(
      'RAM (MiB) used for the UTXO cache. Higher values speed up initial sync.',
    ),
    required: false,
    default: null,
    min: 4,
    integer: true,
    units: 'MiB',
    footnote: i18n('Leave blank for the Dash Core default (450).'),
  }),
  maxconnections: Value.number({
    name: i18n('Maximum Connections'),
    description: i18n('Maximum number of peer connections.'),
    required: false,
    default: null,
    min: 8,
    max: 1000,
    integer: true,
    footnote: i18n('Leave blank for the Dash Core default (125).'),
  }),
})

export const settings = sdk.Action.withInput(
  'settings',

  async ({ effects }) => ({
    name: i18n('Node Settings'),
    description: i18n('Indexes, light-wallet support, wallet and performance'),
    warning: null,
    allowedStatuses: 'any',
    group: i18n('Configuration'),
    visibility: 'enabled',
  }),

  inputSpec,

  async ({ effects }) => {
    const c = await dashConfFile.read().once()
    return {
      insightIndexes: !!(c?.addressindex && c?.spentindex && c?.timestampindex),
      peerbloomfilters: c?.peerbloomfilters !== 0,
      disablewallet: !!c?.disablewallet,
      dbcache: c?.dbcache ?? null,
      maxconnections: c?.maxconnections ?? null,
    }
  },

  async ({ effects, input }) => {
    const c = await dashConfFile.read().once()
    const before = !!(c?.addressindex && c?.spentindex && c?.timestampindex)
    const flag = input.insightIndexes ? 1 : 0

    if (before !== input.insightIndexes) {
      await storeJson.merge(effects, { reindex: true })
    }

    await dashConfFile.merge(effects, {
      addressindex: flag,
      spentindex: flag,
      timestampindex: flag,
      peerbloomfilters: input.peerbloomfilters ? 1 : 0,
      disablewallet: input.disablewallet ? 1 : undefined,
      dbcache: input.dbcache ?? undefined,
      maxconnections: input.maxconnections ?? undefined,
    })

    if (before !== input.insightIndexes) {
      return {
        version: '1',
        title: i18n('Settings Saved'),
        message: i18n(
          'The index setting changed, so Dash Core will reindex the blockchain the next time it starts. This takes many hours.',
        ),
        result: null,
      }
    }
  },
)
