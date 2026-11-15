import { sdk } from '../sdk'
import { consoleCommand } from './console'
import { listProposals, voteProposal } from './governance'
import {
  configureMasternode,
  disableMasternode,
  generateBlsKey,
  masternodeStatus,
} from './masternode'
import { nodeInfo } from './nodeInfo'
import { reindex } from './reindex'
import { deleteRpcUsers, generateRpcUser } from './rpcUsers'
import { settings } from './settings'
import { walletOverview, walletSend } from './wallet'

export const actions = sdk.Actions.of()
  .addAction(nodeInfo)
  .addAction(settings)
  .addAction(generateRpcUser)
  .addAction(deleteRpcUsers)
  .addAction(generateBlsKey)
  .addAction(configureMasternode)
  .addAction(masternodeStatus)
  .addAction(disableMasternode)
  .addAction(listProposals)
  .addAction(voteProposal)
  .addAction(walletOverview)
  .addAction(walletSend)
  .addAction(consoleCommand)
  .addAction(reindex)
