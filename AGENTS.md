# AGENTS.md: handoff for whoever maintains this package next

This repository is the StartOS package for **Dash Core** (`dashd`): a Dash mainnet full node that can also run as a regular masternode. The owner sideloads it onto their own Start9 server. It is not in any Start9 registry.

Read this file first. `README.md` is the technical reference (what the package does at runtime). `instructions.md` is what the end user sees in the StartOS UI. `UPDATING.md` is the short version-bump checklist. This file covers the rest: where things live, how to build and release, why the code is the way it is, and what to watch for.

State as of **2026-12-26**: package version `24.0.7:0` (Dash Core 24.0.7), published and current.

---

## 1. Where everything is

| What | Where |
| --- | --- |
| GitHub repo (public) | https://github.com/bitcoinismoral/dash-startos (branch `main`) |
| Releases | https://github.com/bitcoinismoral/dash-startos/releases. Tags `v24.0.2_0` and `v24.0.7_0`; the latest is `v24.0.7_0` |
| Working copy on the owner's Mac | `/Users/b/zebrad-startos/dash-startos/` (macOS, Apple Silicon, user `b`) |
| Packaging workspace (signing key) | `/Users/b/zebrad-startos/` holds `.startos/build.key.pem` and `.startos/config.yaml`. The owner's `zebrad-startos` package lives beside this one in the same workspace. **Never commit, print or move the key.** |
| Built packages | `dash_x86_64.s9pk` and `dash_aarch64.s9pk` in the working copy (gitignored), also attached to each GitHub release |
| Upstream | https://github.com/dashpay/dash (releases, `doc/release-notes.md`, and older notes under `doc/release-notes/dash/`) |
| StartOS SDK source and docs | https://github.com/Start9Labs/start-technologies. SDK at `projects/start-sdk`, docs at `projects/start-sdk/docs/src`, and the shared CI actions under `.github/actions` |

**GitHub identity.** `gh` on the Mac is logged in with a token for the account **bitcoinismoral**, even though `gh auth status` labels it `zephanw`. The repo-local git config uses `bitcoinismoral <256230548+bitcoinismoral@users.noreply.github.com>`, the private noreply address. Keep using that; nothing is set in the global git config. The owner's other public package, `bitcoinismoral/zebrad-startos`, is under the same account.

## 2. Reaching the owner's Mac from a cloud chat

The build needs Docker, which runs on the owner's Mac, not in a cloud container. A cloud chat linked to the Mac (through the Claude desktop app) has two routes in:

- **Desktop Commander** (`mcp__remote-devices__Desktop_Commander__start_process`) runs commands on macOS itself, in zsh. **Use this one**: Docker, `start-cli`, `gh`, `node` and `make` all live there.
- `mcp__remote-devices__device_bash` runs a Linux VM that sees only connected folders and has **no Docker**. Don't use it for builds.

Moving files: `device_commit_files` writes from the cloud into a connected folder. `~/zebrad-startos` was granted earlier; ask again with `device_request_folder_access` if needed. `device_stage_files` copies from the Mac into the cloud, for example to send the `.s9pk` files in chat with `SendUserFile`.

Bridge calls time out after about 60 seconds, but a full build takes about 2 minutes. **Run long jobs in the background and poll**:

```sh
(make > /tmp/dash-build.log 2>&1; echo "EXIT=$?" >> /tmp/dash-build.log) >/dev/null 2>&1 &
# then, in later calls:
sleep 45; grep -aE "EXIT=|Filename|Git:|rror" /tmp/dash-build.log
```

If a call times out, don't repeat a side-effecting command blindly. Check the log or state first.

## 3. Build environment gotchas (Mac)

Every Desktop Commander shell needs this prefix:

```sh
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
unset NODE_ENV; export npm_config_omit=""
```

- **`NODE_ENV=production` is set in the owner's shell.** It makes `npm`, and the `npm ci` that `make` runs, skip devDependencies, so the build then fails with `prettier: command not found`. Always unset it and run `npm install --include=dev` before `make`.
- **Docker Desktop may not be running.** Start it with `open -a Docker`, then wait for `docker info` to succeed. Multi-arch builds work: buildx has `mybuilder` and `desktop-linux`.
- **zsh aborts `&&` chains on an unmatched glob.** `rm -f *.s9pk` errors out when no files exist. Name the files (`rm -f dash_x86_64.s9pk dash_aarch64.s9pk`) or use `*.s9pk(N)`.
- Tool versions at last check: `start-cli` 2.8.0 (it was 2.2.0 at first build; both work), Node 26, Docker 29.5.
- `make` builds both architectures (`ARCHES := x86 arm`). It type-checks, formats, bundles, builds the Docker image and packs. The signature uses the workspace key in `../.startos/`.
- **The build embeds the git commit hash in the manifest.** Commit before building, or the release carries a dirty or wrong hash.

## 4. Release procedure (how 24.0.2 and 24.0.7 were shipped)

1. **Check upstream.** `git ls-remote --tags https://github.com/dashpay/dash`. Ignore `-rc` tags. Read the release notes for every version between the current pin and the target, using a sparse git clone of the tag's `doc/`. `raw.githubusercontent.com` is blocked from the cloud container, but `git clone` and `github.com/.../releases/download/...` work.
2. **Get checksums.** Download `https://github.com/dashpay/dash/releases/download/vX.Y.Z/SHA256SUMS.asc` and take the lines for `dashcore-X.Y.Z-x86_64-linux-gnu.tar.gz` and `dashcore-X.Y.Z-aarch64-linux-gnu.tar.gz`.
3. **Test the new binary before building.** In the cloud container, download the x86_64 tarball, check it against the checksum, and run `dashd` on **mainnet with `-connect=0 -dnsseed=0`**: offline, no sync, no peers. Regtest won't work, because the top-level `rpcbind`/`rpcport` in `dash.conf` only apply to mainnet. Use a `dash.conf` shaped like the one this package writes (see `README.md`, Configuration) and exercise every RPC the package uses:
   - `getblockchaininfo` (`chain`, `blocks`, `headers`, `verificationprogress`, `initialblockdownload`, `size_on_disk`)
   - `getnetworkinfo` (`subversion`, `connections`, `connections_in`, `connections_out`)
   - `mnsync status` (`AssetName`, `IsSynced`); `masternode count` (`total`, `enabled`)
   - `getgovernanceinfo` (`lastsuperblock`, `nextsuperblock`, `governancebudget`); `gobject list valid proposals`
   - `bls generate` (`secret`, `public`, `scheme`)
   - `listwallets`, `loadwallet main true`, `-named createwallet wallet_name=main load_on_startup=true`, `-rpcwallet=main getwalletinfo`, `getnewaddress`
   - rpcauth over HTTP with curl: a right password works, a wrong one gets 401
   - restart with `-masternodeblsprivkey=<64 hex> -externalip=1.2.3.4`: `masternode status` shows `WAITING_FOR_PROTX`, and wallet RPCs return "Method not found", which is expected
   - also read the release notes for any new rule that makes **masternodes refuse to start** (see section 6)
4. **Edit, on the Mac working copy:**
   - `startos/manifest/index.ts`: `VERSION`
   - `Dockerfile`: `SHA256_X86_64` and `SHA256_AARCH64`
   - `startos/versions/`: rename the current file to `vX.Y.Z_N.ts` and its export from `current` to `vX_Y_Z_N`. Write a new `current.ts` with version `'X.Y.Z:0'`, `en_US` release notes, `up: async () => {}` and `down: IMPOSSIBLE`. Add the old export to `other` in `versions/index.ts`.
5. **Check, commit, build.** Run `npx tsc --noEmit`, then commit. End the message with the attribution trailers this workspace uses (`Co-Authored-By: Claude …` and `Claude-Session: …`). Then `make` in the background (section 2).
6. **Verify the build:**
   - `start-cli s9pk inspect <file> manifest | jq '{version,hardwareRequirements,gitHash}'`: the version is right, each file has one arch, and the hash equals `HEAD`.
   - Smoke-test the image. `make`'s image isn't loaded into the local Docker store, so build it separately: `docker buildx build --builder desktop-linux --load --platform linux/arm64 --build-arg VERSION=X.Y.Z -t dash-smoke .`, then `docker run --rm dash-smoke dashd -version`, then `docker rmi dash-smoke`.
7. **Publish.** `git push origin main`. Then:
   `gh release create vX.Y.Z_0 dash_x86_64.s9pk dash_aarch64.s9pk /tmp/SHA256SUMS --repo bitcoinismoral/dash-startos --target main --title "…" --notes-file …`
   Make `/tmp/SHA256SUMS` with `shasum -a 256` (not inside the repo). The notes cover: the urgency, the install table (x86_64 = Intel/AMD, aarch64 = ARM), what's included, and upstream links. Then confirm GitHub's asset digests match the local `shasum` values.
8. **Deliver.** Stage both `.s9pk` files to the cloud and send them in chat, and `open -R` the x86_64 file in Finder. Tell the owner to sideload over the installed version; settings, BLS key, RPC users and wallet are kept.

Tag naming: `v<upstream>_<revision>`, for example `v24.0.7_0`. A colon (`24.0.7:0`) isn't allowed in git tags.

## 5. How the package works (short version; details in README.md)

- **SDK:** `@start9labs/start-sdk` **3.1.0**, StartOS 0.4 TypeScript packaging. It was kept on 3.1.0 on purpose. SDK 4.x exists, but 4.0 requires StartOS 0.4.1+ and 4.1 requires 0.4.2+, and the 4.0 health-check API changed (`waiting` becomes `starting` with `waiting: true`; proxy options moved under `bindPort`). Bump only after confirming the owner's StartOS version, and then re-test every health check.
- **Image:** the `Dockerfile` downloads the official Guix-built release tarball and checks it against pinned SHA-256s, on `debian:stable-slim`. It ships `dashd`, `dash-cli` and `dash-wallet`. Architectures: x86_64 and aarch64 (riscv64 exists upstream but isn't built).
- **Volumes:** `main` is mounted at `/root/.dashcore` and is the datadir. `startos` is never mounted and holds `store.json`, with the `reindex` one-shot flag and the `fullySynced` flag.
- **`dash.conf`** is modelled by `startos/fileModels/dash.conf.ts` (`z.looseObject`, so unknown keys survive).
  - Enforced on every write: `server=1`, `listen=1`, `rpcbind=0.0.0.0`, `rpcallowip=0.0.0.0/0`, `rpcport=9998`, `port=9999`, `rpccookiefile=.cookie`, `txindex=1`. `rpcuser`/`rpcpassword` are stripped.
  - Flags are written as `1`/`0`, never `true`/`false`, because dashd parses `true` as 0.
  - `onWrite` drops undefined keys, so `merge(effects, {key: undefined})` removes a key.
  - Any change to `dash.conf` restarts dashd (main watches it with `.const`).
- **Interfaces:** `rpc` on 9998 (http, api) and `peer` on 9999 (p2p). Peer asks for external port 9999 because mainnet masternodes must be reachable on 9999.
- **Health checks:**
  - RPC: the cookie exists and the port is listening.
  - Blockchain Sync: `getblockchaininfo`, then `mnsync status`. A one-time notification fires when it completes.
  - Peers.
  - Masternode: `disabled` when not in masternode mode. Otherwise `READY` is success, `WAITING_FOR_PROTX` is loading, anything else is failure.
- **Wallet:** a oneshot loads or creates `main` with `load_on_startup=true`, but only when not in masternode mode and `disablewallet` is unset. **In masternode mode Dash Core disables all wallet RPCs**, so the wallet and voting actions are hidden or disabled.
- **Actions** (`startos/actions/`): Node Info, Node Settings (DMT/Insight indexes, toggled together, and any change sets the reindex flag; SPV bloom filters; disable wallet; dbcache; maxconnections), Generate/Delete RPC Credentials (rpcauth HMAC-SHA256, same format as `rpcauth.py`), Generate BLS Operator Key, Configure Masternode (BLS secret plus public IPv4), Masternode Status, Disable Masternode Mode, Governance Proposals, Vote on Proposal (`gobject vote-many`), Wallet & Receive Address, Send DASH, Console (any `dash-cli` command, with quote-aware argument splitting), Reindex Blockchain.
- **i18n:** English only. `startos/i18n/dictionaries/default.ts` maps every `i18n('…')` string to a number, and `tsc` rejects a string that isn't in it. When adding user-facing text, add its key: append new entries with the next free number, and don't renumber existing ones. `translations.ts` is an empty `Record<string, LangDict>`.
- **Backups:** volumes `main` and `startos`, excluding `blocks/`, `chainstate/`, `evodb/`, `llmq/`, `indexes/`, `.cookie`, lock and pid files. Restores keep `dash.conf` (BLS key, rpcauth) and wallets, then re-sync the chain.
- **CI:** `.github/workflows/build.yml` builds both arches on GitHub Actions with Start9's composite actions. It runs on manual dispatch, or on a push to main. It's an alternative to building on the Mac, and its artifacts are unsigned by the owner's key unless a `DEV_KEY` secret is added. It has never been confirmed green: check the Actions tab before relying on it.

## 6. Dash-specific facts that bear on maintenance

- **v24 is a hard fork.** It's mandatory for every node, and there's no supported downgrade to v23, hence `down: IMPOSSIBLE`. Masternodes on old versions get PoSe penalties.
- **New rules that make masternodes refuse to start** (v24.0.0+): `blocksonly=0`, `peerblockfilters=1` (auto-enabled unless set), `maxuploadtarget=0`, relay-policy settings not stricter than defaults, and since **v24.0.5**, `maxmempool` ≥ 500. This package sets none of these. **Keep it that way**, or check each new release's rules before adding config options.
- **v24.0.0 changes:** descriptor wallets are the default for new wallets (existing BDB wallets still work). The address, spent and timestamp indexes migrate to their own database on first start (20–40+ min). `txindex=0` now requires `disablegovernance`, which doesn't apply here because txindex is enforced. In `masternode status`, `dmnState.service` is hidden unless `-deprecatedrpc=service`; the package reads only the top-level `service`.
- **Superblocks:** about every 16,616 blocks (≈29 days). Governance and superblock fixes are urgent before a superblock. The one after 24.0.7 was estimated for about December 19, 2026.
- **Evonodes / Dash Platform (4000 DASH) are not supported.** They need Platform services (Tenderdash, Drive), not just Dash Core.

## 7. History

| Version | Date | Notes |
| --- | --- | --- |
| `23.1.8:1` | 2026-10-23 | Initial package, built on the Mac, never published on GitHub |
| `24.0.2:0` | 2026-11-14 | v24 hard fork. Repo created, release `v24.0.2_0` |
| `24.0.7:0` | 2026-12-16 | Superblock-trigger split fix, plus 24.0.3/5/6 fixes. Release `v24.0.7_0` |

Testing so far has been offline `dashd` runs plus image smoke tests. **Nobody has confirmed, in this repo's history, that it installs and syncs on the owner's actual StartOS server.** If the owner reports problems, ask for the service logs and the health-check messages.

## 8. Open items and what to watch

- **Dash Core 24.1.0** was at `rc.3` on 2026-12-26. When it's final, read its notes. It's expected to add `evo_shares` signalling, which matters for Evonodes and isn't relevant here, plus possibly new masternode config requirements. Then run the full procedure in section 4.
- Upgrade checks: on request, compare the pinned `VERSION` in `startos/manifest/index.ts` with the newest non-rc upstream tag. Read every release note in between, say how urgent it is (hard fork, superblock or security fixes, masternode penalties), and offer to ship.
- Possible improvements, none requested: translations; an optional Tor-only peer setting; ZMQ interfaces; an SDK 4.x bump once the owner's StartOS version is known; confirming the GitHub Actions build runs green.
- `instructions.md` says the Dash Android wallet has a "Trusted peer" setting, based on older Dash docs. That hasn't been checked against the current app.

## 9. Conventions for changes

- Model `dash.conf` changes in the file model, not with ad-hoc writes. Put a `.catch()` on every key.
- Keep `README.md` and `instructions.md` in sync with any behaviour change. Instructions are user-facing, in second person, and name the actions as the UI shows them.
- Make small, focused commits with the attribution trailers. Push to `main`, then release by tag as in section 4.
- Ask the owner before anything irreversible or public beyond the routine release flow, for example changing repo visibility, deleting releases, or rewriting pushed history.
