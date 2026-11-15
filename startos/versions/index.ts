import { VersionGraph } from '@start9labs/start-sdk'
import { current } from './current'
import { v23_1_8_1 } from './v23.1.8_1'

export const versionGraph = VersionGraph.of({
  current,
  other: [v23_1_8_1],
})
