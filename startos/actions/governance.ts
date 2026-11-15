import { dashConfFile, walletEnabled } from '../fileModels/dash.conf'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import {
  dashCliJson,
  GovernanceInfo,
  GovernanceObject,
  multiline,
} from '../utils'

const { InputSpec, Value } = sdk

type ProposalData = {
  name?: string
  payment_amount?: number
  url?: string
  start_epoch?: number
  end_epoch?: number
}

export const listProposals = sdk.Action.withoutInput(
  'governance-proposals',

  async ({ effects }) => ({
    name: i18n('Governance Proposals'),
    description: i18n(
      'List current budget proposals with their hashes and vote tallies',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n('Governance'),
    visibility: 'enabled',
  }),

  async ({ effects }) => {
    const objs = await dashCliJson<Record<string, GovernanceObject>>(effects, [
      'gobject',
      'list',
      'valid',
      'proposals',
    ])
    const gov = await dashCliJson<GovernanceInfo>(effects, [
      'getgovernanceinfo',
    ])

    const rows = Object.entries(objs ?? {})
      .map(([hash, o]) => {
        let d: ProposalData = {}
        try {
          d = JSON.parse(o.DataString ?? '{}')
        } catch {}
        return { hash, o, d }
      })
      .sort((a, b) => (b.o.AbsoluteYesCount ?? 0) - (a.o.AbsoluteYesCount ?? 0))

    const text = rows.length
      ? rows
          .map(({ hash, o, d }) =>
            [
              `${d.name ?? '(unnamed)'}${o.fCachedFunding ? '  [PASSING]' : ''}`,
              `  hash:    ${hash}`,
              `  amount:  ${d.payment_amount ?? '?'} DASH per cycle`,
              `  votes:   yes ${o.YesCount ?? 0} / no ${o.NoCount ?? 0} / abstain ${o.AbstainCount ?? 0}  (net ${o.AbsoluteYesCount ?? 0})`,
              d.url ? `  url:     ${d.url}` : null,
            ]
              .filter(Boolean)
              .join('\n'),
          )
          .join('\n\n')
      : i18n('No active proposals.')

    return {
      version: '1',
      title: i18n('Governance Proposals'),
      message: i18n(
        '${count} proposals. Next superblock at height ${height}; budget ${budget} DASH. Copy a hash to vote.',
        {
          count: String(rows.length),
          height: String(gov.nextsuperblock),
          budget: gov.governancebudget.toFixed(2),
        },
      ),
      result: multiline(i18n('Proposals'), text, 'dash-proposals.txt'),
    }
  },
)

export const voteProposal = sdk.Action.withInput(
  'governance-vote',

  async ({ effects }) => ({
    name: i18n('Vote on Proposal'),
    description: i18n(
      'Cast a vote with every masternode whose voting key is in this node’s wallet (gobject vote-many). Not available in masternode mode — vote from Dash Masternode Tool or the wallet holding your voting key instead.',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n('Governance'),
    visibility: walletEnabled(await dashConfFile.read().const(effects))
      ? 'enabled'
      : {
          disabled: i18n(
            'The node wallet is off (masternode mode or Disable Node Wallet).',
          ),
        },
  }),

  InputSpec.of({
    hash: Value.text({
      name: i18n('Proposal Hash'),
      description: i18n('From the Governance Proposals action.'),
      required: true,
      default: null,
      patterns: [
        {
          regex: '^[0-9a-fA-F]{64}$',
          description: i18n('Must be 64 hexadecimal characters.'),
        },
      ],
    }),
    outcome: Value.select({
      name: i18n('Vote'),
      default: 'yes',
      values: { yes: i18n('Yes'), no: i18n('No'), abstain: i18n('Abstain') },
    }),
    signal: Value.select({
      name: i18n('Signal'),
      description: i18n('Almost always "funding".'),
      default: 'funding',
      values: {
        funding: 'funding',
        valid: 'valid',
        delete: 'delete',
        endorsed: 'endorsed',
      },
    }),
  }),

  async ({ effects }) => {},

  async ({ effects, input }) => {
    const res = await dashCliJson<{ overall?: string }>(effects, [
      'gobject',
      'vote-many',
      input.hash.toLowerCase(),
      input.signal,
      input.outcome,
    ])
    return {
      version: '1',
      title: i18n('Vote Submitted'),
      message: res?.overall ?? null,
      result: multiline(i18n('Result'), JSON.stringify(res, null, 2)),
    }
  },
)
