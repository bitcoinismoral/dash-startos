import { access, rm } from 'fs/promises'
import {
  dashConfFile,
  isMasternode,
  walletEnabled,
} from './fileModels/dash.conf'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { sdk } from './sdk'
import {
  cookiePath,
  dashCliArgs,
  dashMounts,
  defaultWallet,
  GetBlockchainInfo,
  GetNetworkInfo,
  MasternodeStatus,
  MnSyncStatus,
  rootDir,
  rpcPort,
} from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  console.info('Starting Dash Core')

  const store = await storeJson.read().once()
  if (!store) throw new Error('No store.json')

  // Watch dash.conf: any edit made by an action restarts dashd with it.
  const conf = await dashConfFile.read().const(effects)
  if (!conf) throw new Error('No dash.conf')

  const masternode = isMasternode(conf)
  const wallet = walletEnabled(conf)

  const args = [`-datadir=${rootDir}`]
  if (store.reindex) {
    args.push('-reindex')
    await storeJson.merge(effects, { reindex: false, fullySynced: false })
  }

  const dashSub = await sdk.SubContainer.eager(
    effects,
    { imageId: 'dash' },
    dashMounts,
    'dashd-sub',
  )

  const cookieFsPath = `${dashSub.rootfs}${cookiePath}`
  // A stale cookie would let the ready check pass before dashd is up.
  await rm(cookieFsPath, { force: true })

  const cli = async <A>(...cmd: string[]): Promise<A | null> => {
    const res = await dashSub.exec([...dashCliArgs(), ...cmd])
    if (res.exitCode !== 0 || typeof res.stdout !== 'string' || !res.stdout)
      return null
    try {
      return JSON.parse(res.stdout) as A
    } catch {
      return null
    }
  }

  const daemons = sdk.Daemons.of(effects)
    .addDaemon('dashd', {
      subcontainer: dashSub,
      exec: {
        command: ['dashd', ...args],
        sigtermTimeout: 300_000,
      },
      ready: {
        display: 'RPC',
        fn: async () => {
          try {
            await access(cookieFsPath)
          } catch {
            return {
              result: 'starting',
              message: i18n('The Dash RPC interface is not ready'),
            }
          }
          return sdk.healthCheck.checkPortListening(effects, rpcPort, {
            successMessage: i18n('The Dash RPC interface is ready'),
            errorMessage: i18n('The Dash RPC interface is not ready'),
          })
        },
      },
      requires: [],
    })
    .addHealthCheck('sync', {
      ready: {
        display: i18n('Blockchain Sync'),
        trigger: sdk.trigger.statusTrigger(30_000, {
          starting: 5_000,
          failure: 5_000,
        }),
        fn: async () => {
          const info = await cli<GetBlockchainInfo>('getblockchaininfo')
          if (!info)
            return {
              result: 'starting',
              message: i18n('Dash Core is starting…'),
            }

          if (info.initialblockdownload || info.headers - info.blocks > 2) {
            return {
              result: 'loading',
              message: i18n('Syncing blocks: ${percentage}%', {
                percentage: (info.verificationprogress * 100).toFixed(2),
              }),
            }
          }

          // Chain is synced; masternode lists, quorums and governance sync next.
          const mn = await cli<MnSyncStatus>('mnsync', 'status')
          if (mn && !mn.IsSynced) {
            return {
              result: 'loading',
              message: i18n('Blocks synced. Syncing ${asset}…', {
                asset: mn.AssetName,
              }),
            }
          }

          if (!store.fullySynced) {
            store.fullySynced = true
            await storeJson.merge(effects, { fullySynced: true })
            await sdk.notification.create(effects, {
              level: 'success',
              title: i18n('Sync Complete'),
              message: i18n('Dash Core is fully synced.'),
            })
          }
          return { result: 'success', message: i18n('Fully synced') }
        },
      },
      requires: ['dashd'],
    })
    .addHealthCheck('peers', {
      ready: {
        display: i18n('Peers'),
        trigger: sdk.trigger.statusTrigger(60_000, { starting: 10_000 }),
        fn: async () => {
          const ni = await cli<GetNetworkInfo>('getnetworkinfo')
          if (!ni)
            return {
              result: 'starting',
              message: i18n('Dash Core is starting…'),
            }
          const inbound = String(ni.connections_in ?? 0)
          const outbound = String(ni.connections_out ?? ni.connections)
          if (ni.connections === 0)
            return {
              result: 'loading',
              message: i18n('Looking for peers…'),
            }
          return {
            result: 'success',
            message: i18n('Outbound: ${outbound}, inbound: ${inbound}', {
              outbound,
              inbound,
            }),
          }
        },
      },
      requires: ['dashd'],
    })
    .addHealthCheck('masternode', {
      ready: {
        display: i18n('Masternode'),
        trigger: sdk.trigger.statusTrigger(60_000, { starting: 10_000 }),
        fn: async () => {
          if (!masternode)
            return {
              result: 'disabled',
              message: i18n(
                'Masternode mode is off. Use the Configure Masternode action to enable it.',
              ),
            }
          if (!conf.externalip)
            return {
              result: 'failure',
              message: i18n(
                'Masternode mode is on but no external IP is set. Run Configure Masternode.',
              ),
            }
          const st = await cli<MasternodeStatus>('masternode', 'status')
          if (!st)
            return {
              result: 'starting',
              message: i18n('Waiting for masternode status…'),
            }
          switch (st.state) {
            case 'READY':
              return {
                result: 'success',
                message: i18n('Masternode is active: ${status}', {
                  status: st.status,
                }),
              }
            case 'WAITING_FOR_PROTX':
              return {
                result: 'loading',
                message: i18n(
                  'Waiting for the ProRegTx on-chain. Register this masternode with its BLS public key and ${ip}:9999.',
                  { ip: conf.externalip },
                ),
              }
            default:
              return {
                result: 'failure',
                message: i18n('Masternode ${state}: ${status}', {
                  state: st.state,
                  status: st.status,
                }),
              }
          }
        },
      },
      requires: ['dashd'],
    })

  if (wallet) {
    // Create / load the default wallet once RPC is up. load_on_startup pins it
    // in dashd's settings.json so it also loads if this races a slow start.
    return daemons.addOneshot('wallet', {
      subcontainer: dashSub,
      exec: {
        fn: async () => {
          const loaded = await cli<string[]>('listwallets')
          if (loaded?.includes(defaultWallet)) return null
          const load = await dashSub.exec([
            ...dashCliArgs(),
            'loadwallet',
            defaultWallet,
            'true',
          ])
          if (load.exitCode !== 0) {
            await dashSub.exec([
              ...dashCliArgs(),
              '-named',
              'createwallet',
              `wallet_name=${defaultWallet}`,
              'load_on_startup=true',
            ])
          }
          return null
        },
      },
      requires: ['dashd'],
    })
  }

  return daemons
})
