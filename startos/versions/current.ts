import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '24.0.7:0',
  releaseNotes: {
    en_US:
      'Dash Core 24.0.7. Fixes a way for a single masternode operator to make nodes disagree on whether a superblock is paid, which could split the network at a superblock height; masternodes and nodes that follow governance should upgrade before the next superblock. Also includes the fixes from 24.0.3, 24.0.5 and 24.0.6: masternodes no longer cast extra governance votes, several denial-of-service and crash fixes, index startup after an unclean stop, and InstantSend handling in a full mempool. No configuration changes are needed.',
  },
  migrations: {
    // Patch releases within v24: dash.conf needs no changes. This package
    // never sets -maxmempool, which v24.0.5+ masternodes require to be >= 500.
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
