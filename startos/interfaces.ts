import { i18n } from './i18n'
import { sdk } from './sdk'
import {
  peerHostId,
  peerInterfaceId,
  peerPort,
  rpcHostId,
  rpcInterfaceId,
  rpcPort,
} from './utils'

export const setInterfaces = sdk.setupInterfaces(async ({ effects }) => {
  // RPC — for Dash Masternode Tool and other RPC clients (rpcauth required).
  const rpcOrigin = await sdk.MultiHost.of(effects, rpcHostId).bindPort(
    rpcPort,
    { protocol: 'http', preferredExternalPort: rpcPort },
  )
  const rpc = sdk.createInterface(effects, {
    name: i18n('RPC'),
    id: rpcInterfaceId,
    description: i18n(
      'Dash Core JSON-RPC. Use with Dash Masternode Tool and other RPC clients, after creating credentials with the Generate RPC Credentials action.',
    ),
    type: 'api',
    masked: false,
    schemeOverride: null,
    username: null,
    path: '',
    query: {},
  })
  const rpcReceipt = await rpcOrigin.export([rpc])

  // P2P — Dash network peers, masternode service address, and the
  // "trusted peer" for the Dash mobile wallet.
  const peerOrigin = await sdk.MultiHost.of(effects, peerHostId).bindPort(
    peerPort,
    {
      protocol: null,
      preferredExternalPort: peerPort,
      addSsl: null,
      secure: { ssl: false },
    },
  )
  const peer = sdk.createInterface(effects, {
    name: i18n('Peer'),
    id: peerInterfaceId,
    description: i18n(
      'Dash peer-to-peer port (9999). Masternodes must be reachable here from the internet. Also usable as a trusted peer in the Dash mobile wallet.',
    ),
    type: 'p2p',
    masked: false,
    schemeOverride: { ssl: null, noSsl: null },
    username: null,
    path: '',
    query: {},
  })
  const peerReceipt = await peerOrigin.export([peer])

  return [rpcReceipt, peerReceipt]
})
