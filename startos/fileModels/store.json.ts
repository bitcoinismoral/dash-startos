import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

export const shape = z.looseObject({
  // One-shot: start dashd with -reindex on the next launch, then clear.
  reindex: z.boolean().catch(false),
  // Set once initial sync finishes, so the notification fires only once.
  fullySynced: z.boolean().catch(false),
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: '/store.json' },
  shape,
)
