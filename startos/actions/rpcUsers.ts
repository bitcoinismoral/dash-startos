import { T, utils } from '@start9labs/start-sdk'
import { createHmac, randomBytes } from 'crypto'
import { dashConfFile } from '../fileModels/dash.conf'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { rpcPort, single } from '../utils'

const { InputSpec, Value } = sdk

async function rpcUsers(): Promise<string[]> {
  const entries = (await dashConfFile.read().once())?.rpcauth ?? []
  return entries.map((e) => e.split(':', 1)[0]).filter(Boolean)
}

/**
 * Same format as Dash Core's share/rpcauth/rpcauth.py:
 *   <user>:<salt>$<hex(HMAC-SHA256(key=salt, msg=password))>
 */
function rpcauthLine(user: string, password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hmac = createHmac('sha256', salt).update(password).digest('hex')
  return `${user}:${salt}$${hmac}`
}

export const generateRpcUser = sdk.Action.withInput(
  'generate-rpc-user',

  async ({ effects }) => ({
    name: i18n('Generate RPC Credentials'),
    description: i18n(
      'Create a username and random password for remote RPC clients such as Dash Masternode Tool. Only a salted hash is stored in dash.conf.',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: i18n('RPC Users'),
    visibility: 'enabled',
  }),

  InputSpec.of({
    username: Value.text({
      name: i18n('Username'),
      description: i18n('Must differ from every existing RPC user.'),
      required: true,
      default: 'dmt',
      patterns: [
        {
          regex: '^[a-zA-Z0-9_]+$',
          description: i18n('Letters, numbers and underscore only.'),
        },
      ],
    }),
  }),

  async ({ effects }) => {},

  async ({ effects, input }) => {
    const existing = await rpcUsers()
    if (existing.includes(input.username)) {
      throw new Error(
        i18n('An RPC user named ${username} already exists.', {
          username: input.username,
        }),
      )
    }
    const password = utils.getDefaultString({
      charset: 'a-z,A-Z,0-9',
      len: 32,
    })
    const current = (await dashConfFile.read().once())?.rpcauth ?? []
    await dashConfFile.merge(effects, {
      rpcauth: [...current, rpcauthLine(input.username, password)],
    })

    const value: T.ActionResultMember[] = [
      single(i18n('Username'), input.username, { copyable: true }),
      single(i18n('Password'), password, { copyable: true, masked: true }),
      single(i18n('RPC Port'), String(rpcPort), { copyable: true }),
    ]
    return {
      version: '1',
      title: i18n('RPC Credentials Created'),
      message: i18n(
        'Save this password now — it cannot be shown again. Dash Core restarts to load the new user. Find the host address under this service’s RPC interface.',
      ),
      result: { type: 'group', value },
    }
  },
)

export const deleteRpcUsers = sdk.Action.withInput(
  'delete-rpc-users',

  async ({ effects }) => ({
    name: i18n('Delete RPC Users'),
    description: i18n('Revoke RPC credentials created earlier'),
    warning: null,
    allowedStatuses: 'any',
    group: i18n('RPC Users'),
    visibility: (await dashConfFile
      .read((c) => c.rpcauth?.length)
      .const(effects))
      ? 'enabled'
      : 'hidden',
  }),

  InputSpec.of({
    users: Value.dynamicMultiselect(async ({ effects }) => {
      const names = await rpcUsers()
      return {
        name: i18n('RPC Users to Delete'),
        default: [],
        values: Object.fromEntries(names.map((n) => [n, n])),
      }
    }),
  }),

  async ({ effects }) => {},

  async ({ effects, input }) => {
    const current = (await dashConfFile.read().once())?.rpcauth ?? []
    const kept = current.filter(
      (e) => !input.users.includes(e.split(':', 1)[0]),
    )
    await dashConfFile.merge(effects, {
      rpcauth: kept.length ? kept : undefined,
    })
  },
)
