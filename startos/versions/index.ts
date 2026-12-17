import { VersionGraph } from '@start9labs/start-sdk'
import { current } from './current'
import { v23_1_8_1 } from './v23.1.8_1'
import { v24_0_2_0 } from './v24.0.2_0'

export const versionGraph = VersionGraph.of({
  current,
  other: [v24_0_2_0, v23_1_8_1],
})
