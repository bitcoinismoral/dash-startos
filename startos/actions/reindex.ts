import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'

export const reindex = sdk.Action.withoutInput(
  'reindex',

  async ({ effects }) => ({
    name: i18n('Reindex Blockchain'),
    description: i18n(
      'Rebuild the block index, chainstate and all enabled indexes from the blocks on disk. Use only if the database is corrupt.',
    ),
    warning: i18n(
      'Dash Core restarts and reindexes, which takes many hours. A masternode is offline (and may be PoSe-penalised) until it finishes.',
    ),
    allowedStatuses: 'any',
    group: i18n('Advanced'),
    visibility: 'enabled',
  }),

  async ({ effects }) => {
    await storeJson.merge(effects, { reindex: true })
    const status = await sdk.getStatus(effects, { packageId: 'dash' }).once()
    if (status?.desired.main === 'running') {
      await sdk.restart(effects)
      return {
        version: '1',
        title: i18n('Reindexing'),
        message: i18n('Restarting Dash Core with -reindex.'),
        result: null,
      }
    }
    return {
      version: '1',
      title: i18n('Reindex Scheduled'),
      message: i18n('Dash Core will reindex the next time it starts.'),
      result: null,
    }
  },
)
