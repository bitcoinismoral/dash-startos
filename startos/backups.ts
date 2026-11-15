import { sdk } from './sdk'

/**
 * Back up dash.conf (which holds the masternode BLS operator key and rpcauth
 * entries), the wallet, and package state. Chain data is tens of GB and is
 * re-synced from the network after a restore, so it is excluded.
 */
export const { createBackup, restoreInit } = sdk.setupBackups(async () =>
  sdk.Backups.ofVolumes('main', 'startos').setOptions({
    exclude: [
      'blocks/',
      'chainstate/',
      'evodb/',
      'llmq/',
      'indexes/',
      '.cookie',
      '.lock',
      '*.pid',
      '**/*-journal',
    ],
  }),
)
