import { T } from '@start9labs/start-sdk'
import { i18n } from './i18n'
import { sdk } from './sdk'

// Host ids (sdk.MultiHost groups) and the interface ids exported on them.
export const rpcHostId = 'rpc'
export const peerHostId = 'peer'
export const rpcInterfaceId = 'rpc'
export const peerInterfaceId = 'peer'

/** Dash mainnet JSON-RPC port. */
export const rpcPort = 9998
/**
 * Dash mainnet P2P port. Mainnet masternodes must be reachable on exactly this
 * port, so the peer binding asks StartOS for 9999 on the outside too.
 */
export const peerPort = 9999

/** dashd's datadir inside the container. The `main` volume is mounted here. */
export const rootDir = '/root/.dashcore'
export const rpccookiefile = '.cookie'
export const cookiePath = `${rootDir}/${rpccookiefile}`

/** Wallet the package creates when the node is not in masternode mode. */
export const defaultWallet = 'main'

export const dashMounts = sdk.Mounts.of().mountVolume({
  volumeId: 'main',
  subpath: null,
  mountpoint: rootDir,
  readonly: false,
})

/** dash-cli prefix used by health checks and actions. */
export function dashCliArgs(): string[] {
  return [
    'dash-cli',
    `-datadir=${rootDir}`,
    `-rpccookiefile=${cookiePath}`,
    `-rpcport=${rpcPort}`,
    '-rpcconnect=127.0.0.1',
  ]
}

export type CliResult = { ok: boolean; stdout: string; stderr: string }

/** Run one dash-cli call from an action, in a throwaway subcontainer. */
export async function dashCli(
  effects: T.Effects,
  args: string[],
): Promise<CliResult> {
  const res = await sdk.SubContainer.withTemp(
    effects,
    { imageId: 'dash' },
    dashMounts,
    'dash-cli',
    (subc) => subc.exec([...dashCliArgs(), ...args]),
  )
  return {
    ok: res.exitCode === 0,
    stdout: String(res.stdout ?? '').trim(),
    stderr: String(res.stderr ?? '').trim(),
  }
}

/** dash-cli's error text, without its `error code:` / `error message:` framing. */
export function cliError(res: CliResult): string {
  const text = res.stderr || res.stdout
  return (
    text
      .split('\n')
      .filter((l) => !/^error (code|message):/.test(l.trim()))
      .join('\n')
      .trim() || text
  )
}

/** Run dash-cli and parse JSON output, throwing a user-facing error on failure. */
export async function dashCliJson<A>(
  effects: T.Effects,
  args: string[],
): Promise<A> {
  const res = await dashCli(effects, args)
  if (!res.ok) {
    throw new Error(
      i18n('Dash Core returned an error: ${error}', { error: cliError(res) }),
    )
  }
  try {
    return JSON.parse(res.stdout) as A
  } catch {
    return res.stdout as unknown as A
  }
}

/**
 * Split a console line into arguments, honouring single and double quotes so
 * JSON arguments like '["1.2.3.4:9999"]' survive intact.
 */
export function splitArgs(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let quote: '"' | "'" | null = null
  let started = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quote) {
      if (c === quote) quote = null
      else if (c === '\\' && quote === '"' && i + 1 < line.length)
        cur += line[++i]
      else cur += c
    } else if (c === '"' || c === "'") {
      quote = c
      started = true
    } else if (/\s/.test(c)) {
      if (started) out.push(cur)
      cur = ''
      started = false
    } else {
      cur += c
      started = true
    }
  }
  if (started) out.push(cur)
  return out
}

export function single(
  name: string,
  value: string,
  opts: { copyable?: boolean; masked?: boolean; qr?: boolean } = {},
): T.ActionResultMember {
  return {
    type: 'single',
    name,
    description: null,
    value,
    copyable: opts.copyable ?? false,
    masked: opts.masked ?? false,
    qr: opts.qr ?? false,
    launchable: false,
  }
}

export function multiline(
  name: string,
  value: string,
  filename: string | null = null,
): T.ActionResultMember {
  return {
    type: 'multiline',
    name,
    description: null,
    value,
    copyable: true,
    masked: false,
    qr: false,
    filename,
  }
}

// ---- RPC response shapes (only the fields this package reads) ----

export type GetBlockchainInfo = {
  chain: string
  blocks: number
  headers: number
  verificationprogress: number
  initialblockdownload: boolean
  size_on_disk: number
}

export type GetNetworkInfo = {
  subversion: string
  version: number
  connections: number
  connections_in?: number
  connections_out?: number
}

export type MnSyncStatus = {
  AssetName: string
  IsBlockchainSynced: boolean
  IsSynced: boolean
}

export type MasternodeStatus = {
  outpoint?: string
  service?: string
  proTxHash?: string
  type?: string
  collateralHash?: string
  collateralIndex?: number
  dmnState?: Record<string, unknown>
  state: string
  status: string
}

export type MasternodeCount = {
  total: number
  enabled: number
}

export type GovernanceInfo = {
  lastsuperblock: number
  nextsuperblock: number
  governancebudget: number
  proposalfee: number
}

export type GovernanceObject = {
  DataString?: string
  Hash?: string
  ObjectType?: number
  YesCount?: number
  NoCount?: number
  AbstainCount?: number
  AbsoluteYesCount?: number
  fCachedFunding?: boolean
  fBlockchainValidity?: boolean
}
