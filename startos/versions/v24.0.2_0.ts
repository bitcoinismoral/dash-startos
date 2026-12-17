import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const v24_0_2_0 = VersionInfo.of({
  version: '24.0.2:0',
  releaseNotes: {
    en_US:
      'Dash Core 24.0.2. This release carries the mandatory v24 network upgrade (hard fork): every node must run v24 before it activates, and masternodes that stay on v23 receive PoSe penalties. It also fixes a memory leak in v24.0.0. On the first start, nodes with the address, spent and timestamp indexes enabled migrate them to a new database, which can take 20-40 minutes or longer. New node wallets are now descriptor wallets; the existing wallet keeps working. Downgrading to v23 is not supported.',
  },
  migrations: {
    // dash.conf needs no changes: this package sets none of the options
    // that v24 masternodes refuse, and Dash Core migrates its own indexes.
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
