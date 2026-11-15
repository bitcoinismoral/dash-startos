import { sdk } from './sdk'

// Dash Core is a standalone full node / masternode. It depends on nothing.
export const dependencies = sdk.Dependencies.of()
