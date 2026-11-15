import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { peerPort, rpccookiefile, rpcPort } from '../utils'

// INI parsing yields strings; a repeated key yields an array.
const iniString = z
  .union([z.array(z.string()).transform((a) => a.at(-1)!), z.string()])
  .optional()
  .catch(undefined)

const iniStringArray = z
  .union([z.array(z.string()), z.string().transform((s) => [s])])
  .optional()
  .catch(undefined)

const iniNumber = z
  .union([
    z.array(z.string()).transform((a) => Number(a.at(-1))),
    z.string().transform(Number),
    z.number(),
  ])
  .pipe(z.number())
  .optional()
  .catch(undefined)

/** Dash reads booleans as integers, so flags are written as 1 / 0. */
const iniFlag = z
  .union([
    z.array(z.string()).transform((a) => a.at(-1)!),
    z.string(),
    z.number(),
    z.boolean(),
  ])
  .transform((v) => (v === true || Number(v) ? 1 : 0))
  .optional()
  .catch(undefined)

/**
 * dash.conf, modelled directly. Unknown keys are preserved (looseObject), so
 * anything added by hand survives.
 *
 * Enforced on every write: server, listen, RPC binding for the StartOS
 * network, the mainnet ports, cookie auth, and txindex (masternode mode forces
 * it anyway and Dash Masternode Tool needs it). rpcuser/rpcpassword are
 * stripped in favour of rpcauth entries.
 */
export const shape = z.looseObject({
  // Enforced
  server: z.literal(1).catch(1),
  listen: z.literal(1).catch(1),
  rpcbind: z.literal('0.0.0.0').catch('0.0.0.0'),
  rpcallowip: z.literal('0.0.0.0/0').catch('0.0.0.0/0'),
  rpcport: z.literal(rpcPort).catch(rpcPort),
  port: z.literal(peerPort).catch(peerPort),
  rpccookiefile: z.literal(rpccookiefile).catch(rpccookiefile),
  txindex: z.literal(1).catch(1),
  rpcuser: z.undefined().optional().catch(undefined),
  rpcpassword: z.undefined().optional().catch(undefined),

  // RPC users (hashed, from the Generate RPC Credentials action)
  rpcauth: iniStringArray,

  // Masternode
  masternodeblsprivkey: iniString,
  externalip: iniString,

  // Indexes needed by Dash Masternode Tool / Insight-style explorers
  addressindex: iniFlag,
  spentindex: iniFlag,
  timestampindex: iniFlag,

  // Network / wallet
  peerbloomfilters: iniFlag,
  maxconnections: iniNumber,
  disablewallet: iniFlag,

  // Performance
  dbcache: iniNumber,
  rpcthreads: iniNumber,
  rpcworkqueue: iniNumber,
})

export type DashConf = z.infer<typeof shape>

/** Drop unset keys so the INI writer never emits `key=undefined`. */
function clean(conf: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(conf).filter(([, v]) => v !== undefined && v !== null),
  )
}

export const dashConfFile = FileHelper.ini(
  { base: sdk.volumes.main, subpath: '/dash.conf' },
  shape,
  { bracketedArray: false },
  {
    onRead: (a) => a,
    onWrite: (a) => clean(a),
  },
)

/** True when dash.conf puts the node in masternode mode. */
export function isMasternode(conf: DashConf | null | undefined): boolean {
  return !!conf?.masternodeblsprivkey
}

/** True when the node's built-in wallet is available. */
export function walletEnabled(conf: DashConf | null | undefined): boolean {
  return !isMasternode(conf) && !conf?.disablewallet
}
