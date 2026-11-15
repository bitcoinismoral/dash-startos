# Dash Core for StartOS

StartOS package for [Dash Core](https://github.com/dashpay/dash) (`dashd`): a Dash mainnet full node that can run as a regular masternode. Everything not listed here behaves as upstream Dash Core documents.

## Build and sideload

### Option A: GitHub Actions (no local tooling)

1. Push this folder to a new GitHub repository.
2. Open **Actions → Build s9pk → Run workflow**.
3. When it finishes, download the `dash-x86` (Intel/AMD) or `dash-arm` (Raspberry Pi / ARM) artifact and unzip it to get `dash_x86_64.s9pk` or `dash_aarch64.s9pk`.
4. In StartOS, click **Sideload** and upload the `.s9pk`.

The workflow uses Start9's own build actions. Optionally add a `DEV_KEY` repository secret (from `start-cli init-key`, the contents of `~/.startos/id.key.pem`) so every build is signed by the same developer key. Without it, each run generates a new key, which is fine for sideloading.

### Option B: Local build (Linux/macOS with Docker)

Requires Docker with Buildx, Node 22+, make, jq, squashfs-tools-ng and `start-cli` 0.4.x. See Start9's [environment setup](https://docs.start9.com/packaging/environment-setup.html).

```sh
start-cli s9pk init-workspace      # once; creates the signing key
cd dash-startos                    # inside the workspace
npm install
make x86                           # or: make arm
```

Then sideload `dash_x86_64.s9pk` from the StartOS UI, or run `make install`.

## Image and container runtime

| Item | Value |
| --- | --- |
| Image | Built from `Dockerfile`: the official `dashcore-<VERSION>-<arch>-linux-gnu.tar.gz` release, SHA-256 pinned, on `debian:stable-slim` |
| Architectures | x86_64, aarch64 |
| Command | `dashd -datadir=/root/.dashcore` (plus `-reindex` once, when requested) |
| Shutdown | SIGTERM, 300 s timeout |

## Volumes

| Volume | Mount | Contents |
| --- | --- | --- |
| `main` | `/root/.dashcore` | `dash.conf`, chain data, `wallets/`, `.cookie` |
| `startos` | not mounted | `store.json`: `reindex` one-shot flag, `fullySynced` notification flag |

## Configuration (`dash.conf`)

Managed by `startos/fileModels/dash.conf.ts`. Unknown keys are preserved, so hand edits survive.

Enforced on every write: `server=1`, `listen=1`, `rpcbind=0.0.0.0`, `rpcallowip=0.0.0.0/0`, `rpcport=9998`, `port=9999`, `rpccookiefile=.cookie`, `txindex=1`. `rpcuser` and `rpcpassword` are removed; RPC auth is cookie (local) or `rpcauth` (remote).

User-managed through actions: `rpcauth`, `masternodeblsprivkey`, `externalip`, `addressindex`/`spentindex`/`timestampindex` (toggled together; a change sets the reindex flag), `peerbloomfilters` (default 1 on install), `disablewallet`, `dbcache`, `maxconnections`.

Any change to `dash.conf` restarts `dashd`.

## Interfaces

| Interface | Port | Type | Purpose |
| --- | --- | --- | --- |
| `rpc` | 9998 | api (http) | JSON-RPC for DMT and other clients |
| `peer` | 9999 | p2p | Dash P2P, masternode service address, mobile-wallet trusted peer |

The peer binding requests external port 9999, because mainnet masternodes must be reachable on 9999.

## Health checks

- **RPC**: cookie exists and port 9998 is listening.
- **Blockchain Sync**: `getblockchaininfo`, then `mnsync status`. Success only once `IsSynced`. Sends a one-time notification on completion.
- **Peers**: `getnetworkinfo` inbound/outbound counts.
- **Masternode**: disabled when not in masternode mode. Otherwise `masternode status`: `READY` → success, `WAITING_FOR_PROTX` → loading, anything else (e.g. `POSE_BANNED`) → failure.

## Wallet

When not in masternode mode and `disablewallet` is unset, a `wallet` oneshot loads or creates the `main` wallet with `load_on_startup=true`. In masternode mode, Dash Core disables wallet RPCs, so the wallet and voting actions are hidden or disabled.

## Actions

| ID | Name | Notes |
| --- | --- | --- |
| `node-info` | Node Info | read-only |
| `settings` | Node Settings | writes `dash.conf`; index change sets the reindex flag |
| `generate-rpc-user` / `delete-rpc-users` | RPC credentials | `rpcauth` HMAC-SHA256, same format as `share/rpcauth/rpcauth.py` |
| `masternode-generate-bls` | Generate BLS Operator Key | `bls generate`; key is not stored |
| `masternode-configure` | Configure Masternode | sets `masternodeblsprivkey` and `externalip` |
| `masternode-status` | Masternode Status | `masternode status` |
| `masternode-disable` | Disable Masternode Mode | removes `masternodeblsprivkey` |
| `governance-proposals` | Governance Proposals | `gobject list valid proposals`, `getgovernanceinfo` |
| `governance-vote` | Vote on Proposal | `gobject vote-many` (wallet must hold voting keys) |
| `wallet-overview` / `wallet-send` | Wallet | `-rpcwallet=main` |
| `console` | Console (dash-cli) | arbitrary dash-cli with quote-aware argument splitting |
| `reindex` | Reindex Blockchain | sets the flag and restarts |

## Backups

Volumes `main` and `startos`, excluding `blocks/`, `chainstate/`, `evodb/`, `llmq/`, `indexes/`, `.cookie`, lock and pid files.

## Not supported

Evonodes / Dash Platform (Tenderdash, Drive, DAPI), testnet/devnet, pruning (masternodes cannot prune).
