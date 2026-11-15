import { T } from '@start9labs/start-sdk'
import { dashConfFile, isMasternode } from '../fileModels/dash.conf'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import {
  dashCliJson,
  GetBlockchainInfo,
  GetNetworkInfo,
  GovernanceInfo,
  MasternodeCount,
  MnSyncStatus,
  peerPort,
  rpcPort,
  single,
} from '../utils'

export const nodeInfo = sdk.Action.withoutInput(
  'node-info',

  async ({ effects }) => ({
    name: i18n('Node Info'),
    description: i18n(
      'Sync progress, peers, masternode network and governance overview for this Dash node',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: null,
    visibility: 'enabled',
  }),

  async ({ effects }) => {
    const bci = await dashCliJson<GetBlockchainInfo>(effects, [
      'getblockchaininfo',
    ])
    const ni = await dashCliJson<GetNetworkInfo>(effects, ['getnetworkinfo'])
    const mnsync = await dashCliJson<MnSyncStatus>(effects, [
      'mnsync',
      'status',
    ])
    const count = await dashCliJson<MasternodeCount>(effects, [
      'masternode',
      'count',
    ])
    const gov = await dashCliJson<GovernanceInfo>(effects, [
      'getgovernanceinfo',
    ])
    const conf = await dashConfFile.read().once()

    const value: T.ActionResultMember[] = [
      {
        type: 'group',
        name: i18n('Blockchain'),
        description: null,
        value: [
          single(i18n('Version'), ni.subversion),
          single(i18n('Chain'), bci.chain),
          single(i18n('Block Height'), String(bci.blocks)),
          single(i18n('Header Height'), String(bci.headers)),
          single(
            i18n('Sync Progress'),
            `${(bci.verificationprogress * 100).toFixed(2)}%`,
          ),
          single(
            i18n('Masternode Sync'),
            mnsync.IsSynced ? i18n('Complete') : mnsync.AssetName,
          ),
          single(
            i18n('Size on Disk'),
            `${(bci.size_on_disk / 1e9).toFixed(1)} GB`,
          ),
        ],
      },
      {
        type: 'group',
        name: i18n('Network'),
        description: null,
        value: [
          single(
            i18n('Peer Connections'),
            `${ni.connections} (${ni.connections_in ?? 0} in / ${ni.connections_out ?? 0} out)`,
          ),
          single(i18n('P2P Port'), String(peerPort)),
          single(i18n('RPC Port'), String(rpcPort)),
          single(
            i18n('Masternode Mode'),
            isMasternode(conf) ? i18n('On') : i18n('Off'),
          ),
          single(i18n('External IP'), conf?.externalip ?? i18n('Not set')),
        ],
      },
      {
        type: 'group',
        name: i18n('Masternode Network & Governance'),
        description: null,
        value: [
          single(
            i18n('Masternodes (enabled / total)'),
            `${count.enabled} / ${count.total}`,
          ),
          single(i18n('Last Superblock'), String(gov.lastsuperblock)),
          single(i18n('Next Superblock'), String(gov.nextsuperblock)),
          single(
            i18n('Governance Budget'),
            `${gov.governancebudget.toFixed(2)} DASH`,
          ),
        ],
      },
    ]

    return {
      version: '1',
      title: i18n('Dash Node Info'),
      message: null,
      result: { type: 'group', value },
    }
  },
)
