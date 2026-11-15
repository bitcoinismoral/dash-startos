import { dashConfFile } from '../fileModels/dash.conf'
import { storeJson } from '../fileModels/store.json'
import { sdk } from '../sdk'

export const seedFiles = sdk.setupOnInit(async (effects, kind) => {
  if (!kind) return

  // install, update, restore
  await storeJson.merge(effects, {})

  if (kind === 'install') {
    // Bloom filters let SPV wallets (the Dash mobile wallet) sync from this
    // node when it is set as their trusted peer.
    await dashConfFile.merge(effects, { peerbloomfilters: 1 })
  } else {
    // Re-apply the enforced keys.
    await dashConfFile.merge(effects, {})
  }
})
