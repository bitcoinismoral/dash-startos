# Dash Core

## Documentation

- [Dash masternode setup guide](https://docs.dash.org/en/stable/docs/user/masternodes/setup.html) — the official walkthrough for funding and registering a masternode
- [Dash Core RPC reference](https://docs.dash.org/projects/core/en/stable/docs/api/remote-procedure-calls.html) — every command you can run from the Console action
- [Dash Masternode Tool](https://github.com/Bertrand256/dash-masternode-tool) — desktop app for registering, managing and voting with a hardware-wallet masternode

## What you get on StartOS

- A Dash mainnet full node. The first sync downloads the whole blockchain and then the masternode lists, quorums and governance data; the **Blockchain Sync** health check shows progress.
- **Peer** interface (port 9999): the Dash network connects here, a masternode's service address points here, and the Dash mobile wallet can use it as a trusted peer.
- **RPC** interface (port 9998): for Dash Masternode Tool and other RPC clients, using credentials from **Generate RPC Credentials**.
- Actions for masternode setup and status, governance, the node wallet, and a full dash-cli **Console**.

## Running a masternode

A regular masternode needs exactly **1000 DASH** collateral, a **static public IPv4 address**, and port **9999** reachable from the internet. Keep the collateral in a separate wallet, ideally a hardware wallet. Never keep it on this node.

1. **Make port 9999 reachable.** On your router, forward TCP 9999 to your StartOS server. Or use a StartTunnel / VPS gateway with a static IP. Under this service's **Peer** interface, check that the public address uses port 9999. Mainnet masternodes must use 9999.
2. **Wait for the sync.** **Blockchain Sync** must show *Fully synced*.
3. Run **Generate BLS Operator Key** and save both values. The public key is your `operatorPubKey`. The secret key stays on this node.
4. Run **Configure Masternode** with the BLS secret key and your public IPv4 address. Dash Core restarts in masternode mode. The built-in node wallet turns off in this mode; its files are kept.
5. **Register the masternode on-chain** from the wallet that holds the collateral. Use Dash Masternode Tool with a hardware wallet, or the `protx register_prepare` → `signmessage` → `protx register_submit` steps in Dash Core. Set the service address to `YOUR.PUBLIC.IP:9999` and the operator key to the BLS public key from step 3.
6. Once the ProRegTx is mined, the **Masternode** health check moves from *Waiting for the ProRegTx* to *active*. **Masternode Status** shows the state, ProTx hash, PoSe penalty and payout details.

If your public IP changes, run **Configure Masternode** again with the new IP. Then send a `protx update_service` from the **Console**, or with DMT, so the network knows the new address.

## Connecting your phone

- **Dash mobile wallet (Android):** open Settings, then **Trusted peer**, and enter this node's address. Use the LAN address from the **Peer** interface at home, or your public IP/hostname if port 9999 is forwarded. Optionally turn on *Skip regular peer discovery* so the wallet uses only your node. **Serve SPV Wallets** in **Node Settings** must stay on (the default).
- **Dash Masternode Tool (desktop):** turn on **Address, Spent & Timestamp Indexes** in **Node Settings** (this triggers a long reindex). Run **Generate RPC Credentials**, then add a direct RPC connection in DMT using the **RPC** interface's address, port 9998, and the username and password you were given.

## Actions

- **Node Info**: sync height, peers, masternode count and next superblock.
- **Node Settings**: DMT/Insight indexes, light-wallet support, wallet on/off, cache and connection limits.
- **Generate RPC Credentials** / **Delete RPC Users**: manage logins for RPC clients.
- **Generate BLS Operator Key**, **Configure Masternode**, **Masternode Status**, **Disable Masternode Mode**.
- **Governance Proposals**: lists budget proposals with hashes and vote tallies. **Vote on Proposal**: votes with masternodes whose voting key is in this node's wallet. It is unavailable in masternode mode; vote from DMT or the wallet that holds your voting key.
- **Wallet & Receive Address** / **Send DASH**: the node's own wallet, for example to pay ProTx fees. Shown only when the wallet is on.
- **Console (dash-cli)**: runs any Dash Core RPC command. Quote JSON arguments, e.g. `protx update_service <proTxHash> '["1.2.3.4:9999"]' <blsSecret>`.
- **Reindex Blockchain**: rebuilds the databases. It takes many hours.

## Limitations

- Evonodes (4000 DASH, Dash Platform) are not supported. This package runs only Dash Core, not Platform's Tenderdash/Drive services.
- Backups include `dash.conf` (your BLS operator key and RPC users) and the wallet, but not the blockchain. After a restore, the node re-syncs before the masternode is active again.
