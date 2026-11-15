import { T } from '@start9labs/start-sdk'
import { dashConfFile, isMasternode } from '../fileModels/dash.conf'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import {
  dashCliJson,
  MasternodeStatus,
  multiline,
  peerPort,
  single,
} from '../utils'

const { InputSpec, Value } = sdk

const group = 'Masternode'

export const generateBlsKey = sdk.Action.withoutInput(
  'masternode-generate-bls',

  async ({ effects }) => ({
    name: i18n('Generate BLS Operator Key'),
    description: i18n(
      'Generate a new BLS key pair for a masternode operator. The public key goes in your ProRegTx; the secret key goes into Configure Masternode.',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n(group),
    visibility: 'enabled',
  }),

  async ({ effects }) => {
    const keys = await dashCliJson<{
      secret: string
      public: string
      scheme?: string
    }>(effects, ['bls', 'generate'])

    return {
      version: '1',
      title: i18n('New BLS Key Pair'),
      message: i18n(
        'Dash Core does NOT store this key pair. Save both values somewhere safe now. Then run Configure Masternode with the secret key, and use the public key as operatorPubKey when you register (protx register_prepare / register_fund) or with Dash Masternode Tool.',
      ),
      result: {
        type: 'group',
        value: [
          single(i18n('BLS Public Key (operatorPubKey)'), keys.public, {
            copyable: true,
          }),
          single(i18n('BLS Secret Key (masternodeblsprivkey)'), keys.secret, {
            copyable: true,
            masked: true,
          }),
          single(i18n('Scheme'), keys.scheme ?? 'basic'),
        ],
      },
    }
  },
)

export const configureMasternode = sdk.Action.withInput(
  'masternode-configure',

  async ({ effects }) => ({
    name: i18n('Configure Masternode'),
    description: i18n(
      'Turn on masternode mode with your operator BLS secret key and the public IPv4 address this node is reachable at on port 9999.',
    ),
    warning: i18n(
      'Masternode mode disables the built-in node wallet (its files are kept). Keep your 1000 DASH collateral in a separate wallet — ideally a hardware wallet.',
    ),
    allowedStatuses: 'any',
    group: i18n(group),
    visibility: 'enabled',
  }),

  InputSpec.of({
    masternodeblsprivkey: Value.text({
      name: i18n('Operator BLS Secret Key'),
      description: i18n(
        'The "secret" value from Generate BLS Operator Key (or from your hosting provider / DMT).',
      ),
      required: true,
      default: null,
      masked: true,
      patterns: [
        {
          regex: '^[0-9a-fA-F]{64}$',
          description: i18n('Must be 64 hexadecimal characters.'),
        },
      ],
    }),
    externalip: Value.text({
      name: i18n('Public IPv4 Address'),
      description: i18n(
        'The static public IP your router (or StartTunnel / VPS gateway) forwards TCP port 9999 from. It must match the IP:9999 in your ProRegTx.',
      ),
      required: true,
      default: null,
      placeholder: '203.0.113.10',
      patterns: [
        {
          regex:
            '^((25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\\.){3}(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])$',
          description: i18n('Must be an IPv4 address such as 203.0.113.10.'),
        },
      ],
    }),
  }),

  async ({ effects }) => {
    const c = await dashConfFile.read().once()
    return {
      masternodeblsprivkey: c?.masternodeblsprivkey,
      externalip: c?.externalip,
    }
  },

  async ({ effects, input }) => {
    await dashConfFile.merge(effects, {
      masternodeblsprivkey: input.masternodeblsprivkey.toLowerCase(),
      externalip: input.externalip,
    })
    return {
      version: '1',
      title: i18n('Masternode Mode Enabled'),
      message: i18n(
        'Dash Core restarts in masternode mode. Register with service address ${ip}:${port} if you have not already. The Masternode health check shows READY once the ProRegTx is mined and the node is synced.',
        { ip: input.externalip, port: String(peerPort) },
      ),
      result: null,
    }
  },
)

export const disableMasternode = sdk.Action.withoutInput(
  'masternode-disable',

  async ({ effects }) => ({
    name: i18n('Disable Masternode Mode'),
    description: i18n(
      'Remove the operator BLS key from dash.conf and run as a regular full node',
    ),
    warning: i18n(
      'This node stops serving as a masternode. If it is registered, it will be PoSe-penalised and eventually banned. Back up the BLS secret key first if you still need it.',
    ),
    allowedStatuses: 'any',
    group: i18n(group),
    visibility: isMasternode(await dashConfFile.read().const(effects))
      ? 'enabled'
      : 'hidden',
  }),

  async ({ effects }) => {
    await dashConfFile.merge(effects, { masternodeblsprivkey: undefined })
  },
)

export const masternodeStatus = sdk.Action.withoutInput(
  'masternode-status',

  async ({ effects }) => ({
    name: i18n('Masternode Status'),
    description: i18n(
      'State, ProTx hash, service address, PoSe score and payout details of this masternode',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n(group),
    visibility: isMasternode(await dashConfFile.read().const(effects))
      ? 'enabled'
      : { disabled: i18n('Masternode mode is off.') },
  }),

  async ({ effects }) => {
    const st = await dashCliJson<MasternodeStatus>(effects, [
      'masternode',
      'status',
    ])
    const s = st.dmnState ?? {}
    const str = (v: unknown) =>
      v === undefined || v === null || v === '' ? '—' : String(v)

    const value: T.ActionResultMember[] = [
      single(i18n('State'), st.state),
      single(i18n('Status'), st.status),
      single(i18n('ProTx Hash'), str(st.proTxHash), { copyable: true }),
      single(i18n('Type'), str(st.type)),
      single(i18n('Service'), str(st.service)),
      single(i18n('Collateral'), str(st.outpoint), { copyable: true }),
      single(i18n('PoSe Penalty'), str(s.PoSePenalty)),
      single(i18n('Registered Height'), str(s.registeredHeight)),
      single(i18n('Last Paid Height'), str(s.lastPaidHeight)),
      single(i18n('Payout Address'), str(s.payoutAddress), { copyable: true }),
      single(i18n('Voting Address'), str(s.votingAddress), { copyable: true }),
      multiline(i18n('Raw Status'), JSON.stringify(st, null, 2)),
    ]

    return {
      version: '1',
      title: i18n('Masternode Status'),
      message: null,
      result: { type: 'group', value },
    }
  },
)
