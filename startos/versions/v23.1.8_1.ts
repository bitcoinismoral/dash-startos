import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const v23_1_8_1 = VersionInfo.of({
  version: '23.1.8:1',
  releaseNotes: {
    en_US:
      'Initial release: Dash Core 23.1.8 full node with masternode, governance, wallet and console actions.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
